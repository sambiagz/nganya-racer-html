import { CONFIG } from "../config";
import type { InputState, PositionPacket, RaceSnapshot } from "../types";
import { Matatu } from "../entities/Matatu";
import { PassengerStage } from "../entities/PassengerStage";
import { Pothole } from "../entities/Pothole";
import { RemoteMatatu } from "../entities/RemoteMatatu";
import { CollisionSystem } from "./CollisionSystem";
import { LapTracker } from "./LapTracker";
import { Track } from "./Track";

export type RaceAuthority = "local" | "host" | "guest";

export interface PickupEvent {
  playerIndex: number;
  stageId: number;
}

export class Race {
  readonly track: Track;
  readonly local: Matatu;
  readonly collision: CollisionSystem;
  readonly potholes: Pothole[];
  readonly stages: PassengerStage[];
  readonly remotes: Map<number, RemoteMatatu>;
  readonly authority: RaceAuthority;
  elapsed: number;
  running: boolean;
  finished: boolean;
  finishTime: number;
  lapsCompleted: number;
  private readonly localLaps: LapTracker;
  private readonly remoteLaps: Map<number, LapTracker>;
  private readonly potholeReadyAt: number[];
  private readonly pendingPickups: PickupEvent[];
  private readonly remoteFinished: Set<number>;
  private readonly reportedRemoteFinishes: Set<number>;

  constructor(
    playerIndex = 0,
    remoteIndexes: number[] = [],
    authority: RaceAuthority = "local",
    mapId: string = CONFIG.track.defaultMapId,
  ) {
    this.track = new Track(mapId);
    this.authority = authority;
    const spawn =
      authority === "local" ? this.track.spawnPose() : this.track.spawnPoseFor(playerIndex);
    this.local = new Matatu(playerIndex, spawn.x, spawn.z, spawn.heading);
    this.collision = new CollisionSystem();
    this.potholes = this.track.potholes.map(
      (item) => new Pothole(item.id, item.x, item.z),
    );
    this.stages = this.track.stages.map(
      (item) => new PassengerStage(item.index, item.x, item.z, item.heading),
    );
    this.remotes = new Map();
    this.remoteLaps = new Map();
    for (const index of remoteIndexes) {
      const remoteSpawn = this.track.spawnPoseFor(index);
      this.remotes.set(index, new RemoteMatatu(index, remoteSpawn.x, remoteSpawn.z, remoteSpawn.heading));
      this.remoteLaps.set(index, new LapTracker());
    }
    this.elapsed = 0;
    this.running = false;
    this.finished = false;
    this.finishTime = 0;
    this.lapsCompleted = 0;
    this.localLaps = new LapTracker();
    this.potholeReadyAt = this.potholes.map(() => 0);
    this.pendingPickups = [];
    this.remoteFinished = new Set();
    this.reportedRemoteFinishes = new Set();
  }

  start(): void {
    this.running = true;
    this.finished = false;
    this.elapsed = 0;
    this.finishTime = 0;
    this.lapsCompleted = 0;
    this.localLaps.reset(this.track, this.local.position.x, this.local.position.z);
    for (const [index, remote] of this.remotes) {
      this.remoteLaps.get(index)?.reset(this.track, remote.position.x, remote.position.z);
    }
    this.remoteFinished.clear();
    this.reportedRemoteFinishes.clear();
  }

  stop(): void {
    this.running = false;
  }

  update(dt: number, input: InputState): void {
    if (!this.running) return;
    this.elapsed += dt;

    for (const stage of this.stages) {
      stage.update(dt);
    }
    for (const remote of this.remotes.values()) {
      remote.update(dt);
    }

    if (!this.finished) {
      const surface = this.collision.resolveTrack(this.local, this.track);
      this.local.drive(dt, input, surface);
      this.collision.resolveTrack(this.local, this.track);
      this.resolvePotholes();
      this.resolveStages();
      this.updateLocalLaps();
    }

    if (this.authority === "host") {
      this.resolveRemoteStages();
      this.updateRemoteLaps();
    }
  }

  applyRemotePose(packet: PositionPacket, now: number): void {
    const remote = this.remotes.get(packet.playerIndex);
    remote?.pushPose(packet, now);
  }

  applyPickup(playerIndex: number, stageId: number): void {
    const stage = this.stages.find((item) => item.stageIndex === stageId);
    if (!stage) return;
    if (stage.available) stage.collect();
    if (playerIndex === this.local.playerIndex) {
      this.local.fillBoost(CONFIG.passenger.fillAmount);
    }
  }

  removeRemote(playerIndex: number): void {
    this.remotes.delete(playerIndex);
    this.remoteLaps.delete(playerIndex);
    this.remoteFinished.delete(playerIndex);
  }

  takePickups(): PickupEvent[] {
    const pickups = this.pendingPickups.splice(0, this.pendingPickups.length);
    return pickups;
  }

  markRemoteFinished(playerIndex: number): void {
    if (this.remotes.has(playerIndex)) {
      this.remoteFinished.add(playerIndex);
    }
  }

  remoteHasFinished(playerIndex: number): boolean {
    return this.remoteFinished.has(playerIndex);
  }

  takeRemoteFinishes(): number[] {
    const finished: number[] = [];
    for (const index of this.remoteFinished) {
      if (this.reportedRemoteFinishes.has(index)) continue;
      this.reportedRemoteFinishes.add(index);
      finished.push(index);
    }
    return finished;
  }

  allRacersFinished(): boolean {
    if (!this.finished) return false;
    for (const index of this.remotes.keys()) {
      if (!this.remoteFinished.has(index)) return false;
    }
    return true;
  }

  snapshot(): RaceSnapshot {
    return {
      local: this.local.snapshot(),
      remotes: [...this.remotes.values()].map((remote) => remote.snapshot()),
      lap: Math.min(this.lapsCompleted + 1, CONFIG.LAPS),
      totalLaps: CONFIG.LAPS,
      boostMeter: this.local.boostMeter,
      elapsed: this.elapsed,
      finished: this.finished,
      finishTime: this.finishTime,
      slowed: this.local.slowTimer > 0,
      stageAvailable: this.stages.map((stage) => stage.available),
      introProgress: null,
    };
  }

  private resolvePotholes(): void {
    for (let i = 0; i < this.potholes.length; i += 1) {
      const pothole = this.potholes[i];
      if (!pothole) continue;
      const readyAt = this.potholeReadyAt[i] ?? 0;
      if (this.elapsed < readyAt) continue;
      if (!this.collision.overlaps(this.local, pothole)) continue;
      this.local.applySlow(CONFIG.pothole.slowSeconds);
      this.potholeReadyAt[i] = this.elapsed + CONFIG.race.potholeRearmSeconds;
    }
  }

  private resolveStages(): void {
    if (this.authority === "guest") return;
    for (const stage of this.stages) {
      if (!stage.available) continue;
      if (!this.collision.overlaps(this.local, stage)) continue;
      stage.collect();
      this.local.fillBoost(CONFIG.passenger.fillAmount);
      if (this.authority === "host") {
        this.pendingPickups.push({
          playerIndex: this.local.playerIndex,
          stageId: stage.stageIndex,
        });
      }
    }
  }

  private resolveRemoteStages(): void {
    for (const remote of this.remotes.values()) {
      for (const stage of this.stages) {
        if (!stage.available) continue;
        if (!this.collision.overlaps(remote, stage)) continue;
        stage.collect();
        this.pendingPickups.push({
          playerIndex: remote.playerIndex,
          stageId: stage.stageIndex,
        });
      }
    }
  }

  private updateLocalLaps(): void {
    const justFinished = this.localLaps.update(
      this.track,
      this.local.position.x,
      this.local.position.z,
    );
    this.lapsCompleted = this.localLaps.lapsCompleted;
    if (justFinished) {
      this.finished = true;
      this.finishTime = this.elapsed;
      if (this.authority === "local") {
        this.running = false;
      }
    }
  }

  private updateRemoteLaps(): void {
    for (const [index, remote] of this.remotes) {
      if (this.remoteFinished.has(index)) continue;
      const tracker = this.remoteLaps.get(index);
      if (!tracker) continue;
      if (tracker.update(this.track, remote.position.x, remote.position.z)) {
        this.remoteFinished.add(index);
      }
    }
  }
}
