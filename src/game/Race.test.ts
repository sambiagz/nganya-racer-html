import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { Race } from "./Race";

const idle = { left: false, right: false, brake: false, boost: false };
const hold = { left: false, right: false, brake: true, boost: false };

function placeOnTrack(race: Race, distanceAlong: number): void {
  const sample = race.track.pointAt(distanceAlong);
  race.local.position.x = sample.x;
  race.local.position.z = sample.z;
  race.local.heading = Math.atan2(sample.tx, sample.tz);
  race.local.speed = 0;
}

function completeLap(race: Race): void {
  const marks = [0.3, 0.55, 0.8, 0.95];
  for (const mark of marks) {
    placeOnTrack(race, race.track.length * mark);
    race.update(1 / 30, hold);
  }
  placeOnTrack(race, 4);
  race.update(1 / 30, hold);
}

describe("Race", () => {
  it("does not move until the race starts", () => {
    const race = new Race();
    const startZ = race.local.position.z;
    race.update(0.2, idle);
    expect(race.local.position.z).toBe(startZ);
  });

  it("keeps a driven matatu inside the track walls", () => {
    const race = new Race();
    race.start();
    for (let i = 0; i < 180; i += 1) {
      race.update(1 / 30, { ...idle, left: i > 40 });
    }
    const query = race.track.closest(race.local.position.x, race.local.position.z);
    expect(Math.abs(query.lateral)).toBeLessThanOrEqual(race.track.wallLimit + 0.05);
  });

  it("does not count a lap when the start line is crossed backwards", () => {
    const race = new Race();
    race.start();
    placeOnTrack(race, 3);
    race.update(1 / 30, hold);
    placeOnTrack(race, race.track.length - 3);
    race.update(1 / 30, hold);
    placeOnTrack(race, 3);
    race.update(1 / 30, hold);
    expect(race.lapsCompleted).toBe(0);
  });

  it("counts a lap after halfway and a forward finish-line cross", () => {
    const race = new Race();
    race.start();
    completeLap(race);
    expect(race.lapsCompleted).toBe(1);
    expect(race.finished).toBe(false);
  });

  it("finishes after two laps", () => {
    const race = new Race();
    race.start();
    completeLap(race);
    completeLap(race);
    expect(race.lapsCompleted).toBe(CONFIG.LAPS);
    expect(race.finished).toBe(true);
    expect(race.finishTime).toBeGreaterThan(0);
  });

  it("slows the matatu after a pothole hit", () => {
    const race = new Race();
    race.start();
    const hole = race.potholes[0];
    expect(hole).toBeDefined();
    if (!hole) return;
    race.local.position.x = hole.position.x;
    race.local.position.z = hole.position.z;
    race.local.speed = 24;
    race.update(1 / 30, idle);
    expect(race.local.slowTimer).toBeGreaterThan(0);
  });

  it("fills boost when a passenger stage is collected", () => {
    const race = new Race();
    race.start();
    const stage = race.stages[0];
    expect(stage).toBeDefined();
    if (!stage) return;
    race.local.position.x = stage.position.x;
    race.local.position.z = stage.position.z;
    race.update(1 / 30, hold);
    expect(race.local.boostMeter).toBeCloseTo(CONFIG.passenger.fillAmount);
    expect(stage.available).toBe(false);
  });

  it("lets a guest wait for the host before collecting a stage", () => {
    const race = new Race(1, [0], "guest");
    race.start();
    const stage = race.stages[0];
    expect(stage).toBeDefined();
    if (!stage) return;
    race.local.position.x = stage.position.x;
    race.local.position.z = stage.position.z;
    race.update(1 / 30, hold);
    expect(race.local.boostMeter).toBe(0);
    expect(stage.available).toBe(true);
    race.applyPickup(1, stage.stageIndex);
    expect(race.local.boostMeter).toBeCloseTo(CONFIG.passenger.fillAmount);
    expect(stage.available).toBe(false);
  });

  it("does not refill boost from a stage that is cooling down", () => {
    const race = new Race();
    race.start();
    const stage = race.stages[0];
    expect(stage).toBeDefined();
    if (!stage) return;
    race.local.position.x = stage.position.x;
    race.local.position.z = stage.position.z;
    race.update(1 / 30, hold);
    race.local.boostMeter = 0;
    race.update(1 / 30, hold);
    expect(race.local.boostMeter).toBe(0);
  });
});
