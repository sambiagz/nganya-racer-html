import { CONFIG } from "../config";
import type { PositionPacket } from "../types";

export function attachPositionChannel(peerConnection: RTCPeerConnection): RTCDataChannel {
  return peerConnection.createDataChannel(CONFIG.network.positionChannelLabel, {
    negotiated: true,
    id: CONFIG.network.positionChannelId,
    ordered: false,
    maxRetransmits: 0,
  });
}

export function sendPositionPacket(channel: RTCDataChannel | null, packet: PositionPacket): void {
  if (!channel || channel.readyState !== "open") return;
  channel.send(JSON.stringify(packet));
}

export function parsePositionPacket(data: unknown): PositionPacket | null {
  try {
    const raw = typeof data === "string" ? JSON.parse(data) : data;
    if (!raw || typeof raw !== "object") return null;
    const packet = raw as Partial<PositionPacket>;
    if (
      typeof packet.playerIndex !== "number" ||
      typeof packet.seq !== "number" ||
      typeof packet.t !== "number" ||
      typeof packet.x !== "number" ||
      typeof packet.z !== "number" ||
      typeof packet.heading !== "number" ||
      typeof packet.speed !== "number"
    ) {
      return null;
    }
    return packet as PositionPacket;
  } catch {
    return null;
  }
}
