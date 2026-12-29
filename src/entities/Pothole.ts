import { CONFIG } from "../config";
import { Entity } from "./Entity";

export class Pothole extends Entity {
  constructor(id: string, x: number, z: number) {
    super(id, x, z, 0, CONFIG.pothole.radius);
  }

  update(_dt: number): void {
    // Static hazard.
  }
}
