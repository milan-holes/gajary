import type { BuildingData, GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { partition, type Platform, type Room } from './Interiors';
import type { Kit } from './Kit';
import { Fitter } from './Shell';
import { furnish, type HomePlan } from './Venues';

type Pt = [number, number];

/** The white block of flats south of the community hall (OpenStreetMap), and what a flat in it costs. The price is invented. */
export const BLOCK = 1463401347, FLAT = 900;
/** Second floor above the ground floor: the third row of windows. The four storeys share the measured height of 11.6 m. */
const F = 5.95, C = 2.5;
/** Half the width of the flat, and how far it lies behind the gable. */
const HALF = 3.5, NEAR = 5.1, FAR = -5.1;

/** The flat lies behind the middle of the east gable, on which the drawn front door is; +Z looks out of its windows, X runs along the gable. */
function frame(b: BuildingData): { x: number; z: number; yaw: number; at: (x: number, z: number) => Pt; door: number } {
  const [p, q] = [b.pts[1], b.pts[2]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
  const [nx, nz] = [-dz, dx], x = (p[0] + q[0]) / 2 - nx * (NEAR + 0.35), z = (p[1] + q[1]) / 2 - nz * (NEAR + 0.35);
  // The front door stands between the second and the third of six bays, see Footprint.ts
  return { x, z, yaw: Math.atan2(nx, nz), at: (a, o) => [x + dx * a + nx * o, z + dz * a + nz * o], door: l / 3 - l / 2 };
}

/** The part of the solid block in which people can be. */
export function hollow(b: BuildingData): Pt[][] | undefined {
  if (b.id !== BLOCK) return undefined;
  const { at } = frame(b), w = HALF + 0.1;
  return [[at(-w, NEAR + 0.1), at(w, NEAR + 0.1), at(w, FAR - 0.1), at(-w, FAR - 0.1)]];
}

/** The flat one can buy. That there are flats is certain; what this one looks like is invented, and one gets into it only through its door, without a staircase. */
export function buildFlat(map: GajaryMapData, inn: Kit, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[], signs: Fitter['signs']): { plan: HomePlan; room: Room } | null {
  const b = map.buildings.find((q) => q.id === BLOCK);
  if (!b) return null;
  const { x, z, yaw, at, door } = frame(b), g = inn.at(x, z, yaw, F), fit = new Fitter(g, F, addWall, signs);
  const spot = (a: number, o: number) => { const [px, pz] = at(a, o); return { x: px, z: pz }; };
  const WALL = 0xe3e8dc, WOOD = 0x8a5b36, w = HALF + 0.08;
  g.flat([[-HALF, NEAR], [HALF, NEAR], [HALF, FAR], [-HALF, FAR]], 0, 0xa8794a).flat([[-HALF, NEAR], [HALF, NEAR], [HALF, FAR], [-HALF, FAR]], C, 0xf4f3ee);
  for (let k = -HALF + 0.5; k < HALF; k += 0.5) g.flat([[k, NEAR], [k + 0.015, NEAR], [k + 0.015, FAR], [k, FAR]], 0.004, 0x8d6237);
  for (const [p, q] of [[[-w, NEAR + 0.08], [w, NEAR + 0.08]], [[-w, FAR - 0.08], [w, FAR - 0.08]], [[-w, NEAR], [-w, FAR]], [[w, NEAR], [w, FAR]]] as [Pt, Pt][]) partition(inn, g, addWall, p, q, C, WALL);
  // Two windows, where the gable has them on the outside, with net curtains and geraniums; the light in them is drawn by Home.ts
  const panes = [-1.5, 1.5].map((a) => ({ ...spot(a, NEAR - 0.02), y: F + 1.5, yaw: yaw + Math.PI, w: 1.7, h: 1.25 }));
  for (const a of [-1.5, 1.5]) {
    g.box(1.86, 0.06, 0.2, a, 0.8, NEAR - 0.1, 0xf6f6f3).box(1.86, 0.07, 0.05, a, 2.13, NEAR - 0.03, 0xf6f6f3).box(0.05, 1.27, 0.05, a, 0.87, NEAR - 0.03, 0xf6f6f3);
    for (const s of [-1, 1]) g.box(0.07, 1.3, 0.05, a + s * 0.89, 0.86, NEAR - 0.03, 0xf6f6f3).box(0.34, 1.65, 0.05, a + s * 0.98, 0.6, NEAR - 0.12, 0xf3e3c0);
    g.box(2.5, 0.05, 0.05, a, 2.27, NEAR - 0.12, WOOD);
    for (const s of [-0.45, 0.45]) g.cyl(0.07, 0.1, 0.14, a + s, 0.86, NEAR - 0.12, 0xa65a3a, 8).ball(0.13, a + s, 1.07, NEAR - 0.12, 0x4f7a3a, 0.8, 6).ball(0.05, a + s + 0.05, 1.16, NEAR - 0.15, 0xd03a4a, 1, 5).ball(0.05, a + s - 0.06, 1.13, NEAR - 0.16, 0xd03a4a, 1, 5);
  }
  // One's own front door, a mat before it, coats beside it
  g.box(0.05, 2.02, 0.95, HALF - 0.03, 0, 0.3, 0x9b6a3c).box(0.04, 2.1, 0.08, HALF - 0.03, 0, -0.21, 0xf4f1ea).box(0.04, 2.1, 0.08, HALF - 0.03, 0, 0.81, 0xf4f1ea).box(0.04, 0.08, 1.1, HALF - 0.03, 2.02, 0.3, 0xf4f1ea).ball(0.035, HALF - 0.08, 1.02, 0.66, 0xb9bdc1, 1, 6);
  g.box(0.5, 0.02, 0.75, HALF - 0.42, 0, 0.3, 0x6d5a3a).box(0.04, 0.08, 0.7, HALF - 0.03, 1.65, -0.72, WOOD);
  for (const [o, col] of [[-0.55, 0x2f4d6a], [-0.88, 0x7a2e2b]] as const) g.box(0.16, 0.85, 0.24, HALF - 0.12, 0.78, o, col);
  // The wall unit every flat had: glasses nobody may drink from
  g.box(0.42, 2.05, 0.95, -HALF + 0.22, 0, 3.75, 0x6b4426).box(0.02, 0.85, 0.85, -HALF + 0.44, 1.05, 3.75, 0xd9c9a0);
  for (const y of [1.1, 1.5]) for (let k = 0; k < 5; k++) g.cyl(0.03, 0.04, 0.13, -HALF + 0.47, y, 3.43 + k * 0.16, 0xe8f2f6, 6);
  fit.solid(-HALF + 0.22, 3.75, 0.42, 0.95, 2);
  // A picture of the holy family of every block: deer at sunset
  g.box(0.03, 0.62, 0.92, HALF - 0.02, 1.35, 4.35, 0xb9984f).box(0.03, 0.24, 0.8, HALF - 0.035, 1.42, 4.35, 0x3f5a34).box(0.03, 0.24, 0.8, HALF - 0.035, 1.66, 4.35, 0xe39a4a).box(0.03, 0.14, 0.22, HALF - 0.05, 1.56, 4.3, 0x5a3a22);
  for (const o of [2.2, -3.2]) {
    g.cyl(0.02, 0.02, 0.4, 0, C - 0.4, o, 0x2b2d31, 4).cyl(0.3, 0.12, 0.18, 0, C - 0.58, o, 0xf2c46a, 10).ball(0.08, 0, C - 0.56, o, 0xfff0c0);
    lamps.push({ ...spot(0, o), y: F + 2 });
  }
  platforms.push({ ...spot(0, 0), yaw, hw: HALF + 0.1, hd: NEAR + 0.1, y0: F, y1: F });
  const pts: Pt[] = [at(-HALF, NEAR), at(HALF, NEAR), at(HALF, FAR), at(-HALF, FAR)];
  return {
    plan: {
      id: 'flat', price: FLAT, board: { ...spot(door + 2.1, NEAR + 1.5), yaw }, door: { ...spot(door, NEAR + 1.5), yaw: yaw + Math.PI },
      way: { street: { ...spot(door, NEAR + 1.5), yaw }, hall: { ...spot(HALF - 0.75, 0.25), yaw: yaw - Math.PI / 2 } }, panes,
      ...furnish(inn, g, fit, addWall, yaw, F, C, { rug: 0x4b6b4a, sofa: 0x8a5a3a, back: 0x744a2f, blanket: 0xb8843a }),
    },
    room: { id: 'flat', sk: 'Tvoj byt na druhom poschodí', en: 'Your flat on the second floor', pts, top: F + C },
  };
}
