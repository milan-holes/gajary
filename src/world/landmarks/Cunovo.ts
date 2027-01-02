import * as THREE from 'three';
import type { Kit } from '../Kit';
import type { PlaceSite } from '../places/Rooms';
import { block, type Landmark, type Pt } from './Landmark';

const WHITE = 0xf1f0ea, GLASS = 0x2b3a44, METAL = 0x9ba3a6, DECK = 0xd6c9b0, RED = 0xc8281e, STEEL = 0x8d959a, CONCRETE = 0xa7a89f;

/** Ends of the old building of the gallery, shaped like a leaf, and how far its sides bulge: read off the aerial photo. */
const LEAF: [Pt, Pt] = [[22688.3, 48017.5], [22714.2, 48059.3]], BULGE = 9;

const leaf = (n = 12): Pt[] => {
  const [a, b] = LEAF, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, at = (t: number, s: number): Pt => [a[0] + (b[0] - a[0]) * t + nx * BULGE * 4 * t * (1 - t) * s, a[1] + (b[1] - a[1]) * t + nz * BULGE * 4 * t * (1 - t) * s];
  return [...Array.from({ length: n }, (_, i) => at(i / n, 1)), ...Array.from({ length: n }, (_, i) => at(1 - i / n, -1))];
};

/**
 * Danubiana, the gallery on a tongue of land in the Danube (opened in September 2000, published). Outline from the map; the grey roof like a leaf and the pale terrace on the roof of the later part are
 * seen in the aerial photo; 12 m and 9.4 m are from the lidar. How the metal roof rises, windows and railings are estimated.
 */
export const danubiana: Landmark = (b, kit) => {
  const H = 9;
  for (const w of block(kit, b.pts, H, WHITE, DECK)) {
    w.g.box(w.length, 0.5, 0.08, 0, 0, 0.03, 0x8d8a80).box(w.length, 0.16, 0.3, 0, H - 0.16, 0.05, 0xdcdcd6);
    if (w.length < 2) { if (w.length > 0.8) w.g.box(w.length, 1, 0.05, 0, H, -0.1, 0xbcd3dc); continue; }
    // One long band of glass and a few tall windows; a railing of glass round the terrace
    w.g.box(w.length * 0.86, 1.5, 0.08, 0, 5.6, 0.04, GLASS);
    for (let i = 0, n = Math.floor(w.length / 4.5); i < n; i++) w.g.box(1.6, 3, 0.08, ((i + 0.5) / n - 0.5) * w.length, 1, 0.04, GLASS);
    for (let i = 0, n = Math.ceil(w.length / 1.6); i < n; i++) w.g.box(0.05, 1.05, 0.05, (i / n - 0.5) * w.length, H, -0.12, STEEL);
    kit.pane(w.g.p(-w.length / 2, H + 0.05, -0.12), w.g.p(w.length / 2, H + 0.05, -0.12), w.g.p(w.length / 2, H + 1, -0.12), w.g.p(-w.length / 2, H + 1, -0.12), 0xcfe6f2);
  }
  // The leaf: metal walls, and a roof that rises towards the tip in the stream
  const pts = leaf(), [a, e] = LEAF, l = Math.hypot(e[0] - a[0], e[1] - a[1]), top = ([x, z]: Pt) => 12 - 2.2 * ((x - a[0]) * (e[0] - a[0]) + (z - a[1]) * (e[1] - a[1])) / (l * l);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz), west = i >= 12;
    // Where it stands free it reaches the ground, just outside the outline of the map; over the terrace only the upper part shows
    kit.quad([p[0], west ? 0 : H - 0.5, p[1]], [q[0], west ? 0 : H - 0.5, q[1]], [q[0], top(q), q[1]], [p[0], top(p), p[1]], i % 2 ? METAL : 0x8f979b);
    const g = kit.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(-dz, dx));
    g.box(d + 0.1, 0.3, 0.3, 0, top([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) - 0.25, 0, 0xc9ced0);
  });
  const v = pts.map((p) => new THREE.Vector2(p[0], -p[1])), roof = new THREE.Color(0x858c8e);
  for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
    const [i, j, k] = f.map((n) => [pts[n][0], top(pts[n]), pts[n][1]]);
    kit.tri(i, j, k, roof);
  }
  for (const t of [0.36, 0.5, 0.64]) { const p: Pt = [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t]; kit.at(p[0], p[1], 0.9).box(2, 0.8, 2, 0, top(p) - 0.1, 0, 0xdfeaf0); }
  // Skylights and the cluster of red balls on the terrace
  for (const [x, z, w, d, h] of [[22702.5, 48003.5, 8, 4, 1.4], [22726, 48036, 15, 4, 2], [22732.7, 48044, 15, 6, 1.1], [22757, 48081, 7, 5, 1.3], [22775.5, 48117, 10, 5, 1.3]]) kit.at(x, z, -0.82).box(w, h, d, 0, H, 0, 0xe3e7e8).box(w - 0.6, 0.06, d - 0.6, 0, H + h, 0, 0xa9c4d2);
  for (let i = 0; i < 12; i++) kit.at(22721.4 + Math.cos(i * 2.4) * (0.7 + i * 0.2), 48045.4 + Math.sin(i * 2.4) * (0.7 + i * 0.18), 0).ball(0.7, 0, H, 0, RED, 1, 9);
};

/** Ring of cylinders in front of the gallery, and the red figure at the northern tip. */
export const CYLINDERS = { x: 22775.9, z: 48160.7 } as const, FIGURE = { x: 22637, z: 47964 } as const;

/** Sculptures of the park and the ship moored beside it. Where the large ones stand and their colours are seen in the aerial photo; their shapes are invented, they are no copies. */
export function sculpturePark(site: PlaceSite): void {
  const ring = site.out.at(CYLINDERS.x, CYLINDERS.z, 0);
  ring.cyl(7, 7, 0.06, 0, 0, 0, 0xc9bfa8, 24);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, r = 1.2 + i * 0.28, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (i % 3) ring.cyl(0.5, 0.5, 1 + (i % 4) * 0.5, x, 0.06, z, i % 2 ? 0x3a3f44 : 0x5b5148, 10);
    else ring.bar([x - 0.9, 0.56, z], [x + 0.9, 0.56, z + 0.5], 0.5, 0x4a443c, 10);
  }
  site.addWall(CYLINDERS.x - 2.5, CYLINDERS.z, CYLINDERS.x + 2.5, CYLINDERS.z, 4.2, 2);
  // Red figure that bends backwards, arms to the sky
  const f = site.out.at(FIGURE.x, FIGURE.z, 0.8);
  f.box(2.4, 0.3, 2.4, 0, 0, 0, CONCRETE).bar([-0.9, 0.3, 0], [-0.3, 2.4, 0], 0.22, 0x26418f, 8).bar([0.9, 0.3, 0.2], [0.1, 2.4, 0], 0.22, RED, 8).bar([-0.1, 2.3, 0], [0.9, 4, 0], 0.34, RED, 8).ball(0.42, 1.25, 4.1, 0, RED, 1.1, 9).bar([0.8, 3.8, 0], [2.6, 4.6, 0.8], 0.14, RED, 7).bar([0.8, 3.8, 0], [2.4, 4.9, -0.9], 0.14, 0x26418f, 7);
  site.addWall(FIGURE.x - 0.6, FIGURE.z, FIGURE.x + 0.6, FIGURE.z, 0.9, 4);
  for (const [i, [x, z]] of ([[22645, 47990], [22651, 47996], [22663, 48016], [22675, 48027], [22716.5, 48071], [22739, 48086], [22757.5, 48108]] as const).entries()) {
    const g = site.out.at(x, z, i);
    g.box(1.1, 0.35, 1.1, 0, 0, 0, CONCRETE);
    if (i % 3 === 0) g.cyl(0.4, 0.1, 1.6, 0, 0.35, 0, 0xd8d2c4, 9).ball(0.32, 0, 1.9, 0, 0xd8d2c4, 1.2, 9);
    else if (i % 3 === 1) g.box(0.5, 2.1, 0.5, 0, 0.35, 0, 0x6a4a34, 0, 0.6).box(1.5, 0.3, 0.3, 0, 1.7, 0, 0x6a4a34, 0, 0.6);
    else g.bar([-0.5, 0.35, 0], [0.4, 2.3, 0.2], 0.14, 0xb8862a, 7).bar([0.4, 2.3, 0.2], [0.6, 0.35, -0.2], 0.14, 0xb8862a, 7).ball(0.25, 0.4, 2.2, 0.2, 0xd8b04a, 1, 8);
    site.addWall(x - 0.3, z, x + 0.3, z, 0.5, 2);
  }
  ship(site);
}

/** Ship moored west of the park: place, course and grey colour seen in the aerial photo, the rest is estimated. */
function ship(site: PlaceSite): void {
  const yaw = 0.734, g = site.out.at(22630.5, 48023.5, yaw), W = 3.6, L = 28, hull = 0x6a7378, k: Kit = site.out;
  const rim: Pt[] = [[-W, -L], [W, -L], [W, L - 7], [W * 0.6, L - 2], [0, L], [-W * 0.6, L - 2], [-W, L - 7]];
  rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length]; k.quad(g.p(a[0] * 0.86, -0.3, a[1]), g.p(b[0] * 0.86, -0.3, b[1]), g.p(b[0], 1.5, b[1]), g.p(a[0], 1.5, a[1]), hull); });
  g.flat(rim, 1.5, 0xb4b9bd).box(5.4, 2.5, 38, 0, 1.5, -4, 0xe6e8e6).box(5.9, 0.16, 39, 0, 4, -4, 0xc9ced0).box(3.6, 2, 6, 0, 4.1, 8, 0xe6e8e6).box(3.9, 0.14, 6.6, 0, 6.1, 8, 0xc9ced0).box(3.64, 0.9, 5, 0, 4.9, 8.4, GLASS);
  for (let i = 0; i < 15; i++) g.box(5.46, 1, 1.5, 0, 2.3, -21.5 + i * 2.5, GLASS);
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) g.box(0.05, 1, 0.05, s * (W - 0.1), 1.5, -27 + i * 2.5, STEEL);
  for (const s of [-1, 1]) g.box(0.05, 0.05, 48, s * (W - 0.1), 2.45, -3.5, STEEL);
  // Gangways to the bank
  for (const [a, b] of [[[22635.4, 48021.4], [22649, 48013.2]], [[22650, 48038.4], [22662.6, 48030.2]]] as [Pt, Pt][]) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = site.out.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
    w.box(d, 0.14, 1.5, 0, 1, 0, 0xb4b9bd);
    for (const s of [-0.72, 0.72]) w.box(d, 0.06, 0.06, 0, 2, s, STEEL).box(d, 0.05, 0.05, 0, 1.5, s, STEEL);
  }
}

/** Power station in the weir: outline and height are measured, gantry crane, gates and stripes are estimated. */
export const powerStation: Landmark = (b, kit) => {
  const H = Math.max(6, b.h);
  for (const w of block(kit, b.pts, H, 0xcfd3d2, CONCRETE)) {
    w.g.box(w.length, 0.9, 0.14, 0, H - 0.9, 0.05, 0x2f6fb5).box(w.length, 0.8, 0.12, 0, 0, 0.05, 0x7f8480);
    for (let i = 0, n = Math.floor(w.length / 5); i < n; i++) w.g.box(3.2, 1.2, 0.08, ((i + 0.5) / n - 0.5) * w.length, H - 2.8, 0.04, GLASS);
  }
  const Y = 0xe8b02a, g = kit.at(22246, 48624, 0.69);
  for (const s of [-5, 5]) for (const t of [-2.4, 2.4]) g.box(0.5, 7, 0.5, t, H, s, Y);
  for (const t of [-2.4, 2.4]) g.box(0.6, 0.8, 12.4, t, H + 7, 0, Y);
  g.box(5.4, 0.5, 0.6, 0, H + 7, -5, Y).box(5.4, 0.5, 0.6, 0, H + 7, 5, Y).box(3, 1.6, 2, 0, H + 7.8, 1.4, 0xe6e4dc).bar([0, H + 7, 1.4], [0, H + 2.4, 1.4], 0.05, 0x26292d, 4).box(0.8, 0.5, 0.5, 0, H + 1.9, 1.4, RED);
};
