import Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { CONFIG } from "../config";
import type { LobbyPlayer, PositionPacket, RaceEvent } from "../types";
import type { NetworkAdapter } from "./NetworkAdapter";
import { parseRaceEvent } from "./events";
import { nextFreePlayerIndex, rejectJoinReason } from "./lobbyRules";
import { createPeerOptions } from "./peerOptions";
import { describePeerError, peerErrorType, waitForOpen } from "./peerErrors";
import {
  attachPositionChannel,
  parsePositionPacket,
  sendPositionPacket,
} from "./positionChannel";
import { generateRoomCode, hostPeerId } from "./roomCode";

interface GuestSlot {
  peerId: string;
  playerIndex: number;
  name: string;
  conn: DataConnection;
  pos: RTCDataChannel | null;
}

export class PeerHostNetwork implements NetworkAdapter {
  readonly isHost = true;
  readonly localPlayerIndex = 0;
  roomCode: string | null = null;
  private peer: Peer | null = null;
  private readonly guests = new Map<string, GuestSlot>();
  private positionHandler: ((packet: PositionPacket) => void) | null = null;
  private eventHandler: ((event: RaceEvent) => void) | null = null;
  private closedHandler: ((reason: string) => void) | null = null;
  private raceStarted = false;
  private closed = false;

  async connect(): Promise<void> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < CONFIG.network.hostIdRetries; attempt += 1) {
      const code = generateRoomCode();
      try {
        await this.openPeer(hostPeerId(code));
        this.roomCode = code;
        this.listenForGuests();
        return;
      } catch (error) {
        lastError = error;
        this.destroyPeer();
        if (peerErrorType(error) !== "unavailable-id") {
          throw new Error(describePeerError(error));
        }
      }
    }
    throw new Error(describePeerError(lastError) || "Could not create a room.");
  }

  disconnect(): void {
    if (this.closed) return;
    this.closed = true;
    this.broadcast({ type: "host-left" });
    for (const guest of this.guests.values()) {
      guest.pos?.close();
      guest.conn.close();
    }
    this.guests.clear();
    this.destroyPeer();
  }

  sendPosition(packet: PositionPacket): void {
    for (const guest of this.guests.values()) {
      sendPositionPacket(guest.pos, packet);
    }
  }

  sendEvent(event: RaceEvent): void {
    if (event.type === "countdown" || event.type === "start") {
      this.raceStarted = true;
    }
    if (event.type === "lobby" || event.type === "results") {
      this.raceStarted = false;
    }
    this.broadcast(event);
  }

  onPosition(handler: (packet: PositionPacket) => void): void {
    this.positionHandler = handler;
  }

  onEvent(handler: (event: RaceEvent) => void): void {
    this.eventHandler = handler;
  }

  onClosed(handler: (reason: string) => void): void {
    this.closedHandler = handler;
  }

  lobbyPlayers(): LobbyPlayer[] {
    const players: LobbyPlayer[] = [
      { playerIndex: 0, name: CONFIG.players[0]?.name ?? "Host" },
    ];
    for (const guest of this.guests.values()) {
      players.push({ playerIndex: guest.playerIndex, name: guest.name });
    }
    return players.sort((a, b) => a.playerIndex - b.playerIndex);
  }

  private async openPeer(id: string): Promise<void> {
    const peer = new Peer(id, await createPeerOptions());
    this.peer = peer;
    await waitForOpen(
      (resolve, reject) => {
        peer.on("open", () => resolve());
        peer.on("error", (error) => reject(error));
      },
      CONFIG.network.connectTimeoutMs,
      "Timed out creating the room.",
    );
    peer.on("error", (error) => {
      if (this.closed) return;
      this.fail(describePeerError(error));
    });
    peer.on("disconnected", () => {
      if (this.closed) return;
      this.fail("Lost connection to the multiplayer service.");
    });
  }

  private listenForGuests(): void {
    this.peer?.on("connection", (conn) => {
      this.acceptGuest(conn);
    });
  }

  private acceptGuest(conn: DataConnection): void {
    const onOpen = (): void => {
      if (this.guests.has(conn.peer)) return;
      const reject = rejectJoinReason(this.playerCount(), this.raceStarted);
      if (reject) {
        conn.send({ type: "reject", reason: reject } satisfies RaceEvent);
        window.setTimeout(() => conn.close(), 150);
        return;
      }
      const playerIndex = nextFreePlayerIndex(this.usedIndexes());
      if (playerIndex === null) {
        conn.send({ type: "reject", reason: "Room is full" } satisfies RaceEvent);
        window.setTimeout(() => conn.close(), 150);
        return;
      }
      const slot: GuestSlot = {
        peerId: conn.peer,
        playerIndex,
        name: CONFIG.players[playerIndex]?.name ?? `Player ${playerIndex + 1}`,
        conn,
        pos: null,
      };
      this.guests.set(conn.peer, slot);
      this.bindGuest(slot);
    };
    conn.on("open", onOpen);
    if (conn.open) onOpen();
    conn.on("error", () => {
      this.dropGuest(conn.peer);
    });
    conn.on("close", () => {
      this.dropGuest(conn.peer);
    });
  }

  private bindGuest(slot: GuestSlot): void {
    slot.conn.on("data", (data) => {
      const event = parseRaceEvent(data);
      if (!event) return;
      if (event.type === "hello") {
        slot.name = CONFIG.players[slot.playerIndex]?.name ?? slot.name;
        slot.conn.send({
          type: "welcome",
          playerIndex: slot.playerIndex,
          roomCode: this.roomCode ?? "",
          players: this.lobbyPlayers(),
        } satisfies RaceEvent);
        this.broadcastLobby();
        this.eventHandler?.({ type: "lobby", players: this.lobbyPlayers() });
        return;
      }
      if (event.type === "finish-claim") {
        this.eventHandler?.({
          type: "finish-claim",
          playerIndex: slot.playerIndex,
          timeMs: event.timeMs,
        });
      }
    });

    if (!slot.conn.peerConnection) {
      this.fail("Could not open the race data channel.");
      return;
    }
    try {
      const channel = attachPositionChannel(slot.conn.peerConnection);
      slot.pos = channel;
      channel.onmessage = (message) => {
        const packet = parsePositionPacket(message.data);
        if (!packet) return;
        const relayed: PositionPacket = { ...packet, playerIndex: slot.playerIndex };
        this.positionHandler?.(relayed);
        for (const other of this.guests.values()) {
          if (other.peerId === slot.peerId) continue;
          sendPositionPacket(other.pos, relayed);
        }
      };
    } catch {
      this.fail("Could not open the race data channel.");
    }
  }

  private dropGuest(peerId: string): void {
    const slot = this.guests.get(peerId);
    if (!slot) return;
    this.guests.delete(peerId);
    slot.pos?.close();
    this.eventHandler?.({ type: "guest-left", playerIndex: slot.playerIndex });
    if (!this.raceStarted) {
      this.broadcastLobby();
      this.eventHandler?.({ type: "lobby", players: this.lobbyPlayers() });
    } else {
      this.broadcast({ type: "guest-left", playerIndex: slot.playerIndex });
    }
  }

  private broadcastLobby(): void {
    this.broadcast({ type: "lobby", players: this.lobbyPlayers() });
  }

  private broadcast(event: RaceEvent): void {
    for (const guest of this.guests.values()) {
      if (guest.conn.open) guest.conn.send(event);
    }
  }

  private playerCount(): number {
    return 1 + this.guests.size;
  }

  private usedIndexes(): number[] {
    return [0, ...[...this.guests.values()].map((guest) => guest.playerIndex)];
  }

  private fail(reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.destroyPeer();
    this.closedHandler?.(reason);
  }

  private destroyPeer(): void {
    this.peer?.destroy();
    this.peer = null;
  }
}
