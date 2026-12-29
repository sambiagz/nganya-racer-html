import { afterEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "../config";
import { createPeerOptions } from "./peerOptions";

describe("peer ICE options", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps STUN and static TURN credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({}),
      })),
    );

    const options = await createPeerOptions();
    expect(options.config.iceServers[0]).toEqual({ urls: "stun:stun.l.google.com:19302" });
    expect(options.config.iceServers[1]).toMatchObject({
      username: "user",
      credential: "password",
    });
    expect(options.config.iceServers).toHaveLength(CONFIG.network.iceServers.length);
  });

  it("adds fetched TURN relay credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          uris: ["turn:167.235.241.140:3478?transport=udp"],
          username: "relay-user",
          password: "relay-pass",
        }),
      })),
    );

    const options = await createPeerOptions();
    expect(options.config.iceServers.at(-1)).toEqual({
      urls: ["turn:167.235.241.140:3478?transport=udp"],
      username: "relay-user",
      credential: "relay-pass",
    });
  });
});
