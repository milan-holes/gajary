import * as THREE from 'three';
import { chair } from '../Interiors';
import type { Place } from '../Kit';
import { lettering } from '../Lettering';
import { Fitter } from '../Shell';
import type { Look } from '../../entities/Humanoid';
import type { Dish } from '../Venues';
import type { Ware } from '../Shops';
import type { PlaceSite, Pt, RoomPlan } from './Rooms';
import type { Errand, Person, VenuePlan } from './Venue';

const OAK = 0x9a6a3c, STEEL = 0xb4b9bd, WHITE = 0xf4f4f1;
type Words = [sk: string, en: string];

/** Furniture of a room, in its frame: z runs from 0 at the front wall to -deep at the back. */
export class Decor {
  public readonly fit: Fitter;
  public readonly venue: VenuePlan;

  constructor(public readonly site: PlaceSite, private readonly id: string, public readonly g: Place, public readonly street: Place, public readonly yaw: number, public readonly F: number, public readonly room: RoomPlan) {
    this.fit = new Fitter(g, F, site.addWall, site.signs);
    const m = g.p((room.x0 + room.x1) / 2, 0, -room.deep / 2);
    this.venue = { id, middle: { x: m[0], z: m[2] }, reach: 45 + Math.max(room.deep, room.x1 - room.x0) / 2, people: [], errands: [] };
    site.venues.push(this.venue);
  }

  public at(x: number, z: number): { x: number; z: number } {
    return this.fit.at(x, z);
  }

  /** Wall inside the room from one point to another, with doorways `[metres along it, width]`. */
  public partition([ax, az]: Pt, [bx, bz]: Pt, col = this.room.wall ?? 0xeceae2, ways: [number, number][] = [], h = this.room.top): this {
    const l = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax), { g } = this;
    const piece = (p: number, q: number, y: number) => {
      if (q - p < 0.04) return;
      const k = (p + q) / 2 / l;
      g.box(q - p, h - y, 0.14, ax + (bx - ax) * k, y, az + (bz - az) * k, col, 0, turn);
      if (y) return;
      const [mx, mz] = [ax + ((bx - ax) * (p + q)) / 2 / l, az + ((bz - az) * (p + q)) / 2 / l], shade = (f: number) => new THREE.Color(col).multiplyScalar(f).getHex();
      if (h > 1.5) g.box(q - p, 1.05, 0.17, mx, 0, mz, shade(0.72), 0, turn).box(q - p, 0.05, 0.2, mx, 1.05, mz, shade(0.55), 0, turn);
      const [a, b] = [p, q].map((s) => g.p(ax + ((bx - ax) * s) / l, 0, az + ((bz - az) * s) / l));
      this.site.addWall(a[0], a[2], b[0], b[2], 0.16, this.F + h);
    };
    let s = 0;
    for (const [at, w] of [...ways].sort((p, q) => p[0] - q[0])) {
      piece(s, at - w / 2, 0);
      if (h > 2.4) piece(at - w / 2, at + w / 2, 2.2);
      s = at + w / 2;
    }
    piece(s, l, 0);
    return this;
  }

  /** Writing on a wall or board, read from +Z of the room turned by `turn`. */
  public sign(text: string | string[], w: number, h: number, x: number, y: number, z: number, paper = '#2b3f55', ink = '#ffffff', turn = 0): this {
    lettering(this.site.signs, this.g, typeof text === 'string' ? [text] : text, w, h, x, y, z, paper, ink, turn, true, Math.min(640, Math.max(160, Math.round(w * 170))));
    return this;
  }

  /** Board on the front of the house, `y` over the street. */
  public board(text: string, w: number, h: number, x: number, y: number, paper: string, ink: string): this {
    this.street.box(w + 0.1, h + 0.1, 0.12, x, y - 0.05, 0.46, 0x3a3f44);
    lettering(this.site.signs, this.street, [text], w, h, x, y, 0.19 + (this.room.thick ?? 0.35), paper, ink, 0, false, Math.min(768, Math.max(256, Math.round(w * 120))));
    return this;
  }

  /** Roof over the door. */
  public canopy(w: number, d: number, y: number, col: number): this {
    this.street.box(w, 0.14, d, 0, y, 0.35 + d / 2, col);
    for (const s of [-1, 1]) this.street.box(0.08, y, 0.08, s * (w / 2 - 0.1), 0, 0.3 + d, 0x8d9296);
    return this;
  }

  /** Bright window without a view, looking into the room: turn 0 on the back wall, ±PI/2 on the sides, PI on the front. */
  public window(x: number, z: number, w: number, h: number, y = 1, turn = 0): this {
    const { g } = this, dx = Math.sin(turn) * 0.07, dz = Math.cos(turn) * 0.07;
    g.box(w + 0.12, h + 0.12, 0.1, x + dx, y - 0.06, z + dz, WHITE, 0, turn).box(w, h, 0.12, x + dx, y, z + dz, 0xcfe6f2, 0, turn);
    for (let k = 1, n = Math.round(w / 1.1); k < n; k++) {
      const s = (k / n - 0.5) * w;
      g.box(0.05, h, 0.14, x + dx + Math.cos(turn) * s, y, z + dz - Math.sin(turn) * s, WHITE, 0, turn);
    }
    return this;
  }

  public lights(xs: number[], zs: number[], y = this.room.top - 0.08): this {
    for (const x of xs) for (const z of zs) this.fit.light(x, y, z);
    return this;
  }

  /** Counter along X with a clerk's side at -Z. */
  public desk(x0: number, x1: number, z: number, front = 0x4a6b86, top = OAK): this {
    const m = (x0 + x1) / 2, l = x1 - x0;
    this.g.box(l, 1.02, 0.6, m, 0, z, front).box(l + 0.1, 0.05, 0.78, m, 1.02, z, top).box(l, 0.1, 0.62, m, 0, z, 0x2f3438);
    this.g.box(0.42, 0.3, 0.04, m + l * 0.28, 1.12, z - 0.12, 0x1d2024).box(0.06, 0.1, 0.06, m + l * 0.28, 1.05, z - 0.14, 0x2b2d31);
    this.fit.solid(m, z, l + 0.1, 0.75, 1.1);
    return this;
  }

  /** Low bench along X or Z. */
  public bench(x: number, z: number, l: number, along: 'x' | 'z' = 'x', col = OAK): this {
    const [w, d] = along === 'x' ? [l, 0.4] : [0.4, l];
    this.g.box(w, 0.06, d, x, 0.42, z, col);
    for (const s of [-1, 1]) this.g.box(along === 'x' ? 0.06 : 0.34, 0.42, along === 'x' ? 0.34 : 0.06, x + (along === 'x' ? s * (l / 2 - 0.2) : 0), 0, z + (along === 'z' ? s * (l / 2 - 0.2) : 0), 0x5b6166);
    this.fit.solid(x, z, w, d, 0.46);
    return this;
  }

  /** Row of linked chairs along X that look to `ry`. */
  public chairs(x0: number, n: number, z: number, ry = 0, col = 0x3b6ea8, step = 0.6): this {
    for (let i = 0; i < n; i++) chair(this.g, x0 + i * step, z, ry, col, 0x8d9296);
    this.fit.solid(x0 + ((n - 1) * step) / 2, z, n * step, 0.5, 0.9);
    return this;
  }

  /** The same along Z. */
  public chairsZ(x: number, z0: number, n: number, ry: number, col = 0x3b6ea8, step = 0.6): this {
    for (let i = 0; i < n; i++) chair(this.g, x, z0 + i * step, ry, col, 0x8d9296);
    this.fit.solid(x, z0 + ((n - 1) * step) / 2, 0.5, n * step, 0.9);
    return this;
  }

  /** Table for four with chairs at its long sides. */
  public table(x: number, z: number, top = OAK, cloth?: number): this {
    const { g } = this;
    g.box(1.3, 0.05, 0.8, x, 0.72, z, top).box(0.12, 0.72, 0.5, x, 0, z, 0x5b3a22);
    if (cloth !== undefined) g.box(0.8, 0.012, 0.81, x, 0.77, z, cloth, 0, Math.PI / 2);
    for (const s of [-1, 1]) for (const e of [-0.32, 0.32]) chair(g, x + e, z + s * 0.72, s > 0 ? Math.PI : 0, top, 0x5b3a22);
    this.fit.solid(x, z, 1.2, 0.7, 0.8);
    return this;
  }

  /** Bed with its head at -X. */
  public bed(x: number, z: number, blanket: number, frame = OAK, w = 1): this {
    this.g.box(2.1, 0.32, w, x, 0.06, z, frame).box(2, 0.18, w - 0.08, x, 0.38, z, WHITE).box(1.3, 0.05, w - 0.02, x + 0.35, 0.54, z, blanket).box(0.4, 0.1, w * 0.6, x - 0.75, 0.55, z, 0xffffff).box(0.07, 0.95, w, x - 1.05, 0, z, frame);
    this.fit.solid(x, z, 2.1, w, 0.6);
    return this;
  }

  /** Tall cupboard, locker, vending machine. */
  public cabinet(w: number, h: number, d: number, x: number, z: number, col: number, face?: number, turn = 0): this {
    this.g.box(w, h, d, x, 0, z, col, 0, turn);
    if (face !== undefined) this.g.box(w - 0.12, h - 0.2, 0.04, x + (Math.sin(turn) * d) / 2, 0.1, z + (Math.cos(turn) * d) / 2, face, 0, turn);
    const side = Math.abs(Math.sin(turn)) > 0.7;
    this.fit.solid(x, z, side ? d : w, side ? w : d, h);
    return this;
  }

  public lockers(x0: number, n: number, z: number, cols: number[], turn = 0): this {
    const c = Math.cos(turn), s = Math.sin(turn), at = (a: number, o: number): Pt => [x0 + a * c + o * s, z - a * s + o * c];
    for (let i = 0; i < n; i++) {
      const [x, q] = at(i * 0.42, 0), [fx, fz] = at(i * 0.42, 0.22);
      this.g.box(0.4, 1.85, 0.45, x, 0, q, 0xb4b9bd, 0, turn).box(0.36, 1.7, 0.03, fx, 0.08, fz, cols[i % cols.length], 0, turn);
    }
    const [mx, mz] = at(((n - 1) * 0.42) / 2, 0);
    this.fit.solid(mx, mz, Math.abs(c) > 0.7 ? n * 0.42 : 0.45, Math.abs(c) > 0.7 ? 0.45 : n * 0.42, 1.85);
    return this;
  }

  /** Plant in a pot. */
  public green(x: number, z: number, h = 1.5): this {
    this.g.cyl(0.17, 0.23, 0.36, x, 0, z, 0xb7aa98, 9).plant('shrub', x, 0.3, z, h * 0.75, h);
    this.fit.solid(x, z, 0.35, 0.35, 0.6);
    return this;
  }

  /** Rack with clothes on hangers along X. */
  public clothes(x: number, z: number, l: number, cols: number[]): this {
    const { g } = this;
    g.bar([x - l / 2, 1.45, z], [x + l / 2, 1.45, z], 0.02, STEEL);
    for (const s of [-1, 1]) g.bar([x + (s * l) / 2, 0, z], [x + (s * l) / 2, 1.45, z], 0.025, STEEL).box(0.05, 0.05, 0.6, x + (s * l) / 2, 0, z, STEEL);
    for (let i = 0, n = Math.floor(l / 0.12); i < n; i++) g.box(0.06, 0.62 + ((i * 7) % 4) * 0.08, 0.42, x - l / 2 + 0.1 + i * 0.12, 0.72 - ((i * 7) % 4) * 0.08, z, cols[(i * 5 + Math.floor(i / 3)) % cols.length], 0, ((i % 3) - 1) * 0.1);
    this.fit.solid(x, z, l, 0.5, 1.4);
    return this;
  }

  /** Lines painted on the floor: rectangle by its middle. */
  public frameLine(x: number, z: number, w: number, d: number, col: number, t = 0.05, y = 0.012): this {
    const strip = (x0: number, z0: number, x1: number, z1: number) => this.g.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, col);
    strip(x - w / 2, z - d / 2, x + w / 2, z - d / 2 + t);
    strip(x - w / 2, z + d / 2 - t, x + w / 2, z + d / 2);
    strip(x - w / 2, z - d / 2, x - w / 2 + t, z + d / 2);
    strip(x + w / 2 - t, z - d / 2, x + w / 2, z + d / 2);
    return this;
  }

  public circle(x: number, z: number, r: number, col: number, t = 0.05, y = 0.012, from = 0, to = Math.PI * 2): this {
    const n = Math.max(10, Math.round((r * (to - from)) / 0.5));
    for (let i = 0; i < n; i++) {
      const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n], p = (q: number, l: number): Pt => [x + Math.cos(q) * l, z + Math.sin(q) * l];
      this.g.flat([p(a, r), p(b, r), p(b, r - t), p(a, r - t)], y, col);
    }
    return this;
  }

  /** Rows of plastic seats rising towards -X or +X (`side`), along Z. One can walk up. */
  public seats(x: number, side: 1 | -1, z0: number, z1: number, rows: number, col: number, other = col): this {
    const { g } = this, l = z1 - z0, m = (z0 + z1) / 2;
    for (let r = 0; r < rows; r++) {
      const px = x + side * (r + 0.5) * 0.85, y = (r + 1) * 0.36;
      g.box(0.85, y, l, px, 0, m, r % 2 ? 0x9a9d9f : 0xa7aaac);
      for (let i = 0, n = Math.floor((l - 1) / 0.55); i < n; i++) {
        const z = z0 + 0.7 + i * 0.55;
        if (Math.abs(i - n / 2) < 1.2) continue;
        g.box(0.4, 0.05, 0.44, px + side * 0.12, y + 0.36, z, i % 9 < 5 ? col : other).box(0.05, 0.36, 0.44, px + side * 0.34, y + 0.38, z, i % 9 < 5 ? col : other);
      }
    }
    const p = this.at(x + side * rows * 0.425, m);
    this.site.platforms.push({ ...p, yaw: this.yaw - (side * Math.PI) / 2, hw: l / 2, hd: rows * 0.425, y0: this.F + 0.36, y1: this.F + rows * 0.36, steps: rows });
    return this;
  }

  // ---- Who is here and what one can do

  public person(x: number, z: number, turn: number, seed: number, o: Omit<Person, 'x' | 'z' | 'yaw' | 'seed'> = {}): this {
    this.venue.people.push({ ...this.at(x, z), yaw: this.yaw + turn, seed, ...o });
    return this;
  }

  /** `at`, `to` and `away` are in the frame of the room too. */
  public errand(x: number, z: number, e: Omit<Errand, 'x' | 'z'>): this {
    const lift = <T extends { x: number; z: number; y?: number; yaw?: number }>(p: T | undefined): T | undefined => p && { ...p, ...this.at(p.x, p.z), y: this.F + (p.y ?? 0), ...(p.yaw === undefined ? {} : { yaw: this.yaw + p.yaw }) };
    this.venue.errands.push({ ...e, ...this.at(x, z), at: lift(e.at), to: lift(e.to), away: e.away && lift(e.away) });
    return this;
  }

  /** A till where one pays and shelves one takes things from. */
  public shop(till: Pt, clerk: Pt, turn: number, spots: [number, number, Ware][], look?: Partial<Look>): this {
    this.site.shops.push({ id: this.id, till: this.at(...till), clerk: { ...this.at(...clerk), y: this.F, yaw: this.yaw + turn }, spots: spots.map(([x, z, ware]) => ({ ...this.at(x, z), ware })), look });
    return this;
  }

  /** A counter where one eats and drinks. */
  public bar(keeper: Pt, turn: number, spots: [number, number, Dish][], hello: Words, look?: Partial<Look>): this {
    this.site.bars.push({ id: this.id, keeper: { ...this.at(...keeper), y: this.F, yaw: this.yaw + turn }, spots: spots.map(([x, z, dish]) => ({ ...this.at(x, z), dish })), games: [], hello, look });
    return this;
  }
}
