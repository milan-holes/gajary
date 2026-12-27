import * as THREE from 'three';
import type { BuildingData } from '../types';
import type { TextureBundle } from '../textures';
import type { AddWall } from './Fences';
import { MeshBucket, type MapIndex } from './Footprint';
import { computeMinOBB } from './HeroLandmarks';
import type { Platform } from './Interiors';
import { CHOIR, PORTAL, SACRISTY, churchFrame } from './ChurchInterior';
import { Kit, type Place } from './Kit';

type Pt = [number, number];

/**
 * Kostol Zvestovania Pána with its walled yard. Outline, eaves and ridge are from the lidar survey. The levels of the facade and the tower are
 * measured in an openly licensed front photo (Wikimedia Commons, "Church of the Annunciation (Gajary)") from the known width of the front:
 * error about 5 %. That gives 50 m to the top of the cross; the municipal board says 60 m, which no photo supports.
 */
export const CHURCH = {
  id: 69870508,
  eaves: 13.2, ridge: 25.2,
  towerHalf: 2.85, towerFoot: 20.6, clock: 25.8, gallery: 29.2, cornice: 33, spire: 34.4, ball: 48, top: 50.4,
  /** Gate in the wall towards Hlavná, height of its threshold above the street. */
  gate: [-11.35, 28.5] as Pt, step: 0.9,
};

const YELLOW = 0xe6c65c, SUNK = 0xdcb94c, WHITE = 0xf3f0e7, STONE = 0xd9d3c4, PANE = 0x39434d, IRON = 0x24262a, BROWN = 0x6d4028, PLASTER = 0xeee6d2, FOOT = 0xb3b6b8, GOLD = 0xd0a640;

/** Upright polygon in a local frame, facing +Z. */
function plate(kit: Kit, g: Place, pts: Pt[], z: number, colour: number): void {
  const c = new THREE.Color(colour);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    kit.tri(g.p(pts[i][0], pts[i][1], z), g.p(pts[j][0], pts[j][1], z), g.p(pts[k][0], pts[k][1], z), c);
  }
}

/** Opening with a round head: `y` is its foot, `h` the height to the crown. */
const arch = (x: number, y: number, w: number, h: number): Pt[] => {
  const r = w / 2, out: Pt[] = [[x - r, y], [x + r, y]];
  for (let k = 0; k <= 10; k++) out.push([x + Math.cos((k / 10) * Math.PI) * r, y + h - r + Math.sin((k / 10) * Math.PI) * r]);
  return out;
};

function clockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f7f6f1';
  g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = '#1b1c1e';
  g.lineWidth = 5;
  g.beginPath(); g.arc(128, 128, 122, 0, 7); g.stroke();
  g.font = 'bold 34px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 1; k <= 12; k++) g.fillText(String(k), 128 + Math.sin((k * Math.PI) / 6) * 97, 130 - Math.cos((k * Math.PI) / 6) * 97);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Wrought cross with short arms at its ends. */
function cross(g: Place, x: number, y: number, z: number, h: number, colour: number, r = 0.035): void {
  g.bar([x, y, z], [x, y + h, z], r, colour, 4).bar([x - h * 0.28, y + h * 0.66, z], [x + h * 0.28, y + h * 0.66, z], r, colour, 4);
  for (const [dx, dy] of [[-0.28, 0.66], [0.28, 0.66], [0, 1]]) g.ball(r * 1.9, x + dx * h, y + dy * h, z, colour, 1, 5);
}

export function buildChurch(b: BuildingData, bastions: BuildingData[], textures: TextureBundle, index: MapIndex, addWall: AddWall, platforms: Platform[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Church';
  const kit = new Kit();
  const roofs = new MeshBucket();
  const tiles = new THREE.Color(0xffffff);
  const { eaves: E, ridge: R, towerHalf: T } = CHURCH;

  const { x: ox, z: oz, yaw, W, L } = churchFrame(b);
  const g = kit.at(ox, oz, yaw);
  /** Frame on another wall: middle of the wall in local metres, turned by `turn`. */
  const on = (x: number, z: number, turn: number): Place => { const p = g.p(x, 0, z); return kit.at(p[0], p[2], yaw + turn); };

  // --- Nave ---------------------------------------------------------------------------------------------------------------
  // Walls only, open at the door and towards the choir: inside is a room (ChurchInterior.ts)
  const face = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, col: number) => kit.quad(g.p(x0, y0, z0), g.p(x1, y0, z1), g.p(x1, y1, z1), g.p(x0, y1, z0), col);
  const { half: door, top: head } = PORTAL, foot = 0.08;
  for (const s of [-1, 1]) {
    face(s * W, -L, s * W, L, 0, E, YELLOW);
    face(s * door, L, s * W, L, 0, E, YELLOW);
    face(s * 3.6, -L, s * W, -L, 0, E, YELLOW);
    g.box(foot, 0.9, L * 2 + foot * 2, s * (W + foot / 2), 0, 0, STONE).box(W - door, 0.9, foot, (s * (W + door)) / 2, 0, L + foot / 2, STONE).box(W - 5, 0.9, foot, s * ((W + 5) / 2 + 0.8), 0, -L - foot / 2, STONE);
  }
  face(-door, L, door, L, head, E, YELLOW);
  face(-3.6, -L, 3.6, -L, 11.3, E, YELLOW);
  const over = 0.45, lean = (R - E) / W;
  for (const s of [-1, 1]) {
    roofs.quad(g.p(s * (W + over), E - over * lean * 0.35, -s * (L + 0.25)), g.p(s * (W + over), E - over * lean * 0.35, s * (L - 0.5)), g.p(0, R, s * (L - 0.5)), g.p(0, R, -s * (L + 0.25)), L, 0, 6, tiles);
  }
  // Blank rear gable
  const rear = on(0, -L, Math.PI);
  plate(kit, rear, [[-W, E], [W, E], [0, R - 0.05]], 0.02, 0xd8bd66);
  for (const s of [-1, 1]) rear.box(0.9, E - 1.2, 0.12, s * (W - 0.45), 0.9, 0.05, WHITE);
  cross(g, 0, R, -L + 0.4, 1.7, IRON);

  // Long sides: five bays between white pilasters, short wide round-headed windows with grilles, a small square one next to the tower
  const pilasters = [-L + 0.5, -L + 6.4, -L + 12.3, -L + 18.2, -L + 24.4, L - 3.4, L - 0.5];
  for (const s of [-1, 1]) {
    const w = on(s * W, 0, (s * Math.PI) / 2);
    // Local x of this wall runs the other way on the two sides
    const at = (z: number) => -s * z;
    w.box(L * 2 + 0.3, 0.95, 0.16, 0, E - 1.75, 0.05, WHITE).box(L * 2 + 0.5, 0.45, 0.5, 0, E - 0.8, 0.2, WHITE).box(L * 2 + 0.6, 0.2, 0.75, 0, E - 0.35, 0.3, 0xe7e3d8);
    for (const z of pilasters) {
      w.box(0.95, E - 2.6, 0.16, at(z), 0.9, 0.06, WHITE).box(1.15, 0.25, 0.26, at(z), E - 1.95, 0.1, WHITE).box(1.1, 0.3, 0.24, at(z), 0.85, 0.09, WHITE);
    }
    for (let k = 0; k < 4; k++) {
      const x = at((pilasters[k] + pilasters[k + 1]) / 2);
      plate(kit, w, arch(x, 6.9, 2.5, 2.05), 0.05, WHITE);
      plate(kit, w, arch(x, 7.12, 2.05, 1.62), 0.075, PANE);
      for (let i = -4; i <= 4; i++) { const h = Math.sqrt(Math.max(0, 1 - (i * 0.22) ** 2)); w.bar([x + i * 0.22, 7.12, 0.12], [x + i * 0.22, 7.72 + h, 0.12], 0.014, 0x15171a, 3); }
      for (const y of [7.4, 7.75, 8.1]) w.bar([x - 0.98, y, 0.12], [x + 0.98, y, 0.12], 0.014, 0x15171a, 3);
      w.box(2.7, 0.14, 0.3, x, 6.8, 0.1, WHITE);
    }
    const x = at((pilasters[4] + pilasters[5]) / 2);
    w.box(1.3, 1.3, 0.08, x, 8.6, 0.03, WHITE).box(1, 1, 0.08, x, 8.75, 0.05, PANE);
    for (const z of [-L + 0.05, pilasters[3] + 0.75, L - 0.05]) w.bar([at(z), 0.2, 0.22], [at(z), E - 0.9, 0.22], 0.07, 0x7a4a32, 6);
    // Roof hatches
    for (const z of [-7, 2.5]) {
      const [u, y] = [W * 0.55, R - W * 0.55 * lean];
      const h = on(s * (u + 0.25), z, (s * Math.PI) / 2);
      h.box(0.75, 0.7, 0.9, 0, y - 0.35, -0.1, 0x8a4a35).box(0.5, 0.42, 0.04, 0, y - 0.2, 0.37, 0x2b2420);
    }
  }

  // --- Choir behind the nave, lower, with its own hipped roof (size from the orthophoto, heights estimated) ---------------------
  const { half: cw, deep: cd, eaves: ce } = CHOIR, cr = 17.2;
  for (const s of [-1, 1]) {
    const x = 0.8 + s * cw;
    face(x, -L, x, -L - cd, 0, ce, 0xe0c063);
    g.box(0.15, 0.7, cd + 0.15, x + s * 0.075, ce - 0.75, -L - cd / 2 - 0.075, WHITE).box(0.07, 0.9, cd + 0.07, x + s * 0.035, 0, -L - cd / 2 - 0.035, STONE);
  }
  face(0.8 - cw, -L - cd, 0.8 + cw, -L - cd, 0, ce, 0xe0c063);
  g.box(cw * 2, 0.7, 0.15, 0.8, ce - 0.75, -L - cd - 0.075, WHITE).box(cw * 2, 0.9, 0.07, 0.8, 0, -L - cd - 0.035, STONE);
  const [cx0, cx1, cz0, cz1] = [0.8 - cw - 0.35, 0.8 + cw + 0.35, -L - cd - 0.35, -L];
  // Sacristy to the left and right of the choir (outline and heights from the lidar survey, windows and door estimated)
  const { deep: sd, eaves: se, rise } = SACRISTY;
  for (const s of [-1, 1]) {
    const [x0, x1] = [0.8 + s * cw, s * W], m = -L - sd / 2, w = Math.abs(x1 - x0), end = x1 + s * 0.25;
    g.box(w, se, sd, (x0 + x1) / 2, 0, m, 0xe8e3d5).box(w + 0.06, 0.6, sd + 0.06, (x0 + x1) / 2 + s * 0.03, 0, m - 0.03, STONE);
    kit.tri(g.p(x1, se, -L), g.p(x1, se, -L - sd), g.p(x1, se + rise, m), new THREE.Color(0xe8e3d5));
    for (const z of [-L + 0.05, -L - sd - 0.3]) roofs.quad(g.p(x0, se - 0.12, z), g.p(end, se - 0.12, z), g.p(end, se + rise, m), g.p(x0, se + rise, m), w, 0, 3.4, tiles);
    const wall = on(x1, m, (s * Math.PI) / 2);
    wall.box(1.15, 1.45, 0.06, 0.9, 1.7, 0.02, WHITE).box(0.9, 1.2, 0.06, 0.9, 1.82, 0.05, PANE);
    if (s < 0) wall.box(1.1, 2.15, 0.06, -1, 0.1, 0.02, WHITE).box(0.92, 2, 0.06, -1, 0.1, 0.05, BROWN);
    else wall.box(1.15, 1.45, 0.06, -1, 1.7, 0.02, WHITE).box(0.9, 1.2, 0.06, -1, 1.82, 0.05, PANE);
  }
  const tip = g.p(0.8, cr, -L - 1.6), tie = g.p(0.8, cr, -L);
  roofs.quad(g.p(cx0, ce, cz0), g.p(cx0, ce, cz1), tie, tip, 3, 0, 5, tiles);
  roofs.quad(g.p(cx1, ce, cz1), g.p(cx1, ce, cz0), tip, tie, 3, 0, 5, tiles);
  roofs.tri(g.p(cx1, ce, cz0), g.p(cx0, ce, cz0), tip, [0, 0, 6, 0, 3, 5], tiles);
  cross(g, 0.8, cr, -L - 1.5, 1.1, IRON);
  for (const s of [-1, 1]) {
    const w = on(0.8 + s * cw, -L - cd / 2, (s * Math.PI) / 2);
    plate(kit, w, arch(0, 4.6, 1.5, 2.6), 0.04, WHITE);
    plate(kit, w, arch(0, 4.8, 1.15, 2.2), 0.06, PANE);
  }

  // --- Front --------------------------------------------------------------------------------------------------------------
  const f = on(0, L, 0);
  const M = 3.6;   // half width of the middle bay with its giant pilasters
  for (const s of [-1, 1]) {
    f.box(1.15, E - 2.2, 0.2, s * (W - 0.55), 0.9, 0.06, WHITE).box(1.4, 0.3, 0.34, s * (W - 0.55), E - 2.2, 0.12, 0xcfc4ae);
    f.box(1.35, E - 1.9, 0.42, s * (M - 0.68), 0.5, 0.16, WHITE).box(1.6, 0.35, 0.56, s * (M - 0.68), E - 2.05, 0.2, WHITE).box(1.55, 0.5, 0.52, s * (M - 0.68), 0.5, 0.18, STONE);
    f.box(1.35, CHURCH.towerFoot - E - 0.7, 0.36, s * (M - 0.68), E, 0.14, WHITE).box(1.6, 0.35, 0.5, s * (M - 0.68), CHURCH.towerFoot - 1, 0.18, WHITE);
    // Sunk panel with a niche in the side bay
    const x = s * 5.55;
    f.box(2.6, 9, 0.05, x, 1.1, 0.02, 0xc9a640).box(2.44, 8.86, 0.05, x, 1.1, 0.035, SUNK);
    plate(kit, f, arch(x, 3.4, 1.3, 3.95), 0.07, 0xb8953a);
    plate(kit, f, arch(x, 3.4, 1.12, 3.8), 0.085, 0xcaa744);
    f.box(1.6, 0.12, 0.2, x, 3.3, 0.1, WHITE);
    for (const e of [-0.78, 0.78]) f.box(0.3, 0.1, 0.12, x + e, 6.55, 0.08, 0xc98a5a);
    // Wings of the gable with their hollow curve, white edge and iron anchors
    const edge: Pt[] = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10; edge.push([s * (W - 0.1 - (W - M) * t), E + 0.1 + (CHURCH.towerFoot - E - 1) * (0.62 * t + 0.38 * t * t)]); }
    plate(kit, f, [[s * M, E], [s * (W - 0.1), E], ...edge.slice(1)] as Pt[], 0.02, YELLOW);
    plate(kit, on(0, L - 0.55, Math.PI), [[-s * M, E], [-s * (W - 0.1), E], ...edge.slice(1).map(([u, y]) => [-u, y] as Pt)], 0, YELLOW);
    for (let k = 0; k < 10; k++) {
      const [p, q] = [edge[k], edge[k + 1]];
      const quad = (z0: number, z1: number, up: number) => kit.quad(f.p(p[0], p[1] + up, z0), f.p(q[0], q[1] + up, z0), f.p(q[0], q[1] + up, z1), f.p(p[0], p[1] + up, z1), WHITE);
      quad(0.18, -0.62, 0.16);
      for (const z of [0.18, -0.62]) kit.quad(f.p(p[0], p[1] - 0.22, z), f.p(q[0], q[1] - 0.22, z), f.p(q[0], q[1] + 0.16, z), f.p(p[0], p[1] + 0.16, z), WHITE);
    }
    for (const [u, y] of [[M + 1.35, E + 1.9], [M + 0.55, E + 5.1]]) f.box(0.07, 0.42, 0.06, s * u, y, 0.06, IRON).box(0.36, 0.07, 0.06, s * u, y + 0.18, 0.06, IRON);
  }
  // Entablature that steps forward round the middle bay
  const band = (w: number, z: number) => f.box(w, 0.9, 0.24, 0, E - 1.75, z, WHITE).box(w + 0.3, 0.45, 0.6, 0, E - 0.85, z + 0.12, WHITE).box(w + 0.5, 0.18, 0.85, 0, E - 0.4, z + 0.2, 0x8a4a35);
  band(W * 2, 0.06);
  band(M * 2 + 0.2, 0.36);
  f.box(M * 2 - 0.2, CHURCH.towerFoot - E, T * 2 + 0.5, 0, E, -T - 0.2, YELLOW);
  // Shuttered window over a blind arch, barred window, portal
  f.box(1.7, 2, 0.1, 0, 15.65, 0.06, SUNK).box(1.4, 1.65, 0.1, 0, 15.8, 0.09, BROWN).box(1.4, 0.08, 0.02, 0, 16.6, 0.15, 0x3b2316).box(0.06, 1.65, 0.02, 0, 15.8, 0.15, 0x3b2316);
  plate(kit, f, arch(0, 14.3, 2, 1.2), 0.07, 0xc29d3f);
  plate(kit, f, arch(0, 14.3, 1.86, 1.12), 0.08, YELLOW);
  f.box(1.95, 2, 0.08, 0, 6, 0.04, SUNK).box(1.75, 1.8, 0.08, 0, 6.1, 0.07, 0x1f2731);
  for (let i = -3; i <= 3; i++) f.bar([i * 0.26, 6.1, 0.14], [i * 0.26, 7.9, 0.14], 0.016, IRON, 3);
  for (let i = 1; i < 6; i++) f.bar([-0.86, 6.1 + i * 0.3, 0.14], [0.86, 6.1 + i * 0.3, 0.14], 0.016, IRON, 3);
  f.box(3.1, 3.9 - head, 0.22, 0, head, 0.08, WHITE).box(3.7, 0.3, 0.6, 0, 3.9, 0.25, WHITE).box(2.9, 0.35, 0.4, 0, 4.2, 0.15, WHITE).box(1.4, 0.3, 0.35, 0, 4.55, 0.12, WHITE);
  for (const s of [-1, 1]) f.box(0.42, 3.55, 0.42, s * 1.35, 0.2, 0.2, STONE).box(1.55 - door, head, 0.22, s * (1.55 + door) / 2, 0, 0.08, WHITE)
    // Both leaves stand open against the thick wall
    .box(0.07, 2.82, 0.88, s * (door - 0.05), 0.2, -0.46, BROWN).box(0.02, 0.95, 0.6, s * (door - 0.09), 0.45, -0.46, 0x59331f).box(0.02, 1.1, 0.6, s * (door - 0.09), 1.65, -0.46, 0x59331f);
  f.box(2.4, 0.2, 1.1, 0, 0, 0.6, STONE);

  // --- Tower ---------------------------------------------------------------------------------------------------------------
  const tz = L - T - 0.05, F = CHURCH.towerFoot;
  g.box(T * 2, CHURCH.cornice - F, T * 2, 0, F, tz, YELLOW);
  g.box(T * 2 + 1, 0.35, T * 2 + 1, 0, F - 0.75, tz, WHITE).box(T * 2 + 1.3, 0.25, T * 2 + 1.3, 0, F - 0.4, tz, WHITE).box(T * 2 + 0.5, 0.75, T * 2 + 0.5, 0, F - 0.15, tz, WHITE);
  const dial = new THREE.MeshLambertMaterial({ map: clockTexture() });
  for (let k = 0; k < 4; k++) {
    const turn = (k * Math.PI) / 2;
    const w = on(Math.sin(turn) * T, tz + Math.cos(turn) * T, turn);
    // White corners, fields between them
    for (const s of [-1, 1]) {
      w.box(1.1, CHURCH.gallery - F - 0.8, 0.14, s * (T - 0.5), F + 0.4, 0.04, WHITE).box(0.95, CHURCH.cornice - CHURCH.gallery - 0.5, 0.14, s * (T - 0.46), CHURCH.gallery, 0.04, WHITE);
    }
    w.box(0.78, 0.86, 0.06, 0, 22.95, 0.02, SUNK).box(0.56, 0.64, 0.06, 0, 23.06, 0.05, 0x2b2f34).box(0.22, 0.36, 0.05, 0, 27.4, 0.02, 0x2b2f34);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.86, 28), dial);
    const q = w.p(0, CHURCH.clock, 0.09);
    face.position.set(q[0], q[1], q[2]);
    face.rotation.y = yaw + turn;
    group.add(face);
    w.cyl(0.05, 0.05, 0.02, 0, CHURCH.clock - 0.01, 0.12, IRON, 6).bar([0, CHURCH.clock, 0.13], [0.36, CHURCH.clock + 0.25, 0.13], 0.035, IRON, 4).bar([0, CHURCH.clock, 0.13], [0.62, CHURCH.clock + 0.04, 0.13], 0.025, IRON, 4);
    // Gallery on stone corbels with a thin iron railing
    for (const x of [-T - 0.3, -T / 2 - 0.1, 0, T / 2 + 0.1, T + 0.3]) w.box(0.42, 0.42, 0.75, x, CHURCH.gallery - 0.62, 0.36, 0x9c9484).box(0.36, 0.3, 0.4, x, CHURCH.gallery - 0.9, 0.2, 0x8f8778);
    const rail = T + 0.75;
    for (const y of [1.15, 0.62, 0.12]) w.bar([-rail, CHURCH.gallery + y, 0.75], [rail, CHURCH.gallery + y, 0.75], 0.022, IRON, 4);
    for (let i = 0; i <= 28; i++) w.bar([-rail + (i * rail) / 14, CHURCH.gallery, 0.75], [-rail + (i * rail) / 14, CHURCH.gallery + 1.15, 0.75], i % 7 ? 0.011 : 0.03, IRON, 3);
    // Belfry
    plate(kit, w, arch(0, 29.35, 1.6, 2.35), 0.06, WHITE);
    plate(kit, w, arch(0, 29.45, 1.05, 1.95), 0.08, 0x2a2320);
    for (let i = 0; i < 6; i++) w.box(0.98, 0.05, 0.12, 0, 29.6 + i * 0.24, 0.1, 0x6b5a48, 0.5);
    w.box(2.1, 0.16, 0.2, 0, 30.75, 0.06, WHITE);
  }
  g.box(T * 2 + 1.6, 0.18, T * 2 + 1.6, 0, CHURCH.gallery - 0.18, tz, 0x8f8778);
  for (const [w, y, h] of [[0.3, 32.75, 0.35], [0.7, 33.1, 0.35], [1.1, 33.45, 0.3], [1.5, 33.75, 0.45], [1.7, 34.2, 0.16]]) g.box(T * 2 + w, h, T * 2 + w, 0, y, tz, WHITE);

  // Spire: square flared foot that turns into a slim eight-sided needle
  const slate = new THREE.MeshLambertMaterial({ color: 0x4b4a48, side: THREE.DoubleSide, flatShading: true });
  const spire = new MeshBucket();
  const grey = new THREE.Color(0xffffff);
  const ring = (half: number, y: number, square: number): number[][] => Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = half * (square / m + (1 - square) / Math.cos(Math.PI / 8));
    return g.p(Math.cos(a) * r, y, tz + Math.sin(a) * r);
  });
  const rings = [ring(T + 0.95, 34.3, 1), ring(T, 35, 0.8), ring(T - 0.55, 35.9, 0.4), ring(T - 0.85, 37, 0), ring(0.12, CHURCH.ball, 0)];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < 8; i++) spire.quad(rings[r][(i + 1) % 8], rings[r][i], rings[r + 1][i], rings[r + 1][(i + 1) % 8], 1, 0, 1, grey);
  const needle = spire.build(slate);
  if (needle) { needle.castShadow = true; group.add(needle); }
  g.cyl(0.1, 0.08, 0.5, 0, CHURCH.ball - 0.2, tz, GOLD, 8).ball(0.38, 0, CHURCH.ball + 0.4, tz, GOLD, 1, 10);
  cross(g, 0, CHURCH.ball + 0.7, tz, CHURCH.top - CHURCH.ball - 0.7, GOLD, 0.06);

  buildCalvary(kit, on(W, -9.6, Math.PI / 2), roofs, addWall);
  buildYard(kit, bastions, index, addWall, platforms, roofs);

  const solid = kit.build(0, true);
  group.add(solid);
  const roof = roofs.build(new THREE.MeshLambertMaterial({ map: textures.roofTiles, color: 0xb0603f, side: THREE.DoubleSide }));
  if (roof) { roof.castShadow = true; group.add(roof); }
  return group;
}

/** Crucifixion group under a small roof against the south-east wall, seen in a photo from 2019; figures much simplified. */
function buildCalvary(kit: Kit, g: Place, roofs: MeshBucket, addWall: AddWall): void {
  const wood = 0x7a4a2c, skin = 0xc79a72, H = 5.6;
  // The painted sky behind the crosses fills the wall up to the roof
  kit.quad(g.p(-3.2, 5.9, 0.36), g.p(3.2, 5.9, 0.36), g.p(0.01, H + 1.5, 0.36), g.p(-0.01, H + 1.5, 0.36), 0x6f7f8c);
  g.box(6.4, 4.75, 0.3, 0, 1.2, 0.2, 0x6f7f8c).box(6.6, 1.2, 3, 0, 0, 1.6, 0xd9cfb6).box(6.8, 0.14, 3.2, 0, 1.2, 1.6, 0xe6e0d0);
  for (const x of [-3, 3]) g.cyl(0.13, 0.11, H - 1.3, x, 1.3, 2.9, 0xd8c9a0, 8).box(0.45, 0.3, 0.45, x, H - 0.1, 2.9, 0xcdbd94);
  const red = new THREE.Color(0xb99a8c);
  for (const s of [-1, 1]) {
    const [a, b, c, d] = [[s * 3.6, H, 0], [s * 3.6, H, 3.4], [0, H + 1.7, 3.4], [0, H + 1.7, 0]];
    roofs.quad(g.p(a[0], a[1], a[2]), g.p(b[0], b[1], b[2]), g.p(c[0], c[1], c[2]), g.p(d[0], d[1], d[2]), 1.8, 0, 2, red);
    kit.quad(g.p(a[0], a[1] - 0.1, a[2]), g.p(b[0], b[1] - 0.1, b[2]), g.p(c[0], c[1] - 0.1, c[2]), g.p(d[0], d[1] - 0.1, d[2]), 0x4a6a78);
  }
  for (const [x, h] of [[-1.9, 3.1], [0, 3.7], [1.9, 3.1]]) {
    g.box(0.2, h, 0.16, x, 1.3, 0.6, wood).box(1.6, 0.18, 0.16, x, 1.3 + h * 0.8, 0.62, wood);
    const y = 1.3 + h * 0.8;
    g.box(0.26, 0.62, 0.16, x, y - 0.62, 0.78, skin).box(0.2, 0.75, 0.15, x, y - 1.35, 0.78, skin).ball(0.13, x, y + 0.1, 0.8, skin).box(0.34, 0.24, 0.2, x, y - 0.8, 0.79, 0xe8e2d2);
    for (const s of [-1, 1]) g.bar([x + s * 0.12, y - 0.08, 0.76], [x + s * 0.68, y + 0.1, 0.74], 0.045, skin, 4);
  }
  for (const [x, c] of [[-1.05, 0xc9c2b2], [1.05, 0xa9907a]]) g.cyl(0.26, 0.12, 1.35, x, 1.3, 1.4, c, 7).ball(0.13, x, 2.78, 1.4, skin);
  for (let i = 0; i < 9; i++) g.ball(0.28 + (i % 3) * 0.08, -2.2 + i * 0.55, 1.36, 1.1 + (i % 2) * 0.5, 0xd8d6cf, 0.5, 5);
  for (const x of [-3.1, 3.1]) g.bar([x, 1.9, 0.3], [x, 1.9, 3.05], 0.02, IRON, 3);
  g.bar([-3.1, 1.9, 3.05], [3.1, 1.9, 3.05], 0.02, IRON, 3);
  for (let i = 0; i <= 24; i++) g.bar([-3.1 + i * 0.258, 1.3, 3.05], [-3.1 + i * 0.258, 2, 3.05], 0.013, IRON, 3);
  const [p, q] = [g.p(0, 0, 0), g.p(0, 0, 3.1)];
  addWall(p[0], p[2], q[0], q[2], 6.6, 2);
}

/** Yard wall between the four corner chapels, the gate with its steps and the planting along the street side. */
function buildYard(kit: Kit, bastions: BuildingData[], index: MapIndex, addWall: AddWall, platforms: Platform[], roofs: MeshBucket): void {
  if (bastions.length < 4) return;
  const red = new THREE.Color(0xd8a890);
  const mx = bastions.reduce((s, b) => s + b.cx, 0) / bastions.length, mz = bastions.reduce((s, b) => s + b.cz, 0) / bastions.length;
  const corners = [...bastions].sort((a, b) => Math.atan2(a.cz - mz, a.cx - mx) - Math.atan2(b.cz - mz, b.cx - mx));

  for (const b of corners) {
    // Two storeys of framed panels under a tall tiled pyramid with an iron cross; lidar has the tip of one at 9.8 m
    const o = computeMinOBB(b.pts, b.area), H = 5.7;
    const g = kit.at(o.cx, o.cz, o.rotY);
    g.box(o.lenX, H, o.lenZ, 0, 0, 0, 0xf0ece1).box(o.lenX + 0.12, 0.9, o.lenZ + 0.12, 0, 0, 0, FOOT).box(o.lenX + 0.4, 0.28, o.lenZ + 0.4, 0, H - 0.28, 0, WHITE);
    const e = 0.42, tip = g.p(0, 9.6, 0), [x, z] = [o.lenX / 2 + e, o.lenZ / 2 + e];
    const c = [[-x, z], [x, z], [x, -z], [-x, -z]].map(([u, v]) => g.p(u, H - 0.02, v));
    for (let i = 0; i < 4; i++) roofs.tri(c[i], c[(i + 1) % 4], tip, [0, 0, 2.4, 0, 1.2, 2.6], red);
    cross(g, 0, 9.5, 0, 0.95, IRON);
    for (let k = 0; k < 4; k++) {
      const turn = (k * Math.PI) / 2, half = (k % 2 ? o.lenZ : o.lenX) / 2, out = (k % 2 ? o.lenX : o.lenZ) / 2;
      const p = g.p(Math.sin(turn) * out, 0, Math.cos(turn) * out);
      const w = kit.at(p[0], p[2], o.rotY + turn), n = 0.24, r = half - 0.42;
      // Panels with notched corners
      for (const [y0, y1] of [[1.2, 2.95], [3.35, 5.05]]) {
        const frame = (i: number): Pt[] => [[-r + n, y0 + i], [r - n, y0 + i], [r - n, y0 + n], [r - i, y0 + n], [r - i, y1 - n], [r - n, y1 - n], [r - n, y1 - i], [-r + n, y1 - i], [-r + n, y1 - n], [-r + i, y1 - n], [-r + i, y0 + n], [-r + n, y0 + n]];
        plate(kit, w, frame(0), 0.03, 0xd2ccbd);
        plate(kit, w, frame(0.07), 0.045, 0xf3efe5);
      }
      plate(kit, w, [[-0.24, 2.0], [0.24, 2.0], [0.24, 2.75], [0, 3.15], [-0.24, 2.75]], 0.07, 0x26282b);
    }
  }

  const [gx, gz] = CHURCH.gate;
  corners.forEach((b, i) => {
    const n = corners[(i + 1) % corners.length];
    const len = Math.hypot(n.cx - b.cx, n.cz - b.cz), dx = (n.cx - b.cx) / len, dz = (n.cz - b.cz) / len;
    // Walking round, the outside lies to the right hand or the left: away from the middle of the yard
    const s = (mx - b.cx) * dz - (mz - b.cz) * dx > 0 ? 1 : -1;
    const [ox, oz] = [-dz * s, dx * s];
    const along = (gx - b.cx) * dx + (gz - b.cz) * dz, off = Math.abs((gx - b.cx) * ox + (gz - b.cz) * oz);
    const front = off < 2 && along > 0 && along < len;
    const H = front ? 4.1 : 3.3;
    let from = 1.8;
    const piece = (a: number, c: number) => {
      if (c - a < 0.3) return;
      const m = (a + c) / 2, l = c - a, x = b.cx + dx * m, z = b.cz + dz * m;
      const g = kit.at(x, z, Math.atan2(ox, oz));
      g.box(l, H, 0.55, 0, 0, 0, PLASTER).box(l, 0.85, 0.64, 0, 0, 0, FOOT).box(l, 0.13, 0.66, 0, H * 0.52, 0, WHITE).box(l, 0.14, 0.85, 0, H, 0, 0x94503c).box(l, 0.12, 0.5, 0, H + 0.14, 0, 0xa75f48);
      for (let u = -l / 2 + 1.6; u < l / 2 - 1; u += 3.1) g.box(0.14, 0.32, 0.03, u, H * 0.62, 0.28, 0x3a3631).box(0.14, 0.32, 0.03, u, H * 0.62, -0.28, 0x3a3631);
      // Patches where the plaster has gone
      for (let u = -l / 2 + 1; u < l / 2 - 1; u += 4.3) { const k = Math.abs(Math.round((x + u) * 13)) % 5; g.box(0.7 + k * 0.2, 0.3 + (k % 3) * 0.14, 0.012, u + k * 0.2, H * (0.3 + 0.1 * (k % 4)), 0.28, 0xc9ab80); }
      addWall(b.cx + dx * a, b.cz + dz * a, b.cx + dx * c, b.cz + dz * c, 0.55, H + 0.2);
    };
    // Open where the gate stands and where a path or a building crosses
    for (let q = 1.8; q < len - 1.8; q += 0.5) {
      const x = b.cx + dx * (q + 0.25), z = b.cz + dz * (q + 0.25);
      const open = front ? Math.abs(q + 0.25 - along) < 1.75 : index.nearestRoad(x, z, 1.4, () => true) || index.buildingAt(x, z);
      if (open) { piece(from, q); from = q + 0.5; }
    }
    piece(from, len - 1.8);
    if (front) buildGate(kit, kit.at(b.cx + dx * along, b.cz + dz * along, Math.atan2(ox, oz)), Math.atan2(ox, oz), addWall, platforms);
  });
}

/** Stone portal with curved gable and crucifix, black wrought-iron leaves standing open, steps with railings; hornbeams on stakes and laurels beside it. */
function buildGate(kit: Kit, g: Place, yaw: number, addWall: AddWall, platforms: Platform[]): void {
  const S = CHURCH.step, half = 1.05, spring = S + 2.45;
  const wall = (x0: number, z0: number, x1: number, z1: number, t: number, h: number) => {
    const [a, b] = [g.p(x0, 0, z0), g.p(x1, 0, z1)];
    addWall(a[0], a[2], b[0], b[2], t, h);
  };
  for (const s of [-1, 1]) {
    g.box(0.62, spring, 0.85, s * (half + 0.31), 0, 0, WHITE).box(0.85, 0.2, 1, s * (half + 0.35), spring - 0.1, 0, WHITE).box(0.8, S + 0.7, 1.1, s * (half + 0.36), 0, 0.06, STONE);
    wall(s * (half + 0.36), -0.45, s * (half + 0.36), 0.5, 0.72, 5);
    // Round-headed niches and lamps beside the portal
    for (const x of [2.35, 4.7]) { plate(kit, g, arch(s * x, 2.55, 0.8, 1.35), 0.285, 0xcfc4a6); plate(kit, g, arch(s * x, 2.55, 0.66, 1.26), 0.295, 0xb9ad90); }
    g.box(0.3, 0.2, 0.22, s * (half + 0.55), spring + 1.62, 0.3, 0x1e2022);
  }
  // Arch and curved gable as one stone front with the opening cut out
  const N = 14, outer: Pt[] = [], inner: Pt[] = [];
  for (let k = 0; k <= N; k++) {
    const a = Math.PI - (k / N) * Math.PI;
    inner.push([Math.cos(a) * half, spring + Math.sin(a) * half]);
    const x = -half - 0.62 + ((half + 0.62) * 2 * k) / N, t = 1 - Math.abs(x) / (half + 0.62);
    outer.push([x, spring + 0.95 + 0.85 * Math.sin((t * Math.PI) / 2)]);
  }
  for (let k = 0; k < N; k++) for (const z of [0.42, -0.42]) kit.quad(g.p(inner[k][0], inner[k][1], z), g.p(inner[k + 1][0], inner[k + 1][1], z), g.p(outer[k + 1][0], outer[k + 1][1], z), g.p(outer[k][0], outer[k][1], z), WHITE);
  for (const s of [-1, 1]) for (const z of [0.42, -0.42]) kit.quad(g.p(s * half, spring, z), g.p(s * (half + 0.62), spring, z), g.p(s * (half + 0.62), spring + 0.95, z), g.p(s * half, spring + 0.02, z), WHITE);
  for (let k = 0; k < N; k++) {
    kit.quad(g.p(inner[k][0], inner[k][1], 0.42), g.p(inner[k + 1][0], inner[k + 1][1], 0.42), g.p(inner[k + 1][0], inner[k + 1][1], -0.42), g.p(inner[k][0], inner[k][1], -0.42), 0xe2ddd0);
    const m = [(outer[k][0] + outer[k + 1][0]) / 2, (outer[k][1] + outer[k + 1][1]) / 2], l = Math.hypot(outer[k + 1][0] - outer[k][0], outer[k + 1][1] - outer[k][1]);
    kit.quad(g.p(outer[k][0], outer[k][1] + 0.12, 0.6), g.p(outer[k + 1][0], outer[k + 1][1] + 0.12, 0.6), g.p(outer[k + 1][0], outer[k + 1][1] + 0.12, -0.6), g.p(outer[k][0], outer[k][1] + 0.12, -0.6), 0x94503c);
    if (l > 0) for (const z of [0.55, -0.55]) kit.quad(g.p(outer[k][0], outer[k][1] - 0.12, z), g.p(outer[k + 1][0], outer[k + 1][1] - 0.12, z), g.p(outer[k + 1][0], outer[k + 1][1] + 0.12, z), g.p(outer[k][0], outer[k][1] + 0.12, z), WHITE);
    if (k % 3 === 1) g.box(0.12, 0.05, 0.02, m[0] * 0.8, m[1] - 0.45, 0.43, 0xb5ae9e);
  }
  // Weathered stone crucifix
  const top = spring + 1.9;
  g.box(0.5, 0.3, 0.45, 0, top, 0, 0x8d877a).box(0.24, 1.5, 0.22, 0, top + 0.25, 0, 0x7f796c).box(1.05, 0.24, 0.22, 0, top + 1.15, 0, 0x7f796c).box(0.2, 0.7, 0.14, 0, top + 0.55, 0.16, 0xa8a192).ball(0.1, 0, top + 1.38, 0.18, 0xa8a192);
  for (const s of [-1, 1]) g.bar([s * 0.08, top + 1.2, 0.17], [s * 0.42, top + 1.3, 0.16], 0.04, 0xa8a192, 4);

  // Leaves of wrought iron, open towards the yard; fixed scrollwork in the arch
  for (const s of [-1, 1]) {
    const x = s * (half - 0.04), at = (t: number) => -0.42 - t * (half - 0.08);
    for (let i = 0; i <= 7; i++) g.bar([x, S + 0.05, at(i / 7)], [x, S + 2.35 + 0.2 * Math.sin((i / 7) * Math.PI), at(i / 7)], i % 7 ? 0.014 : 0.03, IRON, 4);
    for (const y of [0.08, 0.72, 1.5, 2.3]) g.bar([x, S + y, at(0)], [x, S + y, at(1)], 0.02, IRON, 4);
    g.box(0.025, 0.62, half - 0.1, x, S + 0.08, at(0.5), 0x2f3135);
    for (const [y, r] of [[1.1, 0.16], [1.9, 0.18]]) for (const t of [0.28, 0.72]) for (let k = 0; k < 8; k++) {
      const [a, b] = [(k / 8) * 6.283, ((k + 1) / 8) * 6.283];
      g.bar([x, S + y + Math.sin(a) * r, at(t) + Math.cos(a) * r], [x, S + y + Math.sin(b) * r, at(t) + Math.cos(b) * r], 0.011, IRON, 3);
    }
  }
  g.bar([-half, spring, 0], [half, spring, 0], 0.025, IRON, 4);
  for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; g.bar([Math.cos(a) * 0.25, spring + Math.sin(a) * 0.25, 0], [Math.cos(a) * (half - 0.02), spring + Math.sin(a) * (half - 0.02), 0], 0.013, IRON, 3); }
  for (const r of [0.25, 0.62]) for (let k = 0; k < 10; k++) { const [a, b] = [(k / 10) * Math.PI, ((k + 1) / 10) * Math.PI]; g.bar([Math.cos(a) * r, spring + Math.sin(a) * r, 0], [Math.cos(b) * r, spring + Math.sin(b) * r, 0], 0.015, IRON, 3); }

  // Steps. Inside, the real yard lies higher; the game's ground is flat, so a paved ramp leads down.
  const rows = 6, tread = 0.34, out = 0.5;
  for (let k = 0; k < rows; k++) g.box(2.6 + (rows - 1 - k) * 0.42, (S * (k + 1)) / rows, tread + 0.01, 0, 0, out + (rows - 1 - k) * tread + tread / 2, k % 2 ? 0xe3dccb : 0xd9d2c0);
  g.box(half * 2, S, out * 2, 0, 0, 0, 0xddd6c6);
  const ramp = 5;
  kit.quad(g.p(-1.2, 0.02, -out - ramp), g.p(1.2, 0.02, -out - ramp), g.p(1.2, S, -out), g.p(-1.2, S, -out), 0xcbbf9d);
  for (const s of [-1, 1]) kit.quad(g.p(s * 1.2, 0, -out - ramp), g.p(s * 1.2, 0, -out), g.p(s * 1.2, S, -out), g.p(s * 1.2, 0.02, -out - ramp), STONE);
  const spot = (z: number) => { const p = g.p(0, 0, z); return { x: p[0], z: p[2] }; };
  platforms.push({ ...spot(out + (rows * tread) / 2), yaw, hw: 1.7, hd: (rows * tread) / 2, y0: S / rows, y1: S, steps: rows });
  platforms.push({ ...spot(0), yaw, hw: half + 0.1, hd: out, y0: S, y1: S });
  platforms.push({ ...spot(-out - ramp / 2), yaw: yaw + Math.PI, hw: 1.2, hd: ramp / 2, y0: 0, y1: S });
  for (const s of [-1, 1]) {
    const run = rows * tread, x = (t: number) => s * (1.42 + t * 0.95);
    const low = (t: number) => S * (1 - t) + 0.1;
    g.bar([x(0), S + 1, out], [x(1), 1, out + run], 0.03, IRON, 5).bar([x(0), S + 0.2, out], [x(1), 0.2, out + run], 0.018, IRON, 4);
    for (const t of [0, 1]) g.bar([x(t), low(t) - 0.1, out + run * t], [x(t), low(t) + 0.95, out + run * t], 0.03, IRON, 5);
    for (let i = 1; i < 6; i++) { const t = i / 6, u = t + (i % 2 ? 0.06 : -0.06); g.bar([x(t), low(t) + 0.08, out + run * t], [x(u), low(u) + 0.86, out + run * u], 0.012, IRON, 3); }
    wall(x(0), out, x(1), out + run, 0.1, 1.9);
  }

  // Stone cross on a yellow pedestal to the right, planting on both sides (aerial photo: six hornbeams each)
  g.box(1.1, 0.35, 0.9, 5.7, 0, 2.1, 0xd9b04c).box(0.8, 0.9, 0.65, 5.7, 0.35, 2.1, 0xe0b84f).box(0.95, 0.12, 0.8, 5.7, 1.25, 2.1, 0xd1a543).box(0.5, 1, 0.35, 5.7, 1.35, 2.1, 0x9a9890);
  g.box(0.24, 2, 0.2, 5.7, 2.35, 2.1, 0x9a9890).box(1.1, 0.24, 0.2, 5.7, 3.45, 2.1, 0x9a9890).box(0.15, 0.7, 0.1, 5.7, 2.85, 2.25, 0xd6d8da).ball(0.08, 5.7, 3.65, 2.26, 0xd6d8da).ball(0.12, 5.7, 2.2, 2.32, 0xd6d8da).cyl(0.16, 0.08, 0.75, 5.7, 1.4, 2.34, 0xd6d8da, 7);
  const base = g.p(5.7, 0, 2.1);
  addWall(base[0] - 0.4, base[2], base[0] + 0.4, base[2], 0.8, 2.4);
  for (const s of [-1, 1]) {
    g.flat([[s * 2.7, 0.35], [s * 20.5, 0.35], [s * 20.5, 1.85], [s * 2.7, 1.85]], 0.06, 0x75553b);
    for (let i = 0; i < 6; i++) {
      const x = s * (7.2 + i * 2.35);
      for (let k = 0; k < 4; k++) g.ball(0.34 - k * 0.06, x + (k % 2 ? 0.05 : -0.05), 0.95 + k * 0.62, 1, k % 2 ? 0x4c7a34 : 0x587f3b, 1.35, 7);
      g.cyl(0.04, 0.03, 0.9, x, 0, 1, 0x6b5a48, 5);
      for (const e of [-0.32, 0.32]) g.cyl(0.035, 0.035, 1.6, x + e, 0, 1.25, 0x8a6a45, 5);
      g.box(0.7, 0.05, 0.05, x, 1.5, 1.25, 0x8a6a45);
      g.ball(0.42, x + s * 1.15, 0.35, 1.25, i % 2 ? 0x3f7a32 : 0x4a8439, 0.8, 7);
    }
  }
}
