import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { computeMinOBB } from './HeroLandmarks';
import { ENTERABLE, type Door, type Platform, type Room } from './Interiors';
import type { Kit, Place } from './Kit';

type Pt = [number, number];
type P3 = [number, number, number];

/** Frame of the church: middle of the nave, half width and half length; +Z is the front with the tower, towards Hlavná. */
export function churchFrame(b: BuildingData): { x: number; z: number; yaw: number; W: number; L: number } {
  const o = computeMinOBB(b.pts, b.area);
  let yaw = o.rotY + (o.lenX > o.lenZ ? Math.PI / 2 : 0);
  if (Math.cos(yaw) < 0) yaw += Math.PI;
  return { x: o.cx, z: o.cz, yaw, W: Math.min(o.lenX, o.lenZ) / 2, L: Math.max(o.lenX, o.lenZ) / 2 };
}

/** Way in, cut into the front: half width and height. */
export const PORTAL = { half: 0.95, top: 3.05 };
/** The choir behind the nave: half width, depth, eaves, and how far it stands off the axis. */
export const CHOIR = { half: 5.9, deep: 5.8, eaves: 9.2, off: 0.8 };

/** The low sacristy the survey has as one strip across the choir (89.9 m²). The church draws the parts left and right of the choir itself. */
export const isSacristy = (b: BuildingData): boolean => !b.num && Math.hypot(b.cx - 6.41, b.cz + 15.31) < 1.5;
export const SACRISTY = { deep: 4.9, eaves: 4.96, rise: 2.9 };

const F = 0.2, CREAM = 0xf3ead6, WHITE = 0xf8f5ec, GOLD = 0xd2a748, MARBLE = 0xa8574a, DARK = 0x5d3b24, WOOD = 0x8a5c36, SKY = 0xe9f3f8;

/** The Annunciation, to which the church is dedicated: angel on the left, Mary on the right, light from above. Painted for the game, not after the real picture. */
function altarpiece(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 640;
  const g = c.getContext('2d')!;
  const back = g.createLinearGradient(0, 0, 0, 640);
  back.addColorStop(0, '#d9b45e'); back.addColorStop(0.35, '#7a5a3c'); back.addColorStop(1, '#3a2a22');
  g.fillStyle = back;
  g.fillRect(0, 0, 384, 640);
  g.fillStyle = 'rgba(255,236,170,0.35)';
  g.beginPath(); g.moveTo(170, 0); g.lineTo(230, 0); g.lineTo(330, 420); g.lineTo(200, 420); g.fill();
  const shape = (colour: string, pts: Pt[]) => {
    g.fillStyle = colour;
    g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i += 2) g.quadraticCurveTo(...pts[i], ...pts[(i + 1) % pts.length]);
    g.fill();
  };
  const disc = (colour: string, x: number, y: number, r: number) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  shape('#e8ddc6', [[100, 260], [10, 180], [22, 400], [70, 360], [100, 300]]);
  shape('#efe6d2', [[110, 280], [190, 330], [170, 590], [100, 610], [40, 590], [50, 340], [110, 280]]);
  shape('#c98a5a', [[70, 330], [120, 380], [150, 590], [120, 600], [90, 590], [70, 440], [70, 330]]);
  disc('#f0d9a0', 118, 236, 42); disc('#d9ab86', 118, 238, 27); disc('#9a6a3a', 110, 224, 24);
  shape('#d9ab86', [[140, 320], [180, 300], [212, 268], [190, 320], [140, 344]]);
  shape('#a8403a', [[270, 330], [320, 380], [320, 600], [270, 610], [220, 600], [230, 380], [270, 330]]);
  shape('#2f5a94', [[290, 270], [370, 380], [360, 610], [320, 620], [280, 600], [310, 420], [290, 270]]);
  disc('#f0d9a0', 272, 286, 40); disc('#2f5a94', 280, 282, 31); disc('#e0b792', 268, 288, 24);
  disc('#ffffff', 205, 110, 14); shape('#ffffff', [[205, 110], [160, 80], [150, 104], [180, 120], [205, 118], [232, 80], [262, 100], [230, 122], [205, 110]]);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Round barrel vault from z0 to z1: `half` wide, its foot at `foot`, its crown at `crown`. */
const curve = (half: number, foot: number, crown: number, n = 16): Pt[] => Array.from({ length: n + 1 }, (_, i) => {
  const a = Math.PI * (1 - i / n);
  return [Math.cos(a) * half, foot + Math.sin(a) * (crown - foot)];
});

function vault(kit: Kit, g: Place, half: number, foot: number, crown: number, z0: number, z1: number, ribs: number[]): void {
  const c = curve(half, foot, crown);
  for (let i = 0; i + 1 < c.length; i++) {
    const [p, q] = [c[i], c[i + 1]], shade = new THREE.Color(CREAM).multiplyScalar(0.93 + 0.07 * Math.sin((Math.PI * (i + 0.5)) / (c.length - 1)));
    kit.quad(g.p(p[0], p[1], z0), g.p(q[0], q[1], z0), g.p(q[0], q[1], z1), g.p(p[0], p[1], z1), shade);
    for (const z of ribs) {
      const k = 0.975;
      const at = ([x, y]: Pt, e: number): number[] => g.p(x * k, foot + (y - foot) * k, z + e);
      kit.quad(at(p, -0.35), at(q, -0.35), at(q, 0.35), at(p, 0.35), WHITE);
      for (const e of [-0.35, 0.35]) kit.quad(at(p, e), at(q, e), g.p(q[0], q[1], z + e), g.p(p[0], p[1], z + e), GOLD);
    }
  }
}

function candle(g: Place, x: number, y: number, z: number, h = 0.45): void {
  g.cyl(0.07, 0.04, h * 0.55, x, y, z, GOLD, 7).cyl(0.025, 0.025, h * 0.45, x, y + h * 0.55, z, 0xf6f0dc, 6).ball(0.03, x, y + h + 0.03, z, 0xffcf5a, 1.8, 5);
}

/**
 * Inside of Kostol Zvestovania Pána. From the municipal board: sanctuary 7 m wide, 7.5 m long and 11 m high, nave 20 m long, 14 m wide and 15 m high, six windows,
 * a high altar that reaches the vault, a gallery with the choir, a pulpit and an altarpiece of the Annunciation. No picture of the inside could be looked at: how these
 * things look, the pews, the organ and all colours are invented after Baroque village churches.
 */
export function buildChurchInterior(map: GajaryMapData, inn: Kit, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[], signs: THREE.Group): { room: Room; door: Door } | null {
  const b = map.buildings.find((q) => q.id === ENTERABLE.church);
  if (!b) return null;
  const f = churchFrame(b), { W, L, yaw } = f, g = inn.at(f.x, f.z, yaw), up = inn.at(f.x, f.z, yaw, F);
  const world = (x: number, z: number): Pt => { const p = g.p(x, 0, z); return [p[0], p[2]]; };
  const H = 7, FRONT = L - 8.3, BACK = FRONT - 20, S = 3.5, END = BACK - 7.5, FOOT = 9.2, RISE = 0.45, PORCH = 1.25;
  /** Solid masonry between two corners. */
  const mass = (x0: number, z0: number, x1: number, z1: number, top = 9) => {
    const m = (z0 + z1) / 2, [p, q] = [world(x0, m), world(x1, m)];
    addWall(p[0], p[1], q[0], q[1], Math.abs(z1 - z0), top);
  };
  const face = (a: P3, c: P3, col: number) => inn.quad(g.p(a[0], a[1], a[2]), g.p(c[0], a[1], c[2]), g.p(c[0], c[1], c[2]), g.p(a[0], c[1], a[2]), col);

  for (const s of [-1, 1]) {
    mass(s * H, BACK, s * W, L);
    mass(s * PORCH, FRONT, s * W, L);
    mass(s * S, -L, s * W, BACK);
    mass(s * S, END, s * (CHOIR.half - s * -CHOIR.off), -L);
  }
  for (const s of [-1, 1]) mass(CHOIR.off + s * CHOIR.half, -L - SACRISTY.deep, s * W, -L);
  mass(CHOIR.off - CHOIR.half, -L - CHOIR.deep, CHOIR.off + CHOIR.half, END);

  // Floor of two-coloured stone, laid on the diagonal in the nave
  const tiles = (x0: number, x1: number, z0: number, z1: number, y: number, step: number, a: number, c: number) => {
    const [n, m] = [Math.round((x1 - x0) / step), Math.round((z1 - z0) / step)], [dx, dz] = [(x1 - x0) / n, (z1 - z0) / m];
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) g.flat([[x0 + i * dx, z0 + k * dz], [x0 + (i + 1) * dx, z0 + k * dz], [x0 + (i + 1) * dx, z0 + (k + 1) * dz], [x0 + i * dx, z0 + (k + 1) * dz]], y, (i + k) % 2 ? a : c);
  };
  tiles(-H, H, BACK, FRONT, F, 1, 0xcfc4ae, 0xb8a78e);
  tiles(-PORCH, PORCH, FRONT, L, F, 0.8, 0xcfc4ae, 0xb8a78e);
  tiles(-S, S, END, BACK, F + RISE, 0.7, 0xe6ddcb, 0xb98a78);
  const plane = (x: number, z: number, hw: number, hd: number, y0: number, y1 = y0, steps?: number) => { const [px, pz] = world(x, z); platforms.push({ x: px, z: pz, yaw, hw, hd, y0, y1, steps }); };
  plane(0, (FRONT + BACK) / 2, H, 10, F);
  plane(0, (FRONT + L + 0.6) / 2, PORCH, (L + 0.6 - FRONT) / 2, F);
  plane(0, (BACK + END) / 2, S, 3.75, F + RISE);
  plane(0, BACK + 0.45, S, 0.45, F + RISE / 3, F + RISE, 3);
  for (let k = 0; k < 3; k++) g.box(S * 2, (RISE * (k + 1)) / 3, 0.31, 0, F, BACK + 0.75 - k * 0.3, k % 2 ? 0xd9cdb6 : 0xe4dac6);

  // Entrance under the tower
  for (const s of [-1, 1]) {
    face([s * PORCH, F, FRONT], [s * PORCH, 4.2, L - 0.9], CREAM);
    face([s * PORTAL.half, 0, L - 0.9], [s * PORCH, 4.2, L - 0.9], CREAM);
    face([s * PORTAL.half, 0, L - 0.9], [s * PORTAL.half, PORTAL.top, L], WHITE);
  }
  g.flat([[-PORCH, FRONT], [PORCH, FRONT], [PORCH, L], [-PORCH, L]], 4.2, CREAM).flat([[-PORTAL.half, L - 0.9], [PORTAL.half, L - 0.9], [PORTAL.half, L], [-PORTAL.half, L]], PORTAL.top, WHITE);
  face([-PORTAL.half, PORTAL.top, L - 0.9], [PORTAL.half, 4.2, L - 0.9], CREAM);
  up.cyl(0.24, 0.3, 0.12, PORCH - 0.32, 0.9, FRONT + 1.2, 0xd9d3c4, 10).cyl(0.1, 0.16, 0.9, PORCH - 0.32, 0, FRONT + 1.2, 0xc9c2b2, 8);

  // Nave: walls, pilasters, cornice, windows, vault
  const bays = [BACK + 0.55, BACK + 7.1, BACK + 13, FRONT - 0.55], light = [-6.95, -1.05, 5].map((z) => z + 16.25 - L);
  for (const s of [-1, 1]) {
    face([s * H, F, BACK], [s * H, FOOT, FRONT], CREAM);
    g.box(0.12, 1.1, 20, s * (H - 0.06), F, (FRONT + BACK) / 2, MARBLE).box(0.35, 0.55, 20, s * (H - 0.17), FOOT - 0.55, (FRONT + BACK) / 2, WHITE).box(0.42, 0.1, 20, s * (H - 0.2), FOOT - 0.05, (FRONT + BACK) / 2, GOLD);
    for (const z of bays) g.box(0.28, FOOT - 0.9, 1.05, s * (H - 0.14), F, z, WHITE).box(0.36, 0.42, 1.25, s * (H - 0.18), FOOT - 1.05, z, GOLD).box(0.36, 0.5, 1.2, s * (H - 0.18), F, z, 0xcfc4ae);
    for (const z of light) {
      const w = inn.at(...world(s * (H - 0.03), z), yaw - (s * Math.PI) / 2), n = 10, head: Pt[] = Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI) * 1.02, 7.7 + Math.sin((i / n) * Math.PI) * 1]);
      const pts: Pt[] = [[-1.02, 5.9], [1.02, 5.9], ...head];
      const put = (k: number, o: number, col: number) => { const q = pts.map(([x, y]) => w.p(x * k, 7.3 + (y - 7.3) * k, o)); for (let i = 1; i + 1 < q.length; i++) inn.tri(q[0], q[i], q[i + 1], new THREE.Color(col)); };
      put(1.16, 0, WHITE); put(1.08, 0.01, GOLD); put(1, 0.02, SKY);
      for (const x of [-0.51, 0, 0.51]) w.box(0.04, 2.6, 0.03, x, 5.9, 0.04, 0x8a8f93);
      for (const y of [6.5, 7.1, 7.7, 8.2]) w.box(1.9, 0.04, 0.03, 0, y, 0.04, 0x8a8f93);
    }
    // Stations of the Cross, seven on each side
    for (let k = 0; k < 7; k++) {
      const z = BACK + 1.9 + k * 2.55;
      if (bays.some((q) => Math.abs(q - z) < 0.85)) continue;
      g.box(0.07, 0.95, 0.7, s * (H - 0.04), 2.5, z, GOLD).box(0.03, 0.8, 0.55, s * (H - 0.09), 2.57, z, 0x6d5a4a).box(0.02, 0.5, 0.06, s * (H - 0.11), 2.7, z, 0xd9b48a).box(0.02, 0.06, 0.32, s * (H - 0.11), 3.03, z, 0xd9b48a);
    }
  }
  vault(inn, g, H, FOOT, 15, BACK, FRONT, bays);

  // End walls of the nave, open towards the sanctuary and the entrance
  const big = curve(H, FOOT, 15, 28), arch = curve(S, 8, 11, 14);
  const under = (pts: Pt[], x: number): number => { for (let i = 0; i + 1 < pts.length; i++) if (x >= pts[i][0] - 1e-6 && x <= pts[i + 1][0] + 1e-6) return pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * (x - pts[i][0])) / (pts[i + 1][0] - pts[i][0]); return pts[0][1]; };
  const cuts = [...new Set([...big, ...arch].map((p) => p[0]).concat(-S, S, -PORCH, PORCH))].sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [p, q] = [cuts[i], cuts[i + 1]], m = (p + q) / 2;
    if (q - p < 1e-4) continue;
    const strip = (z: number, lp: number, lq: number) => inn.quad(g.p(p, lp, z), g.p(q, lq, z), g.p(q, under(big, q), z), g.p(p, under(big, p), z), CREAM);
    if (Math.abs(m) < S) strip(BACK, under(arch, p), under(arch, q)); else strip(BACK, F, F);
    if (Math.abs(m) < PORCH) strip(FRONT, 4.2, 4.2); else strip(FRONT, F, F);
  }
  for (let i = 0; i + 1 < arch.length; i++) {
    const [p, q] = [arch[i], arch[i + 1]], out = ([x, y]: Pt): Pt => [x * 1.09, 8 + (y - 8) * 1.11];
    const [a, c] = [out(p), out(q)];
    inn.quad(g.p(p[0], p[1], BACK + 0.05), g.p(q[0], q[1], BACK + 0.05), g.p(c[0], c[1], BACK + 0.05), g.p(a[0], a[1], BACK + 0.05), GOLD);
  }
  for (const s of [-1, 1]) g.box(0.42, 7.9, 0.3, s * (S + 0.21), F, BACK + 0.1, WHITE).box(0.62, 0.35, 0.45, s * (S + 0.21), 7.75, BACK + 0.15, GOLD);

  // Sanctuary
  for (const s of [-1, 1]) {
    face([s * S, F, END], [s * S, 8, BACK], 0xefe2c4);
    g.box(0.1, 1.1, 7.5, s * (S - 0.05), F + RISE, (END + BACK) / 2, MARBLE).box(0.25, 0.3, 7.5, s * (S - 0.12), 7.75, (END + BACK) / 2, GOLD);
    // Stalls along both walls
    g.box(0.5, 0.45, 3.2, s * (S - 0.35), F + RISE, BACK - 2.2, WOOD).box(0.08, 1.5, 3.3, s * (S - 0.1), F + RISE, BACK - 2.2, DARK);
    mass(s * (S - 0.6), BACK - 3.8, s * S, BACK - 0.6, 1.5);
  }
  vault(inn, g, S, 8, 11, END, BACK, [BACK - 3.7]);
  for (let i = 0; i + 1 < arch.length; i++) inn.quad(g.p(arch[i][0], F, END), g.p(arch[i + 1][0], F, END), g.p(arch[i + 1][0], arch[i + 1][1], END), g.p(arch[i][0], arch[i][1], END), 0xefe2c4);

  // High altar up to the vault: table, columns, picture, gable with a sun
  const A = inn.at(...world(0, END), yaw, F + RISE);
  A.box(5.6, 0.18, 2.6, 0, 0, 1.3, 0xd9cdb6).box(3, 1, 0.9, 0, 0.18, 1.45, MARBLE).box(3.2, 0.1, 1.05, 0, 1.18, 1.45, WHITE).box(2.2, 0.7, 0.03, 0, 0.32, 1.92, 0xe6ddcb).box(0.5, 0.06, 0.04, 0, 0.66, 1.94, GOLD).box(0.06, 0.5, 0.04, 0, 0.44, 1.94, GOLD);
  A.box(5.4, 1.9, 0.7, 0, 0.18, 0.4, MARBLE).box(5.6, 0.14, 0.85, 0, 2.05, 0.42, GOLD).box(4.9, 4.9, 0.25, 0, 2.15, 0.2, 0x8f4a40);
  for (const s of [-1, 1]) for (const [x, z] of [[1.75, 0.62], [2.35, 0.45]]) A.box(0.5, 0.35, 0.5, s * x, 2.17, z, 0xe6ddcb).cyl(0.19, 0.16, 3.7, s * x, 2.5, z, 0xc4796a, 12).cyl(0.17, 0.27, 0.4, s * x, 6.15, z, GOLD, 10);
  A.box(5.5, 0.35, 0.95, 0, 6.55, 0.45, WHITE).box(5.7, 0.12, 1.1, 0, 6.9, 0.5, GOLD).box(2.9, 1.9, 0.3, 0, 7, 0.25, 0x8f4a40);
  for (const s of [-1, 1]) A.bar([s * 2.6, 7.05, 0.5], [s * 1.5, 8.7, 0.5], 0.12, GOLD, 7).cyl(0.2, 0.1, 0.8, s * 2.3, 7.05, 0.75, 0xf2ead8, 8).ball(0.14, s * 2.3, 8, 0.75, 0xe8c9a4);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r = k % 2 ? 0.95 : 0.72; A.bar([0, 8.1, 0.5], [Math.cos(a) * r, 8.1 + Math.sin(a) * r, 0.46], 0.035, GOLD, 4); }
  A.ball(0.32, 0, 8.1, 0.5, 0xfff2c4).box(2.5, 4.15, 0.06, 0, 2.25, 0.36, GOLD);
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 3.9), new THREE.MeshBasicMaterial({ map: altarpiece() })), at = A.p(0, 4.32, 0.41);
  picture.position.set(at[0], at[1], at[2]);
  picture.rotation.y = yaw;
  picture.userData.level = 1;
  signs.add(picture);
  A.box(0.75, 0.95, 0.5, 0, 1.28, 1.05, GOLD).box(0.45, 0.6, 0.02, 0, 1.4, 1.31, 0xf0d070);
  for (const x of [-1.35, -1, -0.65, 0.65, 1, 1.35]) candle(A, x, 1.28, 1.15, 0.75);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) A.ball(0.11, s * 1.95 + (k % 3) * 0.12 - 0.12, 0.95 + (k % 2) * 0.12, 1.6, [0xf6f4ee, 0xd8556a, 0xf2d34a][k % 3], 1, 6).cyl(0.14, 0.18, 0.7, s * 1.95, 0.18, 1.6, 0xc9a449, 8);
  mass(-2.8, END, 2.8, END + 2, 3);

  // Table towards the people, reading desk, hanging lamp
  const y0 = F + RISE;
  g.box(1.9, 0.92, 0.75, 0, y0, BACK - 1.9, 0xe6ddcb).box(2.1, 0.08, 0.95, 0, y0 + 0.92, BACK - 1.9, WHITE).box(1.3, 0.55, 0.02, 0, y0 + 0.2, BACK - 1.51, GOLD);
  for (const x of [-0.8, 0.8]) candle(g, x, y0 + 1, BACK - 1.9);
  mass(-1, BACK - 2.35, 1, BACK - 1.45, 1.6);
  g.box(0.5, 1.05, 0.4, 2.2, y0, BACK - 0.8, WOOD).box(0.6, 0.05, 0.5, 2.2, y0 + 1.08, BACK - 0.8, DARK, 0.35).box(0.42, 0.03, 0.32, 2.2, y0 + 1.15, BACK - 0.79, WHITE, 0.35);
  g.bar([-2.4, 11, BACK - 3], [-2.4, 5, BACK - 3], 0.012, GOLD, 4).ball(0.16, -2.4, 4.85, BACK - 3, GOLD).ball(0.1, -2.4, 5.02, BACK - 3, 0xe0402c);

  // Pulpit on the left, its sounding board above, and side altars in the front corners
  const px = -H + 1.05, pz = BACK + 4.2;
  g.cyl(0.18, 0.5, 1.5, px, F + 0.3, pz, WOOD, 10).cyl(0.72, 0.72, 1.1, px, F + 1.8, pz, WHITE, 8).cyl(0.8, 0.8, 0.1, px, F + 2.88, pz, GOLD, 8).cyl(0.8, 0.74, 0.1, px, F + 1.75, pz, GOLD, 8).cyl(0.95, 0.85, 0.22, px, F + 5.1, pz, WHITE, 8).cyl(0.75, 0.12, 0.85, px, F + 5.3, pz, GOLD, 8).ball(0.15, px, F + 6.25, pz, GOLD);
  g.box(0.1, 3.3, 0.9, -H + 0.12, F + 1.8, pz, WOOD);
  mass(px - 0.5, pz - 0.5, px + 0.5, pz + 0.5, 3);
  for (const s of [-1, 1]) {
    const q = inn.at(...world(s * 5.2, BACK), yaw, F);
    q.box(2, 1, 0.75, 0, 0, 0.45, MARBLE).box(2.15, 0.08, 0.85, 0, 1, 0.45, WHITE).box(1.9, 3.1, 0.25, 0, 1.08, 0.15, 0x8f4a40).box(2.2, 0.2, 0.45, 0, 4.15, 0.25, GOLD).cyl(1.05, 0.05, 0.9, 0, 4.35, 0.2, GOLD, 4);
    for (const e of [-0.85, 0.85]) q.cyl(0.11, 0.1, 2.9, e, 1.15, 0.4, 0xe6ddcb, 9);
    // Statue in a niche: robe, head, halo
    q.box(1.15, 2.5, 0.05, 0, 1.3, 0.29, s > 0 ? 0x3f5f8a : 0x6a7a4a).cyl(0.34, 0.16, 1.45, 0, 1.45, 0.5, s > 0 ? 0xe9eef2 : 0x8a5a3a, 9).ball(0.14, 0, 3.02, 0.5, 0xe8c9a4).ball(0.2, 0, 3.05, 0.38, GOLD, 1, 8);
    for (const e of [-0.6, 0.6]) candle(q, e, 1.08, 0.6);
    mass(s * 5.2 - 1, BACK, s * 5.2 + 1, BACK + 0.85, 1.3);
  }

  // Pews in two blocks, with an aisle in the middle and along the walls
  const p0 = BACK + 3, p1 = FRONT - 5.4;
  for (const s of [-1, 1]) {
    const x = s * 3.2, w = 3.9;
    if (s < 0 || s > 0) for (let z = p0; z <= p1; z += 0.95) {
      up.box(w, 0.05, 0.38, x, 0.44, z, WOOD).box(w, 0.5, 0.05, x, 0.5, z + 0.22, WOOD).box(w, 0.06, 0.16, x, 0.98, z + 0.26, DARK).box(w, 0.05, 0.14, x, 0.18, z - 0.36, DARK);
      for (const e of [-w / 2, w / 2]) up.box(0.06, 1.06, 0.62, x + e, 0, z + 0.02, DARK);
    }
    mass(x - w / 2, p0 - 0.5, x + w / 2, p1 + 0.3, 1);
  }
  g.box(1.5, 0.015, FRONT - BACK - 1, 0, F, (FRONT + BACK) / 2 + 0.5, 0x8f2f34);

  // Gallery with the organ on four posts
  const G = 4.7, gz = FRONT - 3.4;
  g.box(H * 2, 0.35, 3.4, 0, G - 0.35, FRONT - 1.7, WHITE).box(H * 2, 1, 0.14, 0, G, gz, WHITE).box(H * 2, 0.1, 0.24, 0, G + 1, gz, GOLD).box(H * 2, 0.08, 0.2, 0, G - 0.05, gz - 0.02, GOLD);
  for (let x = -6.3; x < 6.5; x += 1.26) g.box(0.95, 0.62, 0.03, x, G + 0.19, gz - 0.08, 0xefe2c4);
  for (const x of [-4.7, -1.7, 1.7, 4.7]) { g.cyl(0.2, 0.17, G - 0.35 - F, x, F, gz + 0.3, 0xd8c9a8, 10).box(0.5, 0.2, 0.5, x, G - 0.55, gz + 0.3, WHITE); mass(x - 0.2, gz + 0.1, x + 0.2, gz + 0.5); }
  g.box(4.6, 1.5, 1, 0, G, FRONT - 0.7, WOOD).box(4.8, 0.12, 1.1, 0, G + 1.5, FRONT - 0.7, GOLD).box(4.6, 3.9, 0.2, 0, G + 1.6, FRONT - 0.2, DARK);
  for (let k = 0; k < 23; k++) { const x = -2.1 + k * 0.191, h = 1.5 + 1.9 * Math.abs(Math.cos((k / 22) * Math.PI * 1.5 - Math.PI * 0.25)); g.cyl(0.02, 0.075, 0.25, x, G + 1.62, FRONT - 0.9, 0xc9ced2, 6).cyl(0.075, 0.075, h, x, G + 1.87, FRONT - 0.9, k % 2 ? 0xd9dde0 : 0xc3c9ce, 7); }
  // Confessional and the stand with votive candles
  g.box(0.95, 2.3, 2.2, H - 0.6, F, FRONT - 2, WOOD).box(1.05, 0.16, 2.35, H - 0.6, F + 2.3, FRONT - 2, DARK).box(0.03, 1.9, 0.7, H - 1.09, F + 0.2, FRONT - 2, 0x6a2430);
  mass(H - 1.1, FRONT - 3.1, H, FRONT - 0.9);
  up.box(1.1, 0.06, 0.5, -H + 1, 0.85, FRONT - 0.6, 0x3a3d42);
  for (const e of [-0.45, 0.45]) up.cyl(0.03, 0.03, 0.85, -H + 1 + e, 0, FRONT - 0.6, 0x3a3d42, 6);
  for (let k = 0; k < 14; k++) up.cyl(0.035, 0.035, 0.07, -H + 0.55 + (k % 7) * 0.15, 0.91, FRONT - 0.7 + Math.floor(k / 7) * 0.2, 0xc8352c, 6).ball(0.022, -H + 0.55 + (k % 7) * 0.15, 1.01, FRONT - 0.7 + Math.floor(k / 7) * 0.2, 0xffcf5a, 1.8, 4);

  // Two chandeliers
  for (const z of [BACK + 6, BACK + 13]) {
    g.bar([0, 14.9, z], [0, 7.3, z], 0.018, GOLD, 4).ball(0.28, 0, 7.1, z, GOLD);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, [x, d] = [Math.cos(a), Math.sin(a)]; g.bar([0, 6.95, z], [x * 0.95, 6.8, z + d * 0.95], 0.025, GOLD, 4); candle(g, x * 0.95, 6.8, z + d * 0.95, 0.32); }
    const p = world(0, z);
    lamps.push({ x: p[0], y: 6.9, z: p[1] });
  }

  const { half, deep, off } = CHOIR;
  const pts = ([[-W, L], [W, L], [W, -L], [off + half, -L], [off + half, -L - deep], [off - half, -L - deep], [off - half, -L], [-W, -L]] as Pt[]).map(([x, z]) => world(x, z));
  const [o, i] = [world(0, L + 1.6), world(0, L - 2)];
  return { room: { id: 'church', sk: 'Kostol Zvestovania Pána', en: 'Church of the Annunciation', pts, top: 14 }, door: { out: { x: o[0], z: o[1] }, inn: { x: i[0], z: i[1] }, yaw: yaw + Math.PI } };
}
