import type { Door } from '../world/Interiors';

type Pt = [number, number];

/** A way that can be driven smoothly: looked at from two points a wheelbase apart, corners round themselves off. */
export interface Line {
  pts: Pt[];
  length: number;
  at(s: number): { x: number; z: number; yaw: number };
  /** By how much the direction changes between two places on it, radians. */
  bend(a: number, b: number): number;
}

export function lineOf(all: readonly Pt[]): Line {
  const pts = all.filter((p, i) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.05), far = [0];
  if (pts.length < 2) pts.push([(pts[0]?.[0] ?? 0) + 0.1, pts[0]?.[1] ?? 0]);
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = far[far.length - 1], half = Math.min(1.8, length / 2);
  const point = (s: number): Pt => {
    const k = Math.max(0, Math.min(length, s));
    let i = 1;
    while (i < pts.length - 1 && far[i] < k) i++;
    const t = (k - far[i - 1]) / (far[i] - far[i - 1]);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };
  const at = (s: number) => {
    const [a, b] = [point(Math.min(length - 0.05, s - half)), point(Math.max(0.05, s + half))], [x, z] = s < half || s > length - half ? point(s) : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return { x, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  };
  return { pts, length, at, bend: (a, b) => { const d = at(b).yaw - at(a).yaw; return Math.atan2(Math.sin(d), Math.cos(d)); } };
}

/** Past the car on the side where they have to go, if that lies ahead of its tail. */
function roundCar(from: Pt, to: Pt, car: { x: number; z: number; yaw: number }): Pt[] {
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw), dx = to[0] - car.x, dz = to[1] - car.z, on = dx * s + dz * c, side = dx * c - dz * s >= 0 ? 2.1 : -2.1;
  const at = (a: number): Pt => [car.x + s * a + c * side, car.z + c * a - s * side];
  return on < -2.5 ? [from] : on < 2.5 ? [from, at(-3.6)] : [from, at(-3.6), at(3.4)];
}

/** The way of the crew to somebody on the ground: straight, round their own car, and through the nearest door if they lie in a house. */
export function pickUpWay(from: Pt, to: Pt, inside: boolean, doors: readonly Pick<Door, 'out' | 'inn'>[], car: { x: number; z: number; yaw: number } | null = null): Pt[] {
  const way = (q: Pt) => (car ? roundCar(from, q, car) : [from]);
  if (!inside) return [...way(to), to];
  let door: Pick<Door, 'out' | 'inn'> | null = null, best = 24;
  for (const d of doors) {
    const m = Math.hypot(d.inn.x - to[0], d.inn.z - to[1]) + Math.hypot(d.out.x - from[0], d.out.z - from[1]) * 0.3;
    if (Math.hypot(d.inn.x - to[0], d.inn.z - to[1]) < 24 && m < best) [door, best] = [d, m];
  }
  return door ? [...way([door.out.x, door.out.z]), [door.out.x, door.out.z], [door.inn.x, door.inn.z], to] : [...way(to), to];
}
