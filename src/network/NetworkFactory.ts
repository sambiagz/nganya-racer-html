import type { NetworkAdapter } from "./NetworkAdapter";

export interface NetworkFactory {
  offline(): NetworkAdapter;
  host(): NetworkAdapter;
  guest(roomCode: string): NetworkAdapter;
}
