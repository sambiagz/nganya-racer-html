import { CONFIG } from "../config";

export function rejectJoinReason(playerCount: number, raceStarted: boolean): string | null {
  if (raceStarted) return "Race already started";
  if (playerCount >= CONFIG.MAX_PLAYERS) return "Room is full";
  return null;
}

export function canStartRace(playerCount: number, isHost: boolean): boolean {
  return (
    isHost &&
    playerCount >= CONFIG.network.minPlayersToStart &&
    playerCount <= CONFIG.MAX_PLAYERS
  );
}

export function nextFreePlayerIndex(used: Iterable<number>): number | null {
  const taken = new Set(used);
  for (let i = 0; i < CONFIG.MAX_PLAYERS; i += 1) {
    if (!taken.has(i)) return i;
  }
  return null;
}
