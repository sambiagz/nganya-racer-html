import { CONFIG } from "../config";

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface PeerNetworkOptions {
  host: string;
  port: number;
  path: string;
  secure: boolean;
  key: string;
  debug: number;
  config: { iceServers: IceServerConfig[] };
}

function staticIceServers(): IceServerConfig[] {
  return CONFIG.network.iceServers.map((server) => {
    const next: IceServerConfig = {
      urls: typeof server.urls === "string" ? server.urls : [...server.urls],
    };
    if ("username" in server) next.username = server.username;
    if ("credential" in server) next.credential = server.credential;
    return next;
  });
}

function parseTurnCredentials(data: unknown): IceServerConfig | null {
  if (!data || typeof data !== "object") return null;
  const payload = data as { uris?: unknown; username?: unknown; password?: unknown };
  if (!Array.isArray(payload.uris) || payload.uris.length === 0) return null;
  if (!payload.uris.every((uri) => typeof uri === "string" && uri.length > 0)) return null;
  if (typeof payload.username !== "string" || typeof payload.password !== "string") return null;
  return {
    urls: payload.uris,
    username: payload.username,
    credential: payload.password,
  };
}

async function fetchTurnCredentials(): Promise<IceServerConfig | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.network.turnFetchTimeoutMs);
  try {
    const response = await fetch(CONFIG.network.turnCredentialsUrl, {
      method: "POST",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseTurnCredentials(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function createPeerOptions(): Promise<PeerNetworkOptions> {
  const iceServers = staticIceServers();
  const relay = await fetchTurnCredentials();
  if (relay) iceServers.push(relay);
  return {
    host: CONFIG.network.peer.host,
    port: CONFIG.network.peer.port,
    path: CONFIG.network.peer.path,
    secure: CONFIG.network.peer.secure,
    key: CONFIG.network.peer.key,
    debug: CONFIG.network.peer.debug,
    config: { iceServers },
  };
}
