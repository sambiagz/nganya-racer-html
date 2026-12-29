import { CONFIG } from "../config";
import type { Track } from "./Track";

export class LapTracker {
  lapsCompleted = 0;
  finished = false;
  private lastDistance = 0;
  private nextCheckpoint = 1;

  reset(track: Track, x: number, z: number): void {
    this.lapsCompleted = 0;
    this.finished = false;
    this.lastDistance = track.closest(x, z).distanceAlong;
    this.nextCheckpoint = 1;
  }

  update(track: Track, x: number, z: number): boolean {
    if (this.finished) return false;
    const distance = track.closest(x, z).distanceAlong;
    const checkpointCount = CONFIG.race.checkpointCount;

    if (this.nextCheckpoint < checkpointCount) {
      const target = (track.length * this.nextCheckpoint) / checkpointCount;
      const passedForward = this.lastDistance < target && distance >= target;
      if (passedForward) {
        this.nextCheckpoint += 1;
      }
    } else {
      const finishWindow = track.length * CONFIG.race.finishWindow;
      const crossedForward =
        this.lastDistance > track.length - finishWindow && distance < finishWindow;
      if (crossedForward) {
        this.lapsCompleted += 1;
        this.nextCheckpoint = 1;
        if (this.lapsCompleted >= CONFIG.LAPS) {
          this.finished = true;
          this.lastDistance = distance;
          return true;
        }
      }
    }

    this.lastDistance = distance;
    return false;
  }
}
