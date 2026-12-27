import type { AddWall } from './Fences';
import { ENTERABLE, block, chair, partition, plate, wall, type Opening, type Room } from './Interiors';
import type { Kit, Place } from './Kit';
import { buildCanteen, buildSouthWing, computerRow, languages, library, stairs, type School } from './SchoolRooms';

type Pt = [number, number];

/** All parts of the school stand square to each other: X along the wings, away from Športová, Z from the street into the grounds. */
const O: Pt = [159.04, -12.48];
const YAW = -0.28563;

export const PINE = 0xc79a63, FRAME = 0xf3f2ee, GREEN = 0x2f6f5e;
const PARQUET = 0xc08d54;

/**
 * Základná škola: lobby at the end of the path from the gate, north wing and gym here; south wing, covered walk and canteen in SchoolRooms.ts. Outlines,
 * heights and the way the parts join are measured (lidar, orthophoto). Which rooms the school has is from the municipality's page; no picture of the
 * inside was available, so where they are, the furniture and the places of windows and doors are invented.
 */
export function buildSchool(out: Kit, inn: Kit, addWall: AddWall, lamps: { x: number; y: number; z: number }[], outline: (id: number) => Pt[] | null): Room[] {
  const parts = {
    wing: outline(ENTERABLE.school), lobby: outline(ENTERABLE.schoolLobby), link: outline(ENTERABLE.schoolLink),
    changing: outline(ENTERABLE.gymChanging), gym: outline(ENTERABLE.gym),
    south: outline(ENTERABLE.schoolSouth), porch: outline(ENTERABLE.schoolSouthDoor), walk: outline(ENTERABLE.schoolWalk), canteen: outline(ENTERABLE.canteen),
  };
  if (!parts.wing || !parts.lobby || !parts.link || !parts.changing || !parts.gym) return [];
  const g = inn.at(O[0], O[1], YAW), o = out.at(O[0], O[1], YAW);
  const W = (x: number, z: number): Pt => { const p = g.p(x, 0, z); return [p[0], p[2]]; };
  const rect = (x0: number, z0: number, x1: number, z1: number): Pt[] => [W(x0, z0), W(x1, z0), W(x1, z1), W(x0, z1)];
  const lamp = (x: number, z: number, y: number) => { const p = g.p(x, 0, z); lamps.push({ x: p[0], y, z: p[2] }); };
  const plaster = { out: 0xf1eee6, inn: 0xf3efe2, plinth: 0x9a948a };
  const side = (a: Pt, b: Pt, h: number, ceiling: number, holes: Opening[] = []) => wall(out, inn, addWall, W(...a), W(...b), h, plaster, holes, ceiling);
  /** The outer face of a wall that a lower room leans against, painted like that room. `n` points from the wall into the room. */
  const lining = (a: Pt, b: Pt, h: number, door: { at: number; w: number }, n: Pt) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (l: number, y: number) => g.p(a[0] + ((b[0] - a[0]) * l) / len + n[0] * 0.02, y, a[1] + ((b[1] - a[1]) * l) / len + n[1] * 0.02);
    for (const [l0, l1, y0] of [[0, door.at - door.w / 2, 0], [door.at + door.w / 2, len, 0], [door.at - door.w / 2, door.at + door.w / 2, 2.3]]) inn.quad(at(l0, y0), at(l1, y0), at(l1, h), at(l0, h), plaster.inn);
  };
  const row = (from: number, to: number, y0: number, y1: number, w = 1.6, gap = 2.9): Opening[] => {
    const n = Math.max(1, Math.floor((to - from) / gap));
    return Array.from({ length: n }, (_, i) => ({ at: from + ((i + 0.5) * (to - from)) / n, w, y0, y1, frame: FRAME }));
  };
  const twoFloors = (from: number, to: number): Opening[] => [...row(from, to, 0.95, 2.7), ...row(from, to, 4.7, 6.45)];

  // ---- Lobby and link
  const LC = 2.9;
  side([47.69, -1.75], [68.04, -1.75], 3.21, LC, [{ at: 1.7, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }, ...row(4, 20, 1, 2.4, 1.5, 2.7)]);
  side([68.04, -1.75], [68.04, 0.46], 3.21, LC);
  side([60.4, 0.15], [54.82, 0.15], 3.21, LC, row(0.4, 5.2, 1, 2.4, 1.5, 2.6));
  side([54.82, 0.15], [54.82, 1.4], 3.21, LC);
  side([54.82, 1.4], [50.83, 1.4], 3.21, LC, row(0.4, 3.6, 1, 2.4));
  side([50.83, 1.4], [50.83, 4.95], 3.21, LC);
  side([50.83, 4.95], [49.64, 4.95], 3.21, LC);
  side([47.69, 4.95], [47.69, -1.75], 3.21, LC, row(2, 6.4, 1, 2.4));
  side([49.64, 4.95], [49.64, 10.2], 4.6, LC, row(0.6, 4.8, 1, 2.4));
  side([49.64, 10.2], [44.9, 10.2], 4.6, LC, [{ at: 1.1, w: 1.6, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  side([44.9, 4.95], [47.69, 4.95], 4.6, LC);
  for (const p of [rect(47.69, -1.75, 54.82, 1.4), rect(47.69, 1.4, 50.83, 4.95), rect(54.82, -1.75, 68.04, 0.46), rect(44.9, 4.95, 49.64, 10.2)]) {
    plate(inn, p, 0.12, 0xb9b3a4);
    plate(inn, p, LC, 0xf4f1e8);
  }
  g.flat([[48.6, -1.35], [50.4, -1.35], [50.4, 0.2], [48.6, 0.2]], 0.13, 0x3b4148);
  // Notice board, bell, trophy cabinet
  g.box(0.05, 1.1, 2, 47.99 + 0.05, 1.2, 3.3, 0x5b4632).box(0.06, 0.95, 1.85, 48.05, 1.27, 3.3, 0x3f6b4a);
  for (let i = 0; i < 6; i++) g.box(0.07, 0.3, 0.24, 48.06, 1.32 + (i % 2) * 0.42, 2.65 + i * 0.26, [0xf4f3ee, 0xf2df8a, 0xcfe3f2, 0xf0c5b8][i % 4]);
  block(g, addWall, 1.6, 0.9, 0.35, 53, 0.9, PINE);
  for (let i = 0; i < 6; i++) g.cyl(0.05, 0.03, 0.05, 52.4 + i * 0.24, 0.9, 0.9, 0x5b4632, 7).cyl(0.03, 0.09, 0.2 + (i % 3) * 0.06, 52.4 + i * 0.24, 0.95, 0.9, 0xd9b04c, 8);
  lamp(49.5, 1.5, 2.5);
  lamp(60, -0.7, 2.5);
  // Canopy over the entrance
  o.box(2.8, 0.12, 1.4, 49.4, 2.62, -2.45, 0x2f6f5e).bar([48.2, 0, -3], [48.2, 2.62, -3], 0.04, 0xb9bdc1).bar([50.6, 0, -3], [50.6, 2.62, -3], 0.04, 0xb9bdc1);

  // ---- North wing: corridor in the middle, classrooms towards the garden
  const H = 8.32, C = 3.3;
  side([0, 0], [7.89, 0], H, C, twoFloors(0.3, 7.6));
  side([7.89, 0], [7.89, 1], H, C);
  side([7.89, 1], [36.7, 1], H, C, twoFloors(0.4, 28.4));
  side([36.7, 1], [36.7, 0], H, C);
  side([36.7, 0], [44.6, 0], H, C, twoFloors(0.3, 7.6));
  side([44.6, 0], [44.6, 4.9], H, C, twoFloors(0.8, 4.4));
  side([44.6, 4.9], [44.9, 4.9], H, C);
  side([44.9, 4.9], [44.9, 9.91], H, C, [{ at: 2.6, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  side([44.9, 9.91], [44.11, 9.91], H, C);
  side([44.11, 9.91], [44.11, 17.18], H, C, twoFloors(1, 6.4));
  side([44.11, 17.18], [0.53, 17.18], H, C, twoFloors(0.4, 43.2));
  side([0.53, 17.18], [0.53, 9.91], H, C, twoFloors(1, 6.4));
  side([0.53, 9.91], [0, 9.91], H, C);
  // Door at the end of the corridor, towards the canteen
  side([0, 9.91], [0, 0], H, C, [...row(0.8, 9, 4.7, 6.45), { at: 2.26, w: 1.9, y0: 0, y1: 2.3, door: true, frame: GREEN }, ...row(4, 9.4, 0.95, 2.7)]);
  lining([44.92, 4.95], [44.92, 9.91], LC, { at: 2.55, w: 1.9 }, [1, 0]);
  // Dark boards behind the windows of the closed upper floor
  for (const [a, b, n] of [[[0.4, 0.75], [44.2, 0.75], 1], [[0.9, 16.8], [43.7, 16.8], 1], [[0.95, 1], [0.95, 16.6], 0], [[43.7, 1], [43.7, 16.6], 0]] as [Pt, Pt, number][]) {
    const [y0, y1] = [C + 0.05, H - 0.1];
    inn.quad(g.p(a[0], y0, a[1] + (n && a[1] < 5 ? 0.7 : 0)), g.p(b[0], y0, b[1] + (n && b[1] < 5 ? 0.7 : 0)), g.p(b[0], y1, b[1] + (n && b[1] < 5 ? 0.7 : 0)), g.p(a[0], y1, a[1] + (n && a[1] < 5 ? 0.7 : 0)), 0x39434a);
  }
  const N = 6.2, S = 9.1, END = 17.4;
  plate(inn, parts.wing, 0.12, 0xc4beb0);
  plate(inn, parts.wing, C, 0xf5f3ec);
  const low = 0x8fb3a0;
  // Corridor walls with a painted lower half
  partition(inn, g, addWall, [END, S], [26.2, S], C, plaster.inn, { at: 7.2, w: 1.05 });
  partition(inn, g, addWall, [26.2, S], [35, S], C, plaster.inn, { at: 7.2, w: 1.05 });
  partition(inn, g, addWall, [35, S], [43.8, S], C, plaster.inn, { at: 1.6, w: 1.05 });
  partition(inn, g, addWall, [END, N], [36.4, N], C, plaster.inn, { at: 15.6, w: 2.4 });
  partition(inn, g, addWall, [36.4, N], [44.4, N], C, plaster.inn, { at: 2, w: 1.05 });
  partition(inn, g, addWall, [0.4, S], [8.7, S], C, plaster.inn, { at: 7, w: 1.05 });
  partition(inn, g, addWall, [8.7, S], [END, S], C, plaster.inn, { at: 7.4, w: 1.05 });
  partition(inn, g, addWall, [0.3, N], [8.2, N], C, plaster.inn, { at: 6.6, w: 1.9 });
  partition(inn, g, addWall, [8.2, N], [END, N], C, plaster.inn, { at: 1.2, w: 1.05 });
  partition(inn, g, addWall, [END, S], [END, 17], C, plaster.inn);
  partition(inn, g, addWall, [END, 1.1], [END, N], C, plaster.inn);
  partition(inn, g, addWall, [8.7, S], [8.7, 17], C, 0xf1ead2);
  partition(inn, g, addWall, [8.2, 1.1], [8.2, N], C, 0xf1ead2);
  for (const x of [26.2, 35]) partition(inn, g, addWall, [x, S], [x, 16.9], C, 0xf1ead2);
  partition(inn, g, addWall, [36.4, 1.1], [36.4, N], C, 0xf1ead2);
  partition(inn, g, addWall, [27.6, 1.2], [27.6, N], C, 0xf1ead2);
  const strip = (x0: number, x1: number, z: number) => g.box(x1 - x0, 1.25, 0.02, (x0 + x1) / 2, 0.13, z, low);
  for (const [x0, x1] of [[0.5, 6.8], [8, 15.5], [16.7, 24], [25.2, 32.8], [34, 36], [37.2, 43.7]]) strip(x0, x1, S - 0.1);
  for (const [x0, x1] of [[0.4, 5.9], [7.9, 8.8], [10, 31.7], [34.3, 37.8], [39, 44.3]]) strip(x0, x1, N + 0.1);
  stairs(g, addWall, 0.5, 8, 2.1);
  for (const x of [4, 12.5, 21, 28, 35, 41]) {
    g.box(1.2, 0.05, 0.3, x, C - 0.06, (N + S) / 2, 0xffffff);
    lamp(x, (N + S) / 2, 2.8);
  }
  // Pictures along the corridor
  for (let i = 0; i < 12; i++) g.box(0.6, 0.45, 0.03, 18.6 + i * 1.1, 1.6 + (i % 2) * 0.06, N + 0.11, [0xf4d35e, 0x7fb7d9, 0xe88f7a, 0x9ccc8a, 0xf4f3ee][i % 5]);

  library(g, addWall, 0.9, 8.6, S, 16.85);
  languages(g, addWall, 8.8, END - 0.1, S, 16.85);
  computerRow(g, addWall, 8.3, END - 0.1, 1.9);
  classroom(g, addWall, 35.1, 43.6, S, 16.85, C);
  computers(g, addWall, 26.3, 34.9, S, 16.85, C);
  science(g, addWall, END + 0.1, 26.1, S, 16.85, C);
  for (const x of [4.8, 13, 21.6, 30.6, 39.4]) { g.box(1.6, 0.05, 0.3, x, C - 0.06, 11, 0xffffff).box(1.6, 0.05, 0.3, x, C - 0.06, 14.6, 0xffffff); lamp(x, 12.8, 2.8); }

  // Cloakroom: rows of hooks with coats, benches and slippers below
  for (const x of [28.9, 31.2]) {
    block(g, addWall, 0.4, 0.42, 3.2, x, 3, PINE, 1.6);
    g.box(0.06, 1.7, 3.2, x, 0, 3, 0x8fb3a0);
    for (let i = 0; i < 10; i++) for (const e of [-0.12, 0.12]) if ((i * 7 + x * 10 + e * 50) % 3 > 0.6) g.box(0.12, 0.6, 0.22, x + e, 0.95, 1.6 + i * 0.31, [0x39465c, 0xb5413b, 0x55613c, 0xd9a441, 0x6a4c86][(i + Math.round(x)) % 5]);
  }
  // Staff room
  block(g, addWall, 2.6, 0.74, 1.1, 40.6, 3.2, 0xb08251, 0.8);
  for (const [x, z, r] of [[39.8, 2.35, 0], [41.4, 2.35, 0], [39.8, 4.05, Math.PI], [41.4, 4.05, Math.PI]]) chair(g, x, z, r, 0x2f5a7a);
  block(g, addWall, 0.4, 1.9, 2.4, 36.8, 3.4, 0x8a6a45);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) g.box(0.24, 0.26, 0.07, 36.98, 0.3 + r * 0.42, 2.35 + k * 0.16, [0x27466b, 0x7a2e2b, 0xe5dfd0, 0x3f5d3b][(k * 5 + r) % 4]);
  g.box(0.5, 0.35, 0.35, 43.6, 0.9, 5.6, 0x2b2d31).box(0.7, 0.9, 0.5, 43.6, 0, 5.6, PINE);
  lamp(40.6, 3, 2.8);

  // ---- Changing rooms beside the gym
  const B = 6.98;
  side([60.4, 0.46], [66.6, 0.46], B, LC, [{ at: 1.9, w: 1.5, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  lining([60.4, 0.44], [66.6, 0.44], LC, { at: 1.9, w: 1.5 }, [0, -1]);
  side([66.6, 18.42], [60.44, 18.42], B, LC, [{ at: 3, w: 1.3, y0: 0, y1: 2.2, door: true, frame: 0x6b7075 }]);
  side([60.44, 18.42], [60.4, 0.46], B, LC, row(1, 17, 1.7, 2.4, 1.2));
  plate(inn, parts.changing, 0.12, 0xb7b9b6);
  plate(inn, parts.changing, LC, 0xf3f2ee);
  for (const z of [6.4, 12.4]) partition(inn, g, addWall, [60.7, z], [66.5, z], LC, 0xe6ebe8, { at: 4.6, w: 1.3 });
  for (const z of [3.4, 15.6]) {
    block(g, addWall, 0.4, 0.44, 4.2, 61, z, PINE);
    g.box(0.05, 0.1, 4.2, 60.76, 1.6, z, PINE);
    for (let i = 0; i < 9; i++) if (i % 3) g.box(0.12, 0.55, 0.3, 60.84, 1.02, z - 1.9 + i * 0.46, [0xd8232a, 0x2f62a8, 0xf4f3ee, 0x26282b][i % 4]);
    lamp(63.5, z, 2.6);
  }
  for (let i = 0; i < 7; i++) block(g, addWall, 0.45, 1.8, 0.4, 61, 7.6 + i * 0.6, i % 2 ? 0x7fa3b5 : 0x8fb0c0);
  lamp(63.5, 9.4, 2.6);

  // ---- Gym
  const G = 8.79, GC = 7.6;
  const high = (len: number): Opening[] => row(1.2, len - 1.2, 4, 6.4, 3.1, 4);
  side([66.6, 0.74], [97.3, 0.74], G, GC, high(30.7));
  side([97.3, 0.74], [97.3, 18.17], G, GC);
  side([97.3, 18.17], [66.62, 18.43], G, GC, high(30.7));
  side([66.6, 18.43], [66.6, 0.44], G, GC, [{ at: 8.8, w: 1.7, y0: 0, y1: 2.3, door: true, frame: GREEN }]);
  lining([66.58, 18.4], [66.58, 0.46], LC, { at: 8.8, w: 1.7 }, [-1, 0]);
  plate(inn, parts.gym, 0.12, PARQUET);
  plate(inn, parts.gym, GC, 0xe9e7e0);
  sportsHall(g, addWall, GC);
  for (const x of [73, 82, 91]) lamp(x, 9.5, 5.5);

  const school: School = { out, inn, addWall, g, o, W, lamp, side, lining, row, twoFloors };
  const more = parts.south && parts.porch && parts.walk ? buildSouthWing(school, { wing: parts.south, porch: parts.porch, walk: parts.walk }) : [];
  if (parts.canteen) more.push(buildCanteen(school, parts.canteen));
  return [
    ...more,
    { id: 'schoolLobby', sk: 'ZŠ Gajary – vstup', en: 'Gajary School – entrance', pts: parts.lobby, top: LC },
    { id: 'schoolLink', sk: 'ZŠ Gajary – vstup', en: 'Gajary School – entrance', pts: parts.link, top: LC },
    { id: 'school', sk: 'Základná škola Gajary', en: 'Gajary Primary School', pts: parts.wing, top: C },
    { id: 'gymChanging', sk: 'Telocvičňa – šatne', en: 'Gym – changing rooms', pts: parts.changing, top: LC },
    { id: 'gym', sk: 'Telocvičňa ZŠ', en: 'School gym', pts: parts.gym, top: GC },
  ];
}

/** Board on the wall towards `x1`, seen from the desks. */
export function blackboard(g: Place, x: number, z: number): void {
  g.box(0.05, 1.3, 3.4, x, 0.95, z, 0x7a5a38).box(0.06, 1.18, 3.26, x - 0.02, 1.01, z, 0x1f4a38);
  for (const [y, w, o] of [[1.95, 1.4, -0.7], [1.75, 0.9, -0.95], [1.5, 1.9, -0.4], [1.5, 0.5, 1.1]]) g.box(0.07, 0.03, w, x - 0.03, y, z + o, 0xe9ede8);
  g.box(0.12, 0.03, 3.3, x - 0.08, 0.93, z, 0x7a5a38);
}

export function desks(g: Place, addWall: AddWall, xs: number[], zs: number[], top: number): void {
  for (const x of xs) for (const z of zs) {
    block(g, addWall, 0.55, 0.04, 1.2, x, z, top, 0.8);
    g.box(0.55, 0.04, 1.2, x, 0.7, z, top);
    for (const e of [-0.5, 0.5]) g.box(0.4, 0.68, 0.04, x, 0.04, z + e, 0x5d6a72);
    for (const e of [-0.3, 0.3]) chair(g, x - 0.55, z + e, Math.PI / 2, PINE, 0x5d6a72);
  }
}

/** Rows of desks looking at the blackboard. */
export function classroom(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number, h: number): void {
  const m = (z0 + z1) / 2;
  blackboard(g, x1 - 0.05, m);
  desks(g, addWall, [x0 + 2.3, x0 + 3.9, x0 + 5.5], [z0 + 2.6, z0 + 4.4, z0 + 6.2], 0xd2a86c);
  block(g, addWall, 0.7, 0.76, 1.4, x1 - 1.4, z1 - 1.5, PINE);
  // Map of Slovakia, clock, plants on the sills
  g.box(2.2, 1.2, 0.03, x0 + 2, 1.35, z0 + 0.12, 0xe9e3cd).box(1.6, 0.55, 0.05, x0 + 2, 1.65, z0 + 0.12, 0x8fb573);
  g.cyl(0.16, 0.16, 0.03, x1 - 0.12, h - 0.55, m, 0xf4f3ee, 12);
  for (let i = 0; i < 5; i++) g.cyl(0.08, 0.06, 0.12, x0 + 1 + i * 1.6, 0.97, z1 - 0.12, 0xa8553a, 7).plant('shrub', x0 + 1 + i * 1.6, 1.06, z1 - 0.12, 0.3, 0.32);
}

function computers(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number, h: number): void {
  for (const z of [z1 - 0.7, z0 + 4.4]) {
    block(g, addWall, 6.2, 0.05, 0.7, (x0 + x1) / 2 - 0.4, z, 0xe3e0d6, 0.8);
    g.box(6.2, 0.04, 0.7, (x0 + x1) / 2 - 0.4, 0.71, z, 0xe3e0d6);
    for (let i = 0; i < 6; i++) {
      const x = x0 + 1.3 + i * 1.05;
      g.box(0.5, 0.32, 0.04, x, 0.92, z + 0.12, 0x1b1d20).box(0.46, 0.27, 0.05, x, 0.945, z + 0.115, i % 2 ? 0x3d7fb5 : 0x4c9a78).box(0.05, 0.18, 0.05, x, 0.75, z + 0.14, 0x1b1d20).box(0.4, 0.02, 0.14, x, 0.755, z - 0.15, 0x2b2d31);
      chair(g, x, z - 0.72, 0, 0x2f5a7a, 0x3a3d40);
    }
  }
  g.box(0.03, 1.4, 2.2, x1 - 0.12, 1.1, (z0 + z1) / 2, 0xfbfbfa).box(0.3, 0.14, 0.3, x1 - 2.6, h - 0.35, (z0 + z1) / 2, 0xe3e4e6);
}

/** Science room with a skeleton that has seen every pupil since the 1970s. */
function science(g: Place, addWall: AddWall, x0: number, x1: number, z0: number, z1: number, h: number): void {
  const m = (z0 + z1) / 2;
  blackboard(g, x1 - 0.05, m);
  desks(g, addWall, [x0 + 2.4, x0 + 4.4], [z0 + 2.6, z0 + 4.4, z0 + 6.2], 0x4a4f55);
  block(g, addWall, 0.45, 1.8, 3, x0 + 0.4, m, 0x8a6a45);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) g.cyl(0.05, 0.03 + (k % 3) * 0.01, 0.2, x0 + 0.64, 0.35 + r * 0.4, m - 1.3 + k * 0.32, [0x7fb7d9, 0xd9a441, 0x9ccc8a, 0xd8d6cc][(k + r) % 4], 6);
  const [x, z, bone] = [x1 - 0.8, z1 - 0.9, 0xeee8d4];
  g.cyl(0.18, 0.18, 0.04, x, 0.12, z, 0x3a3d40, 9).bar([x, 0.14, z - 0.1], [x, 1.6, z - 0.1], 0.015, 0x3a3d40).ball(0.11, x, 1.66, z, bone, 1.2).bar([x, 0.95, z], [x, 1.52, z], 0.03, bone);
  for (let i = 0; i < 5; i++) g.box(0.3 - i * 0.02, 0.025, 0.18, x, 1.12 + i * 0.07, z, bone);
  g.box(0.26, 0.12, 0.14, x, 0.9, z, bone);
  for (const s of [-1, 1]) g.bar([x + s * 0.09, 0.9, z], [x + s * 0.1, 0.2, z], 0.022, bone).bar([x + s * 0.18, 1.45, z], [x + s * 0.24, 0.85, z], 0.018, bone);
  for (let i = 0; i < 3; i++) g.box(0.9, 1.1, 0.03, x0 + 1.8 + i * 1.15, 1.25, z0 + 0.12, [0xf2e9c8, 0xd5e6cf, 0xf0d9cf][i]);
  void h;
}

/** Sports floor with basketball and handball lines, hoops, wall bars, benches and mats. */
function sportsHall(g: Place, addWall: AddWall, ceiling: number): void {
  const [x0, x1, z0, z1] = [67.8, 96.2, 1.9, 17.1];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = 0.125, white = 0xf6f4ee, blue = 0x2f62a8;
  const line = (ax: number, az: number, bx: number, bz: number, col: number) => {
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * 0.03, nz = ((bx - ax) / l) * 0.03;
    g.flat([[ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz], [ax + nx, az + nz]], y, col);
  };
  const arc = (x: number, z: number, r: number, a0: number, a1: number, col: number) => {
    const n = 20;
    for (let i = 0; i < n; i++) { const [p, q] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n]; line(x + Math.cos(p) * r, z + Math.sin(p) * r, x + Math.cos(q) * r, z + Math.sin(q) * r, col); }
  };
  line(x0, z0, x1, z0, white); line(x1, z0, x1, z1, white); line(x1, z1, x0, z1, white); line(x0, z1, x0, z0, white); line(cx, z0, cx, z1, white);
  arc(cx, cz, 1.8, 0, Math.PI * 2, white);
  for (const s of [-1, 1]) {
    const e = s < 0 ? x0 : x1, a = s < 0 ? 0 : Math.PI;
    arc(e - s * 1.2, cz, 6.2, a - Math.PI / 2, a + Math.PI / 2, white);
    arc(e, cz, 5, a - Math.PI / 2, a + Math.PI / 2, blue);
    for (const o of [-2.45, 2.45]) line(e, cz + o, e - s * 5.8, cz + o, white);
    line(e - s * 5.8, cz - 2.45, e - s * 5.8, cz + 2.45, white);
    // Basket on a frame from the wall
    const wallX = s < 0 ? 66.95 : 96.95, board = wallX - s * 1.1;
    g.bar([wallX, 3.4, cz - 0.5], [board, 3.2, cz - 0.4], 0.04, 0x4d5a62).bar([wallX, 3.4, cz + 0.5], [board, 3.2, cz + 0.4], 0.04, 0x4d5a62);
    g.box(0.05, 1.05, 1.8, board, 2.9, cz, white).box(0.06, 0.45, 0.6, board, 3.05, cz, 0xd8432a).box(0.07, 0.37, 0.52, board, 3.09, cz, white);
    for (let i = 0; i < 12; i++) {
      const [p, q] = [(i / 12) * 6.283, ((i + 1) / 12) * 6.283], hx = board - s * 0.4;
      g.bar([hx + Math.cos(p) * 0.225, 3.05, cz + Math.sin(p) * 0.225], [hx + Math.cos(q) * 0.225, 3.05, cz + Math.sin(q) * 0.225], 0.012, 0xe0572a, 4);
      g.bar([hx + Math.cos(p) * 0.225, 3.05, cz + Math.sin(p) * 0.225], [hx + Math.cos(q) * 0.13, 2.62, cz + Math.sin(q) * 0.13], 0.006, white, 3);
    }
    // Small goal
    const gx = e + s * 0.15;
    for (const o of [-1.5, 1.5]) g.box(0.08, 2, 0.08, gx, 0.12, cz + o, o > 0 ? 0xd8232a : 0xd8232a);
    g.box(0.08, 0.08, 3.08, gx, 2.05, cz, 0xd8232a);
  }
  // Wall bars, climbing ropes, benches, mats and a vaulting box
  for (let b = 0; b < 5; b++) {
    const x = 70 + b * 1.1 + (b > 2 ? 18 : 0);
    for (const e of [-0.48, 0.48]) g.box(0.06, 2.6, 0.12, x + e, 0.15, 17.96, PINE);
    for (let i = 0; i < 13; i++) g.bar([x - 0.48, 0.3 + i * 0.19, 17.93], [x + 0.48, 0.3 + i * 0.19, 17.93], 0.018, 0xb98a55, 4);
  }
  for (const x of [77, 80.5, 84]) { block(g, addWall, 2.8, 0.06, 0.3, x, 1.35, PINE, 0.4); g.box(2.8, 0.05, 0.3, x, 0.42, 1.35, PINE).box(0.06, 0.42, 0.26, x - 1.1, 0, 1.35, 0x8a6a45).box(0.06, 0.42, 0.26, x + 1.1, 0, 1.35, 0x8a6a45); }
  block(g, addWall, 1.9, 0.5, 1.1, 95.7, 2.1, 0x3d6fa0);
  g.box(1.86, 0.08, 1.06, 95.7, 0.5, 2.1, 0x2f5a86);
  block(g, addWall, 0.5, 1.1, 1.4, 95.4, 16.4, PINE);
  g.box(0.54, 0.14, 1.44, 95.4, 1.1, 16.4, 0x8a4a32);
  for (const x of [86, 87.4]) g.bar([x, 1, 16.6], [x, ceiling, 16.6], 0.025, 0xcdb98c, 5);
  for (let i = 0; i < 4; i++) g.ball(0.12, 94 + i * 0.27, 0.25, 1.35, [0xe0752a, 0xf4f3ee, 0xe0752a, 0xd9c23a][i], 1, 9);
  for (const x of [72, 79, 86, 93]) for (const z of [5, 13.5]) g.box(1.6, 0.08, 0.5, x, ceiling - 0.1, z, 0xffffff);
}
