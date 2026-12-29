import type { Vec2 } from "../types";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function wrapAngle(radians: number): number {
  const tau = Math.PI * 2;
  let a = radians % tau;
  if (a > Math.PI) a -= tau;
  if (a < -Math.PI) a += tau;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * t;
}

export function length2(x: number, z: number): number {
  return Math.hypot(x, z);
}

export function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function normalize2(x: number, z: number): Vec2 {
  const len = Math.hypot(x, z);
  if (len < 1e-8) {
    return { x: 0, z: 1 };
  }
  return { x: x / len, z: z / len };
}

export function headingFromTangent(tx: number, tz: number): number {
  return Math.atan2(tx, tz);
}

export function forwardFromHeading(heading: number): Vec2 {
  return { x: Math.sin(heading), z: Math.cos(heading) };
}

export function catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    z:
      0.5 *
      (2 * p1.z +
        (-p0.z + p2.z) * t +
        (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
        (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
  };
}

export function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
