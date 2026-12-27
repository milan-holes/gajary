import type { BuildingData } from '../types';
import type { HouseFront } from './Footprint';
import type { Kit, Place } from './Kit';
import { hash } from './Decorations';

type Pt = [number, number];

const PIPES = [0x8d9296, 0x6d4a35, 0xe6e4de, 0x9a5f40];
const PLINTHS = ['#8f8a80', '#7d6a58', '#a39c90', '#6f6a64', '#8a5a48'];

/** Eave side of the main roof that looks most towards a direction: middle of the eave, way up the slope, size. */
interface Slope {
  eave: Pt;
  /** Along the eave, and level direction from the eave to the ridge. */
  along: Pt;
  up: Pt;
  len: number;
  span: number;
  rise: number;
}

function slopeTowards(b: BuildingData, nx: number, nz: number): Slope | null {
  const w = b.wings?.[0];
  if (!w || b.roof === 'mono' || b.roof === 'flat') return null;
  const mid = (i: number, j: number): Pt => [(w[i] + w[j]) / 2, (w[i + 1] + w[j + 1]) / 2];
  const [r0, r1, e0, e1] = [mid(0, 6), mid(2, 4), mid(0, 2), mid(4, 6)];
  const c: Pt = [(r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2];
  const look = (e: Pt) => (e[0] - c[0]) * nx + (e[1] - c[1]) * nz;
  const eave = look(e0) > look(e1) ? e0 : e1;
  const span = Math.hypot(eave[0] - c[0], eave[1] - c[1]);
  const len = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]);
  if (span < 1.5 || len < 3) return null;
  return { eave, along: [(r1[0] - r0[0]) / len, (r1[1] - r0[1]) / len], up: [(c[0] - eave[0]) / span, (c[1] - eave[1]) / span], len, span, rise: w[8] };
}

/** Panel lying on a roof slope: `l` along the eave, from `d0` to `d1` up the slope, lifted by `o`. */
function onSlope(kit: Kit, b: BuildingData, s: Slope, l: number, width: number, d0: number, d1: number, o: number, col: number | string): void {
  const at = (u: number, d: number) => [s.eave[0] + s.along[0] * u + s.up[0] * d, b.h + (s.rise * d) / s.span + o, s.eave[1] + s.along[1] * u + s.up[1] * d];
  const [a, c, e, f] = [at(l - width / 2, d0), at(l + width / 2, d0), at(l + width / 2, d1), at(l - width / 2, d1)];
  // Out is up: which way the corners run depends on the slope
  const up = (c[2] - a[2]) * (e[0] - a[0]) - (c[0] - a[0]) * (e[2] - a[2]) > 0;
  if (up) kit.quad(a, c, e, f, col);
  else kit.quad(c, a, f, e, col);
}

/** Dark collectors with thin pale frames on a slope. */
export function solarOnRoof(kit: Kit, b: BuildingData, towards: Pt, cols: number, rows: number): void {
  const s = slopeTowards(b, towards[0], towards[1]);
  if (!s) return;
  const n = Math.min(cols, Math.floor((s.len - (b.roof === 'hip' ? s.span : 1)) / 1.12));
  const flat = Math.cos(Math.atan(s.rise / s.span));
  for (let r = 0; r < rows; r++) {
    const d = 0.7 + r * 1.75 * flat;
    if (d + 1.7 * flat > s.span - 0.3) break;
    for (let c = 0; c < n; c++) {
      const l = (c - (n - 1) / 2) * 1.12;
      onSlope(kit, b, s, l, 1.06, d, d + 1.68 * flat, 0.14, 0xaab0b6);
      onSlope(kit, b, s, l, 1, d + 0.03, d + 1.65 * flat, 0.155, 0x18233a);
    }
  }
}

/** Rows of tilted collectors on a flat roof, facing south. */
export function solarOnFlat(kit: Kit, b: BuildingData, inside: (x: number, z: number) => boolean): void {
  const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
  const g = kit.at(0, 0, 0);
  const y = b.h + 0.18;
  for (let z = Math.min(...zs) + 1.2; z < Math.max(...zs) - 1; z += 2.4) {
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 1; x += 1.76) {
      if (![[-1.6, -1.2], [1.6, -1.2], [1.6, 1.2], [-1.6, 1.2]].every(([u, v]) => inside(x + u, z + v))) continue;
      g.box(1.7, 0.04, 1.06, x, y + 0.17, z, 0x18233a, 0.26).box(1.7, 0.3, 0.03, x, y, z - 0.47, 0x9aa0a6);
    }
  }
}

/** Slab, railing (bars, boards or plaster) and glazed door in front of one or two bays of the first floor. */
function balcony(g: Place, f: HouseFront, windows: number[], id: number): void {
  const u = f.upper[0], pitch = f.len / f.bays;
  const wide = f.bays > 2 && hash(id, 114) < 0.5;
  // Away from the front door, whose canopy would stand in the way
  const at = Math.min(f.bays - (wide ? 2 : 1), f.door !== null && f.door < 0 ? f.bays - 1 : 0);
  const x = wide ? (windows[at] + windows[at + 1]) / 2 : windows[at];
  const w = Math.min(f.len, wide ? pitch * 2 - 0.4 : Math.min(3, pitch + 0.1)), deep = 1.05, y = u.floor;
  g.box(w, 0.16, deep, x, y - 0.14, deep / 2, 0xcfcac0);
  const door = windows[at] - f.window / 2 + 0.44;
  g.box(0.94, u.head - y - 0.02, 0.05, door, y + 0.02, 0.02, id % 5 >= 3 ? 0x75492c : 0xf4f3ee);
  g.box(0.68, u.head - y - 0.42, 0.02, door, y + 0.28, 0.05, 0x6f7f8a);
  const kind = Math.floor(hash(id, 115) * 3), rail = [0x2a2d30, 0x7a4e30, 0xe4e0d6][kind], top = y + 1;
  if (kind === 2) {
    g.box(w, 0.86, 0.09, x, y + 0.02, deep - 0.05, rail);
    for (const s of [-1, 1]) g.box(0.09, 0.86, deep - 0.08, x + s * (w / 2 - 0.045), y + 0.02, deep / 2, rail);
    g.box(w + 0.06, 0.05, 0.15, x, y + 0.88, deep - 0.05, 0xb9b4a8);
    return;
  }
  const corners: [number, number][] = [[x - w / 2 + 0.03, 0.03], [x - w / 2 + 0.03, deep - 0.04], [x + w / 2 - 0.03, deep - 0.04], [x + w / 2 - 0.03, 0.03]];
  for (let k = 0; k < 3; k++) {
    const [a, b] = [corners[k], corners[k + 1]];
    g.bar([a[0], top, a[1]], [b[0], top, b[1]], 0.026, rail, 4);
    if (kind === 1) {
      // Boards lying one above the other
      for (const h of [0.14, 0.4, 0.66]) {
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (k === 1) g.box(w, 0.2, 0.03, m[0], y + h, m[1], rail);
        else g.box(0.03, 0.2, deep - 0.1, m[0], y + h, m[1], rail);
      }
      continue;
    }
    g.bar([a[0], y + 0.1, a[1]], [b[0], y + 0.1, b[1]], 0.016, rail, 3);
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.17);
    for (let i = 0; i <= n; i++) {
      const [px, pz] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      g.bar([px, y + 0.02, pz], [px, top, pz], 0.011, rail, 3);
    }
  }
}

/**
 * What nearly every house in the pictures has and the painted walls lack: downpipes, sills, a darker foot of the wall,
 * meter cabinets, canopies, roof windows, aerials. The photos show the things; which house has which is guessed and always
 * the same per house, except where the map data says so (`base`, `balcony`, `skylight`).
 */
export function detailHouses(fronts: HouseFront[], buildings: BuildingData[], kit: Kit, paved: (x: number, z: number) => boolean): void {
  const byId = new Map(buildings.map((b) => [b.id, b]));
  const roofDone = new Set<number>();
  for (const f of fronts) {
    const b = byId.get(f.id);
    if (!b) continue;
    const id = f.id;
    const g = kit.at(f.x, f.z, Math.atan2(f.nx, f.nz));
    const half = f.len / 2;
    const slope = slopeTowards(b, f.nx, f.nz);
    const gable = slope ? Math.abs(slope.up[0] * f.nx + slope.up[1] * f.nz) < 0.7 : false;
    const pipe = PIPES[id % PIPES.length];

    // Downpipes at the ends of the wall, with the bend under the eaves
    const ends = f.len > 9 || gable ? [-1, 1] : [id % 2 ? 1 : -1];
    for (const s of ends) {
      const x = s * (half - 0.14);
      g.bar([x, 0.12, 0.09], [x, f.h - 0.5, 0.09], 0.045, pipe, 5);
      if (!gable) g.bar([x, f.h - 0.52, 0.09], [x, f.h - 0.12, 0.3], 0.045, pipe, 5);
      g.bar([x, 0.14, 0.09], [x, 0.05, 0.24], 0.045, pipe, 5);
    }

    const base = b.base ?? (hash(id, 101) < 0.42 ? PLINTHS[Math.floor(hash(id, 102) * PLINTHS.length)] : null);
    if (base) {
      const top = b.base && b.storeys !== 2 ? Math.max(0.6, Math.min(1.3, f.sill - 0.35)) : Math.min(0.5, Math.max(0.3, f.sill - 0.3));
      const gaps = [...f.gates, ...(f.door === null ? [] : [[f.door - 0.6, f.door + 0.6]])].sort((p, q) => p[0] - q[0]);
      const edges = [-half, ...gaps.flat(), half];
      for (let e = 0; e < edges.length; e += 2) for (const [a, c] of [[edges[e], edges[e + 1]]]) if (c - a > 0.1) g.box(c - a, top, 0.045, (a + c) / 2, 0, 0.02, base);
    }

    // Cellar windows in the painted plinth, which the box above covers
    const windows = Array.from({ length: f.bays }, (_, i) => -half + ((i + 0.5) * f.len) / f.bays);
    if (b.base && b.facade?.startsWith('raised')) for (const [x] of f.low) {
      g.box(0.78, 0.42, 0.03, x, 0.5, 0.05, b.facade === 'raisedBrown' ? 0x8a4f2c : 0xf4f3ee);
      for (const s of [-1, 1]) g.box(0.31, 0.32, 0.02, x + s * 0.17, 0.55, 0.065, 0x5d6b75);
    }
    const middle = b.balcony ? Math.floor(f.bays / 2) : -1;
    if (f.sill > 0.4) f.low.forEach(([x, w], i) => {
      if (i !== middle) g.box(w * 1.06, 0.035, 0.13, x, f.sill - 0.05, 0.06, id % 3 ? 0xe4e2dc : 0x9a6a50);
    });
    for (const u of f.upper) for (const x of windows) g.box(f.window * 1.06, 0.035, 0.13, x, u.sill - 0.05, 0.06, id % 3 ? 0xe4e2dc : 0x9a6a50);
    // Balcony on the first floor. The photos show them on many houses of this size; which ones have one is a guess.
    if (f.upper.length && !b.balcony && f.bays > 1 && f.toRoad > 5 && hash(id, 113) < 0.42) balcony(g, f, windows, id);
    if (b.balcony && f.bays) {
      // Glazed door behind an iron railing, in a bay standing a little out of the wall (Hlavná / Pivovar corner)
      const x = windows[middle], floor = Math.max(0.9, f.sill - 0.55), top = Math.min(f.h - 0.35, floor + 2.35);
      g.box(2.7, f.h - 0.12, 0.24, x, 0, 0.12, b.wall);
      if (b.base) g.box(2.74, floor - 0.25, 0.3, x, 0, 0.13, b.base);
      g.box(1.5, top - floor, 0.05, x, floor, 0.25, 0xf4f3ee);
      for (const s of [-1, 1]) g.box(0.62, top - floor - 0.22, 0.03, x + s * 0.36, floor + 0.12, 0.28, 0x3d4a55);
      g.box(1.9, 0.09, 0.3, x, floor - 0.09, 0.36, 0xcfcac0);
      g.bar([x - 0.92, floor + 1, 0.48], [x + 0.92, floor + 1, 0.48], 0.025, 0x1d2023, 4).bar([x - 0.92, floor + 0.1, 0.48], [x + 0.92, floor + 0.1, 0.48], 0.018, 0x1d2023, 4);
      for (let k = 0; k <= 12; k++) g.bar([x - 0.92 + k * 0.1533, floor + 0.02, 0.48], [x - 0.92 + k * 0.1533, floor + 1, 0.48], 0.011, 0x1d2023, 4);
      for (const s of [-1, 1]) g.bar([x + s * 0.92, floor + 1, 0.24], [x + s * 0.92, floor + 1, 0.48], 0.02, 0x1d2023, 4);
    }

    // Electricity and gas cabinets let into the wall
    if (hash(id, 103) < 0.5 && f.len > 5) {
      const s = f.door !== null && f.door > 0 ? -1 : 1;
      const x = s * (half - 0.75);
      if ((!f.low.some(([w, wide]) => Math.abs(w - x) < wide / 2 + 0.3) || f.sill > 1.35) && !f.gates.some(([p, q]) => x > p - 0.4 && x < q + 0.4)) {
        g.box(0.46, 0.62, 0.07, x, 0.6, 0.03, 0xe9e9e4).box(0.38, 0.54, 0.015, x, 0.64, 0.07, 0xd9dad5);
        if (hash(id, 104) < 0.4) g.box(0.42, 0.42, 0.07, x - s * 0.5, 0.7, 0.03, 0xe6d9a8);
      }
    }
    // Small roof over the door
    if (f.door !== null && f.h > 2.95 && hash(id, 105) < 0.4) {
      const col = [0x8a5a45, 0x4a4f55, 0x9a5240, 0x6d4a35][id % 4];
      const y = f.doorY ? f.doorY - 0.2 : 0;
      if (y + 2.7 < f.h) {
        g.box(1.5, 0.05, 0.85, f.door, y + 2.62, 0.4, col, 0.2);
        for (const s of [-1, 1]) g.bar([f.door + s * 0.66, y + 2.2, 0.03], [f.door + s * 0.66, y + 2.52, 0.62], 0.022, 0x3a3d40, 4);
      }
    }
    // Drive from a garage or a gate through the house to the street; the aerial photo shows paved ground there
    for (const [p, q] of f.gates) {
      const x = (p + q) / 2;
      let far = 0;
      while (far < 14) { const at = g.p(x, 0, far + 0.6); if (paved(at[0], at[2])) break; far += 0.4; }
      if (far > 0.3 && far < 14) g.box(q - p + 0.3, 0.05, far + 0.5, x, 0.075, (far + 0.5) / 2, 0xb3aea3);
    }
    // Paved strip from the door to the pavement
    if (f.door !== null && hash(id, 106) < 0.7) {
      let far = 0;
      while (far < 6) { const p = g.p(f.door, 0, far + 1.2); if (paved(p[0], p[2])) break; far += 0.4; }
      if (far > 0.3 && far < 6) g.box(1.1, 0.05, far + 0.5, f.door, 0.075, 0.8 + (far + 0.5) / 2, 0xb3aea3);
    }

    if (roofDone.has(id) || !slope) continue;
    roofDone.add(id);
    // Roof windows, only where the roof is a plain piece: on cut ones they could stick out
    if (slope.span > 3 && slope.rise > 1.6 && !(b.wings![0][9] & 64) && !b.dormer && (b.skylight || hash(id, 107) < 0.2)) {
      const n = b.skylight ?? 1 + Math.floor(hash(id, 108) * 2.4);
      for (let k = 0; k < n; k++) {
        const l = (k - (n - 1) / 2) * 2.2 + (b.skylight ? 0 : (hash(id, 109) - 0.5) * (slope.len * 0.3));
        if (Math.abs(l) > slope.len / 2 - (b.roof === 'hip' ? slope.span : 1)) continue;
        const d = slope.span * 0.42, up = 1.15 * Math.cos(Math.atan(slope.rise / slope.span));
        onSlope(kit, b, slope, l, 0.92, d - 0.07, d + up + 0.07, 0.09, 0x4a4f55);
        onSlope(kit, b, slope, l, 0.74, d, d + up, 0.105, 0x9fb4c4);
      }
    }
    // Rake aerial on the ridge
    if (hash(id, 110) < 0.24) {
      const u = slope.len * (hash(id, 111) - 0.5) * 0.5;
      const x = slope.eave[0] + slope.up[0] * slope.span + slope.along[0] * u, z = slope.eave[1] + slope.up[1] * slope.span + slope.along[1] * u;
      const y = b.h + slope.rise;
      const a = kit.at(x, z, hash(id, 112) * 6.28);
      a.bar([0, y - 0.1, 0], [0, y + 1.9, 0], 0.022, 0x9aa0a6, 4).bar([-0.75, y + 1.75, 0], [0.75, y + 1.75, 0], 0.014, 0xb4b9bd, 4);
      for (let k = 0; k < 6; k++) a.bar([-0.7 + k * 0.28, y + 1.75, -0.3 + k * 0.025], [-0.7 + k * 0.28, y + 1.75, 0.3 - k * 0.025], 0.009, 0xb4b9bd, 3);
    }
  }
}
