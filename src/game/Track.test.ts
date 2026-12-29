import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { Track } from "./Track";

describe("Track", () => {
  for (const map of CONFIG.maps) {
    describe(map.name, () => {
      const track = new Track(map.id);

      it("builds a closed looping circuit", () => {
        expect(track.samples.length).toBeGreaterThan(40);
        expect(track.length).toBeGreaterThan(280);
        const start = track.samples[0];
        const end = track.samples[track.samples.length - 1];
        expect(start).toBeDefined();
        expect(end).toBeDefined();
        if (!start || !end) return;
        const gap = Math.hypot(start.x - end.x, start.z - end.z);
        expect(gap).toBeLessThan(track.roadWidth);
      });

      it("spawns the matatu on the road", () => {
        const spawn = track.spawnPose();
        expect(track.isOnRoad(spawn.x, spawn.z)).toBe(true);
        const query = track.closest(spawn.x, spawn.z);
        expect(Math.abs(query.lateral)).toBeLessThan(0.2);
      });

      it("spawns multiplayer matatus side by side on the road", () => {
        const poses = [0, 1, 2, 3].map((index) => track.spawnPoseFor(index));
        for (const pose of poses) {
          expect(track.isOnRoad(pose.x, pose.z)).toBe(true);
        }
        const first = poses[0];
        const last = poses[3];
        expect(first).toBeDefined();
        expect(last).toBeDefined();
        if (!first || !last) return;
        expect(Math.hypot(first.x - last.x, first.z - last.z)).toBeGreaterThan(6);
      });

      it("places potholes on the road and stages beside it", () => {
        expect(track.potholes.length).toBeGreaterThan(0);
        expect(track.stages.length).toBeGreaterThan(0);
        for (const pothole of track.potholes) {
          expect(track.isOnRoad(pothole.x, pothole.z)).toBe(true);
        }
      });

      it("reports off-road when far from the centre line", () => {
        const spawn = track.spawnPose();
        const query = track.closest(spawn.x, spawn.z);
        const farX = spawn.x + query.normal.x * (track.wallLimit + 8);
        const farZ = spawn.z + query.normal.z * (track.wallLimit + 8);
        expect(track.isOnRoad(farX, farZ)).toBe(false);
      });
    });
  }
});
