/** All gameplay, render, and network tuning lives here. */
export const CONFIG = {
  MAX_PLAYERS: 4,
  LAPS: 2,
  APP_NAME: "nganya",
  ROOM_CODE_LENGTH: 5,

  audio: {
    master: 0.72,
    engine: 0.16,
    sfx: 0.42,
    muteKey: "nganya-muted",
  },

  render: {
    pixelRatioCap: 1.5,
    boostFovKick: 5,
    hitShakeSeconds: 0.22,
    hitShakeAmount: 0.28,
    fogNear: 48,
    fogFar: 240,
    cameraFov: 64,
    cameraHeight: 5.9,
    cameraDistance: 10.6,
    cameraLookAhead: 12,
    cameraLerp: 7.5,
    introOrbitRadius: 12.8,
    introOrbitHeight: 2.55,
    introLookHeight: 1.2,
    introSweep: 5.7,
    introReturnStart: 0.74,
    menuPlayerIndex: 3,
    menuRotateSpeed: 0.55,
    menuFov: 34,
    menuCameraX: 6.6,
    menuCameraY: 2.35,
    menuCameraZ: 7.2,
    menuLookX: -2.55,
    menuLookY: 1.12,
    menuLookZ: 0,
    menuSkyColor: 0x1a140f,
    skyColor: 0x6f8aa3,
    fogColor: 0xb7c4b0,
    groundColor: 0x3d4a32,
    roadColor: 0x2f2d2b,
    shoulderColor: 0x6b5a45,
    lineColor: 0xf3ead2,
  },

  track: {
    sampleSpacing: 2,
    defaultMapId: "ngong",
  },

  maps: [
    {
      id: "ngong",
      name: "Ngong Road",
      blurb: "City fringe bends",
      theme: "suburb",
      roadWidth: 14,
      shoulderWidth: 3.2,
      treeSpacing: 10,
      buildingSpacing: 14,
      lightSpacing: 18,
      controlPoints: [
        { x: 0, z: 0 },
        { x: 78, z: 6 },
        { x: 138, z: 28 },
        { x: 172, z: 72 },
        { x: 168, z: 124 },
        { x: 132, z: 166 },
        { x: 74, z: 188 },
        { x: 12, z: 176 },
        { x: -42, z: 142 },
        { x: -78, z: 92 },
        { x: -82, z: 38 },
        { x: -52, z: -2 },
        { x: -18, z: -18 },
      ],
    },
    {
      id: "thika",
      name: "Thika Road",
      blurb: "Long highway straights",
      theme: "highway",
      roadWidth: 16,
      shoulderWidth: 3.8,
      treeSpacing: 16,
      buildingSpacing: 22,
      lightSpacing: 22,
      controlPoints: [
        { x: 0, z: 0 },
        { x: 110, z: 4 },
        { x: 196, z: 18 },
        { x: 236, z: 72 },
        { x: 214, z: 138 },
        { x: 132, z: 168 },
        { x: 28, z: 172 },
        { x: -58, z: 148 },
        { x: -92, z: 86 },
        { x: -78, z: 24 },
        { x: -28, z: -8 },
      ],
    },
    {
      id: "eastlands",
      name: "Eastlands",
      blurb: "Tight estate streets",
      theme: "urban",
      roadWidth: 12.6,
      shoulderWidth: 2.5,
      treeSpacing: 14,
      buildingSpacing: 11,
      lightSpacing: 14,
      controlPoints: [
        { x: 0, z: 0 },
        { x: 54, z: 10 },
        { x: 78, z: 42 },
        { x: 52, z: 74 },
        { x: 86, z: 108 },
        { x: 46, z: 142 },
        { x: -8, z: 132 },
        { x: -46, z: 98 },
        { x: -22, z: 62 },
        { x: -58, z: 34 },
        { x: -24, z: 6 },
      ],
    },
  ],

  matatu: {
    length: 5.2,
    width: 2.15,
    height: 2.4,
    wheelRadius: 0.42,
    accel: 15,
    maxSpeed: 32,
    brakeDecel: 30,
    steerRate: 1.9,
    minSteerSpeed: 3.5,
    drag: 0.28,
    offroadMaxSpeed: 16,
    offroadAccelScale: 0.55,
    wallSpeedCap: 18,
  },

  boost: {
    maxMeter: 1,
    drainPerSecond: 0.38,
    speedBonus: 12,
    accelBonus: 10,
  },

  pothole: {
    radius: 1.35,
    slowFactor: 0.42,
    slowSeconds: 0.85,
    count: 14,
  },

  passenger: {
    radius: 5.4,
    fillAmount: 0.34,
    cooldownSeconds: 6,
    count: 6,
    shoulderOffset: 1.8,
  },

  race: {
    countdownSeconds: 3,
    goFlashSeconds: 0.7,
    checkpointCount: 4,
    finishWindow: 0.18,
    potholeRearmSeconds: 1.1,
    positionSendHz: 15,
    interpolationDelayMs: 90,
    staleMessageMs: 800,
  },

  network: {
    connectTimeoutMs: 20000,
    turnFetchTimeoutMs: 4000,
    hostIdRetries: 6,
    minPlayersToStart: 2,
    positionChannelLabel: "nganya-pos",
    positionChannelId: 42,
    peer: {
      host: "0.peerjs.com",
      port: 443,
      path: "/",
      secure: true,
      key: "peerjs",
      debug: 0,
    },
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      {
        urls: [
          "turn:turn.evan-brass.net",
          "turn:turn.evan-brass.net?transport=tcp",
          "turns:turn.evan-brass.net:443?transport=tcp",
        ],
        username: "user",
        credential: "password",
      },
    ],
    turnCredentialsUrl: "https://turn.elixir-webrtc.org/?service=turn&username=nganya",
  },

  players: [
    { paint: 0xe11d48, neon: 0x39ff14, cssPaint: "#e11d48", cssNeon: "#39ff14", name: "Rongai" },
    { paint: 0x0284c7, neon: 0xfacc15, cssPaint: "#0284c7", cssNeon: "#facc15", name: "Umoja" },
    { paint: 0xea580c, neon: 0xf4efe4, cssPaint: "#ea580c", cssNeon: "#f4efe4", name: "Kasarani" },
    { paint: 0x1f7a3a, neon: 0xf0c12c, cssPaint: "#1f7a3a", cssNeon: "#f0c12c", name: "Ngong" },
  ],
} as const;

export type PlayerPalette = (typeof CONFIG.players)[number];
export type RaceMap = (typeof CONFIG.maps)[number];
export type MapTheme = RaceMap["theme"];

export function mapById(mapId: string): RaceMap {
  return CONFIG.maps.find((map) => map.id === mapId) ?? CONFIG.maps[0];
}

export function isMapId(mapId: string): boolean {
  return CONFIG.maps.some((map) => map.id === mapId);
}
