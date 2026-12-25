import type { BuildingData } from '../types';
import type { AddWall } from './Fences';
import type { Kit, Place } from './Kit';

type Pt = [number, number];

export const TOWN_HALL = 69871598;
/** Flat wing behind the office with the post office, entered from the lane on its east side. */
export const POST_OFFICE = 7000000532;

const YELLOW = 0xecd27a, WHITE = 0xf5f1e6, SALMON = 0xdcae84, BROWN = 0x7a3d24, GLASS = 0x41505c, COPPER = 0x6b3a28;

/** Axes of the front in metres from its middle, to the right seen from the street. Read from a front photo on gajary.sk (error about 0.2 m). */
export const AXES = [-9.5, -6.95, -4.5, -1.1, 0.95, 4.4, 7.05, 9.7];
const DOOR = 0.95;

/** Frame at the middle of the side from point `i` to the next, facing out. */
function side(kit: Kit, b: BuildingData, i: number): { g: Place; len: number } {
  const [p, q] = [b.pts[i], b.pts[(i + 1) % b.pts.length]];
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let [nx, nz] = [-(q[1] - p[1]) / len, (q[0] - p[0]) / len];
  if ((mx - b.cx) * nx + (mz - b.cz) * nz < 0) [nx, nz] = [-nx, -nz];
  return { g: kit.at(mx, mz, Math.atan2(nx, nz)), len };
}

function pane(g: Place, x: number, y: number, w: number, h: number): void {
  g.box(w, h, 0.06, x, y, 0.08, BROWN).box(w - 0.18, h - 0.18, 0.04, x, y + 0.09, 0.1, GLASS).box(0.07, h - 0.1, 0.04, x, y + 0.05, 0.12, BROWN).box(w - 0.1, 0.06, 0.04, x, y + h * 0.68, 0.12, BROWN);
}

/** One axis of the facade: tall white frame from the foot to the eaves, a window on each floor and a yellow panel between them. */
function axis(g: Place, x: number, door = false): void {
  g.box(1.9, 6.45, 0.05, x, 1.4, 0.025, WHITE);
  pane(g, x, 5.55, 1.08, 1.75);
  g.box(1.5, 0.1, 0.2, x, 5.42, 0.09, WHITE).box(1.05, 1.2, 0.03, x, 3.8, 0.06, YELLOW);
  for (const s of [-1, 1]) g.box(0.12, 0.34, 0.09, x + s * 0.62, 5.08, 0.06, WHITE);
  if (door) return;
  pane(g, x, 1.52, 1.08, 1.85);
  g.box(1.5, 0.1, 0.2, x, 1.4, 0.09, WHITE).box(1.6, 0.14, 0.12, x, 3.5, 0.06, WHITE);
}

/**
 * Obecný úrad, Hlavná 105: two storeys in yellow with white vertical frames, eight axes, the middle two under a small pediment, salmon foot,
 * brown windows. Walls and roof come from the lidar outline; the front was read from photos on gajary.sk, the two short sides follow its pattern (estimated).
 */
export function buildTownHall(office: BuildingData, post: BuildingData | undefined, kit: Kit, small: Kit, addWall: AddWall): void {
  const block = (g: Place, x0: number, z0: number, x1: number, z1: number, t: number, h: number) => {
    const [a, b] = [g.p(x0, 0, z0), g.p(x1, 0, z1)];
    addWall(a[0], a[2], b[0], b[2], t, h);
  };
  const sides = office.pts.map((_, i) => ({ i, ...side(kit, office, i) })).filter((s) => s.len > 4).sort((a, b) => b.len - a.len);
  // The longest side looks at Hlavná
  const { g, len } = sides[0];
  const E = office.h, half = len / 2;
  const trim = (w: Place, l: number) => {
    w.box(l + 0.1, 1.38, 0.1, 0, 0, 0.03, SALMON).box(l + 0.16, 0.08, 0.16, 0, 1.36, 0.05, 0xe7c3a0);
    w.box(l + 0.2, 0.45, 0.16, 0, E - 0.85, 0.05, WHITE).box(l + 0.4, 0.25, 0.4, 0, E - 0.4, 0.15, WHITE).box(l + 0.6, 0.14, 0.2, 0, E - 0.12, 0.42, COPPER);
  };
  trim(g, len);
  for (const x of AXES) axis(g, x, x === DOOR);
  for (const s of [-1, 1]) g.bar([s * (half - 0.15), 0.2, 0.2], [s * (half - 0.15), E - 0.9, 0.2], 0.055, COPPER, 6).bar([s * (half - 0.15), E - 0.9, 0.2], [s * (half - 0.05), E - 0.15, 0.5], 0.055, COPPER, 6);

  // Middle bay stands a little forward, with its pediment
  for (const x of [-2.15, 2.05]) g.box(0.42, E - 2.2, 0.16, x, 1.4, 0.06, 0xe5c867).box(0.55, 0.22, 0.24, x, E - 1.05, 0.08, WHITE);
  const [l, r, base, apex] = [-2.45, 2.35, E - 0.12, E + 1.62], m = (l + r) / 2;
  const tri = (z: number, inset: number, colour: number) => kit.quad(g.p(l + inset * 2, base + inset * 0.7, z), g.p(r - inset * 2, base + inset * 0.7, z), g.p(m + 0.01, apex - inset, z), g.p(m - 0.01, apex - inset, z), colour);
  tri(0.5, 0, WHITE);
  tri(0.52, 0.26, YELLOW);
  for (const [x, s] of [[l, 1], [r, -1]]) {
    const w = m - x;
    kit.quad(g.p(x - s * 0.2, base, 0.7), g.p(x - s * 0.2, base, -3.2), g.p(x + w, apex + 0.08, -3.2), g.p(x + w, apex + 0.08, 0.7), COPPER);
    g.bar([x - s * 0.15, base + 0.05, 0.62], [x + w, apex + 0.08, 0.62], 0.07, WHITE, 4);
  }
  g.box(r - l + 0.3, 0.2, 0.6, m, base - 0.12, 0.3, WHITE);

  // Double door with carved leaves and a top light, three steps
  g.box(1.75, 3.05, 0.1, DOOR, 0.45, 0.06, WHITE).box(1.42, 0.45, 0.06, DOOR, 2.9, 0.12, 0x4b4038).box(1.42, 2.35, 0.06, DOOR, 0.45, 0.12, 0x4a2a1c);
  for (const s of [-1, 1]) g.box(0.62, 2.2, 0.03, DOOR + s * 0.35, 0.5, 0.16, 0x6d4029).box(0.42, 1.05, 0.02, DOOR + s * 0.35, 1.45, 0.18, 0x8d8a80).box(0.42, 0.55, 0.02, DOOR + s * 0.35, 0.65, 0.18, 0x57301d);
  for (let k = 0; k < 3; k++) g.box(2.6 - k * 0.3, 0.15 * (3 - 2 + k), 0.34, DOOR, 0, 1.15 - k * 0.34, k % 2 ? 0x9a968c : 0xa7a399);
  // Small plate with the name beside the door
  g.box(0.6, 0.42, 0.03, DOOR - 1.15, 1.75, 0.1, 0xf2f2ee).box(0.12, 0.15, 0.01, DOOR - 1.15, 1.96, 0.12, 0xb8322a).box(0.44, 0.04, 0.01, DOOR - 1.15, 1.86, 0.12, 0x24303c);

  // Mushroom-shaped siren on the roof
  g.cyl(0.07, 0.06, 2.3, 2, E + 2.2, -4.2, 0x8d9296, 6).cyl(0.55, 0.16, 0.3, 2, E + 4.5, -4.2, 0x7d3a2a, 10).cyl(0.18, 0.4, 0.16, 2, E + 4.34, -4.2, 0x5b6166, 10);

  // Other free sides: same storeys and frames, axes at about the same distance
  for (const s of sides.slice(1)) {
    trim(s.g, s.len);
    const n = Math.max(1, Math.floor(s.len / 3)), far = s.g.p(0, 0, 0.8);
    if (post && inside(far[0], far[2], post.pts)) continue;
    for (let k = 0; k < n; k++) axis(s.g, ((k + 0.5) / n - 0.5) * s.len);
  }

  // Forecourt: notice boards, two flagpoles with yellow feet, lamp, letterbox, bicycle stand, round flower tub (seen from the air)
  const f = small.at(...at(g), yawOf(g));
  for (const x of [-3.4, 5.9]) {
    for (const e of [-0.95, 0.95]) f.box(0.07, 2.1, 0.07, x + e, 0, 2.3, 0x4d5a66);
    f.box(1.95, 1.2, 0.08, x, 0.85, 2.3, 0x5c6b78).box(1.75, 1, 0.02, x, 0.95, 2.35, 0xdfe2de);
    for (let k = 0; k < 6; k++) f.box(0.42, 0.42, 0.01, x - 0.58 + (k % 3) * 0.58, 1 + Math.floor(k / 3) * 0.48, 2.37, [0xffffff, 0xf4efd2, 0xe4ecf2][k % 3]);
    block(g, x - 1, 2.3, x + 1, 2.3, 0.15, 2.1);
  }
  for (const x of [-5.6, 8.1]) f.cyl(0.05, 0.035, 7.6, x, 0, 3, 0x8a5a45, 7).cyl(0.06, 0.06, 2.1, x, 0, 3, 0xe3bd1f, 7);
  f.cyl(0.07, 0.05, 5.2, -10.4, 0, 3.2, 0x4a4f55, 7).cyl(0.075, 0.075, 1.5, -10.4, 0, 3.2, 0xe3bd1f, 7).cyl(0.42, 0.34, 0.24, -10.4, 5.2, 3.2, 0xe9e6da, 10).cyl(0.46, 0.3, 0.12, -10.4, 5.44, 3.2, 0x5b6166, 10);
  f.box(0.46, 0.62, 0.34, -9.7, 0.85, 2.7, 0xf0a51c).box(0.08, 0.85, 0.08, -9.7, 0, 2.7, 0x3a3f44).box(0.5, 0.3, 0.5, -9.7, 0, 2.7, 0x4a4f55);
  for (let k = 0; k < 5; k++) f.bar([3.4 + k * 0.32, 0.03, 1.6], [3.4 + k * 0.32, 0.75, 1.85], 0.02, 0x3a3f44, 4).bar([3.4 + k * 0.32, 0.75, 1.85], [3.4 + k * 0.32, 0.03, 2.2], 0.02, 0x3a3f44, 4);
  f.cyl(1.15, 1.25, 0.55, -10.1, 0, 5, 0xd9d6cc, 14).cyl(1.05, 1.05, 0.04, -10.1, 0.55, 5, 0x4a3a2a, 14);
  for (let k = 0; k < 7; k++) { const a = k * 0.9; f.plant(k % 2 ? 'red' : 'pink', -10.1 + Math.cos(a) * 0.62, 0.55, 5 + Math.sin(a) * 0.62, 0.7, 0.5, a); }
  block(g, -11, 5, -9.2, 5, 1.8, 0.6);

  if (post) buildPost(kit, post, office);
}

const at = (g: Place): [number, number] => { const p = g.p(0, 0, 0); return [p[0], p[2]]; };
const yawOf = (g: Place): number => { const [o, z] = [g.p(0, 0, 0), g.p(0, 0, 1)]; return Math.atan2(z[0] - o[0], z[2] - o[2]); };

function inside(x: number, z: number, pts: Pt[]): boolean {
  let hit = false;
  pts.forEach(([x1, z1], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; if (z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) hit = !hit; });
  return hit;
}

/** Post office: plain grey wall with barred windows, brown door up five steps under a slanting sheet canopy, small yellow sign (photo on gajary.sk). */
function buildPost(kit: Kit, b: BuildingData, office: BuildingData): void {
  // The long side that looks away from the neighbour in the west
  const sides = b.pts.map((_, i) => side(kit, b, i)).filter((s) => s.len > 8);
  const east = sides.sort((p, q) => q.g.p(0, 0, 1)[0] - q.g.p(0, 0, 0)[0] - (p.g.p(0, 0, 1)[0] - p.g.p(0, 0, 0)[0]))[0];
  if (!east) return;
  const { g, len } = east;
  // The door is at the end next to the office
  const d = (x: number) => { const p = g.p(x, 0, 0); return Math.hypot(p[0] - office.cx, p[2] - office.cz); };
  const s = d(len / 2) < d(-len / 2) ? 1 : -1;
  const x = s * (len / 2 - 1.1), up = 0.85;
  g.box(len, 0.6, 0.05, 0, 0, 0.02, 0x8d897d);
  g.box(1.12, 2.2, 0.05, x, up, 0.03, 0xe6e2d6).box(1, 2.1, 0.05, x, up, 0.05, 0x5b3423).box(0.6, 0.9, 0.02, x, up + 1, 0.08, GLASS);
  for (let k = 0; k < 5; k++) g.box(0.3, (up * (5 - k)) / 5, 1.25, x - s * (0.85 + k * 0.3), 0, 0.65, k % 2 ? 0xa7a399 : 0x9a968c);
  g.box(1.4, up, 1.25, x, 0, 0.65, 0xa7a399);
  const rail = 0x8d9296;
  g.bar([x + s * 0.65, up + 0.95, 1.25], [x - s * 0.7, up + 0.95, 1.25], 0.022, rail).bar([x - s * 0.7, up + 0.95, 1.25], [x - s * 2.2, 1, 1.25], 0.022, rail);
  for (const [u, y] of [[0.65, up], [-0.7, up], [-2.2, 0.05]]) g.bar([x + s * u, y, 1.25], [x + s * u, y + 0.95, 1.25], 0.02, rail, 4);
  // Corrugated canopy
  for (let k = 0; k < 14; k++) g.box(0.16, 0.03, 1.5, x - 1.05 + k * 0.162, up + 2.72 - (k % 2) * 0.025, 0.72, k % 2 ? 0xb4bcc0 : 0xc3cacd, 0.2);
  for (const e of [-1, 1]) g.bar([x + e, up + 2.2, 0.03], [x + e, up + 2.55, 1.3], 0.02, rail, 4);
  // Yellow sign with the blue horn, no lettering that could be read as something else
  const sx = x - s * 1.35;
  g.box(0.62, 0.62, 0.04, sx, 2.55, 0.05, 0xf4c81c).box(0.36, 0.07, 0.01, sx, 2.7, 0.08, 0x1d3f8a).box(0.24, 0.16, 0.01, sx, 2.86, 0.08, 0x1d3f8a);
  for (let u = x - s * 3.4, n = 0; Math.abs(u) < len / 2 - 1 && n < 4; u -= s * 2.6, n++) {
    g.box(1.9, 1.35, 0.05, u, 1.95, 0.03, WHITE).box(1.7, 1.15, 0.04, u, 2.05, 0.06, GLASS).box(0.07, 1.15, 0.03, u, 2.05, 0.08, WHITE);
    for (let k = 0; k <= 8; k++) g.bar([u - 0.85 + k * 0.2125, 1.98, 0.14], [u - 0.85 + k * 0.2125, 3.26, 0.14], 0.012, 0xdfe1df, 3);
    for (const y of [2.2, 2.65, 3.1]) g.bar([u - 0.9, y, 0.14], [u + 0.9, y, 0.14], 0.012, 0xdfe1df, 3);
  }
}
