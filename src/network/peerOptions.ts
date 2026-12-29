import { CONFIG } from "../config";

export function createPeerOptions(): {
  host: string;
  port: number;
  path: string;
  secure: boolean;
  key: string;
  debug: number;
  config: { iceServers: Array<{ urls: string }> };
} {
  return {
    host: CONFIG.network.peer.host,
    port: CONFIG.network.peer.port,
    path: CONFIG.network.peer.path,
    secure: CONFIG.network.peer.secure,
    key: CONFIG.network.peer.key,
    debug: CONFIG.network.peer.debug,
    config: {
      iceServers: CONFIG.network.iceServers.map((server) => ({ urls: server.urls })),
    },
  };
}
