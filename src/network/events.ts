import type { LobbyPlayer, RaceEvent } from "../types";

export function parseRaceEvent(data: unknown): RaceEvent | null {
  if (!data || typeof data !== "object") return null;
  const event = data as { type?: unknown };
  if (typeof event.type !== "string") return null;

  switch (event.type) {
    case "hello": {
      const hello = data as { name?: unknown };
      return typeof hello.name === "string" ? { type: "hello", name: hello.name } : null;
    }
    case "welcome": {
      const welcome = data as { playerIndex?: unknown; roomCode?: unknown; players?: unknown };
      if (
        typeof welcome.playerIndex !== "number" ||
        typeof welcome.roomCode !== "string" ||
        !isLobbyPlayers(welcome.players)
      ) {
        return null;
      }
      return {
        type: "welcome",
        playerIndex: welcome.playerIndex,
        roomCode: welcome.roomCode,
        players: welcome.players,
      };
    }
    case "lobby": {
      const lobby = data as { players?: unknown };
      return isLobbyPlayers(lobby.players) ? { type: "lobby", players: lobby.players } : null;
    }
    case "reject":
    case "status": {
      const message = data as { reason?: unknown; message?: unknown };
      if (event.type === "reject" && typeof message.reason === "string") {
        return { type: "reject", reason: message.reason };
      }
      if (event.type === "status" && typeof message.message === "string") {
        return { type: "status", message: message.message };
      }
      return null;
    }
    case "countdown": {
      const countdown = data as { seconds?: unknown; mapId?: unknown };
      return typeof countdown.seconds === "number" && typeof countdown.mapId === "string"
        ? { type: "countdown", seconds: countdown.seconds, mapId: countdown.mapId }
        : null;
    }
    case "map": {
      const selected = data as { mapId?: unknown };
      return typeof selected.mapId === "string" ? { type: "map", mapId: selected.mapId } : null;
    }
    case "start": {
      const start = data as { startAt?: unknown };
      return typeof start.startAt === "number" ? { type: "start", startAt: start.startAt } : null;
    }
    case "pickup": {
      const pickup = data as { playerIndex?: unknown; stageId?: unknown };
      if (typeof pickup.playerIndex !== "number" || typeof pickup.stageId !== "number") return null;
      return { type: "pickup", playerIndex: pickup.playerIndex, stageId: pickup.stageId };
    }
    case "finish-claim": {
      const claim = data as { playerIndex?: unknown; timeMs?: unknown };
      if (typeof claim.playerIndex !== "number" || typeof claim.timeMs !== "number") return null;
      return { type: "finish-claim", playerIndex: claim.playerIndex, timeMs: claim.timeMs };
    }
    case "finish": {
      const finish = data as { playerIndex?: unknown; place?: unknown; timeMs?: unknown };
      if (
        typeof finish.playerIndex !== "number" ||
        typeof finish.place !== "number" ||
        typeof finish.timeMs !== "number"
      ) {
        return null;
      }
      return {
        type: "finish",
        playerIndex: finish.playerIndex,
        place: finish.place,
        timeMs: finish.timeMs,
      };
    }
    case "results": {
      const results = data as { order?: unknown };
      if (!Array.isArray(results.order)) return null;
      const order: { playerIndex: number; timeMs: number }[] = [];
      for (const row of results.order) {
        if (!row || typeof row !== "object") return null;
        const item = row as { playerIndex?: unknown; timeMs?: unknown };
        if (typeof item.playerIndex !== "number" || typeof item.timeMs !== "number") return null;
        order.push({ playerIndex: item.playerIndex, timeMs: item.timeMs });
      }
      return { type: "results", order };
    }
    case "host-left":
      return { type: "host-left" };
    case "guest-left": {
      const left = data as { playerIndex?: unknown };
      return typeof left.playerIndex === "number"
        ? { type: "guest-left", playerIndex: left.playerIndex }
        : null;
    }
    default:
      return null;
  }
}

function isLobbyPlayers(value: unknown): value is LobbyPlayer[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    if (!item || typeof item !== "object") return false;
    const player = item as { playerIndex?: unknown; name?: unknown };
    return typeof player.playerIndex === "number" && typeof player.name === "string";
  });
}
