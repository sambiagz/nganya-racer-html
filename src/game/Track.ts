import { CONFIG, mapById, type RaceMap } from "../config";
import type {
  BuildingPlacement,
  LightPlacement,
  PotholePlacement,
  PropPlacement,
  StagePlacement,
  TrackQuery,
  TrackRenderData,
  TrackSample,
  TreePlacement,
  Vec2,
} from "../types";
import { catmullRom, dist2, hash01, normalize2 } from "../util/math";

const BUILDING_COLORS = [0xc4b49a, 0xb08968, 0xd6c3a3, 0x8d9a78, 0xa67c52, 0x9aa3ad, 0xc97b4a];
const ROOF_COLORS = [0x6b3a2a, 0x3f4a3a, 0x4a4038, 0x7a2e24, 0x2f3a44];

export class Track {
  readonly map: RaceMap;
  readonly samples: TrackSample[];
  readonly length: number;
  readonly roadWidth: number;
  readonly shoulderWidth: number;
  readonly trees: TreePlacement[];
  readonly buildings: BuildingPlacement[];
  readonly lights: LightPlacement[];
  readonly props: PropPlacement[];
  readonly potholes: PotholePlacement[];
  readonly stages: StagePlacement[];

  constructor(mapId: string = CONFIG.track.defaultMapId) {
    this.map = mapById(mapId);
    this.roadWidth = this.map.roadWidth;
    this.shoulderWidth = this.map.shoulderWidth;
    this.samples = Track.buildSamples(this.map.controlPoints);
    const last = this.samples[this.samples.length - 1];
    const first = this.samples[0];
    if (!last || !first) {
      throw new Error("Track needs at least two samples");
    }
    this.length = last.dist + dist2(last, first);
    this.trees = this.placeTrees();
    this.buildings = this.placeBuildings();
    this.lights = this.placeLights();
    this.props = this.placeProps();
    this.potholes = this.placePotholes();
    this.stages = this.placeStages();
  }

  get halfRoad(): number {
    return this.roadWidth * 0.5;
  }

  get wallLimit(): number {
    return this.halfRoad + this.shoulderWidth;
  }

  spawnPose(): { x: number; z: number; heading: number } {
    const start = this.samples[0];
    if (!start) {
      throw new Error("Track has no start sample");
    }
    return { x: start.x, z: start.z, heading: Math.atan2(start.tx, start.tz) };
  }

  spawnPoseFor(playerIndex: number): { x: number; z: number; heading: number } {
    const start = this.samples[0];
    if (!start) {
      throw new Error("Track has no start sample");
    }
    const slot = playerIndex - (CONFIG.MAX_PLAYERS - 1) / 2;
    const lateral = slot * 3;
    return {
      x: start.x + start.nx * lateral,
      z: start.z + start.nz * lateral,
      heading: Math.atan2(start.tx, start.tz),
    };
  }

  closest(x: number, z: number): TrackQuery {
    let bestIndex = 0;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.samples.length; i += 1) {
      const sample = this.samples[i];
      if (!sample) continue;
      const dx = x - sample.x;
      const dz = z - sample.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIndex = i;
      }
    }

    const sample = this.samples[bestIndex];
    if (!sample) {
      throw new Error("Track sample missing");
    }

    const dx = x - sample.x;
    const dz = z - sample.z;
    const along = dx * sample.tx + dz * sample.tz;
    const lateral = dx * sample.nx + dz * sample.nz;
    let distanceAlong = sample.dist + along;
    if (distanceAlong < 0) distanceAlong += this.length;
    if (distanceAlong >= this.length) distanceAlong -= this.length;

    return {
      sampleIndex: bestIndex,
      distanceAlong,
      lateral,
      point: { x: sample.x, z: sample.z },
      tangent: { x: sample.tx, z: sample.tz },
      normal: { x: sample.nx, z: sample.nz },
    };
  }

  isOnRoad(x: number, z: number): boolean {
    return Math.abs(this.closest(x, z).lateral) <= this.halfRoad;
  }

  pointAt(distanceAlong: number): TrackSample {
    const wrapped = ((distanceAlong % this.length) + this.length) % this.length;
    let index = 0;
    for (let i = 0; i < this.samples.length; i += 1) {
      const sample = this.samples[i];
      if (!sample) continue;
      if (sample.dist <= wrapped) {
        index = i;
      } else {
        break;
      }
    }
    const sample = this.samples[index];
    if (!sample) {
      throw new Error("Track sample missing");
    }
    return sample;
  }

  renderData(): TrackRenderData {
    const theme = this.map.theme;
    return {
      mapId: this.map.id,
      theme,
      samples: this.samples,
      roadWidth: this.roadWidth,
      shoulderWidth: this.shoulderWidth,
      length: this.length,
      trees: this.trees,
      buildings: this.buildings,
      lights: this.lights,
      props: this.props,
      potholes: this.potholes,
      stages: this.stages,
      groundColor: theme === "urban" ? 0x4a463c : theme === "highway" ? 0x4d5a38 : 0x3d4a32,
      shoulderColor: theme === "urban" ? 0x6a6256 : theme === "highway" ? 0x7a6a4e : 0x6b5a45,
    };
  }

  private placePotholes(): PotholePlacement[] {
    const potholes: PotholePlacement[] = [];
    const count = CONFIG.pothole.count;
    const usable = Math.max(40, this.length - 80);
    for (let i = 0; i < count; i += 1) {
      const dist = 42 + ((i + 0.37) / count) * usable;
      const sample = this.pointAt(dist);
      const lateral = (hash01(i + 40) - 0.5) * this.roadWidth * 0.55;
      potholes.push({
        id: `pothole-${i}`,
        x: sample.x + sample.nx * lateral,
        z: sample.z + sample.nz * lateral,
      });
    }
    return potholes;
  }

  private placeStages(): StagePlacement[] {
    const stages: StagePlacement[] = [];
    const count = CONFIG.passenger.count;
    for (let i = 0; i < count; i += 1) {
      const dist = ((i + 0.5) / count) * this.length;
      const sample = this.pointAt(dist);
      const side = i % 2 === 0 ? 1 : -1;
      const offset = (this.halfRoad + CONFIG.passenger.shoulderOffset) * side;
      stages.push({
        index: i,
        x: sample.x + sample.nx * offset,
        z: sample.z + sample.nz * offset,
        heading: Math.atan2(sample.tx, sample.tz),
      });
    }
    return stages;
  }

  private placeTrees(): TreePlacement[] {
    const trees: TreePlacement[] = [];
    const spacing = this.map.treeSpacing;
    const count = Math.floor(this.length / spacing);
    for (let i = 0; i < count; i += 1) {
      const sample = this.pointAt(i * spacing);
      const side = i % 2 === 0 ? 1 : -1;
      const offset = this.wallLimit + 5.2 + hash01(i + 3) * 6;
      trees.push({
        x: sample.x + sample.nx * offset * side,
        z: sample.z + sample.nz * offset * side,
        scale: 0.85 + hash01(i + 9) * 0.75,
        rot: hash01(i + 17) * Math.PI * 2,
      });
      if (this.map.theme !== "urban" && hash01(i + 29) > 0.55) {
        trees.push({
          x: sample.x + sample.nx * (offset + 7) * side,
          z: sample.z + sample.nz * (offset + 7) * side,
          scale: 0.7 + hash01(i + 31) * 0.6,
          rot: hash01(i + 37) * Math.PI * 2,
        });
      }
    }
    return trees;
  }

  private placeBuildings(): BuildingPlacement[] {
    const buildings: BuildingPlacement[] = [];
    const spacing = this.map.buildingSpacing;
    const count = Math.floor(this.length / spacing);
    const near = this.map.theme === "urban" ? 9 : this.map.theme === "highway" ? 26 : 16;
    for (let i = 0; i < count; i += 1) {
      const sample = this.pointAt(i * spacing + 6);
      const side = i % 2 === 0 ? -1 : 1;
      const offset = this.wallLimit + near + hash01(i + 21) * 10;
      const color = BUILDING_COLORS[i % BUILDING_COLORS.length] ?? 0xc4b49a;
      const roof = ROOF_COLORS[i % ROOF_COLORS.length] ?? 0x6b3a2a;
      buildings.push({
        x: sample.x + sample.nx * offset * side,
        z: sample.z + sample.nz * offset * side,
        w: 6 + hash01(i + 4) * 7,
        d: 6 + hash01(i + 8) * 6,
        h: (this.map.theme === "urban" ? 6 : 5) + hash01(i + 12) * (this.map.theme === "highway" ? 16 : 12),
        rot: Math.atan2(sample.tx, sample.tz),
        color,
        roof,
      });
      if (this.map.theme === "urban") {
        buildings.push({
          x: sample.x + sample.nx * (offset + 12) * side,
          z: sample.z + sample.nz * (offset + 12) * side,
          w: 5 + hash01(i + 14) * 6,
          d: 5 + hash01(i + 18) * 5,
          h: 8 + hash01(i + 22) * 14,
          rot: Math.atan2(sample.tx, sample.tz) + 0.08,
          color: BUILDING_COLORS[(i + 3) % BUILDING_COLORS.length] ?? 0xc4b49a,
          roof: ROOF_COLORS[(i + 2) % ROOF_COLORS.length] ?? 0x6b3a2a,
        });
      }
    }

    const center = this.centroid();
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      const radius = 210 + hash01(i + 50) * 40;
      buildings.push({
        x: center.x + Math.cos(angle) * radius,
        z: center.z + Math.sin(angle) * radius,
        w: 10 + hash01(i + 54) * 12,
        d: 10 + hash01(i + 58) * 10,
        h: 16 + hash01(i + 62) * 22,
        rot: angle,
        color: 0x8d8478,
        roof: 0x4a433c,
      });
    }
    return buildings;
  }

  private placeLights(): LightPlacement[] {
    const lights: LightPlacement[] = [];
    const spacing = this.map.lightSpacing;
    const count = Math.floor(this.length / spacing);
    for (let i = 0; i < count; i += 1) {
      const sample = this.pointAt(i * spacing + 4);
      const side = i % 2 === 0 ? 1 : -1;
      const offset = this.wallLimit + 1.15;
      lights.push({
        x: sample.x + sample.nx * offset * side,
        z: sample.z + sample.nz * offset * side,
        rot: Math.atan2(sample.tx, sample.tz),
      });
    }
    return lights;
  }

  private placeProps(): PropPlacement[] {
    const props: PropPlacement[] = [];
    const billboardEvery = this.map.theme === "highway" ? 70 : 90;
    const billboardCount = Math.max(3, Math.floor(this.length / billboardEvery));
    for (let i = 0; i < billboardCount; i += 1) {
      const sample = this.pointAt(i * billboardEvery + 28);
      const side = i % 2 === 0 ? 1 : -1;
      props.push({
        kind: "billboard",
        x: sample.x + sample.nx * (this.wallLimit + 8) * side,
        z: sample.z + sample.nz * (this.wallLimit + 8) * side,
        rot: Math.atan2(sample.tx, sample.tz),
        scale: 1,
      });
    }

    const kioskCount = this.map.theme === "urban" ? 8 : 5;
    for (let i = 0; i < kioskCount; i += 1) {
      const sample = this.pointAt(((i + 0.2) / kioskCount) * this.length);
      const side = i % 2 === 0 ? -1 : 1;
      props.push({
        kind: "kiosk",
        x: sample.x + sample.nx * (this.wallLimit + 3.4) * side,
        z: sample.z + sample.nz * (this.wallLimit + 3.4) * side,
        rot: Math.atan2(sample.tx, sample.tz),
        scale: 0.9 + hash01(i + 70) * 0.25,
      });
    }

    if (this.map.theme === "highway") {
      const barrierCount = Math.floor(this.length / 10);
      for (let i = 0; i < barrierCount; i += 1) {
        const sample = this.pointAt(i * 10);
        for (const side of [-1, 1]) {
          props.push({
            kind: "barrier",
            x: sample.x + sample.nx * (this.halfRoad + 0.55) * side,
            z: sample.z + sample.nz * (this.halfRoad + 0.55) * side,
            rot: Math.atan2(sample.tx, sample.tz),
            scale: 1,
          });
        }
      }
    }
    return props;
  }

  private centroid(): Vec2 {
    let x = 0;
    let z = 0;
    for (const sample of this.samples) {
      x += sample.x;
      z += sample.z;
    }
    const count = Math.max(1, this.samples.length);
    return { x: x / count, z: z / count };
  }

  private static buildSamples(points: readonly Vec2[]): TrackSample[] {
    const n = points.length;
    const raw: Vec2[] = [];
    const stepsPerSpan = 16;

    for (let i = 0; i < n; i += 1) {
      const p0 = points[(i - 1 + n) % n];
      const p1 = points[i];
      const p2 = points[(i + 1) % n];
      const p3 = points[(i + 2) % n];
      if (!p0 || !p1 || !p2 || !p3) continue;
      for (let s = 0; s < stepsPerSpan; s += 1) {
        raw.push(catmullRom(p0, p1, p2, p3, s / stepsPerSpan));
      }
    }

    const resampled = Track.resampleByDistance(raw, CONFIG.track.sampleSpacing);
    const samples: TrackSample[] = [];
    let dist = 0;
    for (let i = 0; i < resampled.length; i += 1) {
      const prev = resampled[(i - 1 + resampled.length) % resampled.length];
      const curr = resampled[i];
      const next = resampled[(i + 1) % resampled.length];
      if (!prev || !curr || !next) continue;
      if (i > 0) {
        const last = resampled[i - 1];
        if (last) dist += dist2(last, curr);
      }
      const tangent = normalize2(next.x - prev.x, next.z - prev.z);
      samples.push({
        x: curr.x,
        z: curr.z,
        tx: tangent.x,
        tz: tangent.z,
        nx: -tangent.z,
        nz: tangent.x,
        dist,
      });
    }
    return samples;
  }

  private static resampleByDistance(points: Vec2[], spacing: number): Vec2[] {
    if (points.length < 2) return points;
    const out: Vec2[] = [];
    const first = points[0];
    if (!first) return points;
    out.push({ x: first.x, z: first.z });

    let remaining = spacing;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if (!a || !b) continue;
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let segLen = Math.hypot(dx, dz);
      let cx = a.x;
      let cz = a.z;
      while (segLen >= remaining) {
        const t = remaining / segLen;
        cx += dx * t;
        cz += dz * t;
        out.push({ x: cx, z: cz });
        dx = b.x - cx;
        dz = b.z - cz;
        segLen = Math.hypot(dx, dz);
        remaining = spacing;
      }
      remaining -= segLen;
    }

    if (out.length > 2) {
      const last = out[out.length - 1];
      const start = out[0];
      if (last && start && dist2(last, start) < spacing * 0.45) {
        out.pop();
      }
    }
    return out;
  }
}
