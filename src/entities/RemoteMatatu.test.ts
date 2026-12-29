import { describe, expect, it } from "vitest";
import { RemoteMatatu } from "./RemoteMatatu";

describe("RemoteMatatu", () => {
  it("drops packets with an older or equal sequence number", () => {
    const remote = new RemoteMatatu(1, 0, 0, 0);
    remote.pushPose(
      { playerIndex: 1, seq: 2, t: 1, x: 4, z: 0, heading: 0, speed: 10 },
      1000,
    );
    remote.pushPose(
      { playerIndex: 1, seq: 2, t: 2, x: 9, z: 0, heading: 0, speed: 10 },
      1100,
    );
    remote.pushPose(
      { playerIndex: 1, seq: 1, t: 3, x: 12, z: 0, heading: 0, speed: 10 },
      1200,
    );
    remote.update(0.016);
    expect(remote.position.x).toBeLessThan(9);
  });
});
