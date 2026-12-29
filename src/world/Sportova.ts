import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { WINDOW_BAY, tone, type BuildingBuckets } from './Footprint';
import { ISLANDS } from './Islands';
import type { Kit, Place } from './Kit';

/**
 * The crossing on Športová before KOVIAN: the block of flats number 38, house 36 with its annex, house 33, the front of KOVIAN, the traffic island and the walls,
 * from four Street View pictures of July 2026 sent by the user. The standpoint was worked out from the outlines in the map; places along the walls hold within
 * about 0.4 m, heights within about 0.4 m. Estimated: everything on the sides the pictures do not show, depths, the ramp of KOVIAN.
 */

type Pt = [number, number];

const FLATS = 69871178, HOUSE = 69871069, OCHRE = 308004697;
/** Is the roof of this building drawn here? */
export const ownSaddle = (id: number): boolean => id === HOUSE || id === OCHRE;

const WHITE = 0xf3f2ee, SALMON = 0xe8b7a0, GLASS = 0x46545f, DARK = 0x2c2f34, STEEL = 0x8d9296, PANEL = 0xd2d0ca, RED = 0xd8372f, CONCRETE = 0xb9b4a8, BOARD = 0x7a4a34, CHALK = 0xeeece6, TAR = 0x4b4e52;

/** Gable of a saddle roof whose two slopes differ: from the left to the right corner of the wall as one sees it from the street, metres and heights. */
interface Saddle {
  a: Pt;
  b: Pt;
  /** Eave at the left corner, ridge, eave at the right corner. */
  left: number;
  ridge: Pt;
  right: number;
  /** Length of the ridge. */
  deep: number;
  /** How far the roof reaches beyond the gable and the eaves. */
  over: number;
  trim: number;
}
export const SADDLES: Record<number, Saddle> = {
  // 36: the ridge stands 6.7 m from the annex, the south slope runs down much further
  [HOUSE]: { a: [172.09, -470.06], b: [170.46, -451.87], left: 3.55, ridge: [6.7, 7.9], right: 2.4, deep: 12.05, over: 0.45, trim: WHITE },
  // 33: short steep slope to the crossing, long flat one to the yard
  [OCHRE]: { a: [114.3, -480.86], b: [120.92, -491.04], left: 2.95, ridge: [8.75, 6.7], right: 3.2, deep: 10.4, over: 0.3, trim: 0x6a3a2c },
};

const along = (a: Pt, b: Pt) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { l, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as Pt }; };

export function addSportovaRoofs(map: GajaryMapData, out: BuildingBuckets): void {
  const find = (id: number): BuildingData | undefined => map.buildings.find((b) => b.id === id);
  for (const id of [HOUSE, OCHRE]) {
    const b = find(id), s = SADDLES[id];
    if (!b) continue;
    const { l, u } = along(s.a, s.b), tiles = tone(Number(b.roofColor.replace('#', '0x'))), wall = tone(Number(b.wall.replace('#', '0x'))), trim = tone(s.trim);
    /** `t` along the gable, `d` back from it, `y` up. */
    const at = (t: number, y: number, d: number) => [s.a[0] + u[0] * t + u[1] * d, y, s.a[1] + u[1] * t - u[0] * d];
    const fallL = (s.ridge[1] - s.left) / s.ridge[0], fallR = (s.ridge[1] - s.right) / (l - s.ridge[0]);
    const low: Pt = [-s.over, s.left - fallL * s.over], high: Pt = [l + s.over, s.right - fallR * s.over], [r, top] = s.ridge;
    const slope = (p: Pt, d0: number, d1: number) => {
      const len = Math.hypot(p[0] - r, p[1] - top);
      out.roof.quad(at(p[0], p[1] + 0.12, d0), at(p[0], p[1] + 0.12, d1), at(r, top + 0.12, d1), at(r, top + 0.12, d0), (d1 - d0) / 2, 0, len / 2, tiles);
      out.dark.quad(at(p[0], p[1], d0), at(p[0], p[1], d1), at(r, top, d1), at(r, top, d0), 1, 0, 1, tone(0xcfcac0));
      // Boards at both ends and the gutter
      for (const d of [d0, d1]) out.dark.quad(at(p[0], p[1] - 0.08, d), at(r, top - 0.08, d), at(r, top + 0.16, d), at(p[0], p[1] + 0.16, d), 1, 0, 1, trim);
      const m = at(p[0], 0, (d0 + d1) / 2);
      out.dark.box(m[0], m[2], u[1], -u[0], (d1 - d0) / 2, 0.06, p[1] - 0.02, p[1] + 0.1, tone(STEEL));
    };
    slope(low, -s.over, s.deep + s.over);
    slope(high, -s.over, s.deep + s.over);
    out.roof.quad(at(r - 0.14, top + 0.08, -s.over), at(r - 0.14, top + 0.08, s.deep + s.over), at(r + 0.14, top + 0.2, s.deep + s.over), at(r + 0.14, top + 0.2, -s.over), 5, 0, 0.1, tiles);
    // What stands above the walls of the map: both gables and, where one eave is higher, that strip
    for (const d of [0, s.deep]) {
      const face = (p: Pt[]) => p.slice(2).forEach((q, i) => out.plain.tri(at(p[0][0], p[0][1], d), at(p[i + 1][0], p[i + 1][1], d), at(q[0], q[1], d), [p[0][0] / WINDOW_BAY, 0.5, p[i + 1][0] / WINDOW_BAY, 0.6, q[0] / WINDOW_BAY, 0.8], wall));
      face([[0, Math.min(s.left, b.h) - 0.05], [l, Math.min(s.right, b.h) - 0.05], [l, s.right], [r, top], [0, s.left]]);
    }
    for (const [t, y] of [[0, s.left], [l, s.right]]) if (y > b.h) out.plain.quad(at(t, b.h - 0.05, 0), at(t, b.h - 0.05, s.deep), at(t, y, s.deep), at(t, y, 0), s.deep / WINDOW_BAY, 0.5, 0.8, wall);
    if (id === OCHRE) {
      const m = at(5.2, 0, 5.4);
      out.dark.box(m[0], m[2], u[0], u[1], 0.3, 0.3, 5, 7.3, tone(0xb08a78));
      out.dark.box(m[0], m[2], u[0], u[1], 0.36, 0.36, 7.3, 7.42, tone(0x8d7a70));
      continue;
    }
    // Dormer on the north slope and the red chimney with its arched cap
    const box = (t0: number, t1: number, d0: number, d1: number, y0: number, y1: number, c: number) => { const m = at((t0 + t1) / 2, 0, (d0 + d1) / 2); out.dark.box(m[0], m[2], u[0], u[1], (t1 - t0) / 2, (d1 - d0) / 2, y0, y1, tone(c)); };
    box(1.1, 4.6, 3.2, 8.4, 3.6, 5.95, WHITE);
    box(0.75, 4.9, 2.8, 8.8, 5.95, 6.12, 0xc4593a);
    for (const d of [4.4, 6, 7.4]) box(1.06, 1.12, d - 0.5, d + 0.5, 4.65, 5.75, GLASS);
    box(3.1, 3.95, 5.2, 5.9, 5.5, 8.1, 0xc4402f);
    box(3.05, 4.0, 5.15, 5.95, 8.1, 8.2, 0x5a5552);
    box(3.2, 3.85, 5.3, 5.8, 8.35, 8.42, 0x5a5552);
    for (const t of [3.22, 3.8]) box(t, t + 0.05, 5.35, 5.75, 8.2, 8.36, 0x5a5552);
  }
}

/** Frame at the left end of a wall as one sees it from outside: x to the right, z towards the viewer. */
const face = (kit: Kit, a: Pt, b: Pt): Place => kit.at(a[0], a[1], -Math.atan2(b[1] - a[1], b[0] - a[0]));

/** Window from `x0` to `x1`; `blind` is the closed part of its roller blind from above, `leaves` the number of casements. */
function pane(g: Place, x0: number, x1: number, y0: number, y1: number, o: { frame?: number; blind?: number; shade?: number; leaves?: number; sill?: boolean } = {}): void {
  const { frame = WHITE, blind = 0, shade = 0xe9e8e3, leaves = 2, sill = true } = o, w = x1 - x0, h = y1 - y0, m = (x0 + x1) / 2;
  g.box(w, h, 0.05, m, y0, 0.01, frame);
  const step = (w - 0.06) / leaves;
  for (let i = 0; i < leaves; i++) g.box(step - 0.08, h - 0.14, 0.03, x0 + 0.03 + step * (i + 0.5), y0 + 0.07, 0.035, GLASS);
  if (blind) g.box(w - 0.08, (h - 0.06) * blind, 0.03, m, y1 - 0.03 - (h - 0.06) * blind, 0.055, shade);
  if (sill) g.box(w + 0.16, 0.05, 0.16, m, y0 - 0.05, 0.07, 0xc9c8c2);
}

/** Block of flats: two floors over a raised cellar, four balconies with brown boards. The street side is measured, the side to the yard is a guess after it. */
function flats(g: Place, back: Place, h: number): void {
  const L = 24.4;
  for (const [y, floor] of [[3.95, 2.85], [6.78, 5.68]] as const) {
    const up = floor > 5;
    pane(g, 1.13, 2.9, y, y + 1.32, { blind: up ? 0 : 0.6, shade: 0xb7b9b8 });
    pane(g, 7.93, 9.84, y, y + 1.32, { blind: up ? 0.25 : 0 });
    pane(g, 14.35, 16.24, y, y + 1.32, { blind: up ? 0.7 : 0.35 });
    pane(g, 21.15, 23.0, y, y + 1.32, { blind: 1, shade: up ? 0x4d3f3c : 0xefeeea });
    for (const [x0, x1, d0, d1] of [[2.91, 6.79, 4.3, 6.1], [17.11, 20.69, 17.85, 19.65]]) {
      pane(g, d0, d1, floor + 0.1, y + 1.32, { sill: false, blind: up && x0 > 9 ? 1 : 0, shade: 0x4d3f3c });
      const m = (x0 + x1) / 2, w = x1 - x0, deep = 1.15;
      g.box(w, 0.16, deep, m, floor - 0.08, deep / 2, 0xa9a294);
      // Boards, faded on the lower left balcony, between steel posts
      const wood = !up && x0 < 9 ? 0xb9aea2 : BOARD;
      for (let k = 0; k < 4; k++) {
        g.box(w, 0.17, 0.03, m, floor + 0.16 + k * 0.23, deep - 0.02, wood);
        for (const e of [x0 + 0.02, x1 - 0.02]) g.box(0.03, 0.17, deep - 0.05, e, floor + 0.16 + k * 0.23, deep / 2, wood);
      }
      g.box(w + 0.04, 0.05, 0.06, m, floor + 1.06, deep, 0x4a4440);
      for (let k = 0; k <= 3; k++) g.box(0.04, 1, 0.04, x0 + 0.02 + ((w - 0.04) * k) / 3, floor + 0.08, deep - 0.05, 0x4a4440);
    }
  }
  for (const x of [0.85, 2.4, 4.2, 6, 8.05, 9.6, 14.5, 15.85, 18.15, 19.5, 21.4, 22.95]) g.box(0.56, 0.52, 0.03, x, 2.02, 0, CHALK).box(0.42, 0.38, 0.03, x, 2.09, 0.015, 0x3d3a38);
  // Joint between cellar and flats, damp foot, metal edge of the roof
  g.box(L, 0.05, 0.02, L / 2, 2.72, 0, 0xb0a898).box(L, 0.35, 0.03, L / 2, 0, 0, 0xa8a194);
  for (const p of [g, back]) p.box(L + 0.5, 0.42, 0.3, L / 2, h - 0.12, 0.16, 0x54565a);
  // Rain has run down from the edge
  for (let i = 0; i < 26; i++) { const x = 0.4 + i * 0.92, k = (i * 37) % 11; if (k > 3) g.box(0.1 + k * 0.03, 0.25 + k * 0.07, 0.012, x, h - 0.37 - k * 0.07, 0, k % 2 ? 0xb5ad9d : 0xbdb5a5); }
  // Mast of an aerial on the roof
  g.bar([11.8, h, -4], [11.8, h + 3, -4], 0.03, STEEL).box(0.9, 0.03, 0.03, 11.8, h + 2.6, -4, STEEL).box(0.6, 0.03, 0.03, 11.8, h + 2.3, -4, STEEL);

  for (const y of [3.95, 6.78]) for (const x of [2, 6.2, 17, 21.6]) pane(back, x - 0.85, x + 0.85, y, y + 1.32, { blind: (x * 7) % 3 < 1 ? 0.5 : 0 });
  for (const x of [2, 6.2, 17, 21.6]) back.box(0.56, 0.52, 0.03, x, 2.02, 0, CHALK).box(0.42, 0.38, 0.03, x, 2.09, 0.015, 0x3d3a38);
}

/** Entrance of the block in the little porch to the yard: a guess, no picture shows that side. */
function porch(kit: Kit, h: number): void {
  const g = face(kit, [186.78, -484.44], [187.05, -487.08]);
  g.box(2.6, 0.12, 0.2, 1.32, h - 0.1, 0.02, 0x54565a).box(1.3, 2.2, 0.05, 1.32, 0.1, 0.01, WHITE).box(0.5, 1.9, 0.03, 1.02, 0.25, 0.035, GLASS).box(0.5, 1.9, 0.03, 1.62, 0.25, 0.035, GLASS);
  g.box(1.9, 0.1, 0.9, 1.32, 2.5, 0.45, CONCRETE);
  for (const y of [3.4, 5.9]) pane(g, 0.6, 2.05, y, y + 1.5, { leaves: 3, sill: false });
}

/** House 36: white half with the entrance in a corner, salmon half standing a little forward. */
function house(kit: Kit, g: Place): void {
  const s = SADDLES[HOUSE], { l } = along(s.a, s.b), x0 = 6.3, x1 = 13.5, z = 0.45;
  const top = (x: number) => (x < s.ridge[0] ? s.left + ((s.ridge[1] - s.left) * x) / s.ridge[0] : s.ridge[1] - ((s.ridge[1] - s.right) * (x - s.ridge[0])) / (l - s.ridge[0])) - 0.02;
  const c = new THREE.Color(SALMON), poly: Pt[] = [[x0, 0], [x1, 0], [x1, top(x1)], [s.ridge[0], top(s.ridge[0])], [x0, top(x0)]];
  poly.slice(2).forEach((q, i) => kit.tri(g.p(...poly[0], z), g.p(...poly[i + 1], z), g.p(...q, z), c));
  for (const x of [x0, x1]) kit.quad(g.p(x, 0, 0), g.p(x, 0, z), g.p(x, top(x), z), g.p(x, top(x), 0), SALMON);
  const front = kit.at(g.p(0, 0, z)[0], g.p(0, 0, z)[2], -Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]));
  g.box(l, 0.35, 0.03, l / 2, 0, 0, 0xa9a69e);
  front.box(x1 - x0, 0.7, 0.02, (x0 + x1) / 2, 0, 0, WHITE);
  for (const x of [8.4, 11.9]) front.box(1.1, 0.4, 0.03, x, 0.15, 0.01, GLASS);
  // White half
  pane(g, 2.3, 3.6, 1.7, 2.95);
  pane(g, 4.62, 5.0, 2.1, 2.8, { leaves: 1 });
  g.box(0.42, 0.42, 0.03, 5.15, 5.05, 0, 0x4a4340);
  g.box(0.78, 2.1, 0.05, 5.82, 0.5, 0.01, 0x5b3a34).box(0.95, 0.5, 0.95, 5.8, 0, 0.48, CONCRETE).box(0.95, 0.25, 0.4, 5.8, 0, 1.15, CONCRETE);
  // Salmon half, blind half shut upstairs
  pane(front, 7.75, 9.35, 4.4, 5.75, { blind: 0.55 });
  pane(front, 7.95, 9.3, 1.75, 2.95);
  pane(front, 11.0, 12.35, 1.75, 2.95);
  // Yellow bush, green one beside it
  g.ball(0.75, 4.3, 0.8, 2.3, 0xd9b23c, 0.9, 9).ball(0.55, 3.1, 0.6, 2.2, 0x6f9440, 0.9, 8);
}

function annex(g: Place): void {
  g.box(4.55, 0.7, 0.03, 2.27, 3.5, 0, 0xfaf9f5).box(4.6, 0.08, 0.14, 2.27, 4.16, 0.02, 0xa9aaa6).box(4.55, 0.3, 0.03, 2.27, 0, 0, 0xc9c7c0);
  pane(g, 0.95, 2.25, 1.7, 2.9);
  pane(g, 2.75, 4.05, 1.7, 2.9);
  g.bar([4.5, 0.1, 0.1], [4.5, 3.5, 0.1], 0.05, WHITE);
}

/** House 33: high glass door and window right of the ridge, a wooden canopy, a lamp. The windows on the other sides are a guess. */
function ochre(kit: Kit): void {
  const s = SADDLES[OCHRE], g = face(kit, s.a, s.b), { l } = along(s.a, s.b);
  pane(g, l - 3.85, l - 3.0, 3.95, 5.05, { blind: 1, sill: false });
  pane(g, l - 4.0, l - 3.0, 0.9, 2.5);
  pane(g, 1.2, 2.7, 0.95, 2.35);
  g.box(0.95, 2.05, 0.05, l - 6.4, 0.15, 0.01, 0x5b3a2c);
  g.box(2.0, 0.1, 1.3, l - 6.5, 2.75, 0.65, 0x5b3a2c).box(2.1, 0.06, 1.4, l - 6.5, 2.85, 0.65, 0x9a9d9c);
  for (const x of [-0.9, 0.9]) g.box(0.12, 2.75, 0.12, l - 6.5 + x, 0, 1.2, 0x5b3a2c);
  g.box(0.12, 0.22, 0.14, l - 5.15, 2.05, 0.08, DARK);
  g.box(l, 0.3, 0.03, l / 2, 0, 0, 0x9d958a);
  const side = face(kit, s.b, [112.22, -496.72]);
  for (const x of [2.6, 6.9]) pane(side, x - 0.8, x + 0.8, 1.0, 2.3);
}

/** Front of KOVIAN: anthracite sheets, glass over the whole ground floor, bands of windows above, light panels between. */
function kovian(kit: Kit, sign: Sign): void {
  const g = face(kit, [141.8, -521.26], [176.86, -515.17]);
  /** Glazed field with mullions every 1.5 m. */
  const field = (p: Place, x0: number, x1: number, y0: number, y1: number, z = 0.03, col = GLASS, step = 1.5) => {
    const w = x1 - x0, n = Math.max(1, Math.round(w / step));
    p.box(w, y1 - y0, 0.04, (x0 + x1) / 2, y0, z, col);
    for (let i = 0; i <= n; i++) p.box(0.06, y1 - y0, 0.05, x0 + (w * i) / n, y0, z + 0.02, DARK);
    for (const y of [y0, y1 - 0.06]) p.box(w, 0.06, 0.05, (x0 + x1) / 2, y, z + 0.02, DARK);
    // Curtains and opening casements behind the glass
    for (let i = 1; i < n; i += 5) p.box(w / n - 0.12, y1 - y0 - 0.14, 0.02, x0 + (w * (i + 0.5)) / n, y0 + 0.07, z + 0.02, 0x2e3840);
  };
  field(g, 1.05, 34.9, 0.12, 2.5);
  for (const x of [8.6, 13.2, 20.5, 27.5, 31]) g.box(0.32, 2.3, 0.02, x, 0.16, 0.06, 0xb9bcae);
  field(g, 1.05, 10, 3.45, 5.85, 0.03, 0x5d86a8);
  field(g, 13.05, 34.9, 3.85, 5.85, 0.03, 0x5d86a8);
  g.box(8.95, 0.26, 0.08, 5.52, 3.16, 0.03, RED);
  g.box(8.95, 0.62, 0.04, 5.52, 2.52, 0.02, PANEL).box(3.05, 3.33, 0.04, 11.52, 2.52, 0.02, PANEL).box(21.85, 1.33, 0.04, 23.97, 2.52, 0.02, PANEL).box(0.55, 2.0, 0.03, 11.3, 3.75, 0.04, DARK);
  g.box(35.7, 0.12, 0.12, 17.79, 7.58, 0, 0x303338).box(35.6, 0.12, 0.1, 17.79, 0, 0.03, 0x303338);
  // Sheets lie across: thin joints
  for (let y = 6.2; y < 7.5; y += 0.42) g.box(35.6, 0.015, 0.01, 17.79, y, 0.006, 0x46494e);
  sign(g, 0.95, 2.7, 1.35, 5.98, 0.05, letters);

  // The end that stands forward: light panel towards the car park, small windows towards number 38
  const west = face(kit, [177.15, -514.77], [176.15, -508.94]), south = face(kit, [176.15, -508.94], [188.34, -506.82]);
  west.box(3.3, 3.1, 0.04, 3.1, 2.95, 0.02, PANEL).box(2.3, 2.95, 0.04, 3.6, 0, 0.02, PANEL).box(1.15, 1.9, 0.04, 1.2, 3.8, 0.04, DARK).box(1.7, 2.4, 0.04, 1.3, 0.1, 0.03, GLASS);
  for (const x of [1.28, 4.57]) south.box(1.3, 1.45, 0.05, x, 4.3, 0.01, 0x34373c).box(1.1, 1.25, 0.03, x, 4.4, 0.035, GLASS);
  for (const x of [2.65, 4.85]) south.box(0.95, 0.75, 0.05, x, 1.5, 0.01, 0x34373c).box(0.8, 0.6, 0.03, x, 1.58, 0.035, GLASS);
  for (const [p, w] of [[west, 5.92], [south, 12.4]] as const) { p.box(w, 0.12, 0.12, w / 2, 7.62, 0, 0x303338); for (let y = 0.5; y < 7.5; y += 1) p.box(w, 0.015, 0.01, w / 2, y, 0.005, 0x4a4d53); }

  // Glazed corner with a red cornice, entrance below
  const corner = face(kit, [136.3, -525.6], [142.5, -526.7]), street = face(kit, [138.2, -538.6], [136.3, -525.6]);
  for (const [p, w] of [[corner, 6.3], [street, 13.1]] as const) {
    p.box(w + 0.1, 1.0, 0.14, w / 2, 5.38, 0.03, RED).box(w + 0.1, 0.08, 0.18, w / 2, 6.3, 0.03, 0x8f2620);
    field(p, 0.05, w - 0.05, 2.6, 5.38, 0.03, 0x5d86a8, 1.1);
    field(p, 0.05, w - 0.05, 0.1, 2.4, 0.03, 0x323c42, 1.1);
  }
  sign(corner, 2.4, 1.0, 1.5, 3.4, 0.09, emblem);
}

type Draw = (t: CanvasRenderingContext2D, W: number, H: number) => void;
type Sign = (g: Place, x: number, w: number, h: number, y: number, z: number, draw: Draw, solid?: boolean) => void;

const text = (t: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, max: number, ink: string) => {
  t.fillStyle = ink;
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  t.font = `900 ${Math.round(size)}px Arial, sans-serif`;
  t.fillText(s, x, y, max);
};
/** Arched strokes like the roofs of buses over the name, drawn anew. */
const arcs = (t: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) => {
  t.strokeStyle = ink;
  t.lineWidth = r * 0.16;
  for (const k of [-1, 0, 1]) { t.beginPath(); t.arc(x + k * r * 0.75, y, r * (k ? 0.5 : 0.75), Math.PI * 1.08, Math.PI * 1.92); t.stroke(); }
};
const letters: Draw = (t, W, H) => { arcs(t, W / 2, H * 0.44, W * 0.24, '#dd3b32'); text(t, 'KOVIAN', W / 2, H * 0.74, H * 0.42, W * 0.98, '#dd3b32'); };
const emblem: Draw = (t, W, H) => { arcs(t, W / 2, H * 0.4, W * 0.28, '#a5322c'); text(t, 'KOVIAN', W / 2, H * 0.62, H * 0.24, W * 0.95, '#a5322c'); };

/** The red totem: name, shop, telephone, an arrow, and slanting pictures of buses. */
const totem: Draw = (t, W, H) => {
  t.fillStyle = '#d63a3c';
  t.fillRect(0, 0, W, H);
  arcs(t, W / 2, H * 0.09, W * 0.13, '#f4f2ee');
  text(t, 'KOVIAN', W / 2, H * 0.115, H * 0.042, W * 0.5, '#f4f2ee');
  text(t, 'Predajňa', W * 0.36, H * 0.22, H * 0.034, W * 0.5, '#f4f2ee');
  text(t, 'Servis', W * 0.32, H * 0.29, H * 0.03, W * 0.5, '#f4f2ee');
  t.save();
  t.beginPath();
  t.moveTo(W, H * 0.14); t.lineTo(W * 0.62, H * 0.32); t.lineTo(W * 0.3, H * 0.6); t.lineTo(W * 0.06, H * 0.76); t.lineTo(W * 0.06, H * 0.97); t.lineTo(W * 0.34, H * 0.93); t.lineTo(W, H * 0.52);
  t.closePath();
  t.clip();
  [['#53606c', '#aeb9c2'], ['#c9d6e0', '#bf2f33'], ['#2f5f9e', '#dfe7ee'], ['#8fa3b5', '#2b4f86']].forEach(([sky, bus], i) => {
    const y = H * (0.14 + i * 0.21);
    t.fillStyle = sky;
    t.fillRect(0, y, W, H * 0.205);
    t.fillStyle = bus;
    t.fillRect(W * (0.66 - i * 0.18), y + H * 0.06, W * 0.6, H * 0.09);
    t.fillStyle = '#1f2a33';
    t.fillRect(W * (0.7 - i * 0.18), y + H * 0.07, W * 0.5, H * 0.035);
  });
  t.restore();
  t.fillStyle = '#f4f2ee';
  t.beginPath();
  t.moveTo(W * 0.2, H * 0.42); t.lineTo(W * 0.31, H * 0.48); t.lineTo(W * 0.24, H * 0.48); t.lineTo(W * 0.24, H * 0.6); t.lineTo(W * 0.16, H * 0.6); t.lineTo(W * 0.16, H * 0.48); t.lineTo(W * 0.09, H * 0.48);
  t.fill();
};

/** Old render of the wall at 33: black under the top, damp at the foot. */
const weathered: Draw = (t, W, H) => {
  const g = t.createLinearGradient(0, 0, 0, H);
  for (const [k, c] of [[0, '#4d4a45'], [0.09, '#6f6b64'], [0.26, '#a19b90'], [0.6, '#b8b2a6'], [0.85, '#989287'], [1, '#6c685f']] as const) g.addColorStop(k, c);
  t.fillStyle = g;
  t.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, h = H * (0.08 + rnd() * rnd() * 0.75), w = 3 + rnd() * 16;
    const s = t.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, `rgba(52,49,44,${0.12 + rnd() * 0.3})`);
    s.addColorStop(1, 'rgba(52,49,44,0)');
    t.fillStyle = s;
    t.fillRect(x, 0, w, h);
  }
  for (let i = 0; i < 90; i++) {
    t.fillStyle = `rgba(${rnd() > 0.5 ? '214,208,196' : '96,90,80'},${rnd() * 0.16})`;
    t.beginPath();
    t.ellipse(rnd() * W, H * (0.25 + rnd() * 0.75), 10 + rnd() * 50, 6 + rnd() * 22, rnd() * 3, 0, 7);
    t.fill();
  }
};

/** Kerb stones painted black and white by turns, along a line. */
function kerb(kit: Kit, pts: Pt[], wide: number, high: number, stone = 1): void {
  let k = 0;
  pts.slice(1).forEach((q, i) => {
    const p = pts[i], { l } = along(p, q), g = face(kit, p, q), n = Math.max(1, Math.round(l / stone));
    for (let j = 0; j < n; j++) g.box(l / n + 0.004, high, wide, ((j + 0.5) * l) / n, 0, 0, k++ % 2 ? TAR : CHALK);
  });
}

/** East edge of the widened carriageway up to the car park, and the corner before 42. */
const EDGE: Pt[] = [[149.0, -455.0], [148.2, -463.0], [147.4, -472.2], [146.8, -480.4], [146.5, -486.0], [145.7, -490.2], [144.5, -493.6], [142.4, -497.1], [140.6, -500.6], [139.4, -503.4], [139.9, -505.2], [141.6, -505.9]];
const CORNER: Pt[] = [[120.0, -502.9], [125.2, -501.6], [127.1, -503.4], [127.7, -506.5], [128.0, -516.0], [128.0, -524.0]];

function crossing(small: Kit, sign: Sign, addWall: AddWall): void {
  kerb(small, EDGE, 0.16, 0.2);
  kerb(small, CORNER, 0.16, 0.2);
  const g = small.at(0, 0, 0);
  for (const { pts } of ISLANDS) {
    g.flat(pts, 0.25, 0xd77f86);
    kerb(small, [...pts, pts[0]], 0.26, 0.28, 0.75);
  }
  // Keep-right signs at both ends of the island: blue disc with a white arrow
  for (const [x, z, yaw] of [[138.35, -489.7, -1.82], [141.2, -475.9, 0.25]]) {
    const p = small.at(x, z, yaw);
    p.bar([0, 0.2, 0], [0, 1.75, 0], 0.03, STEEL);
    const disc = (r: number, d: number, col: number) => { for (let i = 0; i < 18; i++) { const at = (k: number) => p.p(Math.cos((k * Math.PI) / 9) * r, 1.45 + Math.sin((k * Math.PI) / 9) * r, d); small.tri(at(i), at(i + 1), p.p(0, 1.45, d), new THREE.Color(col)); } };
    disc(0.32, 0.035, 0xf2f2f0);
    disc(0.295, 0.045, 0x1f5fae);
    disc(0.32, -0.035, 0x8d9296);
    p.bar([-0.14, 1.6, 0.05], [0.13, 1.31, 0.05], 0.028, 0xf2f2f0, 4).bar([0.15, 1.29, 0.05], [-0.04, 1.31, 0.05], 0.028, 0xf2f2f0, 4).bar([0.15, 1.29, 0.05], [0.13, 1.48, 0.05], 0.028, 0xf2f2f0, 4);
  }
  // White lines: edge beside the kerb, hatching towards the car park, bays before the grass
  const line = (a: Pt, b: Pt, w = 0.12) => { const { l } = along(a, b), p = face(small, a, b); p.flat([[0, -w / 2], [l, -w / 2], [l, w / 2], [0, w / 2]], 0.172, 0xe6e4de); };
  const inner = EDGE.slice(0, 10).map(([x, z], i): Pt => [x - 1.1 + (i > 6 ? 0.1 : 0), z - (i > 6 ? 0.5 : 0)]);
  inner.slice(1).forEach((q, i) => line(inner[i], q));
  for (let i = 4; i < 9; i++) line(inner[i], EDGE[i + 1], 0.1);
  for (let i = 0; i < 9; i++) { const x = 146.5 + i * 2.6, z = -502.3 + i * 0.32; line([x, z], [x - 0.62, z - 4.6]); }
  for (let i = 0; i < 11; i++) { const x = 145.3 + i * 2.6, z = -519.8 + i * 0.45; line([x, z], [x + 0.7, z + 4.4]); }

  // Totem on the grass, its face to the crossing
  const face0 = Math.atan2(-9.2, 16.5), p = small.at(145.2, -497.1, face0);
  p.box(1.6, 3.7, 0.3, 0, 0, 0, 0xc23234);
  sign(p, -0.79, 1.58, 3.66, 0.02, 0.16, totem, true);
  sign(small.at(145.2, -497.1, face0 + Math.PI), -0.79, 1.58, 3.66, 0.02, 0.16, totem, true);
  const [a, b] = [p.p(-0.8, 0, 0), p.p(0.8, 0, 0)];
  addWall(a[0], a[2], b[0], b[2], 0.3, 3.7);

  // Three flags before the entrance; which ones they are is a guess, they hang folded in the picture
  [[134.8, -518.6], [135.3, -520.3], [135.8, -522.0]].forEach(([x, z], i) => {
    const f = small.at(x, z, 0.45);
    f.cyl(0.06, 0.035, 8, 0, 0, 0, 0xd9dbdc, 8).ball(0.07, 0, 8.04, 0, 0xd9dbdc);
    const bands = [[0xd23a34, 0xf1f0ec, 0xd23a34], [0x2f4f9e, 0x2f4f9e, 0x2f4f9e], [0xf1f0ec, 0x2f4f9e, 0xd23a34]][i];
    // Hanging in folds along the pole, upright format
    bands.forEach((c, k) => { for (let j = 0; j < 5; j++) { const v = (n: number, y: number) => f.p(0.06 + (k + n) * 0.32, y - (k + n) * 0.16, Math.sin((k + n) * 2.2 + y * 0.9) * 0.14); small.quad(v(0, 5.4 + j * 0.5), v(1, 5.4 + j * 0.5), v(1, 5.9 + j * 0.5), v(0, 5.9 + j * 0.5), c); } });
    addWall(x - 0.05, z, x + 0.05, z, 0.1, 8);
  });
  // Slim posts between the car park and number 38
  for (let i = 0; i < 4; i++) small.at(174.6 + i * 0.7, -505.2 + i * 1.5, 0).cyl(0.05, 0.05, 1.1, 0, 0, 0, DARK, 6);
  // Light paving with low concrete cheeks before the glazed corner
  const way = small.at(139.2, -519.6, -0.17);
  way.flat([[-2.4, -6], [2.6, -6], [2.6, 5.4], [-2.4, 5.4]], 0.14, 0xd3d0c8);
  for (const x of [-2.4, 2.6]) { way.box(0.25, 0.4, 10.6, x, 0, -0.4, 0xc4c1b9); const [c, d] = [way.p(x, 0, -5.7), way.p(x, 0, 4.9)]; addWall(c[0], c[2], d[0], d[2], 0.25, 0.4); }
}

/** Grey wall of 33 with its weeds, the pavement of old slabs, bushes along the west side. */
function westSide(small: Kit, sign: Sign): void {
  const A: Pt = [131.3, -469.5], B: Pt = [126.85, -487.0], { l } = along(A, B), g = face(small, A, B);
  sign(g, -0.1, l + 0.1, 2.05, 0, 0.08, weathered, true);
  g.box(l + 0.1, 0.05, 0.24, l / 2, 2.05, 0, 0x5b5751);
  const rnd = (i: number, k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < 46; i++) g.plant('grass', 0.2 + rnd(i, 1) * (l - 0.4), 0, 0.3 + rnd(i, 2) * 0.9, 0.7 + rnd(i, 3) * 0.6, 0.35 + rnd(i, 4) * 0.75, rnd(i, 5) * 3, 0.8 + rnd(i, 6) * 0.3);
  // Bare bush halfway along the wall
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.35 + rnd(i, 7) * 0.7; g.bar([5.6 + Math.cos(a) * 0.08, 0, 0.6], [5.6 + Math.cos(a) * r, 0.9 + rnd(i, 8) * 0.9, 0.7 + Math.sin(a) * r * 0.45], 0.012, 0x5a4a3c, 4); }

  // Slabs in three rows, grass in the joints
  const path: Pt[] = [[125.2, -492.6], [128.0, -489.4], [129.6, -484.0], [131.6, -476.2], [134.0, -467.4], [136.2, -459.6], [138.6, -451.6]];
  let n = 0;
  path.slice(1).forEach((q, i) => {
    const p = path[i], { l: len } = along(p, q), f = face(small, p, q), m = Math.round(len / 1.02);
    for (let k = 0; k < m; k++) for (let row = -1; row <= 1; row++, n++) {
      if (rnd(n, 9) < 0.05) continue;
      const v = 0.86 + rnd(n, 10) * 0.2, c = new THREE.Color(0xb4ada0).multiplyScalar(v);
      f.box((len / m) * 0.93, 0.045, 0.52, ((k + 0.5) * len) / m + (row ? 0.12 : -0.1), 0.035 + rnd(n, 11) * 0.015, row * 0.58, c.getHex(), 0, (rnd(n, 12) - 0.5) * 0.07);
      if (rnd(n, 13) < 0.3) f.plant('grass', (k * len) / m, 0.06, row * 0.58 + 0.28, 0.5, 0.22, rnd(n, 14) * 3, 0.9);
    }
  });
  const leaf = [0x6b8a3a, 0x7d9a44, 0x5c7a34];
  for (const [x, z, r] of [[132.0, -465.9, 1.25], [132.6, -464.4, 1.0], [139.0, -445.9, 1.1], [140.0, -443.0, 1.0]]) for (let i = 0; i < 5; i++) small.at(x, z, i).ball(r * (0.55 + rnd(i, r) * 0.3), Math.cos(i * 1.3) * r * 0.5, r * (0.6 + rnd(i, 3) * 0.7), Math.sin(i * 1.3) * r * 0.5, leaf[i % 3], 1, 8);
  // Red-leaved shrub behind the wall
  for (let i = 0; i < 4; i++) small.at(129.0, -471.2, i).ball(0.75, Math.cos(i * 1.7) * 0.5, 1.7 + i * 0.35, Math.sin(i * 1.7) * 0.5, i % 2 ? 0x7c3a38 : 0x8d4a40, 1.1, 8);
}

export function buildSportova(map: GajaryMapData, out: Kit, small: Kit, group: THREE.Group, addWall: AddWall): void {
  const find = (id: number): BuildingData | undefined => map.buildings.find((b) => b.id === id);
  const sign: Sign = (g, x, w, h, y, z, draw, solid = false) => {
    const c = document.createElement('canvas');
    [c.width, c.height] = w > h ? [w > 6 ? 2048 : 512, Math.round(((w > 6 ? 2048 : 512) * h) / w)] : [Math.round((768 * w) / h), 768];
    draw(c.getContext('2d')!, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, alphaTest: solid ? 0 : 0.4 }));
    const [p, q, r] = [g.p(x + w / 2, y + h / 2, z), g.p(0, 0, 0), g.p(0, 0, 1)];
    m.position.set(p[0], p[1], p[2]);
    m.rotation.y = Math.atan2(r[0] - q[0], r[2] - q[2]);
    m.receiveShadow = true;
    m.userData.level = 1;
    group.add(m);
  };
  const block = find(FLATS);
  if (block) {
    flats(face(out, [175.12, -499.15], [172.55, -474.6]), face(out, [183.23, -473.5], [185.69, -498.04]), block.h);
    porch(out, block.h);
  }
  annex(face(out, [172.55, -474.6], [172.1, -470.07]));
  if (find(HOUSE)) house(out, face(out, SADDLES[HOUSE].a, SADDLES[HOUSE].b));
  if (find(OCHRE)) ochre(out);
  kovian(out, sign);
  crossing(small, sign, addWall);
  westSide(small, sign);
}
