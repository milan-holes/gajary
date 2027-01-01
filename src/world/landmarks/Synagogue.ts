import type { Landmark } from './Landmark';
import { arch, block, sides, stretched } from './Landmark';

const CREAM = 0xf0e8d2, PINK = 0xcf7a63, OCHRE = 0xe0b45c, SCALES = 0x2c2f38, LACE = 0xc9ccd0, OAK = 0x4a1f1e, GLASS = 0x232a33, TILE = 0xb5653c, STONE = 0xd9d5c8;

/**
 * The synagogue of Malacky (1886, Wilhelm Stiassny) in its Moorish dress, after two photographs on Wikimedia Commons: striped front with two square towers
 * under black onion domes, horseshoe arches, tablets of the law above the middle. Width and depth are the outline of the lidar (OpenStreetMap leaves out the front with the towers); the heights follow the
 * proportions in the photograph, raised to the ridge the lidar measured (14.9 m; the towers 17.4 m without their thin spikes).
 */
export const synagogue: Landmark = (b, full) => {
  const kit = stretched(full, 14.9 / 12.6);
  const all = block(kit, b.pts, 9.8, CREAM, TILE);
  // The front is the wall in the west
  const front = all.reduce((m, s) => (s.a[0] + s.b[0] < m.a[0] + m.b[0] ? s : m)), g = front.g, W = front.length, T = 3.9, mid = W - T * 2;
  const deep = Math.max(...all.map((s) => s.length));
  // Hipped tile roof behind the towers
  const R = 12.6;
  for (const s of [-1, 1]) kit.quad(g.p((s * W) / 2, 9.8, 0), g.p((s * W) / 2, 9.8, -deep), g.p(s * 0.4, R, -deep + 3), g.p(s * 0.4, R, -2.5), TILE);
  kit.quad(g.p(-W / 2, 9.8, -deep), g.p(W / 2, 9.8, -deep), g.p(0.4, R, -deep + 3), g.p(-0.4, R, -deep + 3), TILE);
  kit.quad(g.p(-W / 2, 9.8, 0), g.p(W / 2, 9.8, 0), g.p(0.4, R, -2.5), g.p(-0.4, R, -2.5), TILE);

  const stripes = (x: number, w: number, z: number, top: number, depth: number) => {
    const n = Math.round(top / 0.62);
    for (let i = 0; i < n; i++) g.box(w, top / n, depth, x, (i * top) / n, z, i % 2 ? CREAM : PINK);
  };
  stripes(0, mid, 0.1, 9.9, 0.2);
  for (const s of [-1, 1]) {
    const x = (s * (W - T)) / 2;
    stripes(x, T, -T / 2 + 0.45, 11.3, T);
    const z = 0.47;
    g.box(T + 0.7, 0.45, T + 0.7, x, 11.3, -T / 2 + 0.45, OCHRE).box(T + 0.2, 0.6, T + 0.2, x, 10.7, -T / 2 + 0.45, LACE).box(T + 0.2, 0.25, 0.3, x, 6, z, OCHRE);
    // Dome: a little more than a half ball on a short neck, with its star
    g.cyl(1.35, 1.35, 0.35, x, 11.75, -T / 2 + 0.45, SCALES, 12).ball(1.95, x, 13.6, -T / 2 + 0.45, SCALES, 0.95, 16);
    g.cyl(0.2, 0.05, 0.5, x, 15.35, -T / 2 + 0.45, SCALES, 6).cyl(0.03, 0.03, 0.8, x, 15.8, -T / 2 + 0.45, OCHRE, 5);
    for (const t of [0, 1]) for (let i = 0; i < 3; i++) {
      const at = (k: number): number[] => { const a = (k / 3) * Math.PI * 2 + Math.PI / 2 + t * Math.PI; return [x + Math.cos(a) * 0.32, 16.8 + Math.sin(a) * 0.32, -T / 2 + 0.45]; };
      g.bar(at(i), at(i + 1), 0.03, OCHRE, 4);
    }
    g.box(2.3, 0.95, 0.06, x, 8.9, z, LACE);
    for (const o of [-0.55, 0.55]) window(x + o, 6.5, z, 0.8, 2.4);
    for (const o of [-1.05, 0, 1.05]) g.cyl(0.09, 0.09, 1.7, x + o, 6.5, z + 0.1, 0xeef0ef, 6);
    // Side doors
    arch(kit, g, x, 0.9, z + 0.02, 1.5, 3.9, OCHRE);
    arch(kit, g, x, 0.9, z + 0.05, 1.25, 3.7, OAK);
    steps(x, 1.9, z);
  }
  function window(x: number, y: number, z: number, w: number, h: number): void {
    arch(kit, g, x, y - 0.05, z + 0.03, w + 0.26, h + 0.2, 0xb8544e);
    arch(kit, g, x, y, z + 0.06, w, h, GLASS);
  }
  function steps(x: number, w: number, z: number): void {
    for (let i = 0; i < 4; i++) g.box(w, 0.9 - i * 0.225, 0.36, x, 0, z + 0.18 + i * 0.36, STONE);
    for (const s of [-1, 1]) g.box(0.24, 0.7, 1.6, x + s * (w / 2 + 0.12), 0, z + 0.8, STONE);
  }
  g.box(mid + 0.2, 0.25, 0.3, 0, 6, 0.24, OCHRE).box(mid + 0.1, 0.4, 0.4, 0, 9.9, 0.2, OCHRE).box(mid - 0.4, 0.7, 0.06, 0, 9, 0.22, LACE);
  for (const o of [-1.1, 0, 1.1]) window(o, 6.5, 0.2, 0.8, 2.4);
  for (const o of [-0.55, 0.55]) g.cyl(0.09, 0.09, 1.7, o, 6.5, 0.32, 0xeef0ef, 6);
  g.box(3.2, 5, 0.1, 0, 0.9, 0.22, LACE).box(3.5, 0.22, 0.4, 0, 5.75, 0.3, OCHRE);
  arch(kit, g, 0, 0.9, 0.29, 2, 4.5, OCHRE);
  arch(kit, g, 0, 0.9, 0.32, 1.65, 4.2, OAK);
  for (const s of [-1, 1]) g.cyl(0.11, 0.11, 2.6, s * 1.05, 0.9, 0.42, 0xeef0ef, 6);
  steps(0, 2.8, 0.25);
  // The two tablets
  for (const s of [-1, 1]) arch(kit, g, s * 0.32, 10.3, 0.2, 0.6, 1.4, LACE);
  // Plain sides with arched windows
  for (const s of all) {
    if (s === front) continue;
    for (const x of [-0.3, 0, 0.3]) for (const y of [1.6, 6]) { arch(kit, s.g, x * s.length, y, 0.03, 1.2, 2.6, OCHRE); arch(kit, s.g, x * s.length, y + 0.1, 0.06, 0.9, 2.3, GLASS); }
  }
};

/** The château of the Pálffys: four wings round a courtyard. The map holds it in two halves, because its source has no holes; the first one draws it all. */
export const chateau: Landmark = (_b, kit) => {
  const outer: [number, number][] = [[7868.6, 2966.1], [7896.9, 3024.9], [7955.9, 2996.3], [7927.4, 2936.7]], inner: [number, number][] = [[7882.7, 2971.3], [7900.5, 3007.8], [7941.4, 2990.9], [7922.4, 2951.6]];
  const H = 9.2, R = 14.5, WALL = 0xe9dfc2, ROOF = 0xb0532f, FRAME = 0xf6f3ea;
  const ridge = outer.map((p, i): [number, number] => [(p[0] + inner[i][0]) / 2, (p[1] + inner[i][1]) / 2]);
  for (const [ring, out] of [[outer, 1], [inner, -1]] as const) for (const [i, s] of sides(kit, ring).entries()) {
    // The walls of the courtyard look inwards: into the ring they were found in
    const z = 0.05 * out, k = (i + 1) % 4;
    kit.quad([s.a[0], 0, s.a[1]], [s.b[0], 0, s.b[1]], [s.b[0], H, s.b[1]], [s.a[0], H, s.a[1]], WALL);
    kit.quad([s.a[0], H - 0.1, s.a[1]], [s.b[0], H - 0.1, s.b[1]], [ridge[k][0], R, ridge[k][1]], [ridge[i][0], R, ridge[i][1]], ROOF);
    s.g.box(s.length + 0.4, 0.4, 0.5, 0, H - 0.4, 0, FRAME).box(s.length, 0.22, 0.24, 0, 4.4, 0, FRAME);
    const n = Math.floor(s.length / 4.1);
    for (let q = 0; q < n; q++) for (const y of [1.3, 5.2]) {
      const x = ((q + 0.5) / n - 0.5) * (s.length - 1.5);
      if (out > 0 && y < 2 && q === n >> 1) continue;
      s.g.box(1.5, 2.3, 0.08, x, y - 0.12, z, FRAME).box(1.12, 1.95, 0.08, x, y + 0.05, z * 2.2, GLASS);
    }
    if (out < 0) continue;
    const middle = ((n >> 1) + 0.5) / n - 0.5;
    arch(kit, s.g, middle * (s.length - 1.5), 0, 0.08, 3.4, 4, FRAME);
    arch(kit, s.g, middle * (s.length - 1.5), 0, 0.12, 2.7, 3.5, OAK);
    for (let q = 0; q < 4; q++) s.g.box(0.8, 2.6, 1.1, ((q + 0.5) / 4 - 0.5) * s.length, R - 2.1, -5.2, 0xf0ece0);
  }
};

/** Part of a building that another landmark draws. */
export const nothing: Landmark = () => undefined;

/**
 * The synagogue of Stupava (1803), one of the few left with nine vaults. Outline and ridge (15.4 m) are measured; that it is a plain house of prayer with tall arched
 * windows and a steep tiled roof is the type of its time, its windows and colour here are estimated.
 */
export const plainSynagogue: Landmark = (b, kit) => {
  const E = 8.6, R = 15.2, WALL = 0xf0e6cc, TRIM = 0xfbf8ee, ROOF = 0xcf7a56;
  const all = block(kit, b.pts, E, WALL, ROOF), long = all.reduce((m, s) => (s.length > m.length ? s : m)), deep = Math.min(...all.map((s) => s.length)), g = long.g, W = long.length / 2, o = 0.5;
  // Steep hipped roof
  const ridge = W - deep * 0.42;
  kit.quad(g.p(-W - o, E - 0.1, o), g.p(W + o, E - 0.1, o), g.p(ridge, R, -deep / 2), g.p(-ridge, R, -deep / 2), ROOF);
  kit.quad(g.p(-W - o, E - 0.1, -deep - o), g.p(W + o, E - 0.1, -deep - o), g.p(ridge, R, -deep / 2), g.p(-ridge, R, -deep / 2), ROOF);
  for (const s of [-1, 1]) kit.quad(g.p(s * (W + o), E - 0.1, o), g.p(s * (W + o), E - 0.1, -deep - o), g.p(s * ridge, R, -deep / 2), g.p(s * ridge, R, -deep / 2), ROOF);
  const front = all.reduce((m, s) => (s.a[0] + s.b[0] < m.a[0] + m.b[0] ? s : m));
  for (const s of all) {
    s.g.box(s.length + 0.5, 0.45, 0.4, 0, E - 0.5, 0.1, TRIM).box(s.length + 0.1, 0.5, 0.12, 0, 0, 0.05, STONE);
    const n = Math.max(3, Math.round(s.length / 5));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * s.length;
      if (i) s.g.box(0.55, E - 0.5, 0.14, (i / n - 0.5) * s.length, 0, 0.05, TRIM);
      if (s === front && i === n >> 1) {
        arch(kit, s.g, x, 0, 0.1, 2.3, 3.5, TRIM);
        arch(kit, s.g, x, 0, 0.14, 1.7, 3.1, OAK);
        continue;
      }
      arch(kit, s.g, x, 2.3, 0.08, 1.9, 4.4, TRIM);
      arch(kit, s.g, x, 2.5, 0.12, 1.4, 4, GLASS);
    }
  }
};
