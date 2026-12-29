import { CONFIG } from "../config";
import type { MatatuSnapshot, PositionPacket } from "../types";
import { lerp, lerpAngle } from "../util/math";
import { Entity } from "./Entity";

interface BufferedPose extends PositionPacket {
  receivedAt: number;
}

export class RemoteMatatu extends Entity {
  playerIndex: number;
  speed: number;
  private readonly buffer: BufferedPose[] = [];

  constructor(playerIndex: number, x: number, z: number, heading: number) {
    super(`remote-${playerIndex}`, x, z, heading, CONFIG.matatu.width * 0.55);
    this.playerIndex = playerIndex;
    this.speed = 0;
  }

  pushPose(packet: PositionPacket, now: number): void {
    const last = this.buffer[this.buffer.length - 1];
    if (last && packet.seq <= last.seq) {
      return;
    }
    this.buffer.push({ ...packet, receivedAt: now });
    const cutoff = now - CONFIG.race.staleMessageMs;
    while (this.buffer.length > 2 && (this.buffer[0]?.receivedAt ?? now) < cutoff) {
      this.buffer.shift();
    }
  }

  update(dt: number): void {
    void dt;
    const now = performance.now();
    const renderTime = now - CONFIG.race.interpolationDelayMs;
    if (this.buffer.length === 0) return;

    let older = this.buffer[0];
    let newer = this.buffer[this.buffer.length - 1];
    if (!older || !newer) return;

    for (let i = 0; i < this.buffer.length - 1; i += 1) {
      const a = this.buffer[i];
      const b = this.buffer[i + 1];
      if (!a || !b) continue;
      if (a.receivedAt <= renderTime && b.receivedAt >= renderTime) {
        older = a;
        newer = b;
        break;
      }
    }

    const span = Math.max(1, newer.receivedAt - older.receivedAt);
    const t = clamp01((renderTime - older.receivedAt) / span);
    this.position.x = lerp(older.x, newer.x, t);
    this.position.z = lerp(older.z, newer.z, t);
    this.heading = lerpAngle(older.heading, newer.heading, t);
    this.speed = lerp(older.speed, newer.speed, t);
  }

  snapshot(): MatatuSnapshot {
    return {
      x: this.position.x,
      z: this.position.z,
      heading: this.heading,
      speed: this.speed,
      playerIndex: this.playerIndex,
      boosting: false,
    };
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
