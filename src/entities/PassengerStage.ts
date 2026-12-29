import { CONFIG } from "../config";
import { Entity } from "./Entity";

export class PassengerStage extends Entity {
  readonly stageIndex: number;
  cooldown: number;

  constructor(stageIndex: number, x: number, z: number, heading: number) {
    super(`stage-${stageIndex}`, x, z, heading, CONFIG.passenger.radius);
    this.stageIndex = stageIndex;
    this.cooldown = 0;
  }

  update(dt: number): void {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }
  }

  get available(): boolean {
    return this.cooldown <= 0;
  }

  collect(): void {
    this.cooldown = CONFIG.passenger.cooldownSeconds;
  }
}
