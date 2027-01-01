import type { Kit, Place } from '../Kit';
import type { PlaceSite } from '../places/Rooms';
import { arch, block, type Landmark, type Pt, sides } from './Landmark';

const CREAM = 0xe9e0c8, STONE = 0xd8cfb8, SLATE = 0x55625f, GLASS = 0x2b3640, FRAME = 0xf6f2e6, STEEL = 0x8d959a, PLANK = 0xb08652, NET = 0x4f9a6a;

/** Foot of the tower of the manor, and the way its wings run: both read off the aerial photo. */
const TOWER: Pt = [16769.5, 46111.5], YAW = 0.4126;
/** Height of the walls below the battlements. */
const EAVE = 16;

/** Battlements along one side of a roof. */
function teeth(g: Place, l: number, y: number, h = 1): void {
  const n = Math.max(1, Math.round(l / 2));
  g.box(l + 0.3, 0.35, 0.5, 0, y - 0.35, -0.1, STONE);
  for (let i = 0; i < n; i++) g.box((l / n) * 0.55, h, 0.4, ((i + 0.5) / n - 0.5) * l, y, -0.1, STONE);
}

/** Low hipped roof of slate over a rectangle, from `y` up by `h`. */
function hip(kit: Kit, g: Place, u0: number, u1: number, v0: number, v1: number, y: number, h: number): void {
  const along = u1 - u0 > v1 - v0, k = Math.min(u1 - u0, v1 - v0) / 2, [um, vm] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const [a, b] = along ? [[u0 + k, vm], [u1 - k, vm]] : [[um, v0 + k], [um, v1 - k]], P = (u: number, v: number) => g.p(u, y, v), A = g.p(a[0], y + h, a[1]), B = g.p(b[0], y + h, b[1]);
  if (along) {
    kit.quad(P(u0, v0), P(u1, v0), B, A, SLATE);
    kit.quad(P(u1, v1), P(u0, v1), A, B, SLATE);
    kit.quad(P(u0, v1), P(u0, v0), A, A, SLATE);
    kit.quad(P(u1, v0), P(u1, v1), B, B, SLATE);
  } else {
    kit.quad(P(u0, v1), P(u0, v0), A, B, SLATE);
    kit.quad(P(u1, v0), P(u1, v1), B, A, SLATE);
    kit.quad(P(u0, v0), P(u1, v0), A, A, SLATE);
    kit.quad(P(u1, v1), P(u0, v1), B, B, SLATE);
  }
}

/** Part of the house that stands higher than the rest, with battlements round it. */
function pavilion(kit: Kit, g: Place, u0: number, u1: number, v0: number, v1: number, top: number, roof: number): void {
  const pts: Pt[] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const p = g.p(u, 0, v); return [p[0], p[2]]; });
  for (const { g: s, length, a, b } of sides(kit, pts)) {
    kit.quad([a[0], EAVE - 0.5, a[1]], [b[0], EAVE - 0.5, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], CREAM);
    teeth(s, length, top, 0.9);
  }
  g.flat([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], top, SLATE);
  hip(kit, g, u0 + 0.9, u1 - 0.9, v0 + 0.9, v1 - 0.9, top, roof - top);
}

/** Walls under repair: the long north wing, and the garden side north of the middle. */
export const SCAFFOLDS: readonly [Pt, Pt][] = [[[16755.5, 46081.2], [16731.5, 46092.4]], [[16776, 46096], [16771.5, 46085.5]]];

function scaffold(kit: Kit, [a, b]: [Pt, Pt]): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, away = Math.hypot(a[0] + nx - TOWER[0], a[1] + nz - TOWER[1]) > Math.hypot(a[0] - nx - TOWER[0], a[1] - nz - TOWER[1]) ? 1 : -1;
  // +Z of the frame looks away from the house
  const g = kit.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(nx * away, nz * away)), n = Math.round(l / 2.6);
  for (let i = 0; i <= n; i++) for (const z of [0.5, 1.6]) g.box(0.07, EAVE + 1.6, 0.07, (i / n - 0.5) * l, 0, z, STEEL);
  for (let y = 2.2; y < EAVE + 1; y += 2.2) {
    g.box(l, 0.07, 1.1, 0, y, 1.05, PLANK);
    for (const h of [0.5, 1]) g.box(l, 0.05, 0.05, 0, y + h, 1.62, STEEL);
  }
  for (let i = 0; i < n; i += 2) g.bar([(i / n - 0.5) * l, 0, 1.66], [((i + 1) / n - 0.5) * l, EAVE, 1.66], 0.03, STEEL, 4);
  kit.pane(g.p(-l / 2, 4.5, 1.72), g.p(l / 2, 4.5, 1.72), g.p(l / 2, EAVE + 1.5, 1.72), g.p(-l / 2, EAVE + 1.5, 1.72), NET);
}

/**
 * Manor of Rusovce, in the look of English Gothic that it got in the 19th century. Outline from the map; battlements, turrets, the octagonal tower and the slate roofs are seen in the aerial photo; the
 * tower of 28.7 m and ridges between 17 and 20.8 m are from the lidar. Height of the walls, windows and the colour are estimated. It has been under repair since June 2024, until the end of 2029
 * (published); where its scaffolds stand is a guess.
 */
export const manor: Landmark = (b, kit) => {
  const all = block(kit, b.pts, EAVE, CREAM, SLATE), g = kit.at(TOWER[0], TOWER[1], YAW);
  for (const w of all) {
    teeth(w.g, w.length, EAVE);
    if (w.length < 2.2) continue;
    w.g.box(w.length, 1, 0.16, 0, 0, 0.04, 0xb9b09a).box(w.length, 0.22, 0.14, 0, 5.3, 0.04, STONE).box(w.length, 0.22, 0.14, 0, 10.5, 0.04, STONE);
    const n = Math.max(1, Math.round(w.length / 3.4));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w.length;
      for (const [y, h] of [[1.7, 2.5], [6.4, 2.9], [11.6, 2.1]]) {
        w.g.box(1.5, h + 0.3, 0.1, x, y - 0.15, 0.04, FRAME).box(1.2, h, 0.06, x, y, 0.08, GLASS).box(0.08, h, 0.05, x, y, 0.12, FRAME).box(1.2, 0.08, 0.05, x, y + h * 0.62, 0.12, FRAME);
        w.g.box(1.8, 0.16, 0.2, x, y + h + 0.2, 0.1, STONE);
      }
    }
  }
  // Wings, ranges towards the garden, and the parts that stand higher
  hip(kit, g, -28, 1, -32.4, -23.2, EAVE, 2.5);
  hip(kit, g, -28, 1, 20.2, 30.5, EAVE, 2.5);
  hip(kit, g, -5, 11.7, -25, -8, EAVE, 2.9);
  hip(kit, g, -5, 11.7, 6, 24, EAVE, 2.9);
  pavilion(kit, g, 2.8, 13.6, -34.6, -26, 18, 19.7);
  pavilion(kit, g, 2.4, 13.2, 24.8, 32.6, 18, 20.2);
  pavilion(kit, g, -38, -29.2, -32.6, -23, 17, 18.3);
  pavilion(kit, g, -37.6, -29, 20.4, 30.6, 17.4, 19.2);
  pavilion(kit, g, -2, 18, -7.8, 5.4, 18.6, 20.8);
  // Turrets in the corners of the courtyard
  for (const [x, z] of [[16728.5, 46094.6], [16733.3, 46103], [16756.8, 46101.6], [16766.2, 46125.6], [16749.4, 46142.2]]) {
    const t = kit.at(x, z, YAW);
    t.cyl(1.5, 1.5, 19, 0, 0, 0, CREAM, 8).cyl(1.8, 1.8, 0.5, 0, 18.6, 0, STONE, 8).cyl(1.3, 1.3, 0.1, 0, 19.1, 0, SLATE, 8);
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; t.box(0.6, 0.8, 0.6, Math.cos(a) * 1.5, 19.1, Math.sin(a) * 1.5, STONE); }
  }
  // Octagonal tower
  g.cyl(2.9, 2.9, 27.2, 0, 0, 0, CREAM, 8).cyl(3.3, 3.3, 0.5, 0, 27.1, 0, STONE, 8).cyl(3.1, 3.1, 0.12, 0, 22.4, 0, STONE, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, c = (i / 8) * Math.PI * 2, t = kit.at(...(([p, , q]) => [p, q] as Pt)(g.p(Math.cos(c) * 2.72, 0, Math.sin(c) * 2.72)), YAW + Math.PI / 2 - c);
    g.box(1, 1.1, 1, Math.cos(a) * 2.9, 27.6, Math.sin(a) * 2.9, STONE);
    arch(kit, t, 0, 23.4, 0.08, 0.8, 2.6, GLASS);
  }
  g.bar([0, 27.6, 0], [0, 32.5, 0], 0.06, STEEL, 6);
  // Gate from the courtyard
  const front = all.reduce((m, w) => (Math.hypot(w.g.p(0, 0, 0)[0] - 16751.7, w.g.p(0, 0, 0)[2] - 46118) < Math.hypot(m.g.p(0, 0, 0)[0] - 16751.7, m.g.p(0, 0, 0)[2] - 46118) ? w : m), all[0]);
  front.g.box(4.6, 5.2, 0.5, 0, 0, 0.2, STONE);
  arch(kit, front.g, 0, 0, 0.47, 3.2, 4.4, 0x3a2a1e);
  for (const s of SCAFFOLDS) scaffold(kit, s);
};

/** Fountain in the courtyard of the manor, seen in the aerial photo. */
export const FOUNTAIN = { x: 16737.3, z: 46123.5 } as const;
/** Open lawn east of the museum where the low walls lie. */
export const RUINS = { x: 16636, z: 45793 } as const;

/** Dry fountain, and a tower crane over the building site (the crane is a guess). */
export function manorYard(site: PlaceSite): void {
  const f = site.out.at(FOUNTAIN.x, FOUNTAIN.z, 0), c = site.out.at(16722, 46124, YAW), Y = 0xe8b02a;
  f.cyl(3.6, 3.7, 0.55, 0, 0, 0, 0xb9b09a, 16).cyl(3.2, 3.2, 0.02, 0, 0.56, 0, 0x6a6a5c, 16).cyl(0.5, 0.35, 1.7, 0, 0.5, 0, STONE, 8).cyl(0.5, 1.2, 0.3, 0, 2.1, 0, STONE, 12);
  site.addWall(FOUNTAIN.x - 2, FOUNTAIN.z, FOUNTAIN.x + 2, FOUNTAIN.z, 2.6, 0.6);
  c.box(4, 0.6, 4, 0, 0, 0, 0xa7a89f);
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) c.box(0.16, 36, 0.16, x, 0.6, z, Y);
  for (let y = 1.4; y < 35; y += 2.2) for (const s of [-0.8, 0.8]) c.bar([-0.8, y, s], [0.8, y + 2.2, s], 0.05, Y, 4).bar([s, y, 0.8], [s, y + 2.2, -0.8], 0.05, Y, 4);
  c.box(1.4, 1.7, 1.4, 1.5, 34.8, 0, 0xe6e4dc).box(1.42, 0.8, 1.2, 1.55, 35.3, 0, GLASS).box(0.2, 6, 0.2, 0, 36.6, 0, Y);
  for (const s of [-0.6, 0.6]) c.box(44, 0.16, 0.16, 14, 36.6, s, Y);
  c.box(44, 0.16, 0.16, 14, 37.8, 0, Y).bar([0, 42.5, 0], [30, 37.9, 0], 0.05, 0x3a3f44, 4).bar([0, 42.5, 0], [-7, 37.9, 0], 0.05, 0x3a3f44, 4).box(2.4, 2.4, 1.4, -6.6, 34.4, 0, 0x8d8a80);
  for (let x = -7; x < 35; x += 2) for (const s of [-0.6, 0.6]) c.bar([x, 36.7, s], [x + 1, 37.8, 0], 0.04, Y, 4).bar([x + 1, 37.8, 0], [x + 2, 36.7, s], 0.04, Y, 4);
  c.bar([24, 36.5, 0], [24, 21, 0], 0.03, 0x26292d, 4).box(1, 0.5, 0.5, 24, 20.5, 0, 0xc8322c);
  site.addWall(16720, 46124, 16724, 46124, 2, 3);
  for (const [a, b] of SCAFFOLDS) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, s = Math.hypot(a[0] + nx - TOWER[0], a[1] + nz - TOWER[1]) > Math.hypot(a[0] - nx - TOWER[0], a[1] - nz - TOWER[1]) ? 1 : -1;
    site.addWall(a[0] + nx * s, a[1] + nz * s, b[0] + nx * s, b[1] + nz * s, 0.9, 18);
  }
}

/**
 * What is left of the Roman camp Gerulata. That there are foundations of a late Roman fort with a well in its middle is published; this small square of walls stands for them: its place, size and height
 * are estimated.
 */
export function gerulata(site: PlaceSite): void {
  const g = site.out.at(RUINS.x, RUINS.z, 0.54), W = 0xb3a78e, half = 6;
  for (const [x, z, w, d] of [[0, -half, half * 2, 0.9], [-half, 0, 0.9, half * 2], [half, 0, 0.9, half * 2], [-3.9, half, 4.2, 0.9], [3.9, half, 4.2, 0.9], [-3, -2.4, 5, 0.6], [3.4, -2.4, 4.4, 0.6]]) {
    // Uneven tops, as walls have that were dug out again
    const long = Math.max(w, d), n = Math.round(long / 1.2);
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n - 0.5) * long, h = 0.45 + (((i * 7 + Math.round(x + z)) % 4) + 4) % 4 * 0.13;
      g.box(w > d ? long / n : w, h, w > d ? d : long / n, w > d ? x + s : x, 0, w > d ? z : z + s, i % 2 ? W : 0xa59a82);
    }
    const a = g.p(w > d ? x - w / 2 : x, 0, w > d ? z : z - d / 2), b = g.p(w > d ? x + w / 2 : x, 0, w > d ? z : z + d / 2);
    site.addWall(a[0], a[2], b[0], b[2], 0.45, 0.8);
  }
  g.cyl(1.1, 1.1, 0.7, 0, 0, 1.6, W, 12).cyl(0.8, 0.8, 0.02, 0, 0.7, 1.6, 0x1d2a30, 12);
  const w = g.p(0, 0, 1.6);
  site.addWall(w[0] - 0.4, w[2], w[0] + 0.4, w[2], 0.8, 0.8);
  // Two columns set up again, one lying
  for (const [x, h] of [[-1.2, 2.6], [1.2, 1.9]]) g.box(0.9, 0.3, 0.9, x, 0, half + 2.2, STONE).cyl(0.32, 0.28, h, x, 0.3, half + 2.2, STONE, 12);
  g.bar([3, 0.3, half + 2.4], [5.2, 0.3, half + 1.9], 0.3, STONE, 12);
}
