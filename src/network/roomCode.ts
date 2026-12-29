import { CONFIG } from "../config";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < CONFIG.ROOM_CODE_LENGTH; i += 1) {
    const index = Math.floor(Math.random() * ALPHABET.length);
    code += ALPHABET[index] ?? "A";
  }
  return code;
}

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidRoomCode(value: string): boolean {
  const code = normalizeRoomCode(value);
  if (code.length !== CONFIG.ROOM_CODE_LENGTH) return false;
  return [...code].every((char) => ALPHABET.includes(char));
}

export function hostPeerId(roomCode: string): string {
  return `${CONFIG.APP_NAME}-${normalizeRoomCode(roomCode)}`;
}

export function guestPeerId(): string {
  const token = Math.random().toString(36).slice(2, 10);
  return `${CONFIG.APP_NAME}-g-${token}`;
}

export function roomCodeFromPeerId(peerId: string): string | null {
  const prefix = `${CONFIG.APP_NAME}-`;
  if (!peerId.startsWith(prefix)) return null;
  const code = peerId.slice(prefix.length);
  return isValidRoomCode(code) ? code : null;
}

export function shareLink(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("room", normalizeRoomCode(roomCode));
  return url.toString();
}

export function roomCodeFromLocation(search = window.location.search): string | null {
  const raw = new URLSearchParams(search).get("room");
  if (!raw) return null;
  const code = normalizeRoomCode(raw);
  return isValidRoomCode(code) ? code : null;
}
