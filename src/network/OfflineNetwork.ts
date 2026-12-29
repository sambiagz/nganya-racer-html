import type { PositionPacket, RaceEvent } from "../types";
import type { NetworkAdapter } from "./NetworkAdapter";

export class OfflineNetwork implements NetworkAdapter {
  readonly isHost = true;
  readonly localPlayerIndex = 0;
  readonly roomCode = null;

  async connect(): Promise<void> {
    return;
  }

  disconnect(): void {
    return;
  }

  sendPosition(_packet: PositionPacket): void {
    return;
  }

  sendEvent(_event: RaceEvent): void {
    return;
  }

  onPosition(_handler: (packet: PositionPacket) => void): void {
    return;
  }

  onEvent(_handler: (event: RaceEvent) => void): void {
    return;
  }

  onClosed(_handler: (reason: string) => void): void {
    return;
  }
}
