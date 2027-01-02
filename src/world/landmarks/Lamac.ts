import type { Landmark } from './Landmark';
import { arch, block, sides } from './Landmark';

/**
 * Chapel of St Rosalia above the old road of Lamač (1680 to 1682, published), where the last battle of the war of 1866 was fought around. Outline of the map; 19.5 m to the top of the little
 * tower from the lidar; its shape, eaves and windows are estimated.
 */
export const rosalia: Landmark = (b, kit) => {
  const WALL = 0xf4ead0, TRIM = 0xffffff, ROOF = 0x8f4a36, GLASS = 0x2b3640, GOLD = 0xd8b04a;
  block(kit, b.pts, 6.2, WALL, ROOF);
  // Front to the west
  const g = kit.at(9279.6, 30917.9, -1.248), L = 10.4, W = 4.3;
  g.box(W * 2, 6.6, L * 2, 0, 0, 0, WALL);
  for (const s of [-1, 1]) {
    kit.quad(g.p(s * (W + 0.35), 6.4, L + 0.2), g.p(s * (W + 0.35), 6.4, -L - 0.2), g.p(0, 11.6, -L - 0.2), g.p(0, 11.6, L + 0.2), ROOF);
    kit.quad(g.p(-W, 6.6, s * L), g.p(W, 6.6, s * L), g.p(0, 11.5, s * L), g.p(0, 11.5, s * L), WALL);
    g.box(0.5, 6.6, 0.16, s * (W - 0.3), 0, L + 0.05, TRIM);
  }
  g.box(W * 2 + 0.4, 0.35, 0.3, 0, 6.3, L + 0.08, TRIM);
  arch(kit, g, 0, 0, L + 0.06, 2, 3.2, TRIM);
  arch(kit, g, 0, 0, L + 0.1, 1.5, 2.8, 0x4c3222);
  arch(kit, g, 0, 4, L + 0.06, 1.2, 1.8, GLASS);
  g.box(2.5, 3.1, 2.5, 0, 10.4, L - 2, WALL).box(2.8, 0.25, 2.8, 0, 13.4, L - 2, TRIM).cyl(1.75, 1.35, 0.9, 0, 13.6, L - 2, 0x7fb09a, 8).cyl(1.35, 0.3, 2.2, 0, 14.5, L - 2, 0x7fb09a, 8).cyl(0.3, 0.05, 1.6, 0, 16.7, L - 2, 0x7fb09a, 8).box(0.08, 1.2, 0.08, 0, 18.3, L - 2, GOLD).box(0.6, 0.08, 0.08, 0, 18.95, L - 2, GOLD);
  for (let i = 0; i < 4; i++) { const p = g.p(0, 0, L - 2); arch(kit, kit.at(p[0], p[2], -1.248 + (i * Math.PI) / 2), 0, 11.6, 1.28, 0.8, 1.4, GLASS); }
};

/**
 * Church of the Holy Spirit in Dúbravka. Outline of the map. The sail was measured in a Street View picture of April 2025 as if it ran straight from the lantern to the west wall: 27 m at its tip,
 * which the lidar gives as well, falling in a curve to 10 m. Round hall under a cone of sheet metal, lantern of 18 m. Windows and door are observed from the north-east only, the rest is estimated.
 */
export const holySpirit: Landmark = (b, kit) => {
  const WALL = 0xd9dadb, SHEET = 0x8f999f, EDGE = 0x6c757b, BROWN = 0x6f4a38, GLASS = 0x39434c;
  const C: [number, number] = [8354.4, 31356], EAVE = 7.4, RING = 12, r = 2.4;
  for (const w of sides(kit, b.pts)) {
    kit.quad([w.a[0], 0, w.a[1]], [w.b[0], 0, w.b[1]], [w.b[0], EAVE, w.b[1]], [w.a[0], EAVE, w.a[1]], WALL);
    const ring = ([x, z]: [number, number]) => { const d = Math.hypot(x - C[0], z - C[1]) || 1; return [C[0] + ((x - C[0]) / d) * r, RING, C[1] + ((z - C[1]) / d) * r]; };
    kit.quad([w.a[0], EAVE, w.a[1]], [w.b[0], EAVE, w.b[1]], ring(w.b), ring(w.a), SHEET);
    if (w.length < 1.6) continue;
    w.g.box(w.length + 0.2, 0.3, 0.5, 0, EAVE - 0.15, 0.15, EDGE).box(w.length, 0.5, 0.1, 0, 0, 0.04, 0x8f8b84);
    // Band of brown windows round the hall
    w.g.box(w.length - 0.1, 1.5, 0.08, 0, 3.4, 0.04, BROWN).box(w.length - 0.5, 1.15, 0.06, 0, 3.58, 0.08, GLASS);
  }
  // Entrance on the corner towards the crossing
  const d = kit.at(8364, 31357.2, 1.5);
  d.box(3.4, 0.3, 2.4, 0, 0, 1, 0xa9a396).box(2.6, 2.7, 0.3, 0, 0.3, 0.1, BROWN).box(2.2, 2.4, 0.1, 0, 0.35, 0.3, GLASS).box(3.8, 0.2, 2.2, 0, 3.1, 0.9, EDGE);
  const g = kit.at(C[0], C[1], 0);
  g.cyl(r, r, 4.6, 0, RING - 0.2, 0, SHEET, 14).cyl(r + 0.5, r + 0.5, 0.5, 0, 16.4, 0, EDGE, 14).cyl(r - 0.1, r - 0.1, 1.4, 0, 16.9, 0, GLASS, 14).cyl(r + 0.5, r + 0.3, 0.6, 0, 18.3, 0, EDGE, 14);
  // The sail: a slab as thick as a room is wide at its foot
  const from = [8355.4, 31356.4], to = [8326.6, 31358.6], n = 18, l = Math.hypot(to[0] - from[0], to[1] - from[1]), [nx, nz] = [-(to[1] - from[1]) / l, (to[0] - from[0]) / l];
  const top = (t: number) => 10 + 17.2 * (1 - t) ** 3.1;
  const at = (t: number, y: number, side: number) => { const k = side * (0.55 + 0.9 * t); return [from[0] + (to[0] - from[0]) * t + nx * k, y, from[1] + (to[1] - from[1]) * t + nz * k]; };
  for (let i = 0; i < n; i++) {
    const [t, u] = [(i / n) ** 1.5, ((i + 1) / n) ** 1.5];
    for (const s of [-1, 1]) kit.quad(at(t, 0, s), at(u, 0, s), at(u, top(u), s), at(t, top(t), s), WALL);
    kit.quad(at(t, top(t), -1), at(u, top(u), -1), at(u, top(u), 1), at(t, top(t), 1), EDGE);
  }
  for (const t of [0, 1]) kit.quad(at(t, 0, -1), at(t, 0, 1), at(t, top(t), 1), at(t, top(t), -1), WALL);
  for (const [t, y] of [[0.26, 11.2], [0.42, 9], [0.56, 7.8]]) for (const s of [-1, 1]) {
    const p = at(t, 0, s * 1.05), yaw = Math.atan2(nx * s, nz * s);
    kit.at(p[0], p[2], yaw).box(0.8, 2.2, 0.1, 0, y, 0, GLASS);
  }
  kit.at(from[0], from[1], 0).box(0.1, 2.2, 0.1, 0, 27.1, 0, 0xd8b04a).box(0.9, 0.1, 0.1, 0, 28.4, 0, 0xd8b04a);
};

/** Ice rink of Dúbravka: a vault of 22 m over 83 m, brown boards on its gables. Outline and top from the lidar, curve, colours and windows from Street View pictures of April 2025. */
export const rink: Landmark = (b, kit) => {
  // The four far corners: the map adds small ones and may start the outline anywhere. West side a–s, east side n–e
  const far = (f: (p: [number, number]) => number) => b.pts.reduce((p, q) => (f(q) > f(p) ? q : p));
  const a = far((p) => -p[0]), s = far((p) => p[1]), e = far((p) => p[0]), n = far((p) => -p[1]), N = 24, BOARDS = 0x553729, ROOF = 0x8c8f90, GLASS = 0x9fb4be;
  const y = (t: number) => 5.6 + 16.6 * (1 - (2 * t - 1) ** 2);
  const mix = (p: [number, number], q: [number, number], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const south = Math.atan2(s[0] - a[0], s[1] - a[1]);
  for (let i = 0; i < N; i++) {
    const [t, u] = [i / N, (i + 1) / N], [p, q, v, w] = [mix(a, n, t), mix(a, n, u), mix(s, e, t), mix(s, e, u)];
    for (const [k, l] of [[p, q], [v, w]]) kit.quad([k[0], 0, k[1]], [l[0], 0, l[1]], [l[0], y(u), l[1]], [k[0], y(t), k[1]], BOARDS);
    kit.quad([p[0], y(t) + 0.25, p[1]], [q[0], y(u) + 0.25, q[1]], [w[0], y(u) + 0.25, w[1]], [v[0], y(t) + 0.25, v[1]], ROOF);
    // Row of windows over the lean-to, and the tall grid of glass beside the middle
    const m = mix(s, e, (t + u) / 2), g = kit.at(m[0], m[1], south), wide = 83.2 / N;
    if (i > 1 && i < N - 2) g.box(wide - 0.5, 1.1, 0.08, 0, 5, 0.05, GLASS);
    if (i === 15 || i === 16) for (let r = 0; r < 6; r++) for (const x of [-0.85, 0.85]) g.box(1.35, 1.1, 0.08, x, 8 + r * 1.45, 0.05, GLASS);
  }
  for (const [p, q] of [[a, s], [n, e]]) kit.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], y(0), q[1]], [p[0], y(0), p[1]], 0xd9d3c6);
};

/** Stage tower of the culture house: bare concrete slabs, the top clad in yellow sheet with a dark slot. Outline from the lidar; heights read off a picture of April 2025, to about a metre. */
export const stageTower: Landmark = (b, kit) => {
  block(kit, b.pts, 24, 0xcbc4b4, 0x8d8a84);
  for (const w of sides(kit, b.pts)) if (w.length > 3) w.g.box(w.length, 7.6, 0.16, 0, 16.2, 0.05, 0xd9ab4c).box(w.length, 0.9, 0.1, 0, 18.6, 0.13, 0x5a5348);
};
