import { CONFIG, isMapId } from "../config";
import type { GameState, LobbyPlayer, PositionPacket, RaceEvent } from "../types";
import type { InputSource } from "../input/InputSource";
import type { NetworkAdapter } from "../network/NetworkAdapter";
import type { NetworkFactory } from "../network/NetworkFactory";
import { canStartRace } from "../network/lobbyRules";
import { isValidRoomCode, normalizeRoomCode, roomCodeFromLocation, shareLink } from "../network/roomCode";
import type { RaceView } from "../render/View";
import type { AudioManager } from "../audio/AudioManager";
import type { HUD } from "../ui/HUD";
import type { Screens } from "../ui/Screens";
import { Race, type RaceAuthority } from "./Race";

export class Game {
  private readonly view: RaceView;
  private readonly input: InputSource;
  private readonly networks: NetworkFactory;
  private network: NetworkAdapter;
  private readonly hud: HUD;
  private readonly screens: Screens;
  private readonly audio: AudioManager;
  private readonly canvas: HTMLCanvasElement;
  private race: Race | null = null;
  private state: GameState = "menu";
  private lastTime = 0;
  private raf = 0;
  private running = false;
  private countdownLeft = 0;
  private goFlashLeft = 0;
  private lobbyPlayers: LobbyPlayer[] = [];
  private posSeq = 0;
  private posSendLeft = 0;
  private finishOrder: { playerIndex: number; timeMs: number }[] = [];
  private pendingClaims = new Map<number, number>();
  private practiceMode = true;
  private selectedMapId: string = readSavedMapId();
  private lastCountdownLabel = "";
  private lastBoostMeter = 0;
  private lastSlowed = false;
  private lastLap = 1;
  private finishSoundPlayed = false;
  private pageHidden = false;
  private stableLayout: { width: number; height: number; portrait: boolean } | null = null;

  constructor(options: {
    canvas: HTMLCanvasElement;
    view: RaceView;
    input: InputSource;
    networks: NetworkFactory;
    hud: HUD;
    screens: Screens;
    audio: AudioManager;
  }) {
    this.canvas = options.canvas;
    this.view = options.view;
    this.input = options.input;
    this.networks = options.networks;
    this.network = options.networks.offline();
    this.hud = options.hud;
    this.screens = options.screens;
    this.audio = options.audio;
  }

  async start(): Promise<void> {
    this.resize();
    this.view.mount(this.canvas);
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("orientationchange", this.onOrientation);
    window.visualViewport?.addEventListener("resize", this.resize);
    document.addEventListener("focusin", this.onFocusChange);
    document.addEventListener("focusout", this.onFocusChange);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.hud.setMuted(this.audio.isMuted());
    this.hud.onMute(() => {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      this.hud.setMuted(muted);
      this.screens.setMuted(muted);
    });
    this.screens.onMute(() => {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      this.hud.setMuted(muted);
      this.screens.setMuted(muted);
    });
    this.screens.setMuted(this.audio.isMuted());
    this.screens.setSelectedMap(this.selectedMapId);
    this.screens.onMap((mapId) => {
      this.selectMap(mapId);
    });
    this.screens.onPractice(() => {
      void this.startPractice();
    });
    this.screens.onHost(() => {
      void this.hostRoom();
    });
    this.screens.onJoin((code) => {
      void this.joinRoom(code);
    });
    this.screens.onStart(() => {
      this.hostStartRace();
    });
    this.screens.onLeave(() => {
      this.returnToMenu();
    });
    this.screens.onCopy(() => {
      void this.copyShareLink();
    });
    this.screens.onAgain(() => {
      if (this.practiceMode) {
        void this.startPractice();
        return;
      }
      this.returnToLobby();
    });
    const shared = roomCodeFromLocation();
    if (shared) this.screens.setJoinCode(shared);
    this.screens.showMenu();
    this.view.showMenu();
    this.hud.hide();
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("orientationchange", this.onOrientation);
    window.visualViewport?.removeEventListener("resize", this.resize);
    document.removeEventListener("focusin", this.onFocusChange);
    document.removeEventListener("focusout", this.onFocusChange);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.input.dispose();
    this.network.disconnect();
    this.view.dispose();
    this.audio.dispose();
  }

  private async startPractice(): Promise<void> {
    this.audio.unlock();
    this.practiceMode = true;
    await this.swapNetwork(this.networks.offline());
    await this.network.connect();
    this.beginRace("local", []);
  }

  private async hostRoom(): Promise<void> {
    this.audio.unlock();
    this.practiceMode = false;
    this.screens.setMenuStatus("Creating room...");
    try {
      await this.swapNetwork(this.networks.host());
      this.bindNetwork();
      await this.network.connect();
      this.lobbyPlayers = [
        { playerIndex: 0, name: CONFIG.players[0]?.name ?? "Host" },
      ];
      this.state = "lobby";
      this.renderLobby();
    } catch (error) {
      this.returnToMenu(error instanceof Error ? error.message : "Could not create a room.");
    }
  }

  private async joinRoom(rawCode: string): Promise<void> {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      this.screens.setMenuStatus("Enter a valid 5-character room code.");
      return;
    }
    this.audio.unlock();
    this.practiceMode = false;
    this.screens.setMenuStatus("Joining room...");
    try {
      await this.swapNetwork(this.networks.guest(code));
      this.bindNetwork();
      await this.network.connect();
      this.state = "lobby";
      this.renderLobby();
    } catch (error) {
      this.returnToMenu(error instanceof Error ? error.message : "Could not join that room.");
    }
  }

  private hostStartRace(): void {
    if (!canStartRace(this.lobbyPlayers.length, this.network.isHost)) return;
    this.network.sendEvent({
      type: "countdown",
      seconds: CONFIG.race.countdownSeconds,
      mapId: this.selectedMapId,
    });
    this.enterCountdown();
  }

  private enterCountdown(): void {
    const remotes = this.lobbyPlayers
      .map((player) => player.playerIndex)
      .filter((index) => index !== this.network.localPlayerIndex);
    const authority: RaceAuthority = this.practiceMode
      ? "local"
      : this.network.isHost
        ? "host"
        : "guest";
    this.beginRace(authority, remotes);
  }

  private beginRace(authority: RaceAuthority, remoteIndexes: number[]): void {
    this.race = new Race(
      this.network.localPlayerIndex,
      remoteIndexes,
      authority,
      this.selectedMapId,
    );
    this.view.buildWorld(this.race.track.renderData(), this.network.localPlayerIndex);
    this.countdownLeft = CONFIG.race.countdownSeconds;
    this.goFlashLeft = 0;
    this.finishOrder = [];
    this.pendingClaims.clear();
    this.posSeq = 0;
    this.posSendLeft = 0;
    this.lastCountdownLabel = String(CONFIG.race.countdownSeconds);
    this.lastBoostMeter = 0;
    this.lastSlowed = false;
    this.lastLap = 1;
    this.finishSoundPlayed = false;
    this.audio.play("countdown");
    this.state = "countdown";
    this.screens.showRace();
    this.hud.show();
    this.hud.setHint(
      this.practiceMode
        ? "Pick up passengers at stages to fill boost"
        : `Room ${this.network.roomCode ?? ""} · pick up passengers to boost`,
    );
    this.syncHud(this.race.snapshot());
    this.hud.setCountdown(String(CONFIG.race.countdownSeconds));
    this.tryLockLandscape();
  }

  private bindNetwork(): void {
    this.network.onPosition((packet) => {
      if (!this.race || packet.playerIndex === this.network.localPlayerIndex) return;
      this.race.applyRemotePose(packet, performance.now());
    });
    this.network.onEvent((event) => {
      this.handleEvent(event);
    });
    this.network.onClosed((reason) => {
      this.returnToMenu(reason);
    });
  }

  private handleEvent(event: RaceEvent): void {
    switch (event.type) {
      case "welcome":
        this.lobbyPlayers = event.players;
        if (this.state === "lobby" || this.state === "menu") this.renderLobby();
        break;
      case "lobby":
        this.lobbyPlayers = event.players;
        if (this.state === "lobby") this.renderLobby();
        break;
      case "reject":
        this.returnToMenu(event.reason);
        break;
      case "countdown":
        if (!this.network.isHost) {
          if (isMapId(event.mapId)) this.selectedMapId = event.mapId;
          this.enterCountdown();
        }
        break;
      case "map":
        if (!this.network.isHost && isMapId(event.mapId)) {
          this.selectedMapId = event.mapId;
          this.screens.setSelectedMap(this.selectedMapId);
          if (this.state === "lobby") this.renderLobby();
        }
        break;
      case "start":
        if (this.race && this.state === "countdown") {
          this.race.start();
          this.state = "racing";
          this.goFlashLeft = CONFIG.race.goFlashSeconds;
          this.hud.setCountdown("GO");
          this.audio.play("go");
        }
        break;
      case "pickup":
        this.race?.applyPickup(event.playerIndex, event.stageId);
        break;
      case "finish-claim":
        if (this.network.isHost) {
          this.pendingClaims.set(event.playerIndex, event.timeMs);
          this.tryAcceptClaims();
        }
        break;
      case "finish":
        break;
      case "guest-left":
        this.lobbyPlayers = this.lobbyPlayers.filter(
          (player) => player.playerIndex !== event.playerIndex,
        );
        this.race?.removeRemote(event.playerIndex);
        this.pendingClaims.delete(event.playerIndex);
        if (this.state === "lobby") this.renderLobby();
        if (this.network.isHost) this.maybeSendResults();
        this.hud.setHint(`Player ${event.playerIndex + 1} left the race`);
        break;
      case "results":
        this.showNetworkResults(event.order);
        break;
      case "host-left":
        this.returnToMenu("The host left the race.");
        break;
      case "status":
        this.screens.setLobbyStatus(event.message);
        break;
      default:
        break;
    }
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.race && (this.state === "countdown" || this.state === "racing" || this.state === "results")) {
      if (this.state === "countdown") {
        this.countdownLeft -= dt;
        if (this.countdownLeft <= 0) {
          if (this.practiceMode || this.network.isHost) {
            this.race.start();
            this.state = "racing";
            this.goFlashLeft = CONFIG.race.goFlashSeconds;
            this.hud.setCountdown("GO");
            this.audio.play("go");
            if (!this.practiceMode) {
              this.network.sendEvent({ type: "start", startAt: Date.now() });
            }
          }
        } else {
          const label = String(Math.ceil(this.countdownLeft));
          this.hud.setCountdown(label);
          if (label !== this.lastCountdownLabel) {
            this.lastCountdownLabel = label;
            this.audio.play("countdown");
          }
        }
      }

      if (this.state === "racing") {
        this.race.update(dt, this.input.getState());
        this.flushPickups();
        this.sendLocalPose(dt);
        if (this.goFlashLeft > 0) {
          this.goFlashLeft -= dt;
          if (this.goFlashLeft <= 0) this.hud.setCountdown(null);
        }
        this.handleLocalFinish();
        if (this.network.isHost && !this.practiceMode) {
          this.recordHostRemoteFinishes();
          this.tryAcceptClaims();
          this.maybeSendResults();
        }
        if (this.practiceMode && this.race.finished) {
          this.state = "results";
          this.hud.setCountdown(null);
          this.screens.showResults(this.race.finishTime);
          this.playFinishSound();
        }
      }

      const snapshot = this.race.snapshot();
      snapshot.introProgress =
        this.state === "countdown"
          ? Math.max(
              0,
              Math.min(1, 1 - this.countdownLeft / CONFIG.race.countdownSeconds),
            )
          : null;
      this.noteRaceFeedback(snapshot);
      this.audio.setEngine(
        snapshot.local.speed,
        snapshot.local.boosting,
        this.state === "racing" && !snapshot.finished,
      );
      if (!this.pageHidden) this.view.draw(snapshot, dt);
      this.syncHud(snapshot);
      this.hud.update(dt);
    } else {
      this.audio.setEngine(0, false, false);
      if (this.state === "menu" && !this.pageHidden) this.view.drawMenu(dt);
    }

    this.raf = requestAnimationFrame(this.loop);
  };

  private flushPickups(): void {
    if (!this.race || !this.network.isHost || this.practiceMode) return;
    for (const pickup of this.race.takePickups()) {
      this.network.sendEvent({
        type: "pickup",
        playerIndex: pickup.playerIndex,
        stageId: pickup.stageId,
      });
    }
  }

  private sendLocalPose(dt: number): void {
    if (!this.race || this.practiceMode) return;
    this.posSendLeft -= dt;
    if (this.posSendLeft > 0) return;
    this.posSendLeft = 1 / CONFIG.race.positionSendHz;
    this.posSeq += 1;
    const local = this.race.local;
    const packet: PositionPacket = {
      playerIndex: this.network.localPlayerIndex,
      seq: this.posSeq,
      t: Date.now(),
      x: local.position.x,
      z: local.position.z,
      heading: local.heading,
      speed: local.speed,
    };
    this.network.sendPosition(packet);
  }

  private handleLocalFinish(): void {
    if (!this.race?.finished) return;
    const timeMs = Math.round(this.race.finishTime * 1000);
    if (this.practiceMode) return;
    if (this.finishOrder.some((row) => row.playerIndex === this.network.localPlayerIndex)) return;
    if (this.network.isHost) {
      this.recordFinish(this.network.localPlayerIndex, timeMs);
    } else {
      this.network.sendEvent({
        type: "finish-claim",
        playerIndex: this.network.localPlayerIndex,
        timeMs,
      });
      this.hud.setHint("Finished · waiting for the host");
    }
  }

  private tryAcceptClaims(): void {
    if (!this.race) return;
    for (const [playerIndex, timeMs] of this.pendingClaims) {
      if (!this.race.remoteHasFinished(playerIndex)) continue;
      this.recordFinish(playerIndex, timeMs);
      this.pendingClaims.delete(playerIndex);
    }
  }

  private recordHostRemoteFinishes(): void {
    if (!this.race) return;
    for (const playerIndex of this.race.takeRemoteFinishes()) {
      const claimed = this.pendingClaims.get(playerIndex);
      this.recordFinish(playerIndex, claimed ?? Math.round(this.race.elapsed * 1000));
      this.pendingClaims.delete(playerIndex);
    }
  }

  private recordFinish(playerIndex: number, timeMs: number): void {
    if (this.finishOrder.some((row) => row.playerIndex === playerIndex)) return;
    this.finishOrder.push({ playerIndex, timeMs });
    this.network.sendEvent({
      type: "finish",
      playerIndex,
      place: this.finishOrder.length,
      timeMs,
    });
  }

  private maybeSendResults(): void {
    if (!this.race || !this.network.isHost || this.practiceMode) return;
    const expected = 1 + this.race.remotes.size;
    if (this.finishOrder.length < expected) return;
    const order = [...this.finishOrder].sort((a, b) => a.timeMs - b.timeMs);
    this.network.sendEvent({ type: "results", order });
    this.showNetworkResults(order);
  }

  private showNetworkResults(order: { playerIndex: number; timeMs: number }[]): void {
    this.state = "results";
    this.race?.stop();
    this.hud.setCountdown(null);
    const localTime =
      order.find((row) => row.playerIndex === this.network.localPlayerIndex)?.timeMs ??
      Math.round((this.race?.finishTime ?? 0) * 1000);
    const standings = order.map((row, index) => ({
      place: index + 1,
      name:
        this.lobbyPlayers.find((player) => player.playerIndex === row.playerIndex)?.name ??
        CONFIG.players[row.playerIndex]?.name ??
        `Player ${row.playerIndex + 1}`,
      timeMs: row.timeMs,
    }));
    this.screens.showResults(localTime / 1000, standings);
    this.playFinishSound();
  }

  private renderLobby(): void {
    const roomCode = this.network.roomCode ?? "";
    this.screens.showLobby({
      roomCode,
      players: this.lobbyPlayers,
      isHost: this.network.isHost,
      canStart: canStartRace(this.lobbyPlayers.length, this.network.isHost),
      mapId: this.selectedMapId,
      status: this.network.isHost
        ? "Share the code or link. Start when at least 2 players are in."
        : "Waiting for the host to start.",
    });
    if (this.network.isHost) {
      this.network.sendEvent({ type: "map", mapId: this.selectedMapId });
    }
    this.hud.hide();
  }

  private selectMap(mapId: string): void {
    if (!isMapId(mapId)) return;
    if (this.state === "lobby" && !this.network.isHost) return;
    if (this.state !== "menu" && this.state !== "lobby") return;
    this.selectedMapId = mapId;
    writeSavedMapId(mapId);
    this.screens.setSelectedMap(mapId);
    if (this.state === "lobby" && this.network.isHost) {
      this.network.sendEvent({ type: "map", mapId });
      this.renderLobby();
    }
  }

  private returnToLobby(): void {
    if (this.practiceMode || !this.network.roomCode) {
      this.returnToMenu();
      return;
    }
    this.race = null;
    this.state = "lobby";
    this.hud.hide();
    if (this.network.isHost) {
      this.network.sendEvent({ type: "lobby", players: this.lobbyPlayers });
    }
    this.renderLobby();
  }

  private returnToMenu(message = ""): void {
    this.network.disconnect();
    this.network = this.networks.offline();
    this.race = null;
    this.state = "menu";
    this.practiceMode = true;
    this.hud.hide();
    this.screens.showMenu();
    this.screens.setSelectedMap(this.selectedMapId);
    this.view.showMenu();
    this.screens.setMenuStatus(message);
    this.audio.setEngine(0, false, false);
  }

  private async swapNetwork(next: NetworkAdapter): Promise<void> {
    this.network.disconnect();
    this.network = next;
  }

  private async copyShareLink(): Promise<void> {
    const code = this.network.roomCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(shareLink(code));
      this.screens.setLobbyStatus("Share link copied.");
    } catch {
      this.screens.setLobbyStatus(shareLink(code));
    }
  }

  private noteRaceFeedback(snapshot: ReturnType<Race["snapshot"]>): void {
    if (this.state !== "racing") return;
    if (snapshot.boostMeter > this.lastBoostMeter + 0.01) {
      this.audio.play("pickup");
      this.hud.flash("pickup");
      this.hud.setHint("Passengers on board · boost ready");
    }
    if (snapshot.slowed && !this.lastSlowed) {
      this.audio.play("pothole");
      this.hud.flash("pothole");
      this.hud.setHint("Pothole · speed down");
    }
    if (snapshot.lap > this.lastLap && !snapshot.finished) {
      this.audio.play("lap");
      this.hud.flash("lap");
      this.hud.setHint(`Lap ${snapshot.lap}/${snapshot.totalLaps}`);
    }
    this.lastBoostMeter = snapshot.boostMeter;
    this.lastSlowed = snapshot.slowed;
    this.lastLap = snapshot.lap;
  }

  private playFinishSound(): void {
    if (this.finishSoundPlayed) return;
    this.finishSoundPlayed = true;
    this.audio.play("finish");
    this.audio.setEngine(0, false, false);
  }

  private syncHud(snapshot: ReturnType<Race["snapshot"]>): void {
    this.hud.setSpeed(snapshot.local.speed);
    this.hud.setLap(snapshot.lap, snapshot.totalLaps);
    this.hud.setTime(snapshot.finished ? snapshot.finishTime : snapshot.elapsed);
    this.hud.setBoost(snapshot.boostMeter, snapshot.local.boosting);
  }

  private onVisibility = (): void => {
    this.pageHidden = document.hidden;
  };

  private onOrientation = (): void => {
    this.stableLayout = null;
    this.resize();
  };

  private onFocusChange = (): void => {
    window.setTimeout(() => this.resize(), 0);
  };

  private keyboardOpen(): boolean {
    const active = document.activeElement;
    return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
  }

  private currentLayout(): { width: number; height: number; portrait: boolean } {
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      portrait: window.matchMedia("(orientation: portrait)").matches,
    };
  }

  private viewportCollapsed(
    current: { width: number; height: number },
    stable: { width: number; height: number },
  ): boolean {
    return current.width === stable.width && current.height < stable.height - 80;
  }

  private resize = (): void => {
    const current = this.currentLayout();
    const stable = this.stableLayout;
    const keepStable =
      !!stable && (this.keyboardOpen() || this.viewportCollapsed(current, stable));
    if (!keepStable) this.stableLayout = current;
    const layout = this.stableLayout ?? current;
    const portrait = layout.portrait;
    const app = this.canvas.parentElement;
    document.documentElement.classList.toggle("force-landscape", portrait);
    if (app) {
      app.style.width = `${portrait ? layout.height : layout.width}px`;
      app.style.height = `${portrait ? layout.width : layout.height}px`;
    }
    const width = this.canvas.clientWidth || (portrait ? layout.height : layout.width);
    const height = this.canvas.clientHeight || (portrait ? layout.width : layout.height);
    document.documentElement.classList.toggle("short-stage", height <= 430);
    this.view.resize(width, height);
  };

  private tryLockLandscape(): void {
    const orientation = screen.orientation;
    if (orientation && "lock" in orientation) {
      void orientation.lock("landscape").catch(() => undefined);
    }
  }
}

const MAP_STORE_KEY = "nganya-map";

function readSavedMapId(): string {
  try {
    const saved = localStorage.getItem(MAP_STORE_KEY);
    if (saved && isMapId(saved)) return saved;
  } catch {
    return CONFIG.track.defaultMapId;
  }
  return CONFIG.track.defaultMapId;
}

function writeSavedMapId(mapId: string): void {
  try {
    localStorage.setItem(MAP_STORE_KEY, mapId);
  } catch {
    // Ignore storage failures on private or locked-down browsers.
  }
}
