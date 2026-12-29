import type * as THREE from 'three';
import type { Edge } from '../gameplay/skate/SkateRules';
import type { AddWall } from './Fences';
import type { Platform } from './Interiors';
import type { Kit } from './Kit';
import { lettering } from './Lettering';

/**
 * Ramps the boys have knocked together from pallets, a barn door and a gas pipe. The car park by Hlavná is real and measured; the ramps are invented, there is
 * no skate park in Gajary that we know of. `z` runs along the car park, `x` across it.
 */
export const PARK = { x: -210, z: -26, yaw: 0.8, along: 12, across: 5 };

const WOOD = [0xb58a55, 0xa67c49, 0xc09860], OLD = 0x7d5f3d, STEEL = 0x8b9196;

export const fromPark = (x: number, z: number): { x: number; z: number } => {
  const s = Math.sin(PARK.yaw), c = Math.cos(PARK.yaw);
  return { x: PARK.x + x * c + z * s, z: PARK.z - x * s + z * c };
};
export const inPark = (x: number, z: number): { x: number; z: number } => {
  const s = Math.sin(PARK.yaw), c = Math.cos(PARK.yaw), dx = x - PARK.x, dz = z - PARK.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
};
/** Nobody leaves a car between the ramps. */
export const amongRamps = (x: number, z: number): boolean => {
  const p = inPark(x, z);
  return Math.abs(p.x) < PARK.across + 3 && Math.abs(p.z) < PARK.along + 5;
};
/** Where the board with the name stands: here the run against the clock begins. */
export const SIGN = { x: 3.9, z: -11.2 };
/** The six letters of the village, some low, some only to be had with a jump. */
export const LETTERS: readonly { x: number; y: number; z: number }[] = [
  { x: -2.4, y: 2.1, z: -5.2 }, { x: 0.6, y: 2.4, z: -0.2 }, { x: 2.6, y: 1.3, z: 2.4 }, { x: 0.1, y: 2.5, z: 11.4 }, { x: 4.2, y: 1.3, z: 7.4 }, { x: -2.4, y: 2.1, z: 5.2 },
];

export function buildSkatePark(kit: Kit, addWall: AddWall, platforms: Platform[], group: THREE.Group, floor: number): Edge[] {
  const g = kit.at(PARK.x, PARK.z, PARK.yaw), edges: Edge[] = [];
  const line = (ax: number, az: number, bx: number, bz: number, y: number) => {
    const a = fromPark(ax, az), b = fromPark(bx, bz);
    edges.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, y: floor + y });
    addWall(a.x, a.z, b.x, b.z, 0.12, floor + y);
  };
  /** Low enough for feet to walk up, solid for wheels of cars. */
  const outline = (x: number, z: number, w: number, l: number) => {
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => fromPark(x + (i * w) / 2, z + (j * l) / 2));
    p.forEach((a, i) => addWall(a.x, a.z, p[(i + 1) % 4].x, p[(i + 1) % 4].z, 0.05, 0.38));
  };
  /** A slope of planks between two heights, rising along +z or, with `back`, along −z. */
  const slope = (x: number, z: number, w: number, l: number, h: number, back = false) => {
    const m = fromPark(x, z), n = Math.round(l / 0.22), s = back ? -1 : 1;
    platforms.push({ x: m.x, z: m.z, yaw: PARK.yaw + (back ? 0 : Math.PI), hw: w / 2, hd: l / 2, y0: floor, y1: floor + h });
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      g.box(w + (i % 3 === 1 ? 0.04 : 0), 0.03, l / n - 0.008, x, floor + t * h - 0.03, z + s * (t - 0.5) * l, WOOD[(i * 7) % 3], -s * Math.atan2(h, l));
    }
    for (const e of [-1, 0, 1]) for (const t of [0.35, 0.68, 0.97]) g.box(0.07, Math.max(0.05, t * h - 0.03), 0.07, x + (e * (w - 0.1)) / 2, floor, z + s * (t - 0.5) * l, OLD);
  };
  // The table: pallets with a barn door on top, a slope at either end
  slope(-2.4, -2.55, 2.4, 2.7, 0.72);
  slope(-2.4, 2.55, 2.4, 2.7, 0.72, true);
  const top = fromPark(-2.4, 0);
  platforms.push({ x: top.x, z: top.z, yaw: PARK.yaw, hw: 1.2, hd: 1.2, y0: floor + 0.72, y1: floor + 0.72 });
  for (let i = 0; i < 10; i++) g.box(0.225, 0.04, 2.4, -3.49 + i * 0.242, floor + 0.68, 0, WOOD[(i * 5) % 3]);
  for (let k = 0; k < 4; k++) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) g.box(0.12, 0.1, 0.8, -2.4 + e * 1.12, floor + 0.02 + k * 0.165, -0.8 + i * 0.8, k % 2 ? OLD : WOOD[2]);
  outline(-2.4, 0, 2.4, 7.8);
  // Kickers
  slope(0.1, 7.6, 1.9, 2.1, 0.78);
  outline(0.1, 7.6, 1.9, 2.1);
  slope(0.4, -7.4, 1.9, 2.1, 0.78, true);
  outline(0.4, -7.4, 1.9, 2.1);
  // The gas pipe on two trestles
  g.bar([2.6, floor + 0.44, -1.6], [2.6, floor + 0.44, 4.2], 0.045, 0xd8b62a, 8);
  for (const z of [-1.3, 1.3, 3.9]) {
    g.bar([2.35, floor, z], [2.6, floor + 0.42, z], 0.025, STEEL);
    g.bar([2.85, floor, z], [2.6, floor + 0.42, z], 0.025, STEEL);
  }
  line(2.6, -1.6, 2.6, 4.2, 0.48);
  // A concrete kerb somebody had left over, its edge waxed with a candle
  g.box(0.42, 0.46, 3.2, 4.4, floor, 7.4, 0xb9b6ac).box(0.43, 0.02, 3.21, 4.4, floor + 0.45, 7.4, 0x6e6a62);
  line(4.4, 5.8, 4.4, 9, 0.47);
  // Beer crates to sit on, and the board with the name
  for (const [x, z, n, c] of [[4.6, -8.4, 1, 0xc92f2b], [4.55, -7.7, 2, 0x2f6b3c], [4.7, -9.2, 1, 0xd9a520]] as const) for (let k = 0; k < n; k++) g.box(0.4, 0.27, 0.3, x, floor + k * 0.28, z, c, 0, x * 3);
  for (const e of [-0.99, 0.99]) g.box(0.08, 2, 0.06, SIGN.x + e, floor, SIGN.z, OLD);
  g.box(1.9, 0.62, 0.03, SIGN.x, floor + 1.34, SIGN.z + 0.02, 0xd9c08c);
  for (const s of [1, -1]) {
    const z = SIGN.z + 0.02 + s * 0.025, turn = s > 0 ? 0 : Math.PI;
    lettering(group, g, ['SKEJT GAJARY'], 1.86, 0.36, SIGN.x, floor + 1.55, z, '#d9c08c', '#7a1f1c', turn);
    lettering(group, g, ['kto spadne, platí kofolu'], 1.86, 0.2, SIGN.x, floor + 1.35, z, '#d9c08c', '#3a2c1c', turn);
  }
  return edges;
}
