import type { PositionPacket, RaceEvent } from "../types";

export interface NetworkAdapter {
  readonly isHost: boolean;
  readonly localPlayerIndex: number;
  readonly roomCode: string | null;
  connect(): Promise<void>;
  disconnect(): void;
  sendPosition(packet: PositionPacket): void;
  sendEvent(event: RaceEvent): void;
  onPosition(handler: (packet: PositionPacket) => void): void;
  onEvent(handler: (event: RaceEvent) => void): void;
  onClosed(handler: (reason: string) => void): void;
}
