import { OfflineNetwork } from "./OfflineNetwork";
import type { NetworkFactory } from "./NetworkFactory";
import { PeerGuestNetwork } from "./PeerGuestNetwork";
import { PeerHostNetwork } from "./PeerHostNetwork";

export function createNetworkFactory(): NetworkFactory {
  return {
    offline: () => new OfflineNetwork(),
    host: () => new PeerHostNetwork(),
    guest: (roomCode: string) => new PeerGuestNetwork(roomCode),
  };
}
