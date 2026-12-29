import { CONFIG, mapById } from "../config";
import type { LobbyPlayer } from "../types";
import { formatRaceTime, setMuteButton } from "./HUD";

export class Screens {
  private readonly menu: HTMLElement;
  private readonly lobby: HTMLElement;
  private readonly touch: HTMLElement;
  private readonly results: HTMLElement;
  private readonly resultsTime: HTMLElement;
  private readonly resultsList: HTMLElement;
  private readonly menuStatus: HTMLElement;
  private readonly lobbyStatus: HTMLElement;
  private readonly roomCodeEl: HTMLElement;
  private readonly playerList: HTMLElement;
  private readonly joinInput: HTMLInputElement;
  private readonly startButton: HTMLButtonElement;
  private readonly waitLabel: HTMLElement;
  private practiceHandler: (() => void) | null = null;
  private hostHandler: (() => void) | null = null;
  private joinHandler: ((code: string) => void) | null = null;
  private startHandler: (() => void) | null = null;
  private leaveHandler: (() => void) | null = null;
  private copyHandler: (() => void) | null = null;
  private againHandler: (() => void) | null = null;
  private muteHandler: (() => void) | null = null;
  private mapHandler: ((mapId: string) => void) | null = null;
  private readonly muteButton: HTMLButtonElement;
  private readonly mapName: HTMLElement;
  private readonly lobbyMap: HTMLElement;
  private readonly lobbyMapPicker: HTMLElement;
  private readonly mapButtons: HTMLButtonElement[];

  constructor(options: {
    menu: HTMLElement;
    lobby: HTMLElement;
    touch: HTMLElement;
    results: HTMLElement;
    resultsTime: HTMLElement;
    resultsList: HTMLElement;
    menuStatus: HTMLElement;
    lobbyStatus: HTMLElement;
    roomCodeEl: HTMLElement;
    playerList: HTMLElement;
    joinInput: HTMLInputElement;
    practiceButton: HTMLButtonElement;
    hostButton: HTMLButtonElement;
    joinButton: HTMLButtonElement;
    startButton: HTMLButtonElement;
    leaveButton: HTMLButtonElement;
    copyButton: HTMLButtonElement;
    againButton: HTMLButtonElement;
    waitLabel: HTMLElement;
    muteButton: HTMLButtonElement;
    mapName: HTMLElement;
    lobbyMap: HTMLElement;
    lobbyMapPicker: HTMLElement;
    mapButtons: HTMLButtonElement[];
  }) {
    this.menu = options.menu;
    this.lobby = options.lobby;
    this.touch = options.touch;
    this.results = options.results;
    this.resultsTime = options.resultsTime;
    this.resultsList = options.resultsList;
    this.menuStatus = options.menuStatus;
    this.lobbyStatus = options.lobbyStatus;
    this.roomCodeEl = options.roomCodeEl;
    this.playerList = options.playerList;
    this.joinInput = options.joinInput;
    this.startButton = options.startButton;
    this.waitLabel = options.waitLabel;
    this.muteButton = options.muteButton;
    this.mapName = options.mapName;
    this.lobbyMap = options.lobbyMap;
    this.lobbyMapPicker = options.lobbyMapPicker;
    this.mapButtons = options.mapButtons;

    options.practiceButton.addEventListener("click", () => this.practiceHandler?.());
    options.hostButton.addEventListener("click", () => this.hostHandler?.());
    options.joinButton.addEventListener("click", () => {
      this.joinHandler?.(this.joinInput.value);
    });
    this.joinInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") this.joinHandler?.(this.joinInput.value);
    });
    options.startButton.addEventListener("click", () => this.startHandler?.());
    options.leaveButton.addEventListener("click", () => this.leaveHandler?.());
    options.copyButton.addEventListener("click", () => this.copyHandler?.());
    options.againButton.addEventListener("click", () => this.againHandler?.());
    this.muteButton.addEventListener("click", () => this.muteHandler?.());
    for (const button of this.mapButtons) {
      button.addEventListener("click", () => {
        const mapId = button.dataset.map;
        if (mapId) this.mapHandler?.(mapId);
      });
    }
  }

  onMute(handler: () => void): void {
    this.muteHandler = handler;
  }

  onMap(handler: (mapId: string) => void): void {
    this.mapHandler = handler;
  }

  setSelectedMap(mapId: string): void {
    const map = mapById(mapId);
    this.mapName.textContent = map.name;
    this.lobbyMap.textContent = `${map.name} · ${map.blurb}`;
    for (const button of this.mapButtons) {
      button.classList.toggle("is-selected", button.dataset.map === map.id);
    }
  }

  setMuted(muted: boolean): void {
    setMuteButton(this.muteButton, muted);
  }

  onPractice(handler: () => void): void {
    this.practiceHandler = handler;
  }

  onHost(handler: () => void): void {
    this.hostHandler = handler;
  }

  onJoin(handler: (code: string) => void): void {
    this.joinHandler = handler;
  }

  onStart(handler: () => void): void {
    this.startHandler = handler;
  }

  onLeave(handler: () => void): void {
    this.leaveHandler = handler;
  }

  onCopy(handler: () => void): void {
    this.copyHandler = handler;
  }

  onAgain(handler: () => void): void {
    this.againHandler = handler;
  }

  setJoinCode(code: string): void {
    this.joinInput.value = code;
  }

  setMenuStatus(message: string): void {
    this.menuStatus.textContent = message;
  }

  setLobbyStatus(message: string): void {
    this.lobbyStatus.textContent = message;
  }

  showMenu(): void {
    this.menu.classList.remove("hidden");
    this.lobby.classList.add("hidden");
    this.touch.classList.add("hidden");
    this.results.classList.add("hidden");
  }

  showLobby(options: {
    roomCode: string;
    players: LobbyPlayer[];
    isHost: boolean;
    canStart: boolean;
    mapId: string;
    status?: string;
  }): void {
    this.setSelectedMap(options.mapId);
    this.lobbyMapPicker.classList.toggle("hidden", !options.isHost);
    this.roomCodeEl.textContent = options.roomCode;
    this.playerList.replaceChildren();
    for (let i = 0; i < CONFIG.MAX_PLAYERS; i += 1) {
      const player = options.players.find((item) => item.playerIndex === i);
      const palette = CONFIG.players[i];
      const row = document.createElement("li");
      row.className = "lobby-row";
      const name = document.createElement("span");
      name.className = "font-bold";
      name.style.color = palette?.cssNeon ?? "#fde68a";
      name.textContent = player ? player.name : "Open slot";
      const tag = document.createElement("span");
      tag.className = "lobby-tag";
      tag.textContent = player ? (i === 0 ? "Host" : "Ready") : "Waiting";
      row.append(name, tag);
      this.playerList.append(row);
    }
    this.startButton.classList.toggle("hidden", !options.isHost);
    this.startButton.disabled = !options.canStart;
    this.waitLabel.classList.add("hidden");
    this.lobbyStatus.textContent = options.status ?? "";
    this.menu.classList.add("hidden");
    this.lobby.classList.remove("hidden");
    this.touch.classList.add("hidden");
    this.results.classList.add("hidden");
  }

  showRace(): void {
    this.menu.classList.add("hidden");
    this.lobby.classList.add("hidden");
    this.touch.classList.remove("hidden");
    this.results.classList.add("hidden");
  }

  showResults(
    timeSeconds: number,
    standings: { name: string; timeMs: number; place: number }[] = [],
  ): void {
    this.resultsTime.textContent = formatRaceTime(timeSeconds);
    this.resultsList.replaceChildren();
    for (const row of standings) {
      const item = document.createElement("li");
      item.className = "results-row";
      item.textContent = `${row.place}. ${row.name}  ${formatRaceTime(row.timeMs / 1000)}`;
      this.resultsList.append(item);
    }
    this.results.classList.remove("hidden");
    this.touch.classList.add("hidden");
    this.lobby.classList.add("hidden");
  }
}
