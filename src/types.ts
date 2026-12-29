export type GameState =
  | "menu"
  | "lobby"
  | "countdown"
  | "racing"
  | "results";

export type Surface = "road" | "offroad";

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  brake: boolean;
  boost: boolean;
}

export interface Pose {
  x: number;
  z: number;
  heading: number;
  speed: number;
}

export interface MatatuSnapshot extends Pose {
  playerIndex: number;
  boosting: boolean;
}

export interface RaceSnapshot {
  local: MatatuSnapshot;
  remotes: MatatuSnapshot[];
  lap: number;
  totalLaps: number;
  boostMeter: number;
  elapsed: number;
  finished: boolean;
  finishTime: number;
  slowed: boolean;
  stageAvailable: boolean[];
  introProgress: number | null;
}

export type SfxName = "countdown" | "go" | "pickup" | "pothole" | "lap" | "finish" | "click";

export interface TrackSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  dist: number;
}

export interface TrackQuery {
  sampleIndex: number;
  distanceAlong: number;
  lateral: number;
  point: Vec2;
  tangent: Vec2;
  normal: Vec2;
}

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rot: number;
}

export interface BuildingPlacement {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  color: number;
  roof: number;
}

export interface LightPlacement {
  x: number;
  z: number;
  rot: number;
}

export interface PropPlacement {
  kind: "kiosk" | "billboard" | "barrier";
  x: number;
  z: number;
  rot: number;
  scale: number;
}

export interface PotholePlacement {
  id: string;
  x: number;
  z: number;
}

export interface StagePlacement {
  index: number;
  x: number;
  z: number;
  heading: number;
}

export interface TrackRenderData {
  mapId: string;
  theme: "suburb" | "highway" | "urban";
  samples: TrackSample[];
  roadWidth: number;
  shoulderWidth: number;
  length: number;
  trees: TreePlacement[];
  buildings: BuildingPlacement[];
  lights: LightPlacement[];
  props: PropPlacement[];
  potholes: PotholePlacement[];
  stages: StagePlacement[];
  groundColor: number;
  shoulderColor: number;
}

export interface PositionPacket {
  playerIndex: number;
  seq: number;
  t: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
}

export interface LobbyPlayer {
  playerIndex: number;
  name: string;
}

export type RaceEvent =
  | { type: "hello"; name: string }
  | { type: "welcome"; playerIndex: number; roomCode: string; players: LobbyPlayer[] }
  | { type: "lobby"; players: LobbyPlayer[] }
  | { type: "reject"; reason: string }
  | { type: "countdown"; seconds: number; mapId: string }
  | { type: "map"; mapId: string }
  | { type: "start"; startAt: number }
  | { type: "pickup"; playerIndex: number; stageId: number }
  | { type: "finish-claim"; playerIndex: number; timeMs: number }
  | { type: "finish"; playerIndex: number; place: number; timeMs: number }
  | { type: "results"; order: { playerIndex: number; timeMs: number }[] }
  | { type: "host-left" }
  | { type: "guest-left"; playerIndex: number }
  | { type: "status"; message: string };
