import Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { CONFIG } from "../config";
import type { PositionPacket, RaceEvent } from "../types";
import type { NetworkAdapter } from "./NetworkAdapter";
import { parseRaceEvent } from "./events";
import { createPeerOptions } from "./peerOptions";
import { describePeerError, waitForOpen } from "./peerErrors";
import {
  attachPositionChannel,
  parsePositionPacket,
  sendPositionPacket,
} from "./positionChannel";
import { guestPeerId, hostPeerId, normalizeRoomCode } from "./roomCode";

export class PeerGuestNetwork implements NetworkAdapter {
  readonly isHost = false;
  readonly roomCode: string;
  private assignedIndex = 1;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private pos: RTCDataChannel | null = null;
  private positionHandler: ((packet: PositionPacket) => void) | null = null;
  private eventHandler: ((event: RaceEvent) => void) | null = null;
  private closedHandler: ((reason: string) => void) | null = null;
  private closed = false;
  private welcomed = false;
  private welcomeWait: {
    resolve: () => void;
    reject: (error: Error) => void;
  } | null = null;

  constructor(roomCode: string) {
    this.roomCode = normalizeRoomCode(roomCode);
  }

  get localPlayerIndex(): number {
    return this.assignedIndex;
  }

  async connect(): Promise<void> {
    const peer = new Peer(guestPeerId(), await createPeerOptions());
    this.peer = peer;
    await waitForOpen(
      (resolve, reject) => {
        peer.on("open", () => resolve());
        peer.on("error", (error) => reject(new Error(describePeerError(error))));
      },
      CONFIG.network.connectTimeoutMs,
      "Timed out connecting to the multiplayer service.",
    );

    peer.on("error", (error) => {
      if (this.closed) return;
      this.fail(describePeerError(error));
    });
    peer.on("disconnected", () => {
      if (this.closed) return;
      this.fail("Lost connection to the multiplayer service.");
    });

    const conn = peer.connect(hostPeerId(this.roomCode), {
      reliable: true,
      serialization: "json",
      label: "nganya-events",
    });
    this.conn = conn;
    this.bindConnection(conn);

    await waitForOpen(
      (resolve, reject) => {
        conn.on("open", () => resolve());
        conn.on("error", (error) => reject(new Error(describePeerError(error))));
        conn.on("close", () => {
          if (!this.welcomed) reject(new Error("Could not join that room."));
        });
      },
      CONFIG.network.connectTimeoutMs,
      "Timed out joining the room.",
    );

    conn.send({ type: "hello", name: "Guest" } satisfies RaceEvent);

    await waitForOpen(
      (resolve, reject) => {
        this.welcomeWait = { resolve, reject };
        if (this.welcomed) resolve();
      },
      CONFIG.network.connectTimeoutMs,
      "The host did not accept the join.",
    );
  }

  disconnect(): void {
    if (this.closed) return;
    this.closed = true;
    this.pos?.close();
    this.conn?.close();
    this.peer?.destroy();
    this.peer = null;
  }

  sendPosition(packet: PositionPacket): void {
    sendPositionPacket(this.pos, packet);
  }

  sendEvent(event: RaceEvent): void {
    if (this.conn?.open) this.conn.send(event);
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

  private bindConnection(conn: DataConnection): void {
    conn.on("data", (data) => {
      const event = parseRaceEvent(data);
      if (!event) return;
      if (event.type === "welcome") {
        this.assignedIndex = event.playerIndex;
        this.welcomed = true;
        this.welcomeWait?.resolve();
        this.welcomeWait = null;
      }
      if (event.type === "reject") {
        this.welcomeWait?.reject(new Error(event.reason));
        this.welcomeWait = null;
      }
      this.eventHandler?.(event);
    });
    conn.on("close", () => {
      if (this.closed) return;
      this.fail(this.welcomed ? "The host left the race." : "Could not join that room.");
    });
    conn.on("error", () => {
      if (this.closed) return;
      this.fail("The connection to the host failed.");
    });

    const openChannel = (): void => {
      if (this.pos || !conn.peerConnection) return;
      try {
        const channel = attachPositionChannel(conn.peerConnection);
        this.pos = channel;
        channel.onmessage = (message) => {
          const packet = parsePositionPacket(message.data);
          if (packet) this.positionHandler?.(packet);
        };
      } catch {
        this.fail("Could not open the race data channel.");
      }
    };

    conn.on("open", openChannel);
    if (conn.open) openChannel();
  }

  private fail(reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.welcomeWait?.reject(new Error(reason));
    this.welcomeWait = null;
    this.pos?.close();
    this.conn?.close();
    this.peer?.destroy();
    this.peer = null;
    this.closedHandler?.(reason);
  }
}
