import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { canStartRace, nextFreePlayerIndex, rejectJoinReason } from "./lobbyRules";

describe("lobby rules", () => {
  it("rejects a fifth player and joins after the race starts", () => {
    expect(rejectJoinReason(CONFIG.MAX_PLAYERS, false)).toBe("Room is full");
    expect(rejectJoinReason(2, true)).toBe("Race already started");
    expect(rejectJoinReason(3, false)).toBeNull();
  });

  it("lets the host start with 2 to 4 players", () => {
    expect(canStartRace(1, true)).toBe(false);
    expect(canStartRace(2, true)).toBe(true);
    expect(canStartRace(4, true)).toBe(true);
    expect(canStartRace(2, false)).toBe(false);
  });

  it("assigns the next free player index", () => {
    expect(nextFreePlayerIndex([0, 1])).toBe(2);
    expect(nextFreePlayerIndex([0, 1, 2, 3])).toBeNull();
  });
});
