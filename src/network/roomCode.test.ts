import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import {
  generateRoomCode,
  hostPeerId,
  isValidRoomCode,
  normalizeRoomCode,
  roomCodeFromLocation,
  roomCodeFromPeerId,
} from "./roomCode";

describe("room codes", () => {
  it("generates a 5-character unambiguous code", () => {
    const code = generateRoomCode();
    expect(code).toHaveLength(CONFIG.ROOM_CODE_LENGTH);
    expect(isValidRoomCode(code)).toBe(true);
    expect(code).not.toMatch(/[IO01]/);
  });

  it("normalizes and validates join input", () => {
    expect(normalizeRoomCode(" ab2c3 ")).toBe("AB2C3");
    expect(isValidRoomCode("AB2C3")).toBe(true);
    expect(isValidRoomCode("AB10O")).toBe(false);
    expect(isValidRoomCode("ABCD")).toBe(false);
  });

  it("builds a host peer id from the room code", () => {
    expect(hostPeerId("k7m2p")).toBe("nganya-K7M2P");
    expect(roomCodeFromPeerId("nganya-K7M2P")).toBe("K7M2P");
    expect(roomCodeFromLocation("?room=k7m2p")).toBe("K7M2P");
  });
});
