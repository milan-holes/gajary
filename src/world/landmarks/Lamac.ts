import { Color } from 'three';
import type { Place } from '../Kit';
import type { Landmark, Pt } from './Landmark';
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

/** Height at `t` along a broken line of [distance, height]. */
const along = (line: readonly (readonly [number, number])[], t: number): number => {
  const i = Math.max(1, line.findIndex(([d]) => d >= t)), [a, b] = [line[i - 1], line[i]];
  return a[1] + ((b[1] - a[1]) * Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))));
};

/**
 * Church of the Holy Spirit in Dúbravka. In plan a quarter of a fan, the nave, whose two straight walls meet at a right angle in the lantern, and round the lantern a hall under a cone of sheet
 * metal. Both walls rise in a curve to the tip, and the roof of the nave hangs between them like a saddle. Plan from the map; heights read off four Street View pictures of 2019 and 2025 with the
 * place of the camera worked out from the corners of the map, good to about half a metre. Seen from the north, east and west; the south is taken to mirror the north, as the plan does.
 */
export const holySpirit: Landmark = (_b, kit) => {
  const WALL = 0xeeeeec, SHEET = 0x95a1a8, SEAM = 0x828e96, EDGE = 0x7b878f, BROWN = 0x8a6446, GLASS = 0x66727c, PLINTH = 0xa3a5a6;
  const T: Pt = [8351.4, 31358.4], AXIS = -27, NAVE = 24.5, HALL = 13, LOW = 3.6, r = 2.5;
  // Angles are counted from the axis of the hall: its door is at 0, the walls of the nave at 135 and 225, the door of the nave at 180
  const p = (deg: number, d: number, y: number): number[] => { const a = ((AXIS + deg) * Math.PI) / 180; return [T[0] + Math.cos(a) * d, y, T[1] + Math.sin(a) * d]; };
  const on = (deg: number, d: number): Place => { const q = p(deg, d, 0); return kit.at(q[0], q[2], Math.PI / 2 - ((AXIS + deg) * Math.PI) / 180); };
  const SAIL = [[0, 30.7], [0.9, 28.7], [2.5, 24.9], [4.1, 21.7], [6.8, 18], [9.5, 14.9], [12.2, 12.4], [14.9, 10.7], [17.7, 9.4], [20.6, 8.6], [24.5, 7.9], [29, 7.6]] as const;
  const ring = (from: number, to: number, n: number, f: (a: number, b: number, i: number) => void) => { for (let i = 0; i < n; i++) f(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n, i); };
  const wall = (from: number, to: number, n: number, d: number, y0: number, y1: number, col: number, d1 = d) => ring(from, to, n, (a, b) => kit.quad(p(a, d, y0), p(b, d, y0), p(b, d1, y1), p(a, d1, y1), col));

  // Hall: ground floor all round, the cone down to its low eaves, and on the side of the crossing a second floor under a flat roof
  wall(-135, 135, 54, HALL, 0, LOW, WALL);
  wall(-135, 135, 54, HALL + 0.06, 0, 0.55, PLINTH);
  ring(-135, 135, 90, (a, b, i) => {
    const up = Math.abs((a + b) / 2) < 42, col = i % 2 ? SHEET : SEAM;
    kit.quad(p(a, HALL + 0.9, LOW), p(b, HALL + 0.9, LOW), p(b, up ? HALL - 0.7 : r, up ? 4.5 : 12.2), p(a, up ? HALL - 0.7 : r, up ? 4.5 : 12.2), col);
    if (up) kit.quad(p(a, HALL - 2.6, 6.55), p(b, HALL - 2.6, 6.55), p(b, r, 12.2), p(a, r, 12.2), col);
  });
  wall(-135, 135, 54, HALL + 0.9, LOW - 0.35, LOW + 0.02, EDGE);
  wall(-135, 135, 54, HALL, LOW - 0.35, LOW - 0.35, WALL, HALL + 0.9);
  wall(-42, 42, 18, HALL - 0.7, 4.4, 6.2, WALL);
  wall(-42, 42, 18, HALL + 0.1, 6.15, 6.55, EDGE);
  wall(-42, 42, 18, HALL + 0.1, 6.55, 6.6, EDGE, HALL - 2.7);
  wall(-42, 42, 18, HALL - 0.7, 6.15, 6.15, WALL, HALL + 0.1);
  for (const s of [-1, 1]) {
    kit.quad(p(s * 42, 7.4, 4.4), p(s * 42, HALL - 0.7, 4.4), p(s * 42, HALL - 0.7, 6.55), p(s * 42, 7.4, 6.55), EDGE);
    // Ribbon of brown windows under the low eaves, and the small door beside the nave
    for (let a = 46; a < 118; a += 7.2) on(s * (a + 3.6), HALL).box(1.66, 1.5, 0.12, 0, 1.35, 0, BROWN).box(0.72, 1.2, 0.08, -0.41, 1.5, 0.08, GLASS).box(0.72, 1.2, 0.08, 0.41, 1.5, 0.08, GLASS);
    on(s * 126, HALL - 0.15).box(3, 2.9, 0.2, 0, 0.1, 0.1, BROWN).box(0.85, 2.5, 0.08, -0.95, 0.25, 0.24, GLASS).box(0.85, 2.5, 0.08, 0, 0.25, 0.24, GLASS).box(0.85, 2.5, 0.08, 0.95, 0.25, 0.24, GLASS);
    // Skylights in the cone
    for (const a of [14, 34, 52]) { const q = p(s * a, 7.6, 0), g = kit.at(q[0], q[2], Math.PI / 2 - ((AXIS + s * a) * Math.PI) / 180); g.box(1.3, 0.1, 1.1, 0, a < 42 ? 8.9 : 8.2, 0, EDGE, a < 42 ? 0.5 : 0.69).box(1, 0.1, 0.8, 0, a < 42 ? 8.97 : 8.27, 0.02, GLASS, a < 42 ? 0.5 : 0.69); }
  }
  const window = (a: number, d: number, y: number, w: number, h: number) => { const g = on(a, d).box(w, h, 0.14, 0, y, 0, BROWN), n = Math.max(1, Math.round(w / 0.8)); for (let i = 0; i < n; i++) g.box(w / n - 0.14, h - 0.24, 0.08, ((i + 0.5) / n - 0.5) * w, y + 0.12, 0.08, GLASS); };
  for (const [a, w] of [[-38, 2.4], [-25, 2.4], [-12, 1.9], [1, 1.5], [13, 1.6], [24, 0.9], [37, 2.3]]) window(a, HALL - 0.7, 4.65, w, 1.35);
  for (const [a, w, y, h] of [[-38, 1.2, 1.5, 1.3], [-26, 0.8, 1.5, 1.3], [-14, 1.9, 0.7, 2.1], [13, 1.5, 1.4, 1.5], [24, 0.9, 1.4, 1.5], [37, 2.3, 1.2, 1.7]]) window(a, HALL, y, w, h);
  const door = on(-1, HALL);
  door.box(3, 2.7, 0.2, 0, 0.55, 0.05, BROWN).box(0.9, 2.3, 0.08, -0.95, 0.65, 0.17, GLASS).box(0.9, 2.3, 0.08, 0, 0.65, 0.17, GLASS).box(0.9, 2.3, 0.08, 0.95, 0.65, 0.17, GLASS);
  for (let i = 0; i < 4; i++) door.box(5.4, 0.14, 1.6 + (3 - i) * 0.4, 0, i * 0.14, (1.6 + (3 - i) * 0.4) / 2, 0xb5b3ad);

  // Lantern: drum of sheet metal, open gallery with the bells, a cap
  const l = kit.at(T[0], T[1], 0);
  l.cyl(r, r, 3.6, 0, 12.1, 0, SHEET, 20).cyl(1.5, 1.5, 2, 0, 15.6, 0, 0x4a443c, 10).cyl(r + 0.25, r + 0.25, 0.95, 0, 17.3, 0, SHEET, 20).cyl(r + 0.25, 0.1, 1.6, 0, 18.25, 0, SEAM, 20);
  for (let i = 0; i < 5; i++) on(-100 + i * 50, r - 0.2).box(0.45, 1.8, 0.3, 0, 15.6, 0, WALL);

  // Nave: two straight walls under the curve, the round front, and the saddle of sheet metal
  for (const a of [135, 225]) {
    const out = a === 135 ? -1 : 1, yaw = Math.PI / 2 - ((AXIS + a + out * 90) * Math.PI) / 180;
    const at = (d: number, y: number, off: number): number[] => { const q = p(a, d, y); return [q[0] + Math.sin(yaw) * off, y, q[2] + Math.cos(yaw) * off]; };
    for (let i = 0; i < 30; i++) {
      const [d, e] = [(i / 30) ** 1.4 * NAVE, ((i + 1) / 30) ** 1.4 * NAVE], [h, k] = [along(SAIL, d), along(SAIL, e)];
      kit.quad(at(d, 0, 0), at(e, 0, 0), at(e, k, 0), at(d, h, 0), WALL);
      // Edge of dark sheet, a good half metre before the wall
      kit.quad(at(d, h - 0.9, 0.6), at(e, k - 0.9, 0.6), at(e, k + 0.1, 0.6), at(d, h + 0.1, 0.6), EDGE);
      kit.quad(at(d, h + 0.1, 0.6), at(e, k + 0.1, 0.6), at(e, k + 0.1, -0.5), at(d, h + 0.1, -0.5), SHEET);
      kit.quad(at(d, h - 0.9, 0), at(e, k - 0.9, 0), at(e, k - 0.9, 0.6), at(d, h - 0.9, 0.6), EDGE);
    }
    for (const [d, y] of [[7.1, 10.1], [10.6, 7.3], [14.3, 5.2]]) { const q = at(d, 0, 0), g = kit.at(q[0], q[2], yaw); g.box(1.15, 3.5, 0.3, 0, y, 0.15, 0xf2f2ef).box(0.62, 3, 0.1, 0, y + 0.25, 0.3, GLASS); }
    // Little round chapel before the wall, under half a cone
    const q = at(19.1, 0, 0), g = kit.at(q[0], q[2], yaw), turn = (i: number) => (i / 14) * Math.PI, c = (i: number, d: number, y: number) => g.p(Math.cos(turn(i)) * d, y, Math.sin(turn(i)) * d);
    for (let i = 0; i < 14; i++) {
      kit.quad(c(i, 2.6, 0), c(i + 1, 2.6, 0), c(i + 1, 2.6, 5), c(i, 2.6, 5), WALL);
      kit.quad(c(i, 2.95, 4.95), c(i + 1, 2.95, 4.95), c(i + 1, 2.95, 5.5), c(i, 2.95, 5.5), EDGE);
      kit.quad(c(i, 2.6, 4.95), c(i + 1, 2.6, 4.95), c(i + 1, 2.95, 4.95), c(i, 2.95, 4.95), EDGE);
      kit.quad(c(i, 2.95, 5.5), c(i + 1, 2.95, 5.5), g.p(0, 7.9, 0.1), g.p(0, 7.9, 0.1), i % 2 ? SHEET : SEAM);
    }
    g.box(0.5, 2.5, 0.16, 0, 2, 2.56, BROWN).box(0.3, 2.2, 0.06, 0, 2.15, 2.66, GLASS);
    g.box(5, 0.4, 0.1, 0, 0, 0.05, PLINTH);
  }
  const eave = (a: number) => NAVE + 1.4 + 2.6 * Math.max(0, 1 - Math.abs(a - 180) / 30);
  ring(135, 225, 40, (a, b, i) => {
    for (let k = 0; k < 14; k++) {
      const q = (j: number, c: number) => { const d = 0.5 + (eave(c) - 0.5) * (j / 14) ** 1.3; return p(c, d, along(SAIL, d)); };
      kit.quad(q(k, a), q(k, b), q(k + 1, b), q(k + 1, a), i % 2 ? SHEET : SEAM);
    }
    const [y, z] = [along(SAIL, eave(a)), along(SAIL, eave(b))];
    kit.quad(p(a, eave(a), y - 1), p(b, eave(b), z - 1), p(b, eave(b), z + 0.05), p(a, eave(a), y + 0.05), EDGE);
    kit.quad(p(a, NAVE, y - 1), p(b, NAVE, z - 1), p(b, eave(b), z - 1), p(a, eave(a), y - 1), 0xcfcfcc);
    kit.quad(p(a, NAVE, 0), p(b, NAVE, 0), p(b, NAVE, 7.6), p(a, NAVE, 7.6), WALL);
  });
  for (const s of [-1, 1]) {
    for (let a = 23.5; a < 43; a += 3) { const g = on(180 + s * (a + 1.5), NAVE - 0.05); g.box(1.3, 1.75, 0.12, 0, 4, 0.06, EDGE).box(0.56, 1.5, 0.06, -0.31, 4.12, 0.14, GLASS).box(0.56, 1.5, 0.06, 0.31, 4.12, 0.14, GLASS); }
    on(180 + s * 19, NAVE).box(0.5, 2.5, 0.1, 0, 1.5, 0.05, GLASS);
    on(180 + s * 11.5, NAVE + 1.2).box(0.5, 7, 2.4, 0, 0, 0, WALL);
  }
  const porch = on(180, NAVE);
  porch.box(6.6, 1.8, 0.14, 0, 4, 0.05, BROWN).box(6.6, 3, 0.14, 0, 0.1, 0.05, BROWN);
  for (let i = 0; i < 5; i++) porch.box(1.1, 1.5, 0.08, (i - 2) * 1.28, 4.15, 0.13, GLASS).box(1.1, 2.6, 0.08, (i - 2) * 1.28, 0.25, 0.13, GLASS);
  porch.box(9, 0.15, 4, 0, 0, 2, 0xb5b3ad).box(0.14, 2.6, 0.14, -5.2, 0.8, 1.6, 0x3a2c22).box(1.3, 0.14, 0.14, -5.2, 2.5, 1.6, 0x3a2c22);
  // Flat end of the sail over the lantern, and the cross
  on(180, 0.2).box(1.3, 6, 0.5, 0, 24.7, 0, WALL).box(1.4, 0.3, 0.9, 0, 30.5, 0, EDGE).box(0.14, 3.4, 0.14, 0, 30.8, 0.1, 0xb9bec2).box(1.5, 0.14, 0.14, 0, 32.9, 0.1, 0xb9bec2);
};

/**
 * St Margaret in Lamač: a long white nave of two rows of plain windows under a low hipped roof of red tiles, a tower beside its front, a stone porch towards the street. Plan from the map; heights
 * from Street View pictures of 2012 and 2025 taken in the north, south-west and north-west (they agree to about a metre). The east side was not seen and is made like the west.
 */
export const margaret: Landmark = (b, kit) => {
  const WALL = 0xf4efe2, TILE = 0xb8604a, LEDGE = 0x9a8d82, GLASS = 0x65727c, STONE = 0xbdb7ab, SHEET = 0x6f7a82, EAVE = 11, RIDGE = 16.2, LOW = 8.1;
  for (const w of block(kit, b.pts, LOW, WALL, LEDGE)) {
    if (w.length < 2) continue;
    w.g.box(w.length + 0.2, 0.28, 0.5, 0, LOW - 0.1, 0.1, LEDGE).box(w.length, 0.6, 0.1, 0, 0, 0.05, STONE);
    const n = Math.round(w.length / 4.4);
    if (w.length > 6) for (let i = 0; i < n; i++) w.g.box(1.5, 2.2, 0.1, ((i + 0.5) / n - 0.5) * w.length, 4.6, 0.04, 0xffffff).box(1.2, 1.9, 0.1, ((i + 0.5) / n - 0.5) * w.length, 4.75, 0.08, GLASS);
  }
  // Nave, seen out of its front door
  const g = kit.at(9353.9, 30536.6, Math.atan2(0.327, -0.945)), W = 5.5, L = 15, cut = (s: number) => s * (L - 5.5);
  g.box(W * 2, EAVE, L * 2, 0, 0, 0, WALL).box(W * 2 + 0.9, 0.25, L * 2 + 0.9, 0, EAVE - 0.1, 0, LEDGE);
  for (const s of [-1, 1]) {
    const X = s * (W + 0.5), Z = L + 0.5;
    kit.quad(g.p(X, EAVE + 0.1, -Z), g.p(X, EAVE + 0.1, Z), g.p(0, RIDGE, cut(1)), g.p(0, RIDGE, cut(-1)), TILE);
    kit.quad(g.p(-W - 0.5, EAVE + 0.1, s * Z), g.p(W + 0.5, EAVE + 0.1, s * Z), g.p(0, RIDGE, cut(s)), g.p(0, RIDGE, cut(s)), TILE);
    for (let i = 0; i < 5; i++) {
      const z = 10.5 - i * 5.2;
      g.box(0.1, 2.3, 1.5, s * (W + 0.03), 8.45, z, 0xffffff).box(0.1, 2, 1.2, s * (W + 0.07), 8.6, z, GLASS);
      // Small three-cornered dormers
      if (i < 4) { const q = (x: number, y: number, d: number) => g.p(s * x, y, z - 2 + d); kit.quad(q(4.6, 12.1, -0.9), q(4.6, 12.1, 0.9), q(4.6, 13.2, 0), q(4.6, 13.2, 0), 0xf0e8dc); g.box(0.05, 0.5, 0.5, s * 4.65, 12.25, z - 2, GLASS); for (const e of [-1, 1]) kit.quad(q(4.75, 12, e * 1.05), q(4.75, 13.4, 0), q(3.1, 13.4, 0), q(4.4, 12, e * 1.05), TILE); }
    }
  }
  // Front: blocks of stone to the first ledge, porch on a stair, a low gable with a small statue
  const f = L + 0.35;
  g.box(W * 2 + 0.1, 7, 0.7, 0, 0, f - 0.2, STONE);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) if (Math.abs((x - 3 + (y % 2) / 2) * 1.6) > 1.5 || y > 6) { const X = (x - 3 + (y % 2) / 2) * 1.6; if (Math.abs(X) < 4.9) g.box(1.5, 0.7, 0.05, X, 0.06 + y * 0.77, f + 0.16, (x + y * 2) % 3 ? 0xc9c3b6 : 0xaaa498); }
  g.box(W * 2 + 0.4, 0.35, 0.8, 0, 7, f - 0.1, LEDGE).box(6.4, 2.9, 0.6, 0, EAVE, f - 0.4, WALL).box(6.9, 0.3, 0.9, 0, 13.7, f - 0.4, LEDGE).box(0.9, 0.5, 0.7, 0, 14, f - 0.4, STONE).cyl(0.25, 0.12, 1.4, 0, 14.5, f - 0.4, 0xd8d2c4, 8).ball(0.18, 0, 16, f - 0.4, 0xd8d2c4, 1, 6);
  for (const s of [-1, 1]) g.cyl(0.3, 0.12, 1.1, s * (W - 0.3), EAVE + 0.1, f - 0.4, 0xd8d2c4, 8);
  g.box(2.4, 3.6, 0.2, 0, 0.5, f + 0.2, 0x3a2a20).box(3.4, 0.5, 2.2, 0, 0, f + 1.1, 0xa9a396).box(4, 0.25, 2.3, 0, 0, f + 1.2, 0xa9a396);
  for (const s of [-1, 1]) g.box(0.4, 3.6, 0.4, s * 1.6, 0.5, f + 1.9, STONE);
  kit.quad(g.p(-2.3, 4, f + 2.5), g.p(2.3, 4, f + 2.5), g.p(2.3, 5.1, f), g.p(-2.3, 5.1, f), SHEET);
  g.box(4.6, 0.16, 0.16, 0, 3.9, f + 2.45, SHEET);
  // Tower
  const t = kit.at(9351.05, 30523.3, Math.atan2(0.337, -0.942)), H = 21.5, h = 2.35;
  t.box(h * 2, H, h * 2, 0, 0, 0, WALL).box(h * 2 + 0.25, 0.35, h * 2 + 0.25, 0, LOW, 0, LEDGE).box(h * 2 + 0.3, 0.3, h * 2 + 0.3, 0, 15.6, 0, 0xe6dfcd).box(h * 2 + 0.7, 0.5, h * 2 + 0.7, 0, H - 0.5, 0, 0xe6dfcd).box(h * 2 - 0.2, 1.1, h * 2 - 0.2, 0, H, 0, 0x8c9094);
  for (let i = 0; i < 4; i++) { const q = t.p(0, 0, 0), s = kit.at(q[0], q[2], Math.atan2(0.337, -0.942) + (i * Math.PI) / 2); s.box(1.5, 3.5, 0.08, 0, 17.3, h + 0.02, 0xd9d2c2).box(1.15, 3.2, 0.08, 0, 17.4, h + 0.06, 0x4f4a45); for (let k = 0; k < 7; k++) s.box(1.1, 0.07, 0.05, 0, 17.6 + k * 0.42, h + 0.12, 0x8a8278); s.box(0.9, 1.2, 0.1, 0, 12.6, h + 0.02, GLASS); }
  // Spire with a foot that spreads
  const spire = [[h + 0.55, H + 0.9], [h - 0.35, H + 2.4], [0.05, 31.6]];
  for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) { const c = (n: number, [d, y]: number[]) => t.p(((n + 1) % 4 < 2 ? -1 : 1) * d, y, (n % 4 < 2 ? 1 : -1) * d); kit.quad(c(k, spire[i]), c(k + 1, spire[i]), c(k + 1, spire[i + 1]), c(k, spire[i + 1]), k % 2 ? SHEET : 0x66717a); }
  t.ball(0.22, 0, 31.7, 0, 0xd8b04a, 1, 8).box(0.1, 1.7, 0.1, 0, 31.8, 0, 0xd8b04a).box(0.9, 0.1, 0.1, 0, 32.8, 0, 0xd8b04a);
};

/** Strokes of the letters on the ice rink, in a box of 1 by 1.5. */
const LETTERS: Record<string, number[][]> = {
  Z: [[0, 1.5, 1, 1.5], [1, 1.5, 0, 0], [0, 0, 1, 0]], I: [[0.5, 0, 0.5, 1.5]], M: [[0, 0, 0, 1.5], [0, 1.5, 0.5, 0.6], [0.5, 0.6, 1, 1.5], [1, 1.5, 1, 0]], N: [[0, 0, 0, 1.5], [0, 1.5, 1, 0], [1, 0, 1, 1.5]],
  Y: [[0, 1.5, 0.5, 0.75], [1, 1.5, 0.5, 0.75], [0.5, 0.75, 0.5, 0]], S: [[1, 1.5, 0, 1.5], [0, 1.5, 0, 0.75], [0, 0.75, 1, 0.75], [1, 0.75, 1, 0], [1, 0, 0, 0]], T: [[0, 1.5, 1, 1.5], [0.5, 1.5, 0.5, 0]],
  A: [[0, 0, 0.5, 1.5], [0.5, 1.5, 1, 0], [0.2, 0.55, 0.8, 0.55]], D: [[0, 0, 0, 1.5], [0, 1.5, 0.75, 1.4], [0.75, 1.4, 1, 0.75], [1, 0.75, 0.75, 0.1], [0.75, 0.1, 0, 0]], O: [[0, 0, 0, 1.5], [0, 1.5, 1, 1.5], [1, 1.5, 1, 0], [1, 0, 0, 0]],
  '´': [[0.4, 1.75, 0.7, 1.98]], 'ˇ': [[0.25, 1.98, 0.5, 1.75], [0.5, 1.75, 0.75, 1.98]],
};
const write = (g: Place, text: string, x: number, y: number, z: number, size: number, col: number): void => {
  let at = x;
  for (const ch of text) {
    const mark = ch === '´' || ch === 'ˇ';
    if (mark) at -= 1.35 * size;
    for (const [a, b, c, d] of LETTERS[ch] ?? []) g.bar([at + a * size, y + b * size * 1.25, z], [at + c * size, y + d * size * 1.25, z], 0.16 * size, col, 4);
    at += (ch === ' ' ? 0.7 : 1.35) * size;
  }
};

/**
 * Ice rink of Dúbravka: a vault of 22 m over 83 m, brown boards on its gable. Outline and top from the lidar; windows, porch, lean-to, chimney and lettering read off four Street View pictures of April
 * 2025 along the gable towards Harmincova, to about a metre. The far gable was not seen and has boards only.
 */
export const rink: Landmark = (b, kit) => {
  // The four far corners: the map adds small ones and may start the outline anywhere. West side a–s, east side n–e
  const far = (f: (p: Pt) => number) => b.pts.reduce((p, q) => (f(q) > f(p) ? q : p));
  const a = far((p) => -p[0]), s = far((p) => p[1]), e = far((p) => p[0]), n = far((p) => -p[1]), N = 32, BOARDS = 0x55423a, DARK = 0x42322b, ROOF = 0xb3b1a9, WHITE = 0xeeebe4, BRICK = 0x7d4a3a, TILE = 0x7d5a4e, GLASS = 0x74848c;
  const width = Math.hypot(e[0] - s[0], e[1] - s[1]), y = (t: number) => 4 + 18.2 * (1 - (2 * t - 1) ** 2);
  const mix = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  // Frame of the gable: X in metres from its west corner, Z towards the street
  const yaw = Math.atan2(-(e[1] - s[1]), e[0] - s[0]), g = kit.at(s[0], s[1], yaw);
  for (let i = 0; i < N; i++) {
    const [t, u] = [i / N, (i + 1) / N], [p, q, v, w] = [mix(a, n, t), mix(a, n, u), mix(s, e, t), mix(s, e, u)];
    for (const [k, l] of [[p, q], [v, w]]) kit.quad([k[0], 0, k[1]], [l[0], 0, l[1]], [l[0], y(u), l[1]], [k[0], y(t), k[1]], BOARDS);
    kit.quad([p[0], y(t) + 0.25, p[1]], [q[0], y(u) + 0.25, q[1]], [w[0], y(u) + 0.25, w[1]], [v[0], y(t) + 0.25, v[1]], ROOF);
    // Edge of the vault over the boards, and a second band of boards that follows it lower down
    const [X, U] = [t * width, u * width];
    kit.quad(g.p(X, y(t) - 0.55, 0.9), g.p(U, y(u) - 0.55, 0.9), g.p(U, y(u) + 0.25, 0.9), g.p(X, y(t) + 0.25, 0.9), 0x85827b);
    kit.quad(g.p(X, y(t) + 0.25, 0), g.p(U, y(u) + 0.25, 0), g.p(U, y(u) + 0.25, 0.9), g.p(X, y(t) + 0.25, 0.9), ROOF);
    kit.quad(g.p(X, y(t) - 0.55, 0), g.p(U, y(u) - 0.55, 0), g.p(U, y(u) - 0.55, 0.9), g.p(X, y(t) - 0.55, 0.9), DARK);
    if (i > 3 && i < N - 4) kit.quad(g.p(X, y(t) - 3.3, 0.12), g.p(U, y(u) - 3.3, 0.12), g.p(U, y(u) - 2.1, 0.12), g.p(X, y(t) - 2.1, 0.12), 0x5d4233);
  }
  for (const [p, q] of [[a, s], [n, e]]) kit.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], y(0), q[1]], [p[0], y(0), p[1]], WHITE);
  const pane = (X: number, Y: number) => g.box(0.82, 0.8, 0.08, X, Y, 0.1, GLASS);
  // Tall glass beside the middle with a step at each foot, two rows of small windows along the whole gable
  g.box(6.3, 10.6, 0.1, 44.5, 9, 0.04, DARK);
  for (let r = 0; r < 10; r++) for (let c = 0; c < 6; c++) pane(41.95 + c * 1.02, 9.25 + r * 1.03);
  for (const X of [39.9, 49.1]) { g.box(3.2, 2.1, 0.1, X, 7.5, 0.04, DARK); for (let r = 0; r < 2; r++) for (let c = -1; c < 2; c++) pane(X + c * 1.02, 7.7 + r * 0.98); }
  g.box(5.2, 1.1, 0.1, 17, 7.5, 0.04, DARK);
  for (let c = 0; c < 5; c++) pane(15 + c * 1.02, 7.65);
  for (let X = 6; X < 76.5; X += 1.04) for (let r = 0; r < 2; r++) if (y(X / width) > 7.2 + r && y((X + 1) / width) > 7 + r) g.box(1.04, 1.15, 0.1, X, 5.15 + r * 1.15, 0.04, DARK).box(0.82, 0.9, 0.08, X, 5.3 + r * 1.13, 0.1, GLASS);
  // White wall at the foot, its name and the brown doors; east of the porch it shows only over the lean-to
  g.box(36, 5, 0.3, 18, 0, 0.1, WHITE).box(36, 0.5, 0.1, 18, 0, 0.3, BRICK).box(17, 1.5, 0.3, 74, 3.6, 0.1, WHITE);
  write(g, 'ZIMNY´ SˇTADIO´N', 5.4, 3.5, 0.3, 0.52, 0xc8603c);
  g.box(4.8, 3.3, 0.16, 17.3, 0, 0.3, 0x4f3226).box(4.8, 0.7, 0.12, 17.3, 3.3, 0.3, 0x6a4636);
  for (let i = 0; i < 4; i++) g.box(0.95, 2, 0.06, 15.55 + i * 1.17, 0.9, 0.4, 0x2e3438).cyl(0.26, 0.26, 0.05, 15.55 + i * 1.17, 3.4, 0.42, 0xf2f2ee, 10);
  g.box(1.3, 2.3, 0.1, 2.2, 1, 0.3, 0x4a4a48);
  // Porch: glass front with pictures under a vault of yellowed plastic
  const P = 43.6, R = 3.3, F = 5.6;
  for (let i = 0; i < 12; i++) {
    const [u, v] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI], q = (w: number, z: number) => g.p(P + Math.cos(w) * R, 6.9 + Math.sin(w) * R, z);
    kit.quad(q(u, 0.2), q(v, 0.2), q(v, F), q(u, F), 0xd8cfa2);
    kit.quad(q(u, F - 0.05), q(v, F - 0.05), g.p(P, 6.9, F - 0.05), g.p(P, 6.9, F - 0.05), i % 3 ? 0x3f7fb4 : 0xdde6ea);
  }
  g.box(R * 2, 5.4, 0.14, P, 1.5, F - 0.1, 0x8fb0c4);
  for (const x of [-1, 1]) g.box(0.14, 1.3, F, P + x * R, 5.6, F / 2, 0x6d7478).box(0.16, 5.6, F, P + x * (R - 0.02), 0, F / 2, WHITE);
  for (let i = 0; i <= 4; i++) g.box(0.14, 6.9, 0.2, P - R + (i * R) / 2, 0, F, 0x2f3438);
  for (let i = 0; i < 5; i++) g.box(R * 2, 0.14, 0.2, P, 1.5 + i * 1.35, F, 0x2f3438);
  g.box(2.6, 1.4, 0.06, P - 1.2, 3, F + 0.02, 0xe9edf0).box(2.4, 1.2, 0.06, P + 1.4, 4.4, F + 0.02, 0x2f5f95).box(2.8, 2.2, 0.1, P, 0, F, 0x20262a);
  // Lean-to roofs on both sides of the porch: a short one over posts in the west, the pub in the east
  const lean = (x0: number, x1: number, front: number, drop: number, rise: number, col: number) => { kit.quad(g.p(x0, drop, front), g.p(x1, drop, front), g.p(x1, rise, 0.1), g.p(x0, rise, 0.1), col); g.box(x1 - x0, 0.16, 0.16, (x0 + x1) / 2, drop - 0.14, front, DARK); };
  lean(29.5, P - R, 4.6, 3.2, 5, TILE);
  for (const X of [30, 34]) g.box(0.2, 3.1, 0.2, X, 0, 4.3, DARK);
  g.box(5, 3, 3.4, 37.6, 0, 1.7, WHITE).box(5, 0.5, 0.06, 37.6, 0, 3.43, BRICK);
  for (const X of [36.4, 38.8]) g.box(1.4, 1.2, 0.08, X, 1.4, 3.42, 0x2e3438);
  lean(P + R, 54, 5, 3.3, 5.1, 0x8a4f3e);
  lean(54, width + 0.6, 5.2, 3.1, 4.3, TILE);
  // The pub under it: boards, a door and broad dark windows
  g.box(width - 48, 3.1, 0.2, (width + 49.2) / 2, 0, 5, BOARDS).box(1.1, 2.3, 0.1, 51, 0, 5.12, DARK).box(3, 3, 5, 48.2, 0, 2.5, WHITE).box(2, 1.3, 0.08, 48, 1.3, 5.02, 0x2e3438);
  for (let i = 0; i < 7; i++) g.box(3.1, 1.5, 0.08, 54.8 + i * 3.45, 1.1, 5.1, DARK).box(1.35, 1.3, 0.06, 54.05 + i * 3.45, 1.2, 5.16, 0x3f4a50).box(1.35, 1.3, 0.06, 55.55 + i * 3.45, 1.2, 5.16, 0x3f4a50);
  kit.tri(g.p(width + 0.6, 3.1, 5.2), g.p(width + 0.6, 0, 5.2), g.p(width + 0.6, 4.3, 0.1), new Color(BRICK));
  kit.tri(g.p(width + 0.6, 0, 5.2), g.p(width + 0.6, 0, 0.1), g.p(width + 0.6, 4.3, 0.1), new Color(BRICK));
  // Chimney between the pub and the vault
  g.box(1, 9, 1, 77.4, 0, 1.6, WHITE).box(1.2, 0.2, 1.2, 77.4, 9, 1.6, 0xa9a49a).cyl(0.16, 0.16, 2.6, 77.4, 9.2, 1.6, 0xb9bec2, 8);
  // East side: small dark windows between slanted buttresses
  const side = kit.at(e[0], e[1], yaw + Math.PI / 2), deep = Math.hypot(n[0] - e[0], n[1] - e[1]);
  for (let i = 0; i < 8; i++) {
    const X = 3 + (i * (deep - 4)) / 8;
    side.box(2, 0.9, 0.08, X + 2.6, 2.4, 0.05, 0x39434c);
    for (const w of [0, 0.35]) kit.tri(side.p(X + w, 0, 0), side.p(X + w, 0, 3), side.p(X + w, 3.8, 0), new Color(WHITE));
    kit.quad(side.p(X, 0, 3), side.p(X + 0.35, 0, 3), side.p(X + 0.35, 3.8, 0), side.p(X, 3.8, 0), 0xa9a49a);
  }
};

/** Low house before the gable of the rink. The rink draws it; its outline stays a wall. */
export const rinkFront: Landmark = () => {};

const SLAB = 0xd8d1c1, SLAB2 = 0xc9c1b0, JOINT = 0xb3ab9b;
/** Joints between the stone slabs of the culture house. */
const joints = (g: Place, x: number, w: number, from: number, to: number, step: number): void => { for (let y = from + step; y < to - 0.3; y += step) g.box(w, 0.05, 0.04, x, y, 0.03, JOINT); };

/**
 * Stage of the culture house of Dúbravka. Its top slopes from 24.6 m over the front down towards the hall; the front and the east side are clad in yellow sheet. Behind it the roofs of the two halls.
 * Outline from the lidar, heights from Street View pictures of April 2025 from the north, east and west, which agree to half a metre; the far hall was seen from the west only.
 */
export const stageTower: Landmark = (_b, kit) => {
  const YELLOW = 0xd9a83f, WIDE = 19.5, LID = 0x8d8a84;
  // X along the front from its west corner, Z out of the front: what lies behind it is negative
  const g = kit.at(8470.9, 31274.4, Math.atan2(0.2625, 0.965));
  const slope = (line: readonly (readonly [number, number])[], x0: number, x1: number, foot: number) => {
    for (let i = 1; i < line.length; i++) {
      const [[t, h], [u, k]] = [line[i - 1], line[i]];
      for (const x of [x0, x1]) kit.quad(g.p(x, foot, -t), g.p(x, foot, -u), g.p(x, k, -u), g.p(x, h, -t), SLAB);
      kit.quad(g.p(x0, h, -t), g.p(x1, h, -t), g.p(x1, k, -u), g.p(x0, k, -u), LID);
    }
    for (const [t, h] of [line[0], line[line.length - 1]]) kit.quad(g.p(x0, foot, -t), g.p(x1, foot, -t), g.p(x1, h, -t), g.p(x0, h, -t), SLAB);
  };
  const TOP = [[0, 24.6], [5, 24.6], [24.6, 16.6], [37, 16.6]] as const;
  slope(TOP, 0, WIDE, 0);
  slope([[52, 15.2], [62, 15.2], [70, 17.6], [80, 17.6]], 1, 17, 10);
  g.box(3.4, 3, 3, 5, 11, -44, SLAB2);
  for (let y = 15.5; y < 24; y += 1.9) { const end = 5 + ((24.6 - y) / 8) * 19.6; g.box(0.05, 0.05, end, -0.02, y, -end / 2, JOINT); }
  // Front
  g.box(0.5, 24.7, 0.3, 0.3, 0, 0.1, 0xb9b2a3).box(0.28, 10, 0.05, 0.75, 14.6, 0.12, 0x5f5a50).box(WIDE - 0.9, 9.7, 0.4, WIDE / 2 + 0.45, 15, 0.1, YELLOW).box(WIDE - 2.2, 1.35, 0.06, WIDE / 2 + 0.2, 17.5, 0.32, 0x4f493c).box(WIDE - 0.9, 0.12, 0.5, WIDE / 2 + 0.45, 24.7, 0.1, 0x8a6a2a);
  // East side: yellow from over the yard up to the sloping edge
  for (const [t, u] of [[0, 5], [5, 20]]) { const q = (d: number, y: number) => g.p(WIDE + 0.45, y, -d); kit.quad(q(t, 7.3), q(u, 7.3), q(u, along(TOP, u)), q(t, along(TOP, t)), YELLOW); }
  kit.quad(g.p(WIDE, 7.3, 0.3), g.p(WIDE + 0.45, 7.3, 0.3), g.p(WIDE + 0.45, 24.6, 0.3), g.p(WIDE, 24.6, 0.3), YELLOW);
  kit.quad(g.p(WIDE, 7.3, 0), g.p(WIDE + 0.45, 7.3, 0), g.p(WIDE + 0.45, 7.3, -20), g.p(WIDE, 7.3, -20), 0x6a5a30);
  for (const x of [6, 9]) g.bar([x - 3, 24.6, -2], [x - 3, 28, -2], 0.05, 0x8a8f94, 5);
};

/** Blind corner of the culture house: slabs that hang over a recessed ground floor. Seen from the north and west. */
export const hungCorner: Landmark = (b, kit) => {
  const H = 13.4, UP = 2.7;
  for (const w of sides(kit, b.pts)) {
    kit.quad([w.a[0], UP, w.a[1]], [w.b[0], UP, w.b[1]], [w.b[0], H, w.b[1]], [w.a[0], H, w.a[1]], SLAB);
    if (w.length > 5) joints(w.g, 0, w.length, UP, H, 1.35);
  }
  const all = kit.at(0, 0, 0);
  all.flat(b.pts, H, 0x8d8a84);
  all.flat(b.pts, UP, 0x6e695f);
  // Ground floor two metres behind the edge, with a low strip of windows
  const g = kit.at(8459.89, 31274.5, Math.atan2(0.2625, 0.965));
  g.box(9, UP, 7.5, 6.6, 0, -6, SLAB2).box(8, 1.1, 0.08, 6.4, 1.2, -2.2, 0x38434b).box(9, 0.7, 0.06, 6.6, 0, -2.2, 0x7a8b97).box(1.3, UP, 1.3, 0.8, 0, -0.8, SLAB);
};

/** The high block before the stage: bare slabs, seen from the north. */
export const stageBack: Landmark = (b, kit) => {
  for (const w of block(kit, b.pts, 14.6, SLAB2, 0x8d8a84)) if (w.length > 2) joints(w.g, 0, w.length, 0, 14.6, 2.1);
};

/** Main building of the culture house: a glass front with white fins towards the square in the west, slabs and two ribbons of windows over an open ground floor in the east. Seen from both. */
export const cultureHouse: Landmark = (b, kit) => {
  const H = b.h > 10 ? 11.2 : 10.9, GLASS = 0x5f6e78, FRAME = 0x8d664a;
  for (const w of block(kit, b.pts, H, SLAB, 0x8d8a84)) {
    if (w.length < 3) continue;
    const g = w.g, L = w.length, side = Math.sin(w.yaw) * 0.966 - Math.cos(w.yaw) * 0.259;
    g.box(L + 0.1, 0.18, 0.24, 0, H - 0.1, 0.06, 0xa39d90);
    if (side < -0.8) {
      // West: two floors of glass between white fins, a long canopy over the doors
      g.box(L - 0.3, 3.2, 0.08, 0, 6, 0.04, GLASS).box(L - 0.3, 0.8, 0.1, 0, 4.9, 0.05, 0x9fb4be).box(L - 0.3, 3.1, 0.08, 0, 0.5, 0.04, GLASS).box(L - 0.2, 0.16, 0.2, 0, 9.25, 0.06, FRAME);
      for (let x = -L / 2 + 0.5; x < L / 2; x += 1.45) g.box(0.2, 3.2, 0.3, x, 6, 0.12, 0xefece4).box(0.12, 3.1, 0.16, x + 0.7, 0.5, 0.08, 0xefece4);
      if (L > 14) g.box(L - 2, 0.55, 2.8, 0, 3.55, 1.4, 0xe9e5da);
    } else if (side > 0.8 && L > 20) {
      // East, from the corner by the yard in the north
      const from = L / 2 - 8, x = (v: number) => -v;
      joints(g, 0, L, 2.5, H, 1.05);
      g.box(L - 9, 2.4, 0.06, x(4), 0, 0.03, 0x4b4a47);
      for (let v = -L / 2 + 1; v < from; v += 6.2) g.box(0.5, 2.5, 0.24, x(-v), 0, 0.1, SLAB);
      for (const y of [4.7, 7.75]) {
        g.box(L - 9, 1.2, 0.08, x(4), y, 0.06, FRAME);
        for (let v = -L / 2 + 0.9, i = 0; v < from - 0.5; v += 1.28, i++) if (i % 9 !== 5) g.box(1.1, 1, 0.06, x(-v), y + 0.1, 0.1, i % 4 ? 0x54626c : 0xaab4b8);
      }
      g.box(5.2, 9, 0.12, L / 2 - 4.2, 0.2, 0.05, FRAME);
      for (let i = 0; i < 4; i++) for (const y of [0.4, 3.4, 6.4]) g.box(1.1, 2.7, 0.06, L / 2 - 6.1 + i * 1.28, y, 0.13, 0x54626c);
    } else if (L > 8) {
      for (const u of [-3.2, -1.2]) for (const y of [4.6, 7.9]) g.box(1.1, 1.8, 0.08, u, y, 0.05, GLASS);
      g.box(2, 8.6, 0.08, 2.6, 0.6, 0.05, 0x5a5650);
      for (const y of [1, 4.4, 7.7]) g.box(1.6, 1.8, 0.08, 2.6, y, 0.1, GLASS);
    }
  }
};
