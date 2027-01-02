import * as THREE from 'three';
import type { Dish } from '../Venues';
import { lettering } from '../Lettering';
import { closestOnSegment } from '../Footprint';
import { Decor } from './Decor';
import { doorOf, openRoom, type PlaceSite, type Pt, type RoomPlan } from './Rooms';
import type { Errand, Person } from './Venue';

type Words = [sk: string, en: string];
type Goods = 'clothes' | 'shoes' | 'phones' | 'books' | 'toys' | 'jewels' | 'sport' | 'beauty';
/** One shop: what it sells, its sign, and the colour of that. */
export type Unit = [goods: Goods, name: string, paper: string];

/**
 * A shopping centre one can walk through. Measured: the building, its door, its height. Published (see the wiki): that it has several floors of shops and a garage underneath. Everything inside – the
 * hall with its gallery, the shops and their names, prices, people – is invented and the same for all centres apart from size, colours and jokes.
 */
export interface MallPlan {
  id: string;
  sk: string;
  en: string;
  b: number;
  door: Pt;
  /** Width of the hall, and how far its middle lies to the right of the door. */
  w: number;
  shift?: number;
  /** How far the hall begins behind the wall with the door, where that wall bends. */
  thick?: number;
  /** Height of the gallery and of the ceiling over the floor. */
  storey: number;
  top: number;
  colour: number;
  board: string;
  /** Eight downstairs without the two places of the supermarket, eight upstairs: first the left side from the door inwards, then the right. */
  shops: Unit[];
  market: string;
  food: { name: string; hello: Words; dishes: Dish[] };
  /** Somebody at the door, in the hall, upstairs, and in the car park. */
  lines: [Words, Words, Words, Words];
  errands: { hall: Omit<Errand, 'x' | 'z'>; up: Omit<Errand, 'x' | 'z'> };
  /** The ramp down to the garage: wall of which house, and where. */
  ramp: { b: number; at: Pt };
  seed: number;
}

const DEEP = 44, VOID = 4.5, FRONT = -9, BACK = -35, UNIT = 8.5, WHITE = 0xf4f5f5, STEEL = 0x9aa1a6, FLOOR = 0.15;
const COLS = [0xc8352c, 0x2f6fae, 0xf2c229, 0x3f9f5a, 0x26292d, 0xe9e2d2, 0xd05a9a, 0x7a4a8a, 0xe07a2c, 0x6f8fa0];
/** From the middle of the hall to the fronts of the shops: narrower halls have narrower ways. */
const hallOf = (m: MallPlan): number => Math.min(9, m.w / 2 - 7);
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export function mallRoom(m: MallPlan): RoomPlan {
  const c = m.shift ?? 0;
  return { sk: m.sk, en: m.en, b: m.b, door: m.door, thick: m.thick, w: 4, x0: c - m.w / 2, x1: c + m.w / 2, deep: DEEP, top: m.top, floor: 0xc4b9a8, wall: 0xe3e2dd, ceiling: 0xd3d8db, frame: 0x3a3f44 };
}

/** What lies in a shop: its middle, half its depth along X and the way its back wall lies (-1 left, 1 right). */
function stock(d: Decor, goods: Goods, x: number, z: number, half: number, s: number, seed: number): void {
  const { g } = d, col = (i: number) => COLS[(i * 7 + seed * 3) % COLS.length], back = x + s * (half - 0.35);
  const shelf = (put: (y: number, at: number, i: number) => void, step = 0.5) => {
    g.box(0.45, 2.3, 6.6, back, 0, z, WHITE);
    for (let r = 0; r < 4; r++) {
      g.box(0.5, 0.04, 6.6, back - s * 0.06, 0.45 + r * 0.5, z, STEEL);
      for (let i = 0, n = Math.floor(6.2 / step); i < n; i++) put(0.49 + r * 0.5, z - 3.1 + step / 2 + i * step, i + r * 11);
    }
    d.fit.solid(back, z, 0.5, 6.6, 2.3);
  };
  const island = (w: number, l: number, h: number, c: number) => {
    g.box(w, h, l, x - s * 0.6, 0, z, c);
    d.fit.solid(x - s * 0.6, z, w, l, h);
  };
  if (goods === 'clothes') {
    d.clothes(x - s * 0.4, z - 2.1, 2.8, [col(1), col(2), col(3), col(4)]).clothes(x - s * 0.4, z + 2.1, 2.8, [col(5), col(6), col(7)]);
    shelf((y, at, i) => g.box(0.34, 0.12 + (i % 3) * 0.08, 0.4, back - s * 0.1, y, at, col(i)));
  } else if (goods === 'shoes') {
    shelf((y, at, i) => g.box(0.3, 0.1, 0.12, back - s * 0.12, y, at, col(i)).box(0.14, 0.16, 0.12, back - s * 0.04, y, at, col(i)), 0.42);
    d.bench(x - s * 0.6, z, 2.6, 'z', 0x3a3f44);
  } else if (goods === 'phones') {
    for (const k of [-2, 0, 2]) {
      g.box(2.2, 0.06, 0.9, x - s * 0.2, 0.88, z + k, 0xb98f58).box(0.1, 0.88, 0.7, x - s * 0.2, 0, z + k, STEEL);
      for (let i = 0; i < 5; i++) g.box(0.12, 0.02, 0.22, x - s * 0.2 - 0.8 + i * 0.4, 0.95, z + k, 0x15181b);
      d.fit.solid(x - s * 0.2, z + k, 2.2, 0.9, 0.95);
    }
    g.box(0.08, 2.4, 6, back, 0.4, z, 0x1d2024).box(0.04, 1.6, 5, back - s * 0.06, 0.9, z, col(2));
  } else if (goods === 'books') {
    shelf((y, at, i) => { for (let k = 0; k < 4; k++) g.box(0.26, 0.26 + ((i + k) % 3) * 0.05, 0.08, back - s * 0.1, y, at - 0.15 + k * 0.1, col(i + k * 3)); });
    island(1.1, 2.4, 0.8, 0x8a5d3a);
    for (let i = 0; i < 8; i++) g.box(0.3, 0.05 + (i % 3) * 0.05, 0.22, x - s * 0.6 - 0.25 + (i % 2) * 0.5, 0.8, z - 0.9 + Math.floor(i / 2) * 0.6, col(i));
  } else if (goods === 'toys') {
    shelf((y, at, i) => (i % 3 ? g.box(0.3, 0.26, 0.34, back - s * 0.1, y, at, col(i)) : g.ball(0.15, back - s * 0.12, y + 0.15, at, col(i), 1, 7)));
    island(1.4, 1.4, 0.45, 0xf2c229);
    // The bear nobody can carry home
    g.ball(0.42, x - s * 0.6, 0.85, z, 0x9a6a3c, 1.1, 9).ball(0.28, x - s * 0.6, 1.5, z, 0x9a6a3c, 1, 9).ball(0.1, x - s * 0.6, 1.76, z - 0.2, 0x7a4f2a, 1, 6).ball(0.1, x - s * 0.6, 1.76, z + 0.2, 0x7a4f2a, 1, 6);
  } else if (goods === 'jewels') {
    for (const k of [-1.8, 1.8]) {
      g.box(2.4, 0.9, 0.6, x, 0, z + k, 0x2b2430).box(2.3, 0.03, 0.5, x, 0.91, z + k, 0xe9e2f2);
      for (let i = 0; i < 8; i++) g.ball(0.04, x - 1 + i * 0.28, 0.97, z + k, i % 2 ? 0xf2d34a : 0xe8f4fa, 1, 5);
      d.fit.solid(x, z + k, 2.4, 0.6, 1);
    }
    g.box(0.1, 2.2, 5, back, 0.3, z, 0x4a3a52);
  } else if (goods === 'sport') {
    shelf((y, at, i) => (i % 2 ? g.ball(0.15, back - s * 0.1, y + 0.15, at, col(i), 1, 8) : g.box(0.3, 0.2, 0.3, back - s * 0.1, y, at, col(i))));
    // A bicycle on a stand
    for (const k of [-0.5, 0.5]) for (let i = 0; i < 10; i++) {
      const [a, b] = [i, i + 1].map((q) => (q / 10) * Math.PI * 2);
      g.bar([x, 0.75 + Math.sin(a) * 0.33, z + k + Math.cos(a) * 0.33], [x, 0.75 + Math.sin(b) * 0.33, z + k + Math.cos(b) * 0.33], 0.02, 0x26292d, 4);
    }
    g.bar([x, 0.75, z - 0.5], [x, 1.25, z - 0.15], 0.025, col(1), 5).bar([x, 1.25, z - 0.15], [x, 1.25, z + 0.35], 0.025, col(1), 5).bar([x, 1.25, z + 0.35], [x, 0.75, z + 0.5], 0.025, col(1), 5).box(0.5, 0.4, 1.3, x, 0, z, WHITE);
    d.fit.solid(x, z, 0.5, 1.7, 1.2);
  } else {
    shelf((y, at, i) => g.cyl(0.05, 0.06, 0.14 + (i % 3) * 0.05, back - s * 0.1, y, at, col(i), 6), 0.24);
    island(0.9, 2.2, 1, WHITE);
    for (let i = 0; i < 9; i++) g.cyl(0.05, 0.05, 0.16, x - s * 0.6, 1, z - 0.9 + i * 0.22, col(i), 6);
  }
}

/** A row of shops along both sides of one storey; `free`: places that are left out, as [side, number]. */
function row(d: Decor, m: MallPlan, units: (Unit | null)[], high: number, seed: number): void {
  const HALL = hallOf(m), half = (m.w / 2 - HALL) / 2, { g } = d;
  units.forEach((u, n) => {
    const s = n < 4 ? -1 : 1, i = n % 4, z = -3 - UNIT * (i + 0.5), x = s * (HALL + half), turn = s < 0 ? Math.PI / 2 : -Math.PI / 2, tint = [0xf1e6da, 0xe2e9ee, 0xe9e4f0, 0xe4eee4][(n + seed) % 4];
    // Walls between the shops and at both ends
    if (u || units[n - 1] || !i) d.partition([s * HALL, z + UNIT / 2], [s * (m.w / 2), z + UNIT / 2], tint, [], high);
    if (i === 3) d.partition([s * HALL, z - UNIT / 2], [s * (m.w / 2), z - UNIT / 2], tint, [], high);
    if (!u) return;
    const [goods, name, paper] = u, f = s * HALL;
    g.flat([[s * HALL, z - UNIT / 2], [s * (m.w / 2), z - UNIT / 2], [s * (m.w / 2), z + UNIT / 2], [s * HALL, z + UNIT / 2]], 0.006, [0xb98f62, 0xc9c6c0, 0x8d8a86, 0xd8cdb8][(n * 3 + seed) % 4]);
    // Front of glass with a way in
    for (const e of [-1, 1]) {
      const mid = z + e * (1.5 + (UNIT / 2 - 1.5) / 2), l = UNIT / 2 - 1.5;
      g.box(0.1, 0.18, l, f, 0, mid, 0x2b2f33).box(0.1, 0.1, l, f, 2.5, mid, 0x2b2f33).box(0.1, 2.6, 0.1, f, 0, z + e * 1.5, 0x2b2f33);
      g.pane(l - 0.1, 2.3, f, 0.18, mid, true);
      d.fit.solid(f, mid, 0.14, l, 2.6);
      // Figure in the window
      const px = f + s * 0.6;
      g.cyl(0.16, 0.2, 0.04, px, 0.02, mid, STEEL, 8).cyl(0.07, 0.09, 0.82, px, 0.05, mid - 0.1, 0xe6ddd2, 6).cyl(0.07, 0.09, 0.82, px, 0.05, mid + 0.1, 0xe6ddd2, 6)
        .cyl(0.2, 0.15, 0.62, px, 0.84, mid, COLS[(n * 3 + e + seed + 9) % COLS.length], 8).ball(0.12, px, 1.66, mid, 0xe6ddd2, 1.2, 8);
    }
    g.box(0.16, high - 2.6, UNIT - 0.14, f, 2.6, z, new THREE.Color(paper).getHex());
    d.sign(name, Math.min(UNIT - 1.2, 0.8 + name.length * 0.42), 0.56, f - s * 0.1, 2.6 + (high - 2.6) / 2 - 0.28, z, paper, '#ffffff', turn);
    stock(d, goods, x, z, half, s, n + seed);
    g.box(0.5, 0.95, 1.3, x + s * 0.2, 0, z - UNIT / 2 + 1, new THREE.Color(paper).getHex()).box(0.56, 0.05, 1.36, x + s * 0.2, 0.95, z - UNIT / 2 + 1, 0x2b2f33);
    d.fit.solid(x + s * 0.2, z - UNIT / 2 + 1, 0.5, 1.3, 1);
    d.fit.light(x, high - 0.08, z);
  });
}

export function buildMall(site: PlaceSite, m: MallPlan): void {
  const room = mallRoom(m), d0 = openRoom(site, m.id, room), house = site.map.buildings.find((b) => b.id === m.b);
  if (!d0 || !house) return;
  const o = doorOf(house, m.door, m.thick), c = m.shift ?? 0, W = m.w / 2, S = m.storey, HALL = hallOf(m), look = { build: 'm' as const };
  // A frame of its own with the middle of the hall at X = 0
  const [cx, cz] = [o.x + Math.cos(o.yaw) * c, o.z - Math.sin(o.yaw) * c], own: RoomPlan = { ...room, x0: -W, x1: W }, street = d0.street;
  const d = new Decor({ ...site, venues: [] }, m.id, site.inn.at(cx, cz, o.yaw, FLOOR), street, o.yaw, FLOOR, own);
  // What belongs to the ground floor goes to the venue the room has already
  Object.assign(d, { venue: d0.venue });
  const F2 = FLOOR + S, above = { ...site, addWall: ((...a) => Object.assign(site.addWall(...a), { base: F2 - 0.3 })) as PlaceSite['addWall'] };
  const up = new Decor(above, m.id, site.inn.at(cx, cz, o.yaw, F2), street, o.yaw, F2, { ...own, top: m.top - S });
  up.venue.id = `${m.id}-up`;

  // Outside: the name over a dark portal
  const out = (m.thick ?? 0.35) + 0.07;
  street.box(7, 3.4, 0.3, 0, 0, out, 0x2b2f33).box(4.2, 2.7, 0.34, 0, 0, out, 0x35505e);
  d0.board(m.board, Math.min(13, 1.5 + m.board.length * 0.75), 1.3, 0, 4, hex(m.colour), '#ffffff');

  // The gallery runs round the opening in the middle
  const { g } = d, UP: [number, number, number, number][] = [[-W, W, FRONT, 0], [-W, W, -DEEP, BACK], [-W, -VOID, BACK, FRONT], [VOID, W, BACK, FRONT]];
  for (const [x0, x1, z0, z1] of UP) {
    g.box(x1 - x0, 0.3, z1 - z0, (x0 + x1) / 2, S - 0.32, (z0 + z1) / 2, 0xf1f2f2);
    up.g.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.004, 0xb9ac98);
    const p = d.at((x0 + x1) / 2, (z0 + z1) / 2);
    site.platforms.push({ ...p, yaw: o.yaw, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, y0: F2, y1: F2, deck: true });
  }
  const rail = (ax: number, az: number, bx: number, bz: number) => {
    const along = ax === bx, l = Math.abs(along ? bz - az : bx - ax), [mx, mz] = [(ax + bx) / 2, (az + bz) / 2], turn = along ? Math.PI / 2 : 0;
    up.g.pane(l, 0.95, mx, 0.05, mz, along).box(l, 0.06, 0.08, mx, 1.02, mz, STEEL, 0, turn).box(l, 0.36, 0.1, mx, -0.34, mz, m.colour, 0, turn);
    up.fit.solid(mx, mz, along ? 0.1 : l, along ? l : 0.1, 1.1);
  };
  const LANE = 1.5, half = 0.62;
  rail(-VOID, FRONT, -VOID, BACK);
  rail(VOID, FRONT, VOID, BACK);
  rail(-VOID, BACK, VOID, BACK);
  for (const [a, b] of [[-VOID, -LANE - half], [-LANE + half, LANE - half], [LANE + half, VOID]]) rail(a, FRONT, b, FRONT);
  // Whoever is upstairs does not walk out over the door
  up.fit.solid(-c, 0.1, 4.4, 0.2, 3);

  // Two moving staircases up to the front of the gallery: the right one goes up, the left one down
  const RUN = S * 1.9, foot = FRONT - RUN;
  for (const s of [-1, 1]) {
    const x = s * LANE, n = Math.round(S / 0.2);
    for (let i = 0; i < n; i++) g.box(1, 0.2, RUN / n + 0.02, x, (i * S) / n, foot + ((i + 0.5) * RUN) / n, i % 2 ? 0x4a5056 : 0x5b6268);
    for (const e of [-1, 1]) {
      const px = x + e * half;
      for (let i = 0; i < n; i++) g.box(0.08, 0.3, RUN / n + 0.02, px, (i * S) / n, foot + ((i + 0.5) * RUN) / n, STEEL);
      g.bar([px, 1, foot - 0.4], [px, S + 1, FRONT], 0.05, 0x1d2024, 6).bar([px, 0, foot - 0.4], [px, 1, foot - 0.4], 0.05, 0x1d2024, 6);
      for (let i = 0; i < 5; i++) g.pane(RUN / 5, 0.8, px, ((i + 0.5) * S) / 5 + 0.1, foot + ((i + 0.5) * RUN) / 5, true);
      d.fit.solid(px, (foot + FRONT) / 2, 0.1, RUN + 0.3, S + 1.1);
    }
    // Closed underneath, where the head would touch
    const knee = FRONT - 0.15;
    d.fit.solid(x, knee, 1.2, 0.1, S - 0.5);
    const p = d.at(x, (foot + FRONT) / 2), q = { ...p, yaw: o.yaw + Math.PI, hw: half, hd: RUN / 2 };
    site.platforms.push({ ...q, y0: FLOOR, y1: F2, deck: true });
    site.belts.push({ ...p, yaw: o.yaw + (s > 0 ? 0 : Math.PI), hw: half, hd: RUN / 2, pace: 1.1 });
    d.sign(s > 0 ? 'HORE' : 'DOLE', 1, 0.3, x, 2.5, foot - 0.45, s > 0 ? '#3f9f5a' : '#b8342c', '#ffffff', Math.PI);
  }

  // Shops. Downstairs the two places at the front on the left are one supermarket
  row(d, m, [null, null, ...m.shops.slice(0, 6)], S - 0.34, m.seed);
  row(up, m, m.shops.slice(6, 14), 3, m.seed + 5);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) up.g.box(W - HALL, 0.12, UNIT, s * (W + HALL) / 2, 3, -3 - UNIT * (i + 0.5), 0xe2e4e5);
  market(d, m, W);
  foodCourt(up, m, W);

  // The middle of the hall: benches, plants, a stand with Kofola; light from above
  for (const z of [-27, -32]) d.green(-1.6, z, 2.2).green(1.6, z, 2.2).bench(0, z, 1.8, 'x', 0xb98f58);
  g.cyl(1.2, 1.3, 0.5, 0, 0, -38.6, m.colour, 16).cyl(0.9, 1.1, 0.25, 0, 0.5, -38.6, WHITE, 16).plant('shrub', 0, 0.7, -38.6, 2.2, 3);
  d.fit.solid(0, -38.6, 2.4, 2.4, 0.9);
  g.box(2 * VOID, 0.06, FRONT - BACK, 0, m.top - 0.08, (FRONT + BACK) / 2, 0xdff1fa);
  for (let z = BACK; z <= FRONT; z += 3.25) g.box(2 * VOID, 0.14, 0.14, 0, m.top - 0.16, z, STEEL);
  for (const z of [-3, -12, -21, -30, -40]) for (const s of [-1, 1]) {
    d.fit.light((s * (VOID + HALL)) / 2, S - 0.38, z);
    up.fit.light((s * (VOID + HALL)) / 2, m.top - S - 0.08, z);
  }
  // Lift down to the car park
  const lift = W - 2.2;
  lifts(d, lift, 'P −1');
  const [home] = [d.at(lift, -2.2)];

  const inside = (k: Decor, x: number, z: number, turn: number, n: number, line: Words, more: Omit<Person, 'x' | 'z' | 'yaw' | 'seed'> = {}) => k.person(x, z, turn, m.seed * 10 + n, { lines: [line], act: 'stand', y: k.F, ...more });
  inside(d, c > 0 ? -5.6 : 5.6, -2.6, 2.6, 1, m.lines[0], { look: { ...look, top: 0x26292d, accent: 0xf2c229, hairStyle: 'cap', girth: 1.2 } });
  inside(d, 0.4, -25.6, 0.4, 4, m.lines[1], { act: 'chat' });
  inside(up, -5.8, -6.4, 0.9, 7, m.lines[2], { act: 'chat', look: { build: 'f' } });
  inside(up, HALL - 1, -21, -1.4, 3, ['Ja len pozerám. Ako každý. Od roku, čo to otvorili.', 'Just looking. Like everybody. Ever since they opened.']);
  d.errand(-5.8, -30, m.errands.hall);
  up.errand(-5.5, -3, { ...m.errands.up, y: F2 });
  d.venue.hours = up.venue.hours = [7, 23];
  garage(site, m, { x: home.x, z: home.z, yaw: o.yaw + Math.PI }, (away) => d.errand(lift, -1.6, { r: 1.5, icon: 'enter', sk: 'Výťahom do podzemnej garáže', en: 'Take the lift to the car park', away }));
}

/** Doors of a lift in the front wall, seen from inside. */
function lifts(d: Decor, x: number, sign: string): void {
  d.g.box(2.2, 2.5, 0.1, x, 0, -0.08, 0x4d5358);
  for (const s of [-1, 1]) d.g.box(0.94, 2.25, 0.06, x + s * 0.48, 0, -0.16, 0xc9ced2);
  d.g.box(0.16, 0.3, 0.06, x - 1.35, 1.1, -0.1, 0x26292d).box(0.06, 0.06, 0.03, x - 1.35, 1.27, -0.15, 0xf2c229);
  d.sign(`VÝŤAH  ${sign}`, 2.2, 0.4, x, 2.6, -0.14, '#26292d', '#f2c229', Math.PI);
}

function market(d: Decor, m: MallPlan, W: number): void {
  const HALL = hallOf(m), { g } = d, z0 = -3, z1 = -3 - UNIT * 2, x0 = -W, hue = '#3f7d3a';
  for (const [a, b] of [[z0, -5.6], [-9.6, z1]] as const) {
    const l = a - b, mid = (a + b) / 2;
    g.pane(l, 2.4, -HALL, 0.15, mid, true);
    g.box(0.1, 0.15, l, -HALL, 0, mid, 0x2b2f33).box(0.1, 2.6, 0.1, -HALL, 0, b, 0x2b2f33).box(0.1, 2.6, 0.1, -HALL, 0, a, 0x2b2f33);
    d.fit.solid(-HALL, mid, 0.14, l, 2.6);
  }
  g.box(0.16, m.storey - 0.34 - 2.55, UNIT * 2 - 0.14, -HALL, 2.55, (z0 + z1) / 2, 0x3f7d3a);
  d.sign(m.market, 7, 0.5, -HALL + 0.1, 2.55 + (m.storey - 2.89) / 2 - 0.25, (z0 + z1) / 2, hue, '#ffffff', Math.PI / 2);
  g.flat([[x0, z1], [-HALL, z1], [-HALL, z0], [x0, z0]], 0.006, 0xe6e4dc);
  const a = x0 + 2.6;
  d.fit.gondola(a, -10.4, -6.2, m.seed);
  d.fit.gondola(a, -17.2, -13.4, m.seed + 3);
  d.fit.produce(-HALL - 2.6, -17.6, 4);
  d.fit.till(-HALL - 1.7, -5.2, 1);
  const look = { build: 'f' as const, hairStyle: 'bun' as const, top: 0x3f7d3a, accent: WHITE };
  d.shop([-HALL - 2.7, -5], [-HALL - 0.7, -4.6], -Math.PI / 2, [[a + 1.2, -7.4, 'coffee'], [a + 1.2, -9.4, 'wafer'], [a + 1.2, -14.4, 'kofola'], [a + 1.2, -16.2, 'milk'], [-HALL - 2.6, -16.3, 'apples']], look);
}

function foodCourt(up: Decor, m: MallPlan, W: number): void {
  const { g } = up, z = -DEEP + 1.6;
  up.desk(-5, 5, z, m.colour, 0xe9e2d2).sign(m.food.name, 8, 0.62, 0, 2.5, -DEEP + 0.1, hex(m.colour), '#ffffff');
  for (let i = 0; i < 4; i++) g.box(1.7, 0.9, 0.04, -3.6 + i * 2.4, 1.5, -DEEP + 0.06, [0xf2c229, 0xe07a2c, 0xc8352c, 0x3f9f5a][i]);
  for (const x of [-W + 3, -W + 6.5, W - 6.5, W - 3]) for (const q of [-38.4, -41.6]) up.table(x, q, 0xe9e2d2);
  up.table(-6.4, -37.4, 0xe9e2d2).table(6.4, -37.4, 0xe9e2d2);
  up.bar([0.4, z - 0.9], 0, m.food.dishes.map((dish, i): [number, number, Dish] => [-3.9 + i * 1.9, z + 0.95, dish]), m.food.hello, { build: 'f', hairStyle: 'cap', top: m.colour, accent: WHITE });
  up.person(W - 6.5 - 0.32, -38.4 + 0.72, Math.PI, m.seed * 10 + 5, { act: 'sit', y: up.F, look: { build: 'm', girth: 1.25 }, lines: [['Hore po schodoch nejdem. Ale po langoš vybehnem aj na tretie.', 'I do not climb stairs. But for a lángos I run up to the third floor.']] });
}

/** Size of a car park, the middle of its ramp across, and its height. */
const LONG = 56, WIDE = 35, LANE_Z = 8, CLEAR = 3.1;

/** The car park, far outside the map (see `Cellar`), and its ramp at the street. */
function garage(site: PlaceSite, m: MallPlan, door: { x: number; z: number; yaw: number }, lift: (away: { x: number; z: number; yaw: number }) => void): void {
  const wall = site.map.buildings.find((b) => b.id === m.ramp.b), { bounds: b } = site.map.meta;
  if (!wall) return;
  const at = doorOf(wall, m.ramp.at, 0), out = site.out.at(at.x, at.z, at.yaw), id = `${m.id}-garage`;
  // Mouth of the ramp in the wall at the street
  out.box(5.6, 3.3, 0.5, 0, 0, 0.25, 0x6d7378).box(4.7, 2.7, 0.06, 0, 0, 0.52, 0x0c0e10).box(4.7, 0.35, 0.08, 0, 2.35, 0.55, 0xf2c229);
  for (let i = 0; i < 8; i++) out.box(0.3, 0.35, 0.02, -2.1 + i * 0.6, 2.35, 0.6, 0x15181b);
  for (const s of [-1, 1]) out.box(0.22, 1, 0.22, s * 2.6, 0, 0.8, 0xf2c229).flat([[s * 2.35, 0.5], [s * 2.25, 0.5], [s * 2.25, 7], [s * 2.35, 7]], 0.172, WHITE);
  out.box(1.1, 1.1, 0.12, 0, 3.5, 0.3, 0x1f5fae);
  lettering(site.signs, out, ['P'], 1, 1, 0, 3.55, 0.37, '#1f5fae', '#ffffff', 0, true, 160);
  lettering(site.signs, out, ['GARÁŽ · MAX. 2,4 m'], 3, 0.3, 0, 2.38, 0.62, '#26292d', '#f2c229', 0, true, 320);

  // Asphalt from the nearest street to the mouth
  const ahead = out.p(0, 0, 7), near = site.map.roads.filter((q) => q.drivable).flatMap((q) => q.pts.slice(1).map((e, i) => closestOnSegment(ahead[0], ahead[2], q.pts[i], e))).reduce((p, q) => (q.d < p.d ? q : p));
  const u = (near.x - at.x) * Math.cos(at.yaw) - (near.z - at.z) * Math.sin(at.yaw), v = (near.x - at.x) * Math.sin(at.yaw) + (near.z - at.z) * Math.cos(at.yaw);
  out.flat([[-2.5, 0.5], [2.5, 0.5], [2.5, 7], [-2.5, 7]], 0.162, 0x55585a);
  if (near.d > 2.5) {
    const l = Math.hypot(u, v - 7) || 1, [a, c] = [(-(v - 7) / l) * 2.5, (u / l) * 2.5];
    out.flat([[-2.5, 7], [2.5, 7], [u - a, v - c], [u + a, v + c]], 0.162, 0x55585a);
  }

  // Down there
  const X = b.maxX + 1600, Z = b.maxZ + 1600 + site.cellars.length * 220, F = 0.02, L = LONG / 2, D = WIDE / 2;
  const plan: RoomPlan = { sk: `${m.sk} – podzemná garáž`, en: `${m.en} – underground car park`, b: m.ramp.b, door: m.ramp.at, x0: -L, x1: L, deep: WIDE, top: CLEAR, wall: 0xb9bcbd };
  const d = new Decor(site, id, site.inn.at(X, Z, 0, F), site.out.at(X, Z, 0), 0, F, plan), { g } = d, hue = m.colour;
  const pts: Pt[] = [[-L, D], [L, D], [L, -D], [-L, -D]];
  g.flat(pts, 0, 0x85888a).flat(pts, CLEAR, 0x9fa3a5);
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const l = Math.hypot(bx - ax, bz - az), [mx, mz] = [(ax + bx) / 2, (az + bz) / 2], turn = ax === bx ? Math.PI / 2 : 0;
    g.box(l, CLEAR, 0.3, mx, 0, mz, 0xb9bcbd, 0, turn).box(l, 0.5, 0.34, mx, 1, mz, hue, 0, turn).box(l, 0.25, 0.36, mx, 0, mz, 0x6d7275, 0, turn);
    site.addWall(...wallOf(d, ax, az, bx, bz), 0.3, 9);
  };
  side(-L, D, L, D);
  side(-L, -D, L, -D);
  side(L, -D, L, D);
  side(-L, -D, -L, LANE_Z - 2.6);
  side(-L, LANE_Z + 2.6, -L, D);
  // The ramp up, which ends in the dark
  g.box(5.2, 0.1, 5.3, -L - 2.5, 0.72, LANE_Z, 0x5d6164, 0.31, -Math.PI / 2).box(0.2, CLEAR, 5.4, -L - 5, 0, LANE_Z, 0x0c0e10).box(5, 0.1, 5.4, -L - 2.5, CLEAR - 0.1, LANE_Z, 0x3a3e41);
  for (const s of [-1, 1]) g.box(5, CLEAR, 0.2, -L - 2.5, 0, LANE_Z + s * 2.7, 0x7d8184);
  site.addWall(...wallOf(d, -L - 1.2, LANE_Z - 2.6, -L - 1.2, LANE_Z + 2.6), 0.3, 9);
  d.sign('VÝJAZD', 3, 0.5, -L + 0.2, 2.5, LANE_Z, '#3f9f5a', '#ffffff', Math.PI / 2);

  const stalls: { x: number; z: number; yaw: number }[] = [], line = (x: number, z0: number, z1: number) => g.flat([[x - 0.05, z0], [x + 0.05, z0], [x + 0.05, z1], [x - 0.05, z1]], 0.012, WHITE);
  for (const [z, yaw] of [[-D + 2.8, 0], [-2.55, Math.PI], [2.55, 0], [D - 2.8, Math.PI]]) {
    for (let i = 0; i <= 14; i++) {
      const x = -18.9 + i * 2.7;
      line(x - 1.35, z - 2.5, z + 2.5);
      // The corner at the lift stays free
      if (i === 14 || (z > 10 && i > 11)) continue;
      stalls.push({ ...d.at(x, z), yaw });
    }
  }
  for (let x = -20.25; x < 21; x += 8.1) {
    g.box(0.5, CLEAR, 0.5, x, 0, 0, 0xc9cccd).box(0.54, 0.6, 0.54, x, 0.9, 0, hue);
    d.fit.solid(x, 0, 0.5, 0.5, CLEAR);
    for (const z of [-LANE_Z, LANE_Z]) g.box(0.16, 0.06, 2.4, x + 4, CLEAR - 0.1, z, 0xffffff);
  }
  // Pipes under the ceiling, arrows on the floor
  for (const z of [-4.6, 4.9]) g.bar([-L, CLEAR - 0.25, z], [L, CLEAR - 0.25, z], 0.12, z < 0 ? 0xb8342c : STEEL, 7);
  for (const [x, z, s] of [[-12, LANE_Z, 1], [6, LANE_Z, 1], [6, -LANE_Z, -1], [-12, -LANE_Z, -1]]) g.flat([[x + s * 1.1, z], [x, z - 0.6], [x, z + 0.6]], 0.014, WHITE).flat([[x, z - 0.18], [x - s * 1.6, z - 0.18], [x - s * 1.6, z + 0.18], [x, z + 0.18]], 0.014, WHITE);
  for (const x of [-14, 0, 14]) for (const z of [-LANE_Z, LANE_Z]) { const p = d.at(x, z); site.lamps.push({ ...p, y: CLEAR - 0.3 }); }
  d.sign('P −1 · SEKTOR B', 4, 0.6, 0, 2.2, -D + 0.18, hex(hue), '#ffffff').sign('NEZABUDNI, KDE STOJÍŠ', 4.6, 0.5, 2, 2.2, D - 0.18, '#f2c229', '#26292d', Math.PI);
  // Lift in the corner
  const E = new Decor({ ...site, venues: [] }, id, site.inn.at(...corner(d, 0, D - 0.16), 0, F), d.street, 0, F, plan);
  lifts(E, L - 4.4, 'OBCHODY');
  const call = d.at(L - 4.4, D - 2.4);
  d.errand(L - 4.4, D - 1.8, { r: 1.6, icon: 'enter', sk: 'Výťahom hore do obchodov', en: 'Take the lift up to the shops', away: door });
  lift({ x: call.x, z: call.z, yaw: Math.PI });
  // Machine for the tickets
  d.cabinet(0.8, 1.7, 0.5, L - 7.4, D - 0.5, 0x1f5fae, 0x26292d, Math.PI).sign('POKLADŇA', 1.2, 0.3, L - 7.4, 1.85, D - 0.5, '#1f5fae', '#ffffff', Math.PI);
  d.errand(L - 7.4, D - 1.5, { r: 1.2, icon: 'office', sk: 'Zaplatiť parkovné', en: 'Pay for the parking', price: 2, seconds: 4, pose: 'photo', title: ['ĎAKUJEME ZA NÁVŠTEVU', 'THANK YOU FOR YOUR VISIT'], text: ['Na odchod máš pätnásť minút. Auto nájdeš do hodiny.', 'You have fifteen minutes to leave. You will find the car within an hour.'] });
  d.errand(-L + 3.4, -LANE_Z, { r: 2, icon: 'eye', sk: 'Hľadať auto podľa pípania', en: 'Look for the car by its beep', strokes: 8, pose: 'photo', earn: 12, title: ['NAŠLO SA!', 'FOUND IT!'], text: ['Stálo tam celý čas. Len o poschodie inak a v inom obchodnom centre.', 'It was there all the time. Only on another level, and in another shopping centre.'] });
  d.person(-L + 3, -LANE_Z - 2.4, 0.6, m.seed * 10 + 8, { act: 'stand', look: { build: 'm', glasses: true }, lines: [m.lines[3]] });
  const middle: Pt[] = pts.map(([x, z]) => { const p = d.at(x, z); return [p.x, p.z]; }), foot = d.at(-L, LANE_Z);
  // The pocket before the ramp belongs to it
  const shape: Pt[] = [...middle, [foot.x, foot.z - 2.6], [foot.x - 5, foot.z - 2.6], [foot.x - 5, foot.z + 2.6], [foot.x, foot.z + 2.6]];
  site.rooms.push({ id, sk: plan.sk, en: plan.en, pts: shape, top: CLEAR });
  site.platforms.push({ x: X, z: Z, yaw: 0, hw: L, hd: D, y0: F, y1: F });
  site.cellars.push({ id, sk: plan.sk, en: plan.en, pts: shape, gate: { x: at.x, z: at.z, yaw: at.yaw }, foot: { ...foot, yaw: Math.PI / 2 }, stalls });
}

const corner = (d: Decor, x: number, z: number): [number, number] => { const p = d.at(x, z); return [p.x, p.z]; };
const wallOf = (d: Decor, ax: number, az: number, bx: number, bz: number): [number, number, number, number] => [...corner(d, ax, az), ...corner(d, bx, bz)];
