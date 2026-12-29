import { CONFIG } from "../config";
import type { InputState, MatatuSnapshot, Surface } from "../types";
import { clamp, forwardFromHeading } from "../util/math";
import { Entity } from "./Entity";

export class Matatu extends Entity {
  speed: number;
  playerIndex: number;
  boosting: boolean;
  boostMeter: number;
  slowTimer: number;

  constructor(playerIndex: number, x: number, z: number, heading: number) {
    super(`matatu-${playerIndex}`, x, z, heading, CONFIG.matatu.width * 0.55);
    this.speed = 0;
    this.playerIndex = playerIndex;
    this.boosting = false;
    this.boostMeter = 0;
    this.slowTimer = 0;
  }

  update(_dt: number): void {
    // Race drives Matatu through drive() so input and surface stay explicit.
  }

  drive(dt: number, input: InputState, surface: Surface): void {
    const tune = CONFIG.matatu;
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dt);
    }

    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const steerScale = clamp(Math.abs(this.speed) / tune.minSteerSpeed, 0.25, 1);
    this.heading += steer * tune.steerRate * steerScale * dt;

    this.boosting = false;
    let maxSpeed: number = tune.maxSpeed;
    let accel: number = tune.accel;
    if (surface === "offroad") {
      maxSpeed = tune.offroadMaxSpeed;
      accel *= tune.offroadAccelScale;
    }
    if (this.slowTimer > 0) {
      maxSpeed *= CONFIG.pothole.slowFactor;
      accel *= CONFIG.pothole.slowFactor;
    }
    if (input.boost && this.boostMeter > 0 && !input.brake) {
      this.boosting = true;
      this.boostMeter = Math.max(0, this.boostMeter - CONFIG.boost.drainPerSecond * dt);
      maxSpeed += CONFIG.boost.speedBonus;
      accel += CONFIG.boost.accelBonus;
    }

    if (input.brake) {
      this.speed = Math.max(0, this.speed - tune.brakeDecel * dt);
    } else {
      this.speed += accel * dt;
    }

    this.speed -= this.speed * tune.drag * dt;
    this.speed = clamp(this.speed, 0, maxSpeed);

    const forward = forwardFromHeading(this.heading);
    this.position.x += forward.x * this.speed * dt;
    this.position.z += forward.z * this.speed * dt;
  }

  applySlow(seconds: number): void {
    this.slowTimer = Math.max(this.slowTimer, seconds);
  }

  fillBoost(amount: number): void {
    this.boostMeter = clamp(this.boostMeter + amount, 0, CONFIG.boost.maxMeter);
  }

  snapshot(): MatatuSnapshot {
    return {
      x: this.position.x,
      z: this.position.z,
      heading: this.heading,
      speed: this.speed,
      playerIndex: this.playerIndex,
      boosting: this.boosting,
    };
  }
}
