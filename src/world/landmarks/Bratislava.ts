import type { PlaceSite } from '../places/Rooms';
import type { Kit } from '../Kit';
import { church } from './Churches';
import type { Landmark, Pt, Side } from './Landmark';
import { arch, block, sides } from './Landmark';

const WHITE = 0xf4efe2, TILE = 0xc0633a, COPPER = 0x86b8a4, GOLD = 0xe0b646, GLASS = 0x2b3640, OAK = 0x4c3222, STONE = 0xb9b2a2;

/** Rows of windows in frames along a wall. */
function rows(kit: Kit, w: Side, ys: number[], step: number, ww: number, hh: number, trim: number, z = 0): void {
  const n = Math.floor(w.length / step);
  for (let i = 0; i < n; i++) for (const y of ys) {
    const x = ((i + 0.5) / n - 0.5) * w.length;
    const pane = (a: number, d: number, col: number) => kit.quad(w.g.p(x - ww / 2 - a, y - a, z + d), w.g.p(x + ww / 2 + a, y - a, z + d), w.g.p(x + ww / 2 + a, y + hh + a, z + d), w.g.p(x - ww / 2 - a, y + hh + a, z + d), col);
    pane(0.22, 0.05, trim);
    pane(0, 0.09, GLASS);
  }
}

/**
 * Bratislava Castle: a white palace round a courtyard with a tower at every corner, the "upside-down table". Outline and courtyard are those of the map, the roof is seen in the
 * aerial photo; the Crown Tower in the south-west is 47 m high (published); the other towers, the eaves and the windows are estimated.
 */
export const castle: Landmark = (_, kit) => {
  const out: Pt[] = [[12964.6, 36067.1], [13048.6, 36088.4], [13033.8, 36146.4], [12951.6, 36143.6]], yard: Pt[] = [[12979.5, 36086.4], [13031.4, 36100.1], [13025.2, 36132.9], [12972.1, 36129.2]];
  const E = 23, R = 30, mid = out.map(([x, z], i): Pt => [(x + yard[i][0]) / 2, (z + yard[i][1]) / 2]);
  for (const ring of [out, yard]) {
    for (const w of sides(kit, ring)) {
      // The walls of the courtyard look inwards
      const g = ring === yard ? { ...w, g: kit.at((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, w.yaw + Math.PI) } : w;
      kit.quad([w.a[0], 0, w.a[1]], [w.b[0], 0, w.b[1]], [w.b[0], E, w.b[1]], [w.a[0], E, w.a[1]], WHITE);
      rows(kit, g, [3.2, 9.6, 16], 4.6, 1.5, 2.7, 0xe2d8c0);
      g.g.box(w.length, 0.5, 0.5, 0, E - 0.5, 0.15, 0xe2d8c0).box(w.length, 1.6, 0.25, 0, 0, 0.05, STONE);
    }
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4], m = mid[i], n = mid[(i + 1) % 4];
      kit.quad([p[0], E, p[1]], [q[0], E, q[1]], [n[0], R, n[1]], [m[0], R, m[1]], TILE);
    });
  }
  out.forEach(([x, z], i) => {
    const g = kit.at(x + (i === 0 || i === 3 ? 3.4 : -3.4), z + (i < 2 ? 3.4 : -3.4), 0.16), crown = i === 3, T = crown ? 5.6 : 4.2, H = crown ? 37 : 30;
    g.box(T * 2, H, T * 2, 0, 0, 0, WHITE).box(T * 2 + 0.7, 0.7, T * 2 + 0.7, 0, H - 0.7, 0, 0xe2d8c0);
    for (const y of [26, H - 5]) for (const a of [-1, 1]) g.box(1.3, 2.4, 0.12, a * T * 0.45, y, T + 0.02, GLASS).box(1.3, 2.4, 0.12, a * T * 0.45, y, -T - 0.02, GLASS).box(0.12, 2.4, 1.3, T + 0.02, y, a * T * 0.45, GLASS).box(0.12, 2.4, 1.3, -T - 0.02, y, a * T * 0.45, GLASS);
    const k = crown ? 1.25 : 1;
    g.cyl(T * 1.35, T * 1.05, 2.2 * k, 0, H, 0, TILE, 8).cyl(T * 1.05, T * 0.35, 3 * k, 0, H + 2.2 * k, 0, TILE, 8).cyl(T * 0.35, 0.05, 2.4 * k, 0, H + 5.2 * k, 0, 0x8f9a94, 8).ball(0.3, 0, H + 7.7 * k, 0, GOLD, 1, 7);
  });
  // Gate towards the forecourt
  const g = kit.at(12994.5, 36145.2, -0.035);
  g.box(13, 9.5, 1.2, 0, 0, 0.2, 0xe2d8c0).box(13.6, 0.6, 1.5, 0, 9.5, 0.2, STONE);
  arch(kit, g, 0, 0, 0.86, 4.6, 6.6, STONE);
  arch(kit, g, 0, 0, 0.9, 3.8, 6, OAK);
};

/**
 * St Martin's Cathedral, where kings were crowned. Outline, nave and place of the tower after the map and the aerial photo; 85 m with the gilded crown on top is published.
 * One goes in from the north side, here the door is in the front under the tower (simplified).
 */
export const cathedral: Landmark = (b, kit) => {
  church({ front: [13337.5, 36154], altar: [13377, 36141.5], half: 11, eave: 17, ridge: 33, low: 7, plaster: 0xded5c0, trim: 0xc9bea6, roof: TILE, arms: [[[13377, 36141.5], [13400.5, 36134], 6.5, 24]],
    tower: { at: [13333.5, 36143.5], half: 4.6, height: 58, cap: 'helm', capHeight: 24, colour: COPPER } })(b, kit);
  const u = kit.at(13333.5, 36143.5, 0), c = kit.at(13389, 36137.7, Math.atan2(-23.5, 7.5));
  // Choir with buttresses
  c.box(13, 16, 24, 0, 0, 0, 0xded5c0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    c.box(1.5, 13, 1.1, s * 7, 0, -9 + i * 6, 0xc9bea6);
    if (i < 3) c.box(0.1, 9, 1.8, s * 6.54, 4.5, -6 + i * 6, GLASS);
  }
  for (const s of [-1, 1]) kit.quad(c.p(s * 7, 15.8, 12.4), c.p(s * 7, 15.8, -12.4), c.p(0, 26, -10), c.p(0, 26, 12.4), TILE);
  // Gilded copy of the crown of St Stephen on its cushion
  u.box(1.5, 0.35, 1.5, 0, 81.6, 0, GOLD).cyl(0.75, 0.75, 0.6, 0, 82, 0, GOLD, 10).cyl(0.75, 0.15, 0.7, 0, 82.6, 0, GOLD, 10).box(0.1, 0.6, 0.1, 0, 83.3, 0, GOLD).box(0.4, 0.1, 0.1, 0, 83.6, 0, GOLD);
};

/** St Michael's Gate, the only gate left of the town walls: 51 m with the archangel on top (published). Outline of the map, the tiers and colours are observed, their heights estimated. */
export const michaelsGate: Landmark = (b, kit) => {
  const g = kit.at(b.cx, b.cz, -0.33), T = 4.3;
  // The street leads through: two piers and the vault above them
  for (const x of [-1, 1]) g.box(2.6, 4.9, T * 2, x * 3, 0, 0, 0xe9dcc0);
  g.box(T * 2, 19.1, T * 2, 0, 4.9, 0, 0xe9dcc0).box(T * 2 + 0.6, 0.6, T * 2 + 0.6, 0, 23.6, 0, WHITE).box(T * 2 + 0.4, 0.4, T * 2 + 0.4, 0, 8.4, 0, WHITE);
  for (const s of [-1, 1]) {
    const w = kit.at(b.cx, b.cz, -0.33 + (s < 0 ? Math.PI : 0));
    for (const x of [-1, 1]) w.box(0.45, 4.9, 0.1, x * 1.92, 0, T + 0.03, STONE);
    w.box(4.3, 0.5, 0.1, 0, 4.9, T + 0.03, STONE);
    for (const y of [10.5, 16]) arch(kit, w, 0, y, T + 0.05, 1.3, 2.6, GLASS);
  }
  g.cyl(4.1, 4.1, 12.5, 0, 24, 0, 0xf0e6cd, 8).cyl(4.6, 4.6, 0.5, 0, 36.2, 0, WHITE, 8);
  for (let i = 0; i < 4; i++) {
    const w = kit.at(b.cx, b.cz, -0.33 + (i * Math.PI) / 2);
    arch(kit, w, 0, 26, 4.15, 1.5, 3.4, GLASS);
    w.cyl(0.001, 0.001, 0.01, 0, 0, 0, WHITE).box(1.9, 1.9, 0.16, 0, 32.4, 4.02, 0xf2efe4).box(0.09, 0.75, 0.04, 0, 33.3, 4.14, 0x1c1c1c).box(0.5, 0.09, 0.04, 0.22, 33.3, 4.14, 0x1c1c1c);
  }
  for (const [r, q, h, y] of [[4.9, 4.4, 1, 36.7], [4.4, 2.2, 2, 37.7], [2.2, 1.7, 0.6, 39.7], [1.7, 1.7, 2.4, 40.3], [2.3, 1, 1.5, 42.7], [1, 0.25, 2.8, 44.2]]) g.cyl(r, q, h, 0, y, 0, COPPER, 8);
  // The archangel with his spear
  g.ball(0.45, 0, 47.3, 0, GOLD, 1, 8).cyl(0.35, 0.2, 1.7, 0, 47.6, 0, GOLD, 7).ball(0.22, 0, 49.5, 0, GOLD, 1.1, 7).bar([-0.9, 47.8, 0], [0.7, 50.6, 0], 0.05, GOLD).box(1.7, 1, 0.08, 0, 48.6, -0.25, GOLD);
};

/** Tower of the Old Town Hall on the Main Square. Place and height (38.7 m) are measured; clock, balcony and the shape of the cap are simplified after published descriptions. */
export const townHall: Landmark = (b, kit) => {
  const g = kit.at(b.cx - 0.6, b.cz + 0.2, 0.42), T = 4.6, WALL = 0xe8c77e;
  for (const w of block(kit, b.pts, 15, WALL, TILE)) if (w.length > 4) rows(kit, w, [5, 10], 3.4, 1.2, 2.2, WHITE);
  g.box(T * 2, 27, T * 2, 0, 0, 0, WALL).box(T * 2 + 0.5, 0.5, T * 2 + 0.5, 0, 19.6, 0, WHITE).box(T * 2 + 1.4, 0.5, T * 2 + 1.4, 0, 26.6, 0, WHITE);
  for (let i = 0; i < 4; i++) {
    const w = kit.at(b.cx - 0.6, b.cz + 0.2, 0.42 + (i * Math.PI) / 2);
    for (const y of [9, 15]) arch(kit, w, 0, y, T + 0.05, 1.4, 2.8, GLASS);
    w.box(2.5, 2.5, 0.16, 0, 21.2, T + 0.02, 0xf2efe4).box(0.12, 1, 0.05, 0, 22.4, T + 0.13, 0x1c1c1c).box(0.7, 0.12, 0.05, 0.3, 22.4, T + 0.13, 0x1c1c1c);
    w.box(T * 2 + 1.2, 0.12, 0.12, 0, 28, T + 0.55, STONE);
  }
  for (const [r, q, h, y] of [[5.2, 3.4, 2, 27.1], [3.4, 2.2, 1.6, 29.1], [2.1, 2.1, 2.2, 30.7], [2.7, 1.1, 1.6, 32.9], [1.1, 0.1, 4, 34.5]]) g.cyl(r, q, h, 0, y, 0, COPPER, 8);
};

/** Sigismund's Gate of the castle, 15th century: a broad tower of ashlar with a pointed passage. Outline of the map; the height under the trees is not clear in the lidar and estimated. */
export const sigismund: Landmark = (b, kit) => {
  for (const w of block(kit, b.pts, 11, 0xcfc4ab, TILE)) {
    w.g.box(w.length, 1.2, 0.3, 0, 0, 0.05, STONE).box(w.length + 0.3, 0.4, 0.3, 0, 10.6, 0.05, STONE);
    if (Math.abs(Math.sin(w.yaw)) < 0.5) continue;
    arch(kit, w.g, 0, 0, 0.1, 5, 6.4, STONE);
    arch(kit, w.g, 0, 0, 0.14, 4, 5.8, 0x1d1b18);
  }
};

/** The Blue Church of St Elizabeth (1908, Art Nouveau): outline of the map, tower of 35 m from the lidar, everything in light blue; ornaments simplified. */
export const blueChurch: Landmark = (b, kit) => {
  const BLUE = 0xbfdcef, DEEP = 0x5f97c4, TRIM = 0xffffff, yaw = 1.921;
  const all = block(kit, b.pts, 6.4, BLUE, DEEP);
  for (const w of all) if (w.length > 1.2) {
    w.g.box(w.length, 0.35, 0.3, 0, 6.1, 0.06, TRIM).box(w.length, 0.9, 0.1, 0, 0, 0.03, 0x8fb7d6);
    for (let i = 0, n = Math.floor(w.length / 3.2); i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w.length; arch(kit, w.g, x, 1.9, 0.05, 1.5, 3.2, TRIM); arch(kit, w.g, x, 2.05, 0.09, 1.1, 2.8, 0x3d6c93); }
  }
  // Nave under a steep roof of glazed tiles, with a round end
  const g = kit.at(14223.5, 35993.3, yaw), W = 6, L = 12;
  g.box(W * 2, 11, L * 2, 0, 0, 0, BLUE).box(W * 2 + 0.5, 0.45, L * 2 + 0.4, 0, 10.7, 0, TRIM).cyl(W - 0.6, W - 0.6, 10, 0, 0, -L, BLUE, 14).cyl(W - 0.2, 0.3, 6.5, 0, 10, -L, DEEP, 14);
  for (const s of [-1, 1]) {
    kit.quad(g.p(s * (W + 0.4), 10.9, L + 0.3), g.p(s * (W + 0.4), 10.9, -L - 0.3), g.p(0, 20.6, -L - 0.3), g.p(0, 20.6, L + 0.3), DEEP);
    kit.quad(g.p(-W, 11, s * L), g.p(W, 11, s * L), g.p(0, 20.3, s * L), g.p(0, 20.3, s * L), BLUE);
  }
  arch(kit, g, 0, 0, L + 0.1, 3.6, 6.4, TRIM);
  arch(kit, g, 0, 0, L + 0.15, 2.6, 5.4, 0x35618a);
  for (let i = 0; i < 10; i++) g.ball(0.16, Math.cos((i / 9) * Math.PI) * 2.1, 9.8 + Math.sin((i / 9) * Math.PI) * 2.1, L + 0.1, 0x2f6ea8, 1, 6);
  arch(kit, g, 0, 8, L + 0.12, 2.4, 3.6, 0x3d6c93);
  // Round tower
  const t = kit.at(14238.8, 35985.6, yaw);
  t.cyl(3.5, 3.2, 20, 0, 0, 0, BLUE, 18).cyl(3.6, 3.6, 0.5, 0, 12, 0, TRIM, 18).cyl(3.7, 3.7, 0.5, 0, 19.8, 0, TRIM, 18).cyl(2.9, 2.9, 5.2, 0, 20.3, 0, BLUE, 18).cyl(3.3, 3.3, 0.4, 0, 25.5, 0, TRIM, 18).cyl(3.2, 1.9, 2.4, 0, 25.9, 0, DEEP, 18).cyl(1.9, 0.15, 6, 0, 28.3, 0, DEEP, 18).box(0.1, 1.5, 0.1, 0, 34.1, 0, GOLD).box(0.7, 0.1, 0.1, 0, 35, 0, GOLD);
  for (let i = 0; i < 8; i++) { const w = kit.at(14238.8, 35985.6, yaw + (i * Math.PI) / 4); arch(kit, w, 0, 21, 2.95, 1.1, 3.6, 0x3d6c93); if (i % 2) arch(kit, w, 0, 14, 3.35, 1, 3, 0x3d6c93); }
};

/** Slovak Radio (1983): a pyramid standing on its tip. Lower building after the map, the square of 70 m after the aerial photo; 80 m with the mast are published, the storeys counted from memory (estimated). */
export const radio: Landmark = (b, kit) => {
  for (const w of block(kit, b.pts, 7.5, 0x8b8378, 0x4c4a47)) if (w.length > 8) w.g.box(w.length - 2, 1.5, 0.12, 0, 2, 0.03, GLASS).box(w.length - 2, 1.5, 0.12, 0, 5, 0.03, GLASS);
  const g = kit.at(14024, 34797, -0.588);
  for (let i = 0; i < 14; i++) {
    const h = 15 + (i / 13) * 20, y = 7.5 + i * 3.75;
    g.box(h * 2 - 1.2, 1.9, h * 2 - 1.2, 0, y, 0, 0x32404a).box(h * 2, 1.9, h * 2, 0, y + 1.9, 0, 0x7b5b45);
  }
  g.box(58, 3.2, 58, 0, 60, 0, 0x6c5646).box(24, 5, 24, 0, 63.2, 0, 0x59504a).cyl(0.9, 0.3, 12, 0, 68, 0, 0xc8473a, 6);
};

/** Slavín (1960), the war memorial over the town. Square of the hall and the top of the pillar at 37 m are in the map; the soldier of bronze on it is 11 m high (from memory, estimated). */
export const slavin: Landmark = (b, kit) => {
  const g = kit.at(b.cx, b.cz, 0.17), M = 0xe6e2d8;
  g.box(16, 1, 16, 0, 0, 0, STONE).box(11.5, 9, 11.5, 0, 1, 0, 0xd8d3c6).box(16.4, 1.8, 16.4, 0, 10, 0, M).box(13, 0.8, 13, 0, 11.8, 0, M);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -7.2 + i * 2.88; g.box(0.9, 9, 0.9, x, 1, s * 7.3, M); if (i % 5) g.box(0.9, 9, 0.9, s * 7.2, 1, x, M); }
  g.box(2.6, 5, 0.15, 0, 1, 5.8, 0x6d5a3a).cyl(2.5, 1.5, 24.4, 0, 12.6, 0, M, 4);
  const B = 0x4f5f55;
  g.cyl(1.2, 1.2, 0.5, 0, 37, 0, B, 8).box(0.9, 4.2, 1, -0.55, 37.4, 0, B).box(0.9, 4.2, 1, 0.55, 37.4, 0.3, B).cyl(1.5, 1, 4, 0, 41.2, 0, B, 8).ball(0.62, 0, 45.9, 0, B, 1.15, 8).bar([0.9, 44.6, 0], [2, 47.6, 0.3], 0.3, B).bar([2, 42.6, 0.3], [2, 51, 0.3], 0.1, B).box(0.1, 2.6, 2.6, 2, 48.3, -1.1, B);
};

/** Blumentál church: axis and outline of the map, 57 m from the lidar; the tower over the front and its cap are estimated. */
export const blumental = church({ front: [14379.5, 34944], altar: [14407, 34905], half: 9, eave: 15, ridge: 24.5, low: 9, tower: { at: [14380.5, 34942.6], half: 3.9, height: 39, cap: 'spire', capHeight: 17, colour: COPPER }, plaster: 0xeadcb8, trim: 0xfbf4e2, roof: 0x8a4a33 });

/**
 * The SNP bridge with the restaurant like a flying saucer on its only pylon (1972, main span 303 m and viewpoint 95 m over the river: published). The place of the pylon is that of the
 * map; its lean and the three pairs of cables are seen in pictures and estimated. Both districts draw it, so that it stands at the end of either.
 * `deck`: also the carriageway from z to z, where the map has no road.
 */
export function ufoBridge(site: PlaceSite, deck?: [number, number]): void {
  // Height of the carriageway; beyond the edge of the map it goes on as it was
  const on = (z: number): number => { for (let d = 0; d < 320; d += 8) { const e = z + (z < 36560 === (deck?.[0] ?? 0) < 36560 ? d : -d), h = Math.max(site.deck(13324, e), site.deck(13334, e)); if (h > 0) return h; } return 0; };
  const kit = site.out, X = 13329, Z = 36708, g = kit.at(X, Z, 0), STEEL = 0xd6dad8, TOP = 82;
  // Two legs that lean towards Petržalka and meet under the saucer
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const at = (k: number) => [s * (14.2 - k * 10.5), k * TOP, k * 6], [a, b] = [at(i / 8), at((i + 1) / 8)];
    const foot = [[-1.6, -2.4], [1.6, -2.4], [1.6, 2.4], [-1.6, 2.4]], q = (e: number[], [x, z]: number[]) => g.p(e[0] + x, e[1], e[2] + z);
    foot.forEach((p, j) => { const n = foot[(j + 1) % 4]; kit.quad(q(a, p), q(a, n), q(b, n), q(b, p), STEEL); });
  }
  g.box(13, 3, 4, 0, TOP * 0.72, 4.3, STEEL);
  const u = kit.at(X + 1, Z + 6.5, 0);
  u.cyl(4, 15, 3.4, 0, TOP, 0, 0x8d9594, 28).cyl(15, 16, 1, 0, TOP + 3.4, 0, STEEL, 28).cyl(15.4, 15.4, 2.2, 0, TOP + 4.4, 0, 0x28343c, 28).cyl(16.2, 13, 1.6, 0, TOP + 6.6, 0, STEEL, 28).cyl(12.4, 12.4, 1.2, 0, TOP + 8.2, 0, 0x9aa4a3, 28).cyl(3, 3, 3, 0, TOP + 8.2, 0, STEEL, 12).cyl(0.25, 0.1, 9, 0, TOP + 11, 0, 0xc8473a, 6);
  for (const s of [-1, 1]) {
    for (const d of [-62, -130, -198]) kit.at(X, Z, 0).bar([s * 2.2, TOP - 2, 5], [s * 1.2, on(Z + d) + 1, d], 0.28, 0x59605f, 5);
    for (const d of [0, 1.4, 2.8]) g.bar([s * 2.2 + d * 0.2 * s, TOP - 2, 6], [s * (1.6 + d * 0.4), on(Z + 78) + 0.5, 78], 0.28, 0x59605f, 5);
  }
  if (deck) {
    const l = deck[1] - deck[0], z = (deck[0] + deck[1]) / 2 - Z;
    const y = on(deck[0] < 36560 ? deck[1] : deck[0]);
    g.box(21, 2.6, l, 0, y - 2.7, z, 0xc4c8c4).box(8.2, 0.06, l, -5.2, y, z, 0x3d4043).box(8.2, 0.06, l, 5.2, y, z, 0x3d4043);
    for (const s of [-1, 1]) g.box(0.15, 1.1, l, s * 10.4, y, z, 0x9aa4a3);
  }
}
