import type * as THREE from 'three';
import type { GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { computeMinOBB } from './HeroLandmarks';
import { plate, wall, type Opening } from './Interiors';
import type { Kit, Place } from './Kit';
import { lettering } from './Lettering';

type Pt = [number, number];

export const RED = 0xc82829, SHELF = 0xe8eaeb, STEEL = 0xb4b9bd;
const PACKS = [0xd9a441, 0x3b6ea8, 0xc8443a, 0x4f8a4a, 0xf0efe9, 0x7a4a8a, 0xe07a2c, 0x2f4d6a, 0xf2d34a, 0x9a5a3a];

/** Furniture of a shop in its local frame, standing on the floor `F` metres above the ground. */
export class Fitter {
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
  public row(a0: number, a1: number, seed: number, put: (a: number, w: number, h: number, col: number) => void): void {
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

/** What building a house takes: map, the kits for outside and inside, and the list of walls. */
export interface Site { map: GajaryMapData; out: Kit; inn: Kit; addWall: AddWall; signs: THREE.Group }
/** Windows in the walls that are not the front; `no`: walls without any; `own`: openings given wall by wall, in metres from its first corner. */
export interface Side { y0: number; y1: number; no?: number[]; own?: Record<number, Opening[]> }

/**
 * Walls, floor and ceiling of a house one can enter, from its outline on the map. The front looks at `looksAt`; its openings are given in metres from the middle.
 * `F` and `C` are the heights of floor and ceiling. Returns local frames with +Z towards the front.
 */
export function openHouse(site: Site, id: number, looksAt: { x: number; z: number }, F: number, skin: { out: number; inn: number; plinth: number }, C: number, front: Opening[], side: Side, floor = 0xbdb6a8, ceiling = 0xdedcd5) {
  const { map, out, inn, addWall, signs } = site;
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
    if (Math.abs(a[1] - e[1]) < 0.2 && a[1] > box.lenZ / 4) holes = front.filter((o) => (o.at - a[0]) * (o.at - e[0]) < 0).map((o) => ({ ...o, at: Math.abs(o.at - a[0]) }));
    else if (side.own?.[i]) holes = side.own[i];
    else if (l > 3 && !side.no?.includes(i)) {
      const n = Math.max(1, Math.round(l / 3.6));
      holes = Array.from({ length: n }, (_, k) => ({ at: (l * (k + 0.5)) / n, w: Math.min(2, l / n - 0.8), y0: side.y0, y1: side.y1 }));
    }
    if (signed > 0) wall(out, inn, addWall, p, q, b.h, skin, holes, C, 0.25);
    else wall(out, inn, addWall, q, p, b.h, skin, holes.map((h) => ({ ...h, at: l - h.at })), C, 0.25);
  });
  plate(inn, b.pts, F, floor);
  plate(inn, b.pts, C, ceiling);
  const g = inn.at(box.cx, box.cz, box.rotY), up = inn.at(box.cx, box.cz, box.rotY, F);
  const world = (x: number, z: number): Pt => { const p = g.p(x, 0, z); return [p[0], p[2]]; };
  return { b, g, up, world, yaw: box.rotY, fit: new Fitter(up, F, addWall, signs) };
}
