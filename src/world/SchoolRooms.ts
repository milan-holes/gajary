import type { AddWall } from './Fences';
import { block, chair, partition, plate, wall, type Opening, type Room } from './Interiors';
import type { Kit, Place } from './Kit';
import { blackboard, classroom, desks, GREEN, PINE } from './School';

type Pt = [number, number];

/** What the north wing has worked out and the rest of the school builds with. */
export interface School {
  out: Kit;
  inn: Kit;
  addWall: AddWall;
  /** The common frame of all parts, inside and outside. */
  g: Place;
  o: Place;
  W: (x: number, z: number) => Pt;
  lamp: (x: number, z: number, y: number) => void;
  side: (a: Pt, b: Pt, h: number, ceiling: number, holes?: Opening[]) => void;
  lining: (a: Pt, b: Pt, h: number, door: { at: number; w: number }, n: Pt) => void;
  row: (from: number, to: number, y0: number, y1: number, w?: number, gap?: number) => Opening[];
  twoFloors: (from: number, to: number) => Opening[];
}

const BOOKS = [0x27466b, 0x7a2e2b, 0xe5dfd0, 0x3f5d3b, 0xc99a3c, 0x5b3f6e];

/** Shelf full of books along Z; `s` is the side it opens to. */
function books(g: Place, addWall: AddWall, x: number, z: number, long: number, s: 1 | -1, high = 1.9): void {
  block(g, addWall, 0.34, high, long, x, z, 0x9a7446);
  const n = Math.floor((long - 0.16) / 0.17);
  for (let r = 0; r < Math.floor((high - 0.2) / 0.36); r++) for (let k = 0; k < n; k++) {
    if ((k * 7 + r * 3) % 11 === 0) continue;
    g.box(0.05, 0.2 + ((k + r) % 3) * 0.03, 0.15, x + s * 0.17, 0.16 + r * 0.36, z - long / 2 + 0.16 + k * 0.17, BOOKS[(k * 5 + r * 2) % BOOKS.length]);
  }
}

/** School library: shelves on the walls and across the room, a reading table, cushions by the window. */
export function library(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number): void {
  const m = (z0 + z1) / 2;
  books(g, addWall, x0 + 0.25, m + 0.5, z1 - z0 - 2.4, 1);
  books(g, addWall, x1 - 0.3, m + 0.9, z1 - z0 - 3.2, -1);
  for (const s of [1, -1] as const) books(g, addWall, x0 + 2.5 + s * 0.18, z1 - 2.6, 2.6, s, 1.5);
  block(g, addWall, 1.1, 0.06, 2.4, x1 - 2.6, z1 - 3, 0xb08251, 0.8);
  g.box(1.1, 0.05, 2.4, x1 - 2.6, 0.7, z1 - 3, 0xb08251);
  for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) chair(g, x1 - 2.6 + s * 0.85, z1 - 3 + z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0x3f7f6a);
  for (let i = 0; i < 4; i++) g.cyl(0.36, 0.3, 0.22, x0 + 4.1 + (i % 2) * 0.8, 0.12, z0 + 2 + (i > 1 ? 0.8 : 0), [0xd9a441, 0xb5413b, 0x3f7fc1, 0x5aa65a][i], 12);
  g.flat([[x0 + 3.4, z0 + 1.4], [x0 + 5.6, z0 + 1.4], [x0 + 5.6, z0 + 3.4], [x0 + 3.4, z0 + 3.4]], 0.135, 0x8a5a6a);
}

/** Language laboratory: single places with a screen between them and headphones, words on the wall. */
export function languages(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number): void {
  const m = (z0 + z1) / 2;
  blackboard(g, x1 - 0.05, m);
  const xs = [x0 + 2, x0 + 3.7, x0 + 5.4], zs = [z0 + 2.4, z0 + 4.2, z0 + 6];
  desks(g, addWall, xs, zs, 0xe3e0d6);
  for (const x of xs) for (const z of zs) {
    g.box(0.5, 0.36, 0.03, x, 0.74, z, 0x6f9fbf);
    for (const e of [-0.32, 0.32]) g.cyl(0.09, 0.09, 0.05, x + 0.05, 0.74, z + e, 0x24272b, 9);
  }
  // Flags of the languages taught: German, English in plain colours
  for (let i = 0; i < 3; i++) g.box(1, 0.2, 0.03, x0 + 1.6, 1.5 + i * 0.2, z0 + 0.12, [0xe0b53a, 0xc9302c, 0x1b1d20][i]);
  g.box(1, 0.6, 0.03, x0 + 3.1, 1.5, z0 + 0.12, 0x27407a).box(1, 0.12, 0.04, x0 + 3.1, 1.74, z0 + 0.12, 0xf4f3ee).box(0.12, 0.6, 0.04, x0 + 3.1, 1.5, z0 + 0.12, 0xf4f3ee).box(1, 0.06, 0.05, x0 + 3.1, 1.77, z0 + 0.12, 0xc9302c).box(0.06, 0.6, 0.05, x0 + 3.1, 1.5, z0 + 0.12, 0xc9302c);
}

/** One row of computers along the window, for a narrow room. */
export function computerRow(g: Place, addWall: AddWall, x0: number, x1: number, z: number): void {
  const w = x1 - x0 - 0.8, cx = (x0 + x1) / 2, n = Math.floor(w / 1.05);
  block(g, addWall, w, 0.05, 0.7, cx, z, 0xe3e0d6, 0.8);
  g.box(w, 0.04, 0.7, cx, 0.71, z, 0xe3e0d6);
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 1.05;
    g.box(0.5, 0.32, 0.04, x, 0.92, z - 0.12, 0x1b1d20).box(0.46, 0.27, 0.05, x, 0.945, z - 0.115, i % 2 ? 0x4c9a78 : 0x3d7fb5).box(0.05, 0.18, 0.05, x, 0.75, z - 0.14, 0x1b1d20).box(0.4, 0.02, 0.14, x, 0.755, z + 0.15, 0x24272b);
    chair(g, x, z + 0.72, Math.PI, 0x2f5a7a, 0x3a3d40);
  }
}

/** Stairs to the upper floor, which is closed off by a folding grille. */
export function stairs(g: Place, addWall: AddWall, x0: number, x1: number, z: number): void {
  const n = Math.floor((x1 - x0 - 2) / 0.3), start = x1 - 1.3;
  for (let i = 0; i < n; i++) g.box(0.3, 0.17 * (i + 1), 1.7, start - (i + 0.5) * 0.3, 0.12, z, i % 2 ? 0xb4ad9c : 0xaaa392);
  for (let i = 0; i < 9; i++) g.bar([start + 0.05, 0.12, z - 0.85 + i * 0.2125], [start + 0.05, 2.2, z - 0.85 + i * 0.2125], 0.015, 0x6f8f86, 4);
  g.bar([start + 0.05, 2.2, z - 0.9], [start + 0.05, 2.2, z + 0.9], 0.025, 0x6f8f86).bar([start + 0.05, 1.1, z - 0.9], [start + 0.05, 1.1, z + 0.9], 0.02, 0x6f8f86);
  g.bar([start, 1.05, z + 0.88], [start - n * 0.3, 1.05 + n * 0.17, z + 0.88], 0.03, PINE);
  const [p, q] = [g.p(start - n * 0.3, 0, z), g.p(start, 0, z)];
  addWall(p[0], p[2], q[0], q[2], 1.8, 9);
}

/** Afternoon club: carpet with a road on it, cushions, games on low shelves, a table football. */
function club(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number): void {
  const m = (z0 + z1) / 2, cx = (x0 + x1) / 2;
  g.flat([[x0 + 1, z1 - 4.2], [x0 + 4.4, z1 - 4.2], [x0 + 4.4, z1 - 1], [x0 + 1, z1 - 1]], 0.135, 0x4f9a5b);
  g.flat([[x0 + 1.2, z1 - 2.9], [x0 + 4.2, z1 - 2.9], [x0 + 4.2, z1 - 2.3], [x0 + 1.2, z1 - 2.3]], 0.14, 0x5b6066);
  for (let i = 0; i < 5; i++) g.box(0.24, 0.12, 0.12, x0 + 1.5 + i * 0.55, 0.14, z1 - 2.6 + (i % 2 ? 0.12 : -0.12), [0xd8232a, 0x2f62a8, 0xf2c229, 0x3c9a55, 0xf4f3ee][i]);
  for (let i = 0; i < 9; i++) g.box(0.2, 0.2, 0.2, x0 + 3.2 + (i % 3) * 0.21, 0.14 + Math.floor(i / 3) * 0.2, z1 - 1.5, [0xd8232a, 0x2f62a8, 0xf2c229][(i * 2 + Math.floor(i / 3)) % 3]);
  block(g, addWall, 0.4, 0.9, 3.4, x0 + 0.35, m, PINE);
  for (let i = 0; i < 8; i++) g.box(0.36, 0.1 + (i % 3) * 0.05, 0.3, x0 + 0.36, 0.9, m - 1.5 + i * 0.42, BOOKS[i % 6]);
  // Table football
  const [tx, tz] = [x1 - 2, z1 - 2.4];
  block(g, addWall, 0.8, 0.3, 1.4, tx, tz, 0x7a4b2e, 0.95);
  g.box(0.8, 0.3, 1.4, tx, 0.65, tz, 0x7a4b2e).box(0.66, 0.02, 1.2, tx, 0.95, tz, 0x3f8f55);
  for (let i = 0; i < 6; i++) g.bar([tx - 0.65, 1.0, tz - 0.5 + i * 0.2], [tx + 0.65, 1.0, tz - 0.5 + i * 0.2], 0.012, 0xc9ced2, 4).box(0.05, 0.12, 0.03, tx + (i % 2 ? 0.14 : -0.14), 0.95, tz - 0.5 + i * 0.2, i % 2 ? 0xd8232a : 0x2f62a8);
  for (const s of [-1, 1]) for (const e of [-1, 1]) g.box(0.07, 0.65, 0.07, tx + s * 0.34, 0, tz + e * 0.62, 0x5b3a24);
  // Round table with crayons
  g.cyl(0.65, 0.65, 0.05, cx + 0.8, 0.6, z0 + 2.6, 0xe8d9a8, 16).cyl(0.06, 0.06, 0.6, cx + 0.8, 0, z0 + 2.6, 0x8b9094);
  for (let i = 0; i < 4; i++) chair(g, cx + 0.8 + Math.sin(i * 1.571) * 0.95, z0 + 2.6 + Math.cos(i * 1.571) * 0.95, i * 1.571 + Math.PI, [0xd8232a, 0x2f62a8, 0xf2c229, 0x3c9a55][i]);
  for (let i = 0; i < 6; i++) g.box(0.5, 0.38, 0.03, x0 + 1.2 + i * 0.75, 1.5 + (i % 2) * 0.08, z0 + 0.12, [0xf4d35e, 0x7fb7d9, 0xe88f7a, 0x9ccc8a, 0xf4f3ee, 0xd3b6e0][i]);
}

/** Workshop: benches with vices, a tool board, planks. */
function workshop(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number): void {
  for (const z of [z0 + 2.6, z0 + 5]) for (const x of [x0 + 2.2, x0 + 5]) {
    block(g, addWall, 1.7, 0.1, 0.8, x, z, 0xb98a55, 0.9);
    g.box(1.7, 0.1, 0.8, x, 0.78, z, 0xb98a55);
    for (const s of [-1, 1]) g.box(0.12, 0.78, 0.7, x + s * 0.7, 0, z, 0x7a5a38);
    g.box(0.16, 0.18, 0.2, x + 0.6, 0.88, z - 0.32, 0x3c6e8f).bar([x + 0.45, 0.95, z - 0.46], [x + 0.75, 0.95, z - 0.46], 0.012, 0xb9bdc1, 4);
  }
  g.box(0.04, 1.1, 2.8, x0 + 0.12, 1.1, (z0 + z1) / 2, 0xd8c49a);
  for (let i = 0; i < 9; i++) g.box(0.05, 0.3 + (i % 3) * 0.12, 0.05, x0 + 0.16, 1.4, (z0 + z1) / 2 - 1.2 + i * 0.3, i % 2 ? 0x8b9094 : 0xa8553a).box(0.05, 0.08, 0.16, x0 + 0.16, 1.66, (z0 + z1) / 2 - 1.2 + i * 0.3, 0x8b9094);
  for (let i = 0; i < 5; i++) g.box(0.03, 2.1, 0.16, x1 - 0.2 - i * 0.05, 0.12, z1 - 0.6 - i * 0.08, [0xd2a86c, 0xc79a63, 0xb98a55][i % 3], 0.02 * i);
}

/** Kitchenette for cookery lessons: units, cooker, sink and a table. */
function kitchenette(g: Place, addWall: AddWall, x0: number, x1: number, z0: number): void {
  const w = x1 - x0 - 1, cx = (x0 + x1) / 2;
  block(g, addWall, w, 0.86, 0.6, cx, z0 + 0.4, 0xe9e4d6);
  g.box(w + 0.04, 0.04, 0.64, cx, 0.86, z0 + 0.4, 0x6d675e);
  for (let i = 0; i < Math.floor(w / 0.6); i++) g.box(0.03, 0.05, 0.02, x0 + 0.95 + i * 0.6, 0.7, z0 + 0.72, 0x8b9094);
  g.box(0.6, 0.02, 0.5, cx - 1.2, 0.9, z0 + 0.4, 0x1b1d20).box(0.5, 0.02, 0.4, cx + 0.8, 0.9, z0 + 0.4, 0xc9ced2).bar([cx + 0.8, 0.9, z0 + 0.2], [cx + 0.8, 1.2, z0 + 0.2], 0.015, 0xc9ced2).bar([cx + 0.8, 1.2, z0 + 0.2], [cx + 0.8, 1.18, z0 + 0.38], 0.015, 0xc9ced2);
  for (let i = 0; i < 4; i++) g.cyl(0.08, 0.08, 0.012, cx - 1.35 + (i % 2) * 0.3, 0.915, z0 + 0.28 + (i > 1 ? 0.24 : 0), 0x4a4f55, 10);
  block(g, addWall, 1.9, 0.05, 0.8, cx, z0 + 2.7, 0xf0ead9, 0.8);
  g.box(1.9, 0.05, 0.8, cx, 0.7, z0 + 2.7, 0xf0ead9);
  for (const x of [-0.6, 0, 0.6]) for (const s of [-1, 1]) chair(g, cx + x, z0 + 2.7 + s * 0.7, s > 0 ? Math.PI : 0, 0xd98b3a);
}

/** Washbasins and cabins. */
function washroom(g: Place, addWall: AddWall, x0: number, x1: number, z0: number): void {
  const n = Math.floor((x1 - x0 - 0.4) / 1.05);
  for (let i = 0; i <= n; i++) g.box(0.04, 1.9, 1.3, x0 + 0.2 + i * 1.05, 0.15, z0 + 0.75, 0x8fb3a0);
  for (let i = 0; i < n; i++) g.box(0.8, 1.75, 0.04, x0 + 0.72 + i * 1.05, 0.25, z0 + 1.4, i % 2 ? 0xe7efe9 : 0xd6e6dc);
  const [p, q] = [g.p(x0 + 0.2, 0, z0 + 0.75), g.p(x0 + 0.2 + n * 1.05, 0, z0 + 0.75)];
  addWall(p[0], p[2], q[0], q[2], 1.3, 9);
}

/** Low places in a circle, a sensory corner and pictures: the room for children who need more help. */
function special(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number): void {
  const cx = (x0 + x1) / 2, m = (z0 + z1) / 2 + 0.3;
  for (const x of [cx - 2, cx + 1.2]) {
    g.cyl(0.6, 0.6, 0.05, x, 0.58, m, 0xbfe0c8, 14).cyl(0.05, 0.05, 0.58, x, 0, m, 0x8b9094);
    for (let i = 0; i < 3; i++) chair(g, x + Math.sin(i * 2.09) * 0.9, m + Math.cos(i * 2.09) * 0.9, i * 2.09 + Math.PI, 0xf2b84b);
  }
  block(g, addWall, 0.4, 0.9, 2.2, x0 + 0.35, m, PINE);
  g.ball(0.32, x1 - 0.8, 0.44, z0 + 0.9, 0x3f7fc1, 1, 10);
  for (let i = 0; i < 5; i++) g.box(0.42, 0.42, 0.03, x0 + 1.4 + i * 0.9, 1.55, z1 - 0.12, [0xf4d35e, 0x9ccc8a, 0x7fb7d9, 0xe88f7a, 0xd3b6e0][i]);
}

/** Where the south wing stands in the frame of the school: the same house as the north wing, one yard further. */
export const SOUTH: Pt = [0.03, 40.29];

/**
 * South wing (Skuteckého 57), its porch and the covered walk that joins it to the north wing. Outlines and heights are measured. The municipality's page
 * lists the rooms of the school (library, biology and chemistry, languages, two computer rooms, kitchenette, workshop, special class, afternoon club);
 * in which of the houses each of them is, how they lie and what stands in them is a guess.
 */
export function buildSouthWing(s: School, pts: { wing: Pt[]; porch: Pt[]; walk: Pt[] }): Room[] {
  const { out, inn, addWall, side, lining, row, twoFloors, lamp } = s, [X, Z] = SOUTH;
  const H = 8.34, C = 3.3, N = 6.2, S = 9.1, P = 3.02, PC = 2.75;
  const w = (a: Pt, b: Pt, h: number, c: number, holes: Opening[] = []) => side([a[0] + X, a[1] + Z], [b[0] + X, b[1] + Z], h, c, holes);
  const base = s.W(X, Z), YAW = Math.atan2(-(s.W(1, 0)[1] - s.W(0, 0)[1]), s.W(1, 0)[0] - s.W(0, 0)[0]);
  const g = inn.at(base[0], base[1], YAW), o = out.at(base[0], base[1], YAW);
  const glow = (x: number, z: number, y = 2.8) => { g.box(1.5, 0.05, 0.3, x, C - 0.06, z, 0xffffff); lamp(x + X, z + Z, y); };
  const upper = (from: number, to: number) => row(from, to, 4.7, 6.45);

  w([0, 0], [7.92, 0], H, C, twoFloors(0.3, 7.6));
  w([7.92, 0], [7.92, 0.75], H, C);
  // Way out to the yard between the wings
  w([7.92, 0.75], [36.73, 0.74], H, C, [...upper(0.4, 28.4), ...row(0.4, 16, 0.95, 2.7), { at: 18.2, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }, ...row(20.4, 28.4, 0.95, 2.7)]);
  w([36.73, 0.74], [36.73, 0], H, C);
  w([36.73, 0], [44.62, 0], H, C, twoFloors(0.3, 7.6));
  w([44.62, 0], [44.63, 5], H, C, twoFloors(0.8, 4.4));
  w([44.63, 5], [45.93, 5], H, C);
  w([45.93, 5], [45.93, 9.91], H, C, [{ at: 2.6, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  w([45.93, 9.91], [44.15, 9.91], H, C);
  w([44.15, 9.91], [44.15, 16.92], H, C, twoFloors(1, 6.4));
  w([44.15, 16.92], [0.31, 16.92], H, C, twoFloors(0.4, 43.4));
  w([0.31, 16.92], [0.3, 10.22], H, C, twoFloors(0.8, 6));
  w([0.3, 10.22], [0, 10.2], H, C);
  // Towards the street and the drive of the caretaker
  w([0, 10.2], [0, 0], H, C, [...upper(0.8, 9), { at: 2.55, w: 1.5, y0: 0, y1: 2.3, door: true, frame: GREEN }, ...row(4.4, 9.4, 0.95, 2.7)]);
  lining([45.96, 45.29], [45.96, 50.2], PC, { at: 2.6, w: 1.9 }, [1, 0]);
  plate(inn, pts.wing, 0.12, 0xc4beb0);
  plate(inn, pts.wing, C, 0xf5f3ec);
  // Dark boards behind the windows of the closed upper floor
  const dark = (a: Pt, b: Pt) => inn.quad(g.p(a[0], C + 0.05, a[1]), g.p(b[0], C + 0.05, b[1]), g.p(b[0], H - 0.1, b[1]), g.p(a[0], H - 0.1, a[1]), 0x39434a);
  dark([0.4, 1.3], [44.2, 1.3]); dark([0.8, 16.5], [43.8, 16.5]); dark([0.8, 0.5], [0.8, 16.5]); dark([43.75, 0.5], [43.75, 16.5]);

  // Corridor
  const wallCol = 0xf5efdc, inner = 0xf1ead2, low = 0x8fa9c4;
  const cross = (x: number, z0: number, z1: number) => partition(inn, g, addWall, [x, z0], [x, z1], C, inner);
  const along = (a: number, b: number, z: number, door?: number, wide = 1.05) => {
    partition(inn, g, addWall, [a, z], [b, z], C, wallCol, door === undefined ? undefined : { at: door - a, w: wide });
    const f = z === S ? -0.1 : 0.1;
    for (const [p, q] of door === undefined ? [[a, b]] : [[a, door - wide / 2 - 0.05], [door + wide / 2 + 0.05, b]]) if (q - p > 0.1) g.box(q - p, 1.25, 0.02, (p + q) / 2, 0.13, z + f, low);
  };
  along(0.4, 8.7, S, 7.4); along(8.7, 17.4, S, 16.1); along(17.4, 26.2, S, 24.9); along(26.2, 35, S, 33.7); along(35, 43.8, S, 36.4);
  along(0.3, 8.2, N, 6.9, 1.9); along(8.2, 17.4, N, 9.4); along(17.4, 24.2, N, 22.6, 1.5); along(24.2, 28.2, N, 26.2, 2.4); along(28.2, 36.4, N, 29.2); along(36.4, 44.3, N, 38);
  for (const x of [8.7, 17.4, 26.2, 35]) cross(x, S, 16.6);
  for (const x of [8.2, 17.4, 24.2, 28.2, 36.4]) cross(x, 1.1, N);
  for (const x of [4, 13, 21.8, 30.6, 39.4]) glow(x, (N + S) / 2);
  for (let i = 0; i < 14; i++) g.box(0.5, 0.38, 0.03, 9.2 + i * 1.05 + (i > 5 ? 1.6 : 0), 1.62 + (i % 2) * 0.07, S - 0.11, [0xf4d35e, 0x7fb7d9, 0xe88f7a, 0x9ccc8a, 0xf4f3ee, 0xd3b6e0][i % 6]);

  stairs(g, addWall, 0.5, 8, 2.1);
  workshop(g, addWall, 0.7, 8.6, S, 16.5);
  club(g, addWall, 8.8, 17.3, S, 16.5);
  for (const x of [17.5, 26.3, 35.1]) classroom(g, addWall, x, x + 8.5, S, 16.5, C);
  special(g, addWall, 8.3, 17.3, 1.1, N);
  // Cloakroom of the small ones, with low hooks
  for (const z of [2.6, 4.4]) {
    block(g, addWall, 4.6, 0.36, 0.4, 20.4, z, PINE);
    g.box(4.6, 1.4, 0.06, 20.4, 0, z, 0x8fa9c4);
    for (let i = 0; i < 13; i++) for (const e of [-0.12, 0.12]) if ((i * 5 + z * 10 + e * 40) % 3 > 0.7) g.box(0.24, 0.5, 0.12, 18.4 + i * 0.33, 0.8, z + e, [0xd8232a, 0x2f62a8, 0xf2c229, 0x3c9a55, 0xe07ab0][(i + Math.round(z)) % 5]);
  }
  washroom(g, addWall, 28.4, 36.2, 1.1);
  for (let i = 0; i < 3; i++) g.box(0.45, 0.14, 0.36, 31.6 + i * 0.9, 0.75, N - 0.3, 0xf6f7f7).box(0.4, 0.5, 0.02, 31.6 + i * 0.9, 1.3, N - 0.1, 0xb7cbd4);
  kitchenette(g, addWall, 36.6, 44.2, 0.4);
  g.flat([[25.1, 1.2], [27.1, 1.2], [27.1, 2.3], [25.1, 2.3]], 0.135, 0x3b4148);
  for (const x of [4.6, 13, 21.8, 30.6, 39.4]) glow(x, 12.8);
  for (const x of [5, 12.8, 20.6, 26.2, 32.3, 40.4]) glow(x, 3.4);
  // Step at the door to the yard, a small roof over the one towards the street
  o.box(2.6, 0.1, 1, 26.1, 0, 0.25, 0xb6b2a8).box(1.1, 0.1, 2.2, -0.55, 0, 7.65, 0xb6b2a8).box(1.2, 0.1, 2.4, -0.6, 2.55, 7.65, GREEN);

  // Porch at the east end; the concrete path round the corner of the house starts at its door
  side([45.96, 45], [49.93, 45], P, PC, [{ at: 2.75, w: 1.7, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  side([49.93, 45], [49.83, 50.4], P, PC, [{ at: 3, w: 1.6, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  side([49.83, 50.4], [45.96, 50.5], P, PC, row(0.6, 3.4, 1, 2.3, 1.5, 2.6));
  plate(inn, pts.porch, 0.12, 0xb9b3a4);
  plate(inn, pts.porch, PC, 0xf4f1e8);
  lamp(48, 47.8, 2.4);

  covered(s, pts.walk);
  return [
    { id: 'schoolSouth', sk: 'ZŠ Gajary – južný pavilón', en: 'Gajary School – south wing', pts: pts.wing, top: C },
    { id: 'schoolSouthDoor', sk: 'ZŠ Gajary – vstup do južného pavilónu', en: 'Gajary School – south entrance', pts: pts.porch, top: PC },
    { id: 'schoolWalk', sk: 'Krytá chodba medzi pavilónmi', en: 'Covered walk between the wings', pts: pts.walk, top: 2.7 },
  ];
}

/** Covered walk along the yard. The roof of patched metal sheets is on the orthophoto; that it stands open on posts, with a rail, is a guess. */
function covered(s: School, pts: Pt[]): void {
  const { o, out, addWall, g, lamp } = s, [x0, x1, z0, z1] = [47.55, 50.9, 10.5, 39.7], STEEL = 0x6f7a72;
  plate(out, pts, 0.1, 0xb3aea3);
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    for (const x of [x0, x1]) o.box(0.1, 2.75, 0.1, x, 0, z, STEEL);
    o.bar([x0, 2.68, z], [x1, 2.68, z], 0.05, STEEL, 4);
  }
  for (const x of [x0, x1]) o.box(0.1, 0.12, z1 - z0, x, 2.7, (z0 + z1) / 2, STEEL);
  // Rails, with two gaps towards the yard
  const rail = (x: number, a: number, b: number) => {
    for (const y of [0.5, 1]) o.bar([x, y, a], [x, y, b], 0.028, STEEL);
    const [p, q] = [g.p(x, 0, a), g.p(x, 0, b)];
    addWall(p[0], p[2], q[0], q[2], 0.12, 1.05);
  };
  rail(x1, z0, z1);
  for (const [a, b] of [[z0, z0 + 6.5], [z0 + 9.8, z1 - 9.8], [z1 - 6.5, z1]]) rail(x0, a, b);
  // Sheets: grey ones, and rusty ones where the photo shows them
  for (let i = 0; i < 32; i++) {
    const z = 10.9 + i * 1.07, t = (z - 10.3) / 34.7, rust = t < 0.22 ? i % 2 === 0 : (t > 0.4 && t < 0.47) || (t > 0.86 && i % 2 === 0);
    o.box(3.5 - (z > 40 ? 0.9 : 0), 0.03, 0.98, 49.2 - (z > 40 ? 0.45 : 0), 2.96 + (i % 2) * 0.012, z, rust ? 0x8d5a44 : t < 0.4 ? 0xaeb6b6 : 0xc3c9ca);
  }
  for (const z of [15, 25, 35]) lamp(49.2, z, 2.5);
}

/** School canteen, a newer house between the wings and Športová. Outline from OpenStreetMap; height, doors, windows and the inside are guesses. */
export function buildCanteen(s: School, pts: Pt[]): Room {
  const { out, inn, addWall } = s;
  const nw = pts.reduce((a, b) => (b[1] < a[1] ? b : a)), ne = pts.filter((p) => p !== nw).reduce((a, b) => (b[1] < a[1] ? b : a));
  const L = Math.hypot(ne[0] - nw[0], ne[1] - nw[1]), yaw = Math.atan2(-(ne[1] - nw[1]), ne[0] - nw[0]);
  const g = inn.at(nw[0], nw[1], yaw), o = out.at(nw[0], nw[1], yaw), D = 26.55, H = 4.6, C = 3.2, K = 18.4;
  const Q = (x: number, z: number): Pt => { const p = g.p(x, 0, z); return [p[0], p[2]]; };
  const skin = { out: 0xefece4, inn: 0xf6f1e2, plinth: 0x8f8a80 };
  const w = (a: Pt, b: Pt, holes: Opening[]) => wall(out, inn, addWall, Q(...a), Q(...b), H, skin, holes, C);
  w([0, 0], [L, 0], s.row(0.8, L - 0.8, 0.95, 2.6, 1.8, 3));
  w([L, 0], [L, D], [...s.row(0.6, 12.6, 0.95, 2.6, 1.8, 3), { at: 14.6, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }, ...s.row(18.8, 26, 1.4, 2.6, 1.2, 3)]);
  w([L, D], [0, D], [...s.row(0.6, 8, 1.4, 2.6, 1.2, 3), { at: 10.4, w: 1.2, y0: 0, y1: 2.3, door: true, frame: 0x8b9094 }]);
  w([0, D], [0, 0], [...s.row(0.6, 7.6, 1.4, 2.6, 1.2, 3), { at: 10.2, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }, ...s.row(12.2, 26, 0.95, 2.6, 1.8, 3)]);
  plate(inn, pts, 0.12, 0xcbb79a);
  plate(inn, pts, C, 0xf6f4ee);
  for (const [x, z] of [[0, 16.35], [L, 14.6]]) o.box(1.3, 0.1, 2.6, x + (x ? 0.65 : -0.65), 0, z, 0xb6b2a8).box(1.4, 0.1, 2.8, x + (x ? 0.7 : -0.7), 2.55, z, GREEN);

  // Hatch to the kitchen, with a rail for the trays
  partition(inn, g, addWall, [0.3, K], [4.4, K], C, skin.inn);
  partition(inn, g, addWall, [9.4, K], [L - 0.3, K], C, skin.inn, { at: 1.4, w: 1.05 });
  g.box(5, C - 2.1, 0.16, 6.9, 2.1, K, skin.inn);
  block(g, addWall, 5, 0.95, 0.6, 6.9, K, 0xe3e6e7);
  g.box(5, 0.04, 0.9, 6.9, 0.95, K - 0.1, 0xc9ced2);
  for (const z of [-0.62, -0.74, -0.86]) g.bar([4.5, 0.86, K + z], [9.3, 0.86, K + z], 0.014, 0xc9ced2, 4);
  for (let i = 0; i < 4; i++) g.cyl(0.2, 0.2, 0.22, 5.1 + i * 0.62, 0.99, K + 0.02, 0xaeb4b8, 12).cyl(0.17, 0.17, 0.02, 5.1 + i * 0.62, 1.2, K + 0.02, [0xc98a3c, 0x7f9a3f, 0xe8d9a8, 0xa8452e][i], 12);
  for (let i = 0; i < 7; i++) g.cyl(0.12, 0.13, 0.015, 8.4, 0.99 + i * 0.018, K - 0.05, 0xf6f7f7, 12);
  g.box(2, 0.9, 0.04, 2.3, 1.2, K - 0.1, 0x24372c).box(1.5, 0.05, 0.05, 2.3, 1.85, K - 0.1, 0xe9ede8).box(1.1, 0.04, 0.05, 2.1, 1.65, K - 0.1, 0xe9ede8).box(1.3, 0.04, 0.05, 2.2, 1.45, K - 0.1, 0xe9ede8);
  // Tables for six
  for (const x of [2.6, 6.55, 10.5]) for (const z of [2.6, 5.9, 9.2, 12.4]) {
    if (z > 12 && x !== 6.55) continue;
    block(g, addWall, 1.8, 0.05, 0.8, x, z, 0xd9c08c, 0.8);
    g.box(1.8, 0.05, 0.8, x, 0.7, z, 0xd9c08c);
    for (const e of [-0.8, 0.8]) g.box(0.05, 0.7, 0.6, x + e, 0, z, 0x5d6a72);
    for (const e of [-0.6, 0, 0.6]) for (const t of [-1, 1]) chair(g, x + e, z + t * 0.72, t > 0 ? Math.PI : 0, (z * 10) % 2 < 1 ? 0x3f7f6a : 0xd98b3a, 0x5d6a72);
    g.cyl(0.07, 0.09, 0.2, x, 0.75, z, 0xd4e3ea, 9);
  }
  // Kitchen: boiling pans, stove, sink, shelves
  for (const x of [2, 3.4]) g.cyl(0.5, 0.5, 0.85, x, 0.12, D - 1.2, 0xb9bfc3, 16).cyl(0.52, 0.52, 0.06, x, 0.97, D - 1.2, 0xd5dadd, 16);
  block(g, addWall, 2.8, 0.9, 1, 2.7, D - 1.2, 0xaeb4b8, 1);
  block(g, addWall, 2.4, 0.88, 0.9, 6.4, 22.6, 0xc3c9cc);
  for (let i = 0; i < 6; i++) g.cyl(0.14, 0.14, 0.02, 5.6 + (i % 3) * 0.75, 0.88, 22.4 + (i > 2 ? 0.4 : 0), 0x24272b, 10);
  g.cyl(0.24, 0.24, 0.3, 6.35, 0.9, 22.4, 0xc9ced2, 12);
  block(g, addWall, 0.6, 0.88, 4, L - 0.7, 22.6, 0xc3c9cc);
  block(g, addWall, 0.45, 1.9, 2.4, 0.6, 21.6, 0x9aa3a8);
  for (const [x, z] of [[3.6, 4], [9.5, 4], [3.6, 11], [9.5, 11], [6.5, 16.6], [6.5, 22]]) {
    g.box(1.6, 0.05, 0.3, x, C - 0.06, z, 0xffffff);
    const p = g.p(x, 0, z);
    s.lamp(...toSchool(s, p[0], p[2]), 2.7);
  }
  return { id: 'canteen', sk: 'Školská jedáleň', en: 'School canteen', pts, top: C };
}

/** World point in the frame of the school. */
export function toSchool(s: Pick<School, 'W'>, x: number, z: number): Pt {
  const o = s.W(0, 0), i = s.W(1, 0), c = i[0] - o[0], k = i[1] - o[1], [dx, dz] = [x - o[0], z - o[1]];
  return [dx * c + dz * k, -dx * k + dz * c];
}
