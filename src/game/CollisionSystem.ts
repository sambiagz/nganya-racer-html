import { CONFIG } from "../config";
import type { Surface } from "../types";
import type { Entity } from "../entities/Entity";
import type { Matatu } from "../entities/Matatu";
import type { Track } from "./Track";

export class CollisionSystem {
  resolveTrack(matatu: Matatu, track: Track): Surface {
    const query = track.closest(matatu.position.x, matatu.position.z);
    const absLat = Math.abs(query.lateral);
    const surface: Surface = absLat <= track.halfRoad ? "road" : "offroad";

    if (absLat > track.wallLimit) {
      const side = query.lateral >= 0 ? 1 : -1;
      const clamped = track.wallLimit * side;
      matatu.position.x = query.point.x + query.normal.x * clamped;
      matatu.position.z = query.point.z + query.normal.z * clamped;
      matatu.speed = Math.min(matatu.speed, CONFIG.matatu.wallSpeedCap);
    }

    return surface;
  }

  overlaps(a: Entity, b: Entity): boolean {
    const dx = a.position.x - b.position.x;
    const dz = a.position.z - b.position.z;
    const reach = a.radius + b.radius;
    return dx * dx + dz * dz <= reach * reach;
  }
}
