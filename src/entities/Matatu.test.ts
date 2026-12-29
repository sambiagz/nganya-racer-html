import { describe, expect, it } from "vitest";
import { Matatu } from "./Matatu";

const idle = { left: false, right: false, brake: false, boost: false };

describe("Matatu", () => {
  it("auto-accelerates from rest", () => {
    const matatu = new Matatu(0, 0, 0, 0);
    matatu.drive(0.5, idle, "road");
    expect(matatu.speed).toBeGreaterThan(4);
    expect(matatu.position.z).toBeGreaterThan(0);
  });

  it("brakes instead of speeding up", () => {
    const matatu = new Matatu(0, 0, 0, 0);
    matatu.speed = 20;
    matatu.drive(0.3, { ...idle, brake: true }, "road");
    expect(matatu.speed).toBeLessThan(20);
  });

  it("steers left when the left input is held", () => {
    const matatu = new Matatu(0, 0, 0, 0);
    matatu.speed = 16;
    matatu.drive(0.25, { ...idle, left: true }, "road");
    expect(matatu.heading).toBeGreaterThan(0);
  });

  it("steers right when the right input is held", () => {
    const matatu = new Matatu(0, 0, 0, 0);
    matatu.speed = 16;
    matatu.drive(0.25, { ...idle, right: true }, "road");
    expect(matatu.heading).toBeLessThan(0);
  });

  it("boosts above normal top speed when the meter has charge", () => {
    const plain = new Matatu(0, 0, 0, 0);
    const boosted = new Matatu(0, 0, 0, 0);
    boosted.boostMeter = 1;
    for (let i = 0; i < 50; i += 1) {
      plain.drive(0.05, idle, "road");
      boosted.drive(0.05, { ...idle, boost: true }, "road");
    }
    expect(boosted.speed).toBeGreaterThan(plain.speed);
    expect(boosted.boostMeter).toBeLessThan(1);
  });

  it("caps speed on the dirt shoulder", () => {
    const road = new Matatu(0, 0, 0, 0);
    const dirt = new Matatu(0, 0, 0, 0);
    for (let i = 0; i < 40; i += 1) {
      road.drive(0.05, idle, "road");
      dirt.drive(0.05, idle, "offroad");
    }
    expect(dirt.speed).toBeLessThan(road.speed);
  });
});
