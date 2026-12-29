import type { Vec3 } from "../types";

export abstract class Entity {
  readonly id: string;
  position: Vec3;
  heading: number;
  radius: number;

  constructor(id: string, x: number, z: number, heading: number, radius: number) {
    this.id = id;
    this.position = { x, y: 0, z };
    this.heading = heading;
    this.radius = radius;
  }

  abstract update(dt: number): void;
}
