import type * as THREE from 'three';
import type { GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { computeMinOBB } from './HeroLandmarks';
import { ENTERABLE, partition, plate, wall, type Opening, type Room } from './Interiors';
import type { Kit, Place } from './Kit';
import { lettering } from './Lettering';

type Pt = [number, number];
type Lamp = { x: number; y: number; z: number };

/** What can be taken from a shelf, in the shops of ShopRules.ts. */
export type Ware = 'roll' | 'apples' | 'kofola' | 'wafer' | 'sausage';

export interface ShopPlan {
  /** The room it fills. */
  id: string;
  /** Where one stands to pay. */
  till: { x: number; z: number };
  clerk: { x: number; y: number; z: number; yaw: number };
  spots: { x: number; z: number; ware: Ware }[];
}

const RED = 0xc82829, SHELF = 0xe8eaeb, STEEL = 0xb4b9bd;
const PACKS = [0xd9a441, 0x3b6ea8, 0xc8443a, 0x4f8a4a, 0xf0efe9, 0x7a4a8a, 0xe07a2c, 0x2f4d6a, 0xf2d34a, 0x9a5a3a];

/** Furniture of a shop in its local frame, standing on the floor `F` metres above the ground. */
class Fitter {
  constructor(private readonly g: Place, private readonly F: number, private readonly addWall: AddWall, private readonly signs: THREE.Group) {}

  /** Something people cannot walk through: a rectangle on the floor. */
  public solid(x: number, z: number, w: number, d: number, h: number): void {
    const long = w >= d;
    const [p, q] = long ? [this.g.p(x - w / 2, 0, z), this.g.p(x + w / 2, 0, z)] : [this.g.p(x, 0, z - d / 2), this.g.p(x, 0, z + d / 2)];
    this.addWall(p[0], p[2], q[0], q[2], long ? d : w, this.F + h);
  }

  /** Rack in the middle of the room, along Z, with goods on both sides. */
  public gondola(x: number, z0: number, z1: number, seed: number): void {
    const { g } = this, l = z1 - z0, m = (z0 + z1) / 2;
    g.box(0.9, 0.14, l, x, 0, m, 0x5d6368).box(0.05, 1.6, l, x, 0.1, m, SHELF);
    for (let r = 0; r < 4; r++) {
      const y = 0.18 + r * 0.38;
      g.box(0.86, 0.025, l, x, y - 0.025, m, SHELF);
      for (const s of [-1, 1]) {
        g.box(0.02, 0.05, l, x + s * 0.44, y - 0.045, m, RED);
        this.row(z0 + 0.05, z1 - 0.05, seed + r * 7 + s, (a, w, h, col) => g.box(0.32, h, w, x + s * 0.23, y, a, col));
      }
    }
    for (const z of [z0, z1]) g.box(0.92, 1.72, 0.03, x, 0, z, SHELF);
    this.solid(x, m, 0.95, l + 0.05, 1.6);
  }

  /** Goods side by side: what lies there depends on the shelf only, so it stays the same at every visit. */
  private row(a0: number, a1: number, seed: number, put: (a: number, w: number, h: number, col: number) => void): void {
    for (let a = a0, k = 0; a < a1 - 0.15; k++) {
      const n = (seed * 53 + Math.floor(k / 2) * 31 + 7) % 97, w = 0.22 + (n % 4) * 0.05;
      if (n % 11) put(Math.min(a + w / 2, a1 - w / 2), w - 0.02, 0.17 + (n % 5) * 0.028, PACKS[n % PACKS.length]);
      a += w;
    }
  }

  /** Cooled shelves with glass doors along the back wall, looking to +Z. */
  public fridge(x0: number, x1: number, z: number, seed: number): void {
    const { g } = this, l = x1 - x0, m = (x0 + x1) / 2;
    g.box(l, 2.1, 0.08, m, 0, z + 0.04, 0xf4f6f7).box(l, 0.25, 0.7, m, 0, z + 0.35, 0x4d5358).box(l, 0.22, 0.72, m, 1.95, z + 0.36, RED);
    for (let r = 0; r < 4; r++) {
      const y = 0.32 + r * 0.4;
      g.box(l, 0.02, 0.5, m, y - 0.02, z + 0.33, 0xdfe5e8);
      this.row(x0 + 0.05, x1 - 0.05, seed + r * 5, (a, w, h, col) => g.box(w, h, 0.3, a, y, z + 0.35, col));
    }
    const n = Math.round(l / 0.9);
    for (let i = 0; i <= n; i++) g.box(0.05, 1.72, 0.06, x0 + (l * i) / n, 0.24, z + 0.68, 0x3d4348);
    g.pane(l, 1.68, m, 0.26, z + 0.7);
    this.solid(m, z + 0.35, l, 0.72, 2.1);
  }

  /** Wooden shelves with bread and rolls, looking to +Z. */
  public bread(x0: number, x1: number, z: number): void {
    const { g } = this, l = x1 - x0, m = (x0 + x1) / 2;
    g.box(l, 1.9, 0.06, m, 0, z + 0.03, 0x9a6d40).box(l, 0.5, 0.55, m, 0, z + 0.3, 0x8a5d3a);
    for (let r = 0; r < 3; r++) {
      const y = 0.62 + r * 0.42;
      g.box(l, 0.03, 0.5, m, y - 0.03, z + 0.3, 0xb98a55, 0.12);
      for (let x = x0 + 0.2; x < x1 - 0.1; x += r === 0 ? 0.34 : 0.17) {
        if (r === 0) g.ball(0.14, x, y + 0.07, z + 0.3, 0xa8682f, 0.6, 6);
        else for (const o of [-0.1, 0.1]) g.ball(0.07, x, y + 0.05, z + 0.3 + o, r === 1 ? 0xd9a05a : 0xc98a42, 0.7, 5);
      }
    }
    for (const x of [x0, x1]) g.box(0.05, 1.9, 0.6, x, 0, z + 0.3, 0x8a5d3a);
    this.solid(m, z + 0.3, l, 0.6, 1.9);
  }

  /** Slanted crates with fruit and vegetables on both sides. */
  public produce(x: number, z: number, crates: number): void {
    const { g } = this, l = crates * 0.62;
    g.box(l, 0.7, 0.7, x, 0, z, 0x6f7a4a);
    const kinds = [0xc8352c, 0xe08a2a, 0x5f9a3c, 0xe8c83a, 0x8a5a3a, 0x7fae4a];
    for (let i = 0; i < crates; i++) for (const s of [-1, 1]) {
      const a = x - l / 2 + 0.31 + i * 0.62;
      g.box(0.56, 0.12, 0.62, a, 0.72, z + s * 0.32, 0xc79a63, s * 0.22);
      for (let k = 0; k < 9; k++) g.ball(0.075, a - 0.17 + (k % 3) * 0.17, 0.9 - (Math.floor(k / 3) - 1) * 0.04, z + s * (0.32 + (Math.floor(k / 3) - 1) * 0.18), kinds[(i * 2 + (s > 0 ? 1 : 0)) % kinds.length], 1, 5);
    }
    this.solid(x, z, l, 1.25, 0.95);
  }

  /** Counter with belt and till along Z; the shop assistant sits on its right-hand side. */
  public till(x: number, z: number, n: number): void {
    const { g } = this;
    g.box(0.75, 0.85, 2.4, x, 0, z, 0xdfe2e4).box(0.77, 0.12, 2.42, x, 0.55, z, RED).box(0.5, 0.03, 1.4, x - 0.08, 0.86, z - 0.45, 0x26282b);
    g.box(0.42, 0.1, 0.4, x + 0.12, 0.86, z + 0.6, 0x2f3438).box(0.05, 0.3, 0.36, x + 0.05, 1.02, z + 0.6, 0x1d2024).box(0.1, 0.18, 0.07, x - 0.28, 0.88, z + 0.62, 0x3a3f44);
    g.bar([x + 0.3, 0, z + 1.1], [x + 0.3, 2.1, z + 1.1], 0.02, STEEL);
    lettering(this.signs, g, [`${n}`], 0.34, 0.3, x + 0.3, 1.9, z + 1.13, '#c82829', '#ffffff', 0, true);
    this.solid(x, z, 0.8, 2.45, 1);
  }

  /** Counter of the butcher along X with a glass front towards +Z. */
  public counter(x0: number, x1: number, z: number): void {
    const { g } = this, l = x1 - x0, m = (x0 + x1) / 2;
    g.box(l, 0.8, 0.9, m, 0, z, 0xf1f2f2).box(l, 0.1, 0.02, m, 0.5, z + 0.46, RED).box(l, 0.04, 0.4, m, 1.25, z - 0.2, 0xdfe5e8);
    g.pane(l, 0.45, m, 0.82, z + 0.44);
    for (let i = 0; i * 0.42 < l - 0.4; i++) {
      const x = x0 + 0.3 + i * 0.42;
      g.box(0.36, 0.03, 0.62, x, 0.82, z + 0.05, 0xf8f9f9);
      if (i % 3 === 2) g.box(0.28, 0.12, 0.45, x, 0.85, z + 0.05, 0xb5443f);
      else for (const o of [-0.1, 0, 0.1]) g.bar([x + o, 0.9, z - 0.18], [x + o, 0.9, z + 0.28], 0.035, i % 3 ? 0x8a3326 : 0xc76a50, 5);
    }
    this.solid(m, z, l, 0.95, 1.25);
  }

  /** Board under the ceiling, read from +Z. */
  public sign(text: string, w: number, x: number, y: number, z: number, paper = '#c82829', ink = '#ffffff'): void {
    this.g.box(w + 0.06, 0.4, 0.04, x, y - 0.02, z - 0.03, 0xf4f5f5);
    lettering(this.signs, this.g, [text], w, 0.36, x, y, z, paper, ink, 0, true);
  }

  public light(x: number, y: number, z: number): void {
    this.g.box(0.14, 0.05, 2.4, x, y, z, 0xffffff);
  }

  public at(x: number, z: number): { x: number; z: number } {
    const p = this.g.p(x, 0, z);
    return { x: p[0], z: p[2] };
  }
}

/** Openings of the front of a shop, in metres from the middle of its bounding box, as the photographs show them. */
const FRONT = {
  /** Hlavná: a window or door every 3.2 m. The left door leads to the butcher, the right one to the groceries. */
  coop: [-16, -12.8, -9.6, -6.4, 0, 3.2, 6.4, 12.8, 16].map((x): [number, number] => [x, 2.4]),
  coopDoors: [-3.2, 9.6],
  /** Záhradná: three windows, white double door, two shop windows. */
  east: [[-8.15, 2.3], [-5.17, 2.3], [-1.39, 2.9], [5.37, 1.9], [7.95, 1.5]] as [number, number][],
  eastDoor: 1.99,
};

/**
 * Both COOP Jednota shops and the butcher U Býka. Outline, height, windows and doors are measured or read from pictures; no picture of the inside could be
 * looked at, so rooms and furniture are a guess after shops of this kind.
 */
export function buildShops(map: GajaryMapData, out: Kit, inn: Kit, addWall: AddWall, lamps: Lamp[], signs: THREE.Group): { rooms: Room[]; shops: ShopPlan[] } {
  const rooms: Room[] = [], shops: ShopPlan[] = [];
  const open = (id: number, looksAt: { x: number; z: number }, F: number, skin: { out: number; inn: number; plinth: number }, C: number, front: Opening[], side: { y0: number; y1: number; no?: number[] }) => {
    const b = map.buildings.find((q) => q.id === id);
    if (!b) return null;
    const box = computeMinOBB(b.pts, b.area, looksAt), c = Math.cos(box.rotY), s = Math.sin(box.rotY);
    const local = b.pts.map(([x, z]): Pt => [(x - box.cx) * c - (z - box.cz) * s, (x - box.cx) * s + (z - box.cz) * c]);
    let signed = 0;
    b.pts.forEach((p, i) => { const q = b.pts[(i + 1) % b.pts.length]; signed += p[0] * q[1] - q[0] * p[1]; });
    b.pts.forEach((p, i) => {
      const j = (i + 1) % b.pts.length, q = b.pts[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [a, e] = [local[i], local[j]];
      let holes: Opening[] = [];
      // `front` gives places along X; here they are turned into metres from the first corner
      if (Math.abs(a[1] - e[1]) < 0.2 && a[1] > 5) holes = front.filter((o) => (o.at - a[0]) * (o.at - e[0]) < 0).map((o) => ({ ...o, at: Math.abs(o.at - a[0]) }));
      else if (l > 3 && !side.no?.includes(i)) {
        const n = Math.max(1, Math.round(l / 3.6));
        holes = Array.from({ length: n }, (_, k) => ({ at: (l * (k + 0.5)) / n, w: Math.min(2, l / n - 0.8), y0: side.y0, y1: side.y1 }));
      }
      if (signed > 0) wall(out, inn, addWall, p, q, b.h, skin, holes, C, 0.25);
      else wall(out, inn, addWall, q, p, b.h, skin, holes.map((h) => ({ ...h, at: l - h.at })), C, 0.25);
    });
    plate(inn, b.pts, F, 0xbdb6a8);
    plate(inn, b.pts, C, 0xdedcd5);
    const g = inn.at(box.cx, box.cz, box.rotY), up = inn.at(box.cx, box.cz, box.rotY, F);
    const world = (x: number, z: number): Pt => { const p = g.p(x, 0, z); return [p[0], p[2]]; };
    return { b, g, up, world, yaw: box.rotY, fit: new Fitter(up, F, addWall, signs) };
  };
  /** Joints of the floor tiles. */
  const tiles = (g: Place, x0: number, x1: number, z0: number, z1: number) => {
    for (let x = x0; x < x1; x += 1.2) g.flat([[x, z0], [x + 0.015, z0], [x + 0.015, z1], [x, z1]], 0.006, 0x958f83);
    for (let z = z0; z < z1; z += 1.2) g.flat([[x0, z], [x1, z], [x1, z + 0.015], [x0, z + 0.015]], 0.006, 0x958f83);
  };
  const staffDoor = (g: Place, x: number, z: number) => g.box(1, 2.1, 0.05, x, 0, z, 0x8f959a).box(0.12, 0.04, 0.08, x + 0.36, 1, z + 0.04, 0x3a3f44);
  const lamp = (fit: Fitter, x: number, z: number, y: number) => lamps.push({ ...fit.at(x, z), y });

  const WINDOW = { y0: 1.05, y1: 2.75 };
  const main = open(ENTERABLE.coop, { x: 97, z: 84 }, 0.3, { out: 0xefe3ce, inn: 0xf4f1ea, plinth: 0x7c6a5a }, 3.4, [
    ...FRONT.coop.map(([at, w]): Opening => ({ at, w, ...WINDOW })), ...FRONT.coopDoors.map((at): Opening => ({ at, w: 1.8, y0: 0, y1: 2.7, door: true })),
  ], { y0: 1.2, y1: 2.8, no: [7, 12] });
  if (main) {
    const { g, up, fit, world, yaw } = main, F = 0.3;
    const W = 0xf1eee6;
    // Butcher and store are walled off from the sales room; what lies behind stays closed
    partition(inn, up, addWall, [-1.5, -2.4], [-1.5, 8.8], 3.1, W);
    partition(inn, up, addWall, [-1.5, -2.4], [19.3, -2.4], 3.1, W);
    partition(inn, up, addWall, [-11.3, 2.6], [-1.5, 2.6], 3.1, 0xcfdfe4);
    partition(inn, up, addWall, [-11.3, 2.6], [-11.3, 9], 3.1, 0xcfdfe4);
    // Blinds in the windows of the closed part
    for (const x of [-16, -12.8]) g.box(2.5, 1.8, 0.03, x, 1, 9.62, 0xd9d5c8);
    tiles(up, -1.4, 20.2, -2.3, 9.6);
    tiles(up, -11.2, -1.6, 2.7, 8.6);
    up.box(20.6, 0.45, 0.02, 8.9, 2.65, -2.3, RED).box(0.02, 0.45, 11, -1.4, 2.65, 3.1, RED);
    for (let i = 0; i < 7; i++) fit.gondola(0.9 + i * 2.2, -0.5, 3.4, 3 + i * 11);
    fit.fridge(-1.3, 8, -2.3, 5);
    fit.bread(12, 18.6, -2.3);
    staffDoor(up, 10, -2.3);
    fit.produce(17.7, 3.2, 4);
    fit.produce(17.7, 6, 4);
    fit.till(5.4, 5.9, 1);
    fit.till(2.4, 5.9, 2);
    // Crates of beer by the wall, baskets by the door
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) up.box(0.4, 0.29, 0.38, -1.15, k * 0.3, 4.6 + i * 0.42, [0x2f6b3f, 0x8a2f2a, 0xd9b04c][(i + k) % 3]);
    fit.solid(-1.15, 5.45, 0.42, 2.2, 0.9);
    for (let k = 0; k < 7; k++) up.box(0.42, 0.06, 0.3, 12, 0.1 + k * 0.07, 9.2, RED);
    fit.solid(12, 9.2, 0.45, 0.35, 0.6);
    fit.sign('NÁPOJE • MLIEČNE VÝROBKY', 4.2, 3.4, 2.35, -1.5);
    fit.sign('PEČIVO', 1.7, 15.3, 2.35, -1.5);
    fit.sign('OVOCIE • ZELENINA', 3, 17.7, 2.4, 4.6, '#4f8a3c');
    lettering(signs, up, ['ĎAKUJEME ZA NÁKUP'], 2.4, 0.3, 9.6, 2.55, 9.55, '#c82829', '#ffffff', Math.PI, true);
    for (const x of [1.5, 5.5, 9.5, 13.5, 17.5]) for (const z of [0.4, 6]) fit.light(x, 3.02, z);
    lamp(fit, 4, 3, 3);
    lamp(fit, 14, 3, 3);
    // Groceries
    const clerk = fit.at(6.15, 6.5);
    shops.push({
      id: 'coop', till: fit.at(4.5, 6.3), clerk: { ...clerk, y: F, yaw: yaw - Math.PI / 2 },
      spots: [{ ...fit.at(15.3, -1.2), ware: 'roll' }, { ...fit.at(17.7, 4.6), ware: 'apples' }, { ...fit.at(3.4, -1.1), ware: 'kofola' }, { ...fit.at(8.6, 1.4), ware: 'wafer' }],
    });
    // Butcher U Býka
    fit.counter(-9.6, -3.2, 5);
    for (let i = 0; i < 9; i++) up.bar([-9.4 + i * 0.6, 2.1, 2.85], [-9.4 + i * 0.6, 1.55, 2.85], 0.05, i % 2 ? 0x8a3326 : 0xa85a40, 6);
    up.bar([-9.8, 2.12, 2.85], [-4.2, 2.12, 2.85], 0.02, STEEL);
    fit.sign('U BÝKA', 1.8, -6.4, 2.4, 2.75, '#c4232b');
    staffDoor(up, -2.6, 2.7);
    for (const x of [-8.5, -4.5]) fit.light(x, 3.02, 6);
    lamp(fit, -6, 6.5, 3);
    shops.push({ id: 'butcher', till: fit.at(-5.6, 6.1), clerk: { ...fit.at(-5.6, 3.9), y: F, yaw }, spots: [{ ...fit.at(-7.8, 6.1), ware: 'sausage' }] });
    rooms.push({ id: 'butcher', sk: 'Mäsiarstvo U Býka', en: 'Butcher U Býka', pts: [world(-11.3, 2.6), world(-1.5, 2.6), world(-1.5, 8.94), world(-11.3, 8.94)], top: 3.35 });
    rooms.push({ id: 'coop', sk: 'COOP Jednota', en: 'COOP Jednota', pts: main.b.pts, top: 3.35 });
  }

  const east = open(ENTERABLE.coopEast, { x: 444, z: -150 }, 0.12, { out: 0xf3f2ee, inn: 0xf4f3ef, plinth: 0x9a5a44 }, 3.3, [
    ...FRONT.east.map(([at, w]): Opening => ({ at, w, y0: 1.07, y1: 2.42 })), { at: FRONT.eastDoor, w: 1.5, y0: 0, y1: 2.35, door: true },
  ], { y0: 1.3, y1: 2.4 });
  if (east) {
    const { up, fit, yaw } = east, F = 0.12;
    partition(inn, up, addWall, [-9.7, -1.4], [9.7, -1.4], 3.18, 0xf1eee6);
    tiles(up, -9.7, 9.7, -1.3, 7.4);
    up.box(19.2, 0.4, 0.02, 0, 2.7, -1.3, RED);
    for (let i = 0; i < 5; i++) fit.gondola(-7.4 + i * 2.2, 0.8, 3.2, 40 + i * 9);
    fit.fridge(-9.5, -2.5, -1.3, 21);
    fit.bread(1.2, 6, -1.3);
    staffDoor(up, 7.6, -1.3);
    fit.produce(6.8, 2.6, 4);
    fit.till(-1.4, 5.4, 1);
    for (let k = 0; k < 6; k++) up.box(0.42, 0.06, 0.3, 4.2, 0.1 + k * 0.07, 7, RED);
    fit.solid(4.2, 7, 0.45, 0.35, 0.5);
    fit.sign('NÁPOJE • MLIEČNE VÝROBKY', 3.8, -6, 2.3, -0.5);
    fit.sign('PEČIVO', 1.7, 3.6, 2.3, -0.5);
    for (const x of [-7, -2, 3, 7.5]) fit.light(x, 3.1, 3);
    lamp(fit, -5, 3, 2.9);
    lamp(fit, 5, 3, 2.9);
    shops.push({
      id: 'coopEast', till: fit.at(-2.3, 5.8), clerk: { ...fit.at(-0.65, 6), y: F, yaw: yaw - Math.PI / 2 },
      spots: [{ ...fit.at(3.6, -0.2), ware: 'roll' }, { ...fit.at(6.8, 1.4), ware: 'apples' }, { ...fit.at(-6, -0.1), ware: 'kofola' }, { ...fit.at(0.1, 2), ware: 'wafer' }],
    });
    rooms.push({ id: 'coopEast', sk: 'COOP Jednota, Záhradná', en: 'COOP Jednota, Záhradná', pts: east.b.pts, top: 3.2 });
  }
  return { rooms, shops };
}
