import * as THREE from 'three';
import type { Kit, Place } from '../Kit';
import type { Landmark, Pt } from './Landmark';
import { arch, block, sides } from './Landmark';

/**
 * What a church is drawn from. Outline, axis and place of the tower are read off OpenStreetMap and the aerial photograph; ridges and tops of the towers
 * are from the lidar; the eaves, the split between tower and cap and the shape of the windows are estimated, unless the town says that Street View showed them.
 */
export interface ChurchPlan {
  /** Middle line of the nave from its front to the altar, and half its width. */
  front: Pt;
  altar: Pt;
  half: number;
  eave: number;
  ridge: number;
  /** Height of the sacristy, porches and chapels along the outline. */
  low: number;
  tower?: { at: Pt; half: number; height: number; cap: 'helm' | 'spire' | 'onion' | 'lantern'; capHeight: number; colour: number; tripleCross?: boolean };
  /** Broad baroque facade with pilasters and two rows of windows (e.g. Franciscan church in Malacky). */
  broadFront?: boolean;
  /** The nave has a room (world/places): the roof over the outline leaves it free; `through`: the way to it leads through a tower before the front. */
  inside?: 'direct' | 'through';
  /** Chapels beside the nave under a gabled roof of their own: from the nave outwards, half the width, height of the ridge, and how far before its end the ridge stops where the end is hipped. */
  arms?: [from: Pt, to: Pt, half: number, ridge: number, hip?: number][];
  /** Eight-sided chapels under a tent roof with a small lantern: middle, half the width, top of the lantern. */
  rounds?: [at: Pt, half: number, top: number][];
  /** Statues in niches on both sides of the front door. */
  niches?: boolean;
  /** Flat double pilasters of this colour between the windows of the outline, with a base and two bands under the eaves; the windows then stand so many metres apart. */
  pilasters?: { colour: number; apart: number };
  /** Curved shoulders from the front up to the tower: how high they reach on it. */
  shoulders?: number;
  plaster: number;
  trim: number;
  roof: number;
}

const GLASS = 0x2b3640, OAK = 0x4c3222, GOLD = 0xd8b04a, DIAL = 0xf2efe4;

/** Walls of a hall of 2 `W` by 2 `L` metres without floor and lid; those ends in `gaps` have a doorway in the middle. */
function hull(g: Place, W: number, L: number, h: number, col: number, gaps: number[]): void {
  for (const s of [-1, 1]) g.box(0.04, h, L * 2, s * (W - 0.02), 0, 0, col);
  for (const z of [-L, L]) {
    if (!gaps.includes(z)) g.box(W * 2, h, 0.04, 0, 0, z, col);
    else {
      for (const s of [-1, 1]) g.box(W - 0.95, h, 0.04, s * (W + 0.95) / 2, 0, z, col);
      g.box(1.9, h - 2.5, 0.04, 0, 2.5, z, col);
    }
  }
}

/** Flat roof over an outline with a hole in it. */
function lid(kit: Kit, pts: Pt[], hole: Pt[], y: number, col: number): void {
  const v = (p: Pt) => new THREE.Vector2(p[0], -p[1]);
  const [a, b] = [pts.map(v), hole.map(v)];
  if (THREE.ShapeUtils.isClockWise(a)) a.reverse();
  if (!THREE.ShapeUtils.isClockWise(b)) b.reverse();
  const all = [...a, ...b], c = new THREE.Color(col);
  for (const f of THREE.ShapeUtils.triangulateShape(a, [b])) {
    const [i, j, k] = f.map((n) => [all[n].x, y, -all[n].y]);
    kit.tri(i, j, k, c);
  }
}

export const church = (o: ChurchPlan): Landmark => (b, kit) => {
  const dx = o.altar[0] - o.front[0], dz = o.altar[1] - o.front[1], length = Math.hypot(dx, dz);
  // The frame looks out of the front door
  const g = kit.at((o.front[0] + o.altar[0]) / 2, (o.front[1] + o.altar[1]) / 2, Math.atan2(-dx, -dz)), L = length / 2, W = o.half, E = o.eave, R = o.ridge;
  const t = o.tower;
  const world = (x: number, z: number): Pt => { const p = g.p(x, 0, z); return [p[0], p[2]]; };
  if (!o.inside) {
    block(kit, b.pts, o.low, o.plaster, o.roof);
    g.box(W * 2, E, length, 0, 0, 0, o.plaster);
  } else {
    for (const { a, b: c } of sides(kit, b.pts)) kit.quad([a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], o.low, c[1]], [a[0], o.low, a[1]], o.plaster);
    lid(kit, b.pts, [world(-W + 0.05, -L + 0.05), world(W - 0.05, -L + 0.05), world(W - 0.05, L - 0.05), world(-W + 0.05, L - 0.05)], o.low, o.roof);
    hull(g, W, L, E, o.plaster, o.inside === 'through' ? [L] : []);
  }
  // Walls as high as a house are not bare: windows along the outline
  if (o.low > 7) for (const w of sides(kit, b.pts)) {
    if (w.length < 3) continue;
    w.g.box(w.length, 0.3, 0.25, 0, o.low - 0.3, 0.08, o.trim).box(w.length, 0.5, 0.1, 0, 0, 0.04, 0xa9a396);
    const n = Math.round(w.length / (w.length > 12 ? o.pilasters?.apart ?? 4.6 : 4.6));
    if (o.pilasters) {
      const { colour } = o.pilasters, top = o.low - 2.3;
      w.g.box(w.length, 1, 0.14, 0, 0, 0.06, colour).box(w.length, 0.5, 0.16, 0, o.low - 2, 0.07, colour).box(w.length, 0.8, 0.34, 0, o.low - 0.8, 0.14, colour);
      for (let i = 0; i <= n; i++) for (const s of w.length > 12 ? [-0.72, 0.72] : [0]) {
        const x = Math.max(0.6 - w.length / 2, Math.min(w.length / 2 - 0.6, (i / n - 0.5) * w.length + s));
        w.g.box(1.1, top, 0.2, x, 0, 0.08, colour).box(1.34, 0.45, 0.34, x, top - 0.45, 0.12, colour).box(1.3, 0.9, 0.3, x, 0, 0.12, colour).box(1.1, 1.3, 0.2, x, top + 0.8, 0.08, colour);
      }
    }
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w.length, q = w.g.p(x, 0, 0);
      // The front door keeps its place
      if (t && Math.hypot(q[0] - t.at[0], q[2] - t.at[1]) < t.half + 1.6) continue;
      const wide = o.pilasters ? 2.2 : 1.7, tall = o.low * (o.pilasters ? 0.34 : 0.46);
      arch(kit, w.g, x, o.low * 0.36, 0.05, wide, tall, o.trim);
      arch(kit, w.g, x, o.low * 0.36 + 0.15, 0.09, wide - 0.4, tall - 0.35, GLASS);
    }
  }
  for (const [from, to, half, top, hip] of o.arms ?? []) {
    const ax = to[0] - from[0], az = to[1] - from[1], l = Math.hypot(ax, az), a = kit.at(to[0], to[1], Math.atan2(ax, az)), e = o.low;
    for (const s of [-1, 1]) kit.quad(a.p(s * (half + 0.3), e - 0.2, 0.25), a.p(s * (half + 0.3), e - 0.2, -l), a.p(0, top, -l), a.p(0, top, hip ? -hip : 0.25), o.roof);
    if (hip) kit.quad(a.p(-half - 0.3, e - 0.2, 0.25), a.p(half + 0.3, e - 0.2, 0.25), a.p(0, top, -hip), a.p(0, top, -hip), o.roof);
    else kit.quad(a.p(-half, e, 0), a.p(half, e, 0), a.p(0, top - 0.15, 0), a.p(0, top - 0.15, 0), o.plaster);
  }
  for (const [[x, z], half, top] of o.rounds ?? []) {
    const q = kit.at(x, z, Math.atan2(-dx, -dz)), e = o.low - 0.1, rise = (top - e) * 0.62;
    q.cyl(half + 0.35, 0.8, rise, 0, e, 0, o.roof, 8).cyl(0.7, 0.7, 1.1, 0, e + rise, 0, o.plaster, 8).cyl(1, 0.05, top - e - rise - 1.1, 0, e + rise + 1.1, 0, o.roof, 8).box(0.07, 0.9, 0.07, 0, top - 0.1, 0, GOLD).box(0.45, 0.07, 0.07, 0, top + 0.45, 0, GOLD);
  }
  for (const s of [-1, 1]) {
    kit.quad(g.p(s * (W + 0.35), E - 0.2, L + 0.2), g.p(s * (W + 0.35), E - 0.2, -L - 0.2), g.p(0, R, -L - 0.2), g.p(0, R, L + 0.2), o.roof);
    kit.quad(g.p(-W, E, s * L), g.p(W, E, s * L), g.p(0, R - 0.15, s * L), g.p(0, R - 0.15, s * L), o.plaster);
    g.box(0.3, 0.35, length + 0.2, s * (W + 0.1), E - 0.45, 0, o.trim);
    // Walls of the outline that reach the eaves have their own windows
    const n = o.pilasters ? 0 : Math.max(2, Math.round(length / 5.2)), side = kit.at(...(([x, , z]) => [x, z] as const)(g.p(s * W, 0, 0) as [number, number, number]), Math.atan2(-dx, -dz) + (s * Math.PI) / 2);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (length - 1.5);
      arch(kit, side, x, o.low * 0.62, 0.04, 1.7, E * 0.52, o.trim);
      arch(kit, side, x, o.low * 0.62 + 0.15, 0.08, 1.3, E * 0.52 - 0.35, GLASS);
    }
  }
  // Front: door, round window, cross on the gable
  if (!o.inside) {
    arch(kit, g, 0, 0, L + 0.06, 2.5, 3.9, o.trim);
    arch(kit, g, 0, 0, L + 0.1, 1.9, 3.4, OAK);
  }
  arch(kit, g, 0, E * 0.62, L + 0.06, 1.5, 2.1, GLASS);
  g.box(0.12, 1.7, 0.12, 0, R, L - 0.2, GOLD).box(0.85, 0.12, 0.12, 0, R + 1.05, L - 0.2, GOLD);
  for (const s of [-1, 1]) g.box(0.5, E, 0.16, s * (W - 0.3), 0, L + 0.05, o.trim);

  if (o.niches) {
    g.box(W * 2 + 0.5, 0.45, 0.45, 0, E - 0.4, L + 0.1, o.trim).box(W * 2 + 0.2, 0.3, 0.3, 0, E - 1.35, L + 0.08, o.trim).box(W * 2, 0.9, 0.14, 0, 0, L + 0.06, 0x9a6a50);
    for (const s of [-1, 1]) {
      g.box(0.55, E, 0.16, s * W * 0.34, 0, L + 0.05, o.trim);
      arch(kit, g, s * W * 0.65, E * 0.33, L + 0.06, 1.6, 3.2, o.trim);
      arch(kit, g, s * W * 0.65, E * 0.33 + 0.25, L + 0.1, 1.15, 2.7, 0x8a7f6a);
      g.cyl(0.3, 0.17, 1.5, s * W * 0.65, E * 0.33 + 0.3, L + 0.16, 0xf1ede2, 8).ball(0.17, s * W * 0.65, E * 0.33 + 1.98, L + 0.16, 0xf1ede2, 1.1, 7);
    }
  }
  if (!t || o.broadFront) {
    // A broad baroque front: pilasters, a cornice under the gable, two rows of windows and niches
    for (const x of [-0.62, -0.24, 0.24, 0.62]) g.box(0.7, E, 0.22, x * W, 0, L + 0.08, o.trim).box(0.95, 0.35, 0.34, x * W, E - 0.75, L + 0.12, o.trim).box(0.95, 0.6, 0.34, x * W, 0, L + 0.12, o.trim);
    g.box(W * 2 + 0.3, 0.45, 0.5, 0, E - 0.35, L + 0.12, o.trim).box(W * 1.1, 0.35, 0.36, 0, E + (R - E) * 0.45, L + 0.08, o.trim);
    for (const x of [-0.43, 0.43]) for (const [y, h] of [[2, 2.6], [E * 0.58, 2.8]]) {
      arch(kit, g, x * W, y - 0.15, L + 0.06, 1.9, h + 0.35, o.trim);
      arch(kit, g, x * W, y, L + 0.1, 1.4, h, GLASS);
    }
    arch(kit, g, 0, E + 1, L + 0.06, 1.7, 2.6, o.trim);
    arch(kit, g, 0, E + 1.15, L + 0.1, 1.25, 2.2, 0x8d8573);
    if (!t) {
      g.box(1.5, 2, 1.5, 0, R - 0.5, -L * 0.45, o.roof).cyl(1.15, 0.001, 2.6, 0, R + 1.5, -L * 0.45, 0x46524c, 8).box(0.08, 1.1, 0.08, 0, R + 4, -L * 0.45, GOLD);
      return;
    }
  }
  const u = kit.at(t.at[0], t.at[1], Math.atan2(-dx, -dz)), T = t.half, H = t.height;
  if (o.shoulders) for (const s of [-1, 1]) {
    const rise = o.shoulders - E, at = (i: number, z: number) => g.p(s * (W + 0.15 - (W + 0.15 - T) * (i / 6)), E + rise * (i / 6) ** 1.8, z);
    for (let i = 0; i < 6; i++) {
      const foot = (k: number, z: number) => { const [x, , y] = at(k, z); return [x, E - 0.1, y] as [number, number, number]; };
      kit.quad(foot(i, L + 0.5), foot(i + 1, L + 0.5), at(i + 1, L + 0.5), at(i, L + 0.5), o.plaster);
      kit.quad(at(i, L + 0.62), at(i + 1, L + 0.62), at(i + 1, L - 0.2), at(i, L - 0.2), o.trim);
    }
  }
  if (o.inside === 'through') hull(u, T, T, H, o.plaster, [-T, T]);
  else u.box(T * 2, H, T * 2, 0, 0, 0, o.plaster);
  for (const y of [H * 0.36, H * 0.68, H - 0.4]) u.box(T * 2 + 0.36, 0.34, T * 2 + 0.36, 0, y, 0, o.trim);
  for (const { g: w } of sides(kit, [[-T, -T], [T, -T], [T, T], [-T, T]].map(([x, z]) => (([a, , c]) => [a, c] as Pt)(u.p(x, 0, z) as [number, number, number])))) {
    arch(kit, w, 0, H * 0.72, 0.06, 1.6, H * 0.17, GLASS);
    arch(kit, w, 0, H * 0.44, 0.06, 0.9, 1.7, GLASS);
    for (const [size, z, col] of [[0.98, 0.06, 0x3a3428], [0.86, 0.075, DIAL]]) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, c = ((i + 1) / 16) * Math.PI * 2, y = H * 0.93;
      kit.tri(w.p(0, y, z), w.p(Math.cos(a) * size, y + Math.sin(a) * size, z), w.p(Math.cos(c) * size, y + Math.sin(c) * size, z), new THREE.Color(col));
    }
    w.box(0.07, 0.62, 0.03, 0, H * 0.93, 0.1, 0x1c1c1c).box(0.42, 0.07, 0.03, 0.2, H * 0.93, 0.1, 0x1c1c1c);
  }
  // Cap: rings of a turned body, eight-sided
  const C = t.capHeight, k = t.cap === 'spire' ? [[1.42, 0], [1.05, 0.12], [0.001, 1]]
    : t.cap === 'lantern' ? [[1.3, 0], [1.5, 0.08], [1.35, 0.2], [0.62, 0.3], [0.5, 0.34], [0.5, 0.52], [0.72, 0.56], [0.6, 0.66], [0.2, 0.76], [0.26, 0.8], [0.001, 1]]
    : t.cap === 'helm' ? [[1.42, 0], [1.25, 0.16], [0.6, 0.38], [0.5, 0.42], [0.5, 0.62], [0.68, 0.66], [0.36, 0.82], [0.001, 1]]
      : [[1.42, 0], [1.3, 0.1], [0.75, 0.2], [1.1, 0.34], [1.12, 0.46], [0.7, 0.62], [0.22, 0.74], [0.3, 0.8], [0.001, 1]];
  for (let i = 1; i < k.length; i++) u.cyl(k[i - 1][0] * T, k[i][0] * T, (k[i][1] - k[i - 1][1]) * C, 0, H + k[i - 1][1] * C, 0, t.colour, 8);
  u.cyl(0.2, 0.2, 0.4, 0, H + C - 0.1, 0, GOLD, 6).box(0.1, t.tripleCross ? 2.1 : 1.6, 0.1, 0, H + C + 0.2, 0, GOLD);
  if (t.tripleCross) {
    u.box(0.55, 0.1, 0.1, 0, H + C + 1.75, 0, GOLD).box(0.75, 0.1, 0.1, 0, H + C + 1.35, 0, GOLD).box(0.95, 0.1, 0.1, 0, H + C + 0.95, 0, GOLD);
  } else {
    u.box(0.8, 0.1, 0.1, 0, H + C + 1.15, 0, GOLD);
  }
};
