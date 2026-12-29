import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { WINDOW_BAY, tone, type BuildingBuckets } from './Footprint';
import { ENTERABLE, type Opening, type Platform } from './Interiors';
import type { Kit, Place } from './Kit';

/**
 * FUČO Barber Studio, corner of Športová and Skuteckého, from three Street View pictures of July 2026 sent by the user. Measured there against the outline of the
 * map and the orthophoto: places along the walls within about 0.3 m, heights within about 0.4 m. Estimated: depths, steps, the air conditioners, the yard side.
 */

type Pt = [number, number];

/** Corner of the two streets; `along` runs beside Skuteckého, `up` beside Športová. */
const CORNER: Pt = [162.47, -42.72], ALONG: Pt = [0.9659, 0.2588], UP: Pt = [0.2588, -0.9659];
const EAST = 7000001997, PINK = 69870841;
/** Is the roof of this building drawn here? */
export const ownRoof = (id: number): boolean => id === ENTERABLE.barber || id === EAST;

const WIDTH = 9.45, LENGTH = 13.4;
/** Top of the white walls, floor inside. */
const WALL = 3.8;
export const FLOOR = 0.55;
/** Section through the roof, metres from the wall on Skuteckého and height: steep to the south, long and flattening to the north. */
const RIDGE: Pt = [3.85, 7.9], KINK: Pt = [6.6, 5.35];
/** Upper floor that breaks through the roof on Skuteckého: from, to, how far back, eave, tip. */
const TOWER = { a: 7.3, b: 11.8, deep: 5.4, eave: 6.1, tip: 8.7 };

const GREY = 0xb8b5af, FIELD = 0xa3a2a3, FRAME = 0xa3adb4, WHITE = 0xf3f2ee, DARK = 0x26282c, STEEL = 0x8d9296, TRIM = 0x6a3a2c, GLASS = 0x3a444c, CONCRETE = 0xb9b4a8;

/** Openings in the gable on Športová and in the wall on Skuteckého, in metres from the corner. The door is the right pane of the glass front, a little wider than in reality so that one gets through. */
export const FRONT = { door: { at: 1.68, w: 1.24 }, panes: { at: 3.06, w: 1.52 }, top: 2.72 };
const WINDOWS = [1.4, 3.4, 5.6, 7.6, 9.5];
export const SOUTH: Opening[] = WINDOWS.map((at) => ({ at, w: 0.86, y0: 1.25, y1: 3.15, frame: WHITE }));

const at = (d: number, t: number, y: number) => [CORNER[0] + ALONG[0] * d + UP[0] * t, y, CORNER[1] + ALONG[1] * d + UP[1] * t];

/** Roofs of the row, the gable, the tower, and the grey band under the eave of the pink neighbour. */
export function addFucoRoofs(map: GajaryMapData, out: BuildingBuckets): void {
  const find = (id: number): BuildingData | undefined => map.buildings.find((b) => b.id === id);
  const shop = find(ENTERABLE.barber), east = find(EAST), pink = find(PINK);
  const hex = (s: string) => tone(Number(s.replace('#', '0x')));
  const plain = (a: number[], b: number[], c: number[], d: number[], w: number, col: THREE.Color) => out.plain.quad(a, b, c, d, w / WINDOW_BAY, 0.5, 0.9, col);
  /** Slope between two points of the section, from `d0` to `d1`. */
  const slope = (d0: number, d1: number, low: Pt, high: Pt, col: THREE.Color) =>
    out.roof.quad(at(d0, ...low), at(d1, ...low), at(d1, ...high), at(d0, ...high), (d1 - d0) / 2, 0, Math.hypot(high[0] - low[0], high[1] - low[1]) / 2, col);
  const gutter = (d0: number, d1: number, t: number, y: number) => {
    const m = at((d0 + d1) / 2, t, 0);
    out.dark.box(m[0], m[2], ALONG[0], ALONG[1], (d1 - d0) / 2, 0.06, y - 0.1, y + 0.03, tone(STEEL));
  };
  const roof = (d0: number, d1: number, south: number, north: number, col: THREE.Color) => {
    slope(d0, d1, [south - 0.35, 3.62], RIDGE, col);
    slope(d0, d1, KINK, RIDGE, col);
    slope(d0, d1, [north + 0.2, WALL - 0.02], KINK, col);
    out.roof.quad(at(d0, RIDGE[0] - 0.14, RIDGE[1] - 0.05), at(d1, RIDGE[0] - 0.14, RIDGE[1] - 0.05), at(d1, RIDGE[0] + 0.05, RIDGE[1] + 0.07), at(d0, RIDGE[0] + 0.05, RIDGE[1] + 0.07), (d1 - d0) / 2, 0, 0.1, col);
    gutter(d0, d1, south - 0.39, 3.62);
  };
  /** Triangle under a roof end at `d`, wall and all. */
  const gable = (d: number, south: number, north: number, col: THREE.Color) => {
    const under = 0.06, s: Pt = [south, WALL], r: Pt = [RIDGE[0], RIDGE[1] - under], k: Pt = [KINK[0], KINK[1] - under], n: Pt = [north, WALL];
    out.plain.tri(at(d, ...s), at(d, ...n), at(d, ...k), [0, 0.5, 3, 0.5, 2, 0.7], col);
    out.plain.tri(at(d, ...s), at(d, ...k), at(d, ...r), [0, 0.5, 2, 0.7, 1.2, 0.9], col);
  };
  const board = (d: number, south: number, north: number) => {
    const line: Pt[] = [[south - 0.35, 3.62], RIDGE, KINK, [north + 0.2, WALL - 0.02]];
    line.slice(1).forEach((q, i) => {
      const p = line[i];
      out.dark.quad(at(d, p[0], p[1] - 0.15), at(d, q[0], q[1] - 0.15), at(d, q[0], q[1] + 0.03), at(d, p[0], p[1] + 0.03), 1, 0, 1, tone(TRIM));
    });
  };

  if (shop) {
    const tiles = hex(shop.roofColor), grey = tone(GREY), white = hex(shop.wall);
    roof(-0.3, LENGTH, 0, WIDTH, tiles);
    gable(0, 0, WIDTH, grey);
    board(-0.3, 0, WIDTH);
    // The tower: white to the street, grey to the sides, a hipped roof with its own gutter
    const { a, b, deep, eave, tip } = TOWER, o = 0.38, f = -0.02;
    plain(at(a, f, WALL - 0.3), at(b, f, WALL - 0.3), at(b, f, eave), at(a, f, eave), b - a, white);
    for (const d of [a, b]) plain(at(d, deep, WALL - 0.3), at(d, f, WALL - 0.3), at(d, f, eave), at(d, deep, eave), deep, grey);
    plain(at(b, deep, WALL), at(a, deep, WALL), at(a, deep, eave), at(b, deep, eave), b - a, white);
    const c: Pt[] = [[a - o, f - o], [b + o, f - o], [b + o, deep + o], [a - o, deep + o]], mid = at((a + b) / 2, deep / 2, tip);
    c.forEach((p, i) => {
      const q = c[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), [v, w] = [at(p[0], p[1], eave - 0.12), at(q[0], q[1], eave - 0.12)];
      out.roof.tri(v, w, mid, [0, 0, l / 2, 0, l / 4, 1.9], tiles);
      out.dark.box((v[0] + w[0]) / 2, (v[2] + w[2]) / 2, (w[0] - v[0]) / l, (w[2] - v[2]) / l, l / 2, 0.06, eave - 0.22, eave - 0.1, tone(STEEL));
    });
    // Boards under its eaves
    out.dark.quad(at(...c[0], eave - 0.13), at(...c[1], eave - 0.13), at(...c[2], eave - 0.13), at(...c[3], eave - 0.13), 1, 0, 1, tone(0xc9c6bf));
    // Roof windows on the south slope, a flue on the ridge
    const fall = (RIDGE[1] - 3.62) / (RIDGE[0] + 0.35), y = (t: number) => 3.62 + (t + 0.35) * fall;
    for (const d of [3.1, 6.2]) for (const [w, lift, col] of [[0.42, 0.05, STEEL], [0.34, 0.07, GLASS]] as const) {
      const [t0, t1] = [2.75 - w * 1.4, 2.75 + w * 1.4];
      out.dark.quad(at(d - w, t0, y(t0) + lift), at(d + w, t0, y(t0) + lift), at(d + w, t1, y(t1) + lift), at(d - w, t1, y(t1) + lift), 1, 0, 1, tone(col));
    }
    const flue = at(4.6, RIDGE[0] + 0.3, 0);
    out.dark.box(flue[0], flue[2], ALONG[0], ALONG[1], 0.13, 0.13, 7.3, 8.35, tone(0x3a3c40));
  }
  if (east) {
    const wall = hex(east.wall);
    roof(LENGTH, 21.4, -0.5, 10.9, hex(east.roofColor));
    gable(21.1, -0.5, 10.9, wall);
    board(21.4, -0.5, 10.9);
    // Where the wider eastern part looks out beside the shop
    gable(LENGTH, -0.5, 10.9, wall);
  }
  if (pink) {
    const [q, p] = [pink.pts[0], pink.pts[5]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n: Pt = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], y0 = pink.h - 0.85;
    const s = n[0] > 0 ? -0.05 : 0.05, v = (r: Pt, y: number) => [r[0] + n[0] * s, y, r[1] + n[1] * s];
    plain(v(p, y0), v(q, y0), v(q, pink.h), v(p, pink.h), l, tone(GREY));
  }
}

/** What hangs on the two walls and stands in front of them. */
export function buildFuco(out: Kit, signs: THREE.Group, addWall: AddWall, platforms: Platform[]): void {
  const O = CORNER;
  // Seen from outside: on Športová x runs to the corner, on Skuteckého away from it
  const west = out.at(O[0], O[1], Math.atan2(-ALONG[0], -ALONG[1])), south = out.at(O[0], O[1], Math.atan2(-UP[0], -UP[1]));
  const block = (g: Place, x0: number, x1: number, z: number, h: number, thick = 0.1) => { const [p, q] = [g.p(x0, 0, z), g.p(x1, 0, z)]; addWall(p[0], p[2], q[0], q[2], thick, h); };

  // Glass front: grey head and foot, the open door leaf is drawn with the wall
  const { door, panes, top } = FRONT, l = -(panes.at + panes.w / 2), r = -(door.at - door.w / 2);
  west.box(r - l + 0.5, 0.05, 0.16, (l + r) / 2, top + 0.02, 0.06, STEEL).box(r - l, 0.07, 0.07, (l + r) / 2, top - 0.2, 0.02, FRAME).box(r - l, 0.1, 0.12, (l + r) / 2, FLOOR - 0.06, 0.04, FRAME);
  // Three steps of steel grating
  const sx = -door.at;
  for (let i = 0; i < 3; i++) west.box(1.35, 0.05, 0.32, sx, FLOOR - 0.06 - i * 0.18, 0.2 + i * 0.3, FRAME);
  for (const e of [-0.66, 0.66]) west.bar([sx + e, FLOOR - 0.06, 0.1], [sx + e, 0.06, 0.92], 0.03, STEEL, 4);
  const yaw = Math.atan2(-ALONG[0], -ALONG[1]), put = (x: number, z: number) => { const p = west.p(x, 0, z); return { x: p[0], z: p[2] }; };
  platforms.push({ ...put(sx, 0.5), yaw, hw: 0.68, hd: 0.5, y0: 0.18, y1: FLOOR, steps: 3 }, { ...put(sx, -0.2), yaw, hw: 0.62, hd: 0.24, y0: FLOOR, y1: FLOOR });

  // Second door, shut: white, dark board above, poster with scissors; landing with a step and a railing
  const dx = -6.25;
  west.box(1.16, 2.62, 0.06, dx, 0.3, 0, WHITE).box(1.0, 0.4, 0.03, dx, 2.44, 0.035, DARK).box(1.0, 2.06, 0.03, dx, 0.33, 0.035, 0xe9e9e6).box(0.13, 0.03, 0.06, dx - 0.4, 1.35, 0.07, STEEL);
  west.box(1.7, 0.3, 1.1, dx - 0.1, 0, 0.55, CONCRETE).box(1.7, 0.15, 0.35, dx - 0.1, 0, 1.27, CONCRETE);
  platforms.push({ ...put(dx - 0.1, 0.55), yaw, hw: 0.85, hd: 0.55, y0: 0.3, y1: 0.3 }, { ...put(dx - 0.1, 1.27), yaw, hw: 0.85, hd: 0.18, y0: 0.15, y1: 0.15 });
  west.bar([dx - 0.9, 0.3, 0.1], [dx - 0.9, 1.25, 0.1], 0.025, WHITE).bar([dx - 0.9, 1.25, 0.1], [dx - 0.9, 0.95, 1.3], 0.025, WHITE).bar([dx - 0.9, 0.95, 1.3], [dx - 0.9, 0.1, 1.3], 0.025, WHITE);
  block(west, dx - 0.9, dx - 0.88, 0.7, 1.2, 1.2);
  // Lamp above it, letter box and small window towards the neighbour
  west.box(0.05, 0.05, 0.2, dx, 3.1, 0.1, DARK).cyl(0.05, 0.1, 0.16, dx, 2.98, 0.2, DARK, 8);
  west.box(0.8, 0.5, 0.03, -8.1, 1.8, 0, WHITE).box(0.68, 0.38, 0.03, -8.1, 1.86, 0.015, GLASS).box(0.9, 0.04, 0.12, -8.1, 1.77, 0.05, 0xd9d5c8).box(0.2, 0.36, 0.1, -8.85, 1.3, 0.05, STEEL);

  // Bicycle rack, two chairs and a round table
  for (let i = 0; i < 4; i++) for (const e of [-0.09, 0.09]) west.bar([-5.1 + i * 0.36 + e, 0.05, 0.25], [-5.1 + i * 0.36 + e, 0.42, 0.45], 0.012, STEEL, 4);
  west.box(1.4, 0.03, 0.03, -4.56, 0.03, 0.25, STEEL).box(1.4, 0.03, 0.03, -4.56, 0.42, 0.45, STEEL).box(1.4, 0.03, 0.03, -4.56, 0.03, 0.7, STEEL);
  west.cyl(0.3, 0.3, 0.03, -3.1, 0.7, 0.75, 0x6d7176, 18).cyl(0.03, 0.03, 0.7, -3.1, 0, 0.75, 0x6d7176);
  for (let i = 0; i < 4; i++) west.bar([-3.1, 0.2, 0.75], [-3.1 + Math.cos(i * 1.57 + 0.78) * 0.28, 0.02, 0.75 + Math.sin(i * 1.57 + 0.78) * 0.28], 0.015, 0x6d7176, 4);
  for (const [x, s] of [[-3.75, 1], [-2.5, -1]] as const) {
    west.box(0.46, 0.04, 0.46, x, 0.42, 0.75, 0x8f9498).box(0.04, 0.42, 0.48, x - s * 0.24, 0.46, 0.75, 0x8f9498);
    for (const e of [-0.22, 0.22]) west.bar([x - s * 0.22, 0.66, 0.75 + e], [x + s * 0.22, 0.64, 0.75 + e], 0.016, STEEL, 4).bar([x + s * 0.22, 0.64, 0.75 + e], [x + s * 0.2, 0, 0.75 + e], 0.016, STEEL, 4).bar([x - s * 0.2, 0.44, 0.75 + e], [x - s * 0.24, 0, 0.75 + e], 0.016, STEEL, 4);
  }
  block(west, -3.95, -2.55, 0.75, 0.8, 0.35);

  // Striped pole at the corner
  const px = -0.72, pz = 0.26;
  west.box(0.05, 0.05, 0.26, px, 3.25, 0.13, STEEL).box(0.05, 0.05, 0.26, px, 3.85, 0.13, STEEL);
  west.cyl(0.13, 0.13, 0.07, px, 3.12, pz, 0xc9ced2, 14).cyl(0.13, 0.13, 0.07, px, 3.95, pz, 0xc9ced2, 14).cyl(0.09, 0.03, 0.1, px, 4.02, pz, 0xc9ced2, 14);
  signs.add(stripes(west.p(px, 3.57, pz)));

  // Letters on the gable and stickers on the glass, drawn anew after the pictures
  const picture = (w: number, h: number, x: number, y: number, z: number, draw: (t: CanvasRenderingContext2D, W: number, H: number) => void, clear = true) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round((512 * h) / w);
    draw(c.getContext('2d')!, c.width, c.height);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, alphaTest: clear ? 0.4 : 0 }));
    const p = west.p(x, y + h / 2, z);
    m.position.set(p[0], p[1], p[2]);
    m.rotation.y = yaw;
    m.userData.level = 1;
    signs.add(m);
  };
  for (const [z, ink] of [[0.03, '#6f6d6a'], [0.05, '#474b52'], [0.07, '#353a42'], [0.09, '#2b3038']] as const) picture(1.75, 0.8, -2.55, 3.84, z, (t, W, H) => logo(t, 0, 0, W, H, ink));
  for (const [z, ink] of [[0.02, '#8d8a80'], [0.05, '#f7f6f0']] as const) picture(1.75, 0.2, -2.55 + (z < 0.03 ? 0.02 : 0), 3.55 - (z < 0.03 ? 0.02 : 0), z, (t, W, H) => write(t, 'BARBER STUDIO', W / 2, H / 2, H * 0.92, W * 0.98, ink));
  picture(0.95, 0.36, dx, 2.46, 0.06, (t, W, H) => { fill(t, W, H, '#26282c'); logo(t, W * 0.26, H * 0.14, W * 0.48, H * 0.56, '#f1f1ee'); write(t, 'BARBER STUDIO', W / 2, H * 0.84, H * 0.13, W * 0.5, '#c9c9c6'); }, false);
  picture(0.8, 1.45, dx + 0.02, 0.72, 0.06, poster, false);
  const mid = panes.w / 2, z = -0.05;
  picture(0.6, 0.42, -(panes.at + mid / 2), 1.95, z, (t, W, H) => ['PÁNSKY', 'A JUNIOR', 'STRIH'].forEach((s, i) => write(t, s, W / 2, H * (0.2 + i * 0.3), H * (i === 1 ? 0.2 : 0.28), W * 0.96, '#f4f4f1')));
  picture(0.6, 0.3, -(panes.at - mid / 2), 2, z, (t, W, H) => ['ÚPRAVA', 'BRADY'].forEach((s, i) => write(t, s, W / 2, H * (0.28 + i * 0.44), H * 0.4, W * 0.96, '#f4f4f1')));
  picture(0.36, 0.36, -(panes.at - mid / 2), 1.5, z, code, false);
  picture(0.6, 0.16, -(panes.at - mid / 2), 1.3, z, (t, W, H) => write(t, 'OBJEDNAJTE SA', W / 2, H / 2, H * 0.6, W * 0.98, '#f4f4f1'));

  // Skuteckého: a grey band under the eave, grey fields between the tall windows
  south.box(0.1, 3.5, 0.1, 0.02, 0.05, 0.08, STEEL).box(12.9, 0.42, 0.02, 6.55, 3.38, 0.01, FIELD);
  WINDOWS.slice(1).forEach((x, i) => { const from = WINDOWS[i] + 0.56, to = x - 0.56; south.box(to - from, 1.9, 0.02, (from + to) / 2, 1.25, 0.01, FIELD); });
  for (const x of WINDOWS) south.box(0.86, 0.07, 0.05, x, 2.5, -0.06, WHITE);
  const cooler = (x: number, y: number, z: number) => south.box(0.85, 0.58, 0.3, x, y, z, 0xeceae4).box(0.44, 0.44, 0.02, x - 0.12, y + 0.07, z + 0.155, 0xb9bdc1).box(0.06, 0.06, 0.3, x - 0.3, y - 0.06, z, STEEL).box(0.06, 0.06, 0.3, x + 0.3, y - 0.06, z, STEEL);
  cooler(5.35, 3.2, 0.22);
  cooler(6.75, 4.75, -0.55);
  // Window of the upper floor
  south.box(1.0, 1.2, 0.03, 9.1, 4.55, 0.025, WHITE).box(0.4, 1.04, 0.03, 8.87, 4.63, 0.035, GLASS).box(0.4, 1.04, 0.03, 9.33, 4.63, 0.035, GLASS).box(1.1, 0.05, 0.14, 9.1, 4.51, 0.08, STEEL);

  // Loudspeaker on the pole at the crossing
  const horn = out.at(160.2, -37.1, 2.6);
  horn.bar([0, 6.2, 0.1], [0, 6.2, 0.42], 0.06, 0xe4e2da, 8);
  const rim = (i: number, r: number, z: number) => horn.p(Math.cos((i * Math.PI) / 6) * r, 6.2 + Math.sin((i * Math.PI) / 6) * r, z);
  for (let i = 0; i < 12; i++) out.quad(rim(i, 0.06, 0.4), rim(i + 1, 0.06, 0.4), rim(i + 1, 0.24, 0.78), rim(i, 0.24, 0.78), 0xe9e7df);
}

/** White, red and blue band round a cylinder. */
function stripes(p: number[]): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const t = c.getContext('2d')!;
  fill(t, 128, 192, '#f6f5f0');
  t.lineWidth = 22;
  for (let i = -3; i < 6; i++) {
    t.strokeStyle = i % 2 ? '#c8322a' : '#2f62b4';
    t.beginPath();
    t.moveTo(-20, i * 48 + 74);
    t.lineTo(148, i * 48 - 52);
    t.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.78, 16, 1, true), new THREE.MeshLambertMaterial({ map }));
  m.position.set(p[0], p[1], p[2]);
  m.userData.level = 1;
  return m;
}

function fill(t: CanvasRenderingContext2D, W: number, H: number, col: string): void {
  t.fillStyle = col;
  t.fillRect(0, 0, W, H);
}

function write(t: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, max: number, ink: string): void {
  t.fillStyle = ink;
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  t.font = `900 ${Math.round(size)}px Arial, sans-serif`;
  t.fillText(s, x, y, max);
}

/** The four angular letters with cut corners, C and O run together and carry the háček between them. */
function logo(t: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ink: string): void {
  const px = (u: number) => x + u * w, py = (v: number) => y + v * h;
  t.strokeStyle = ink;
  t.lineWidth = h * 0.15;
  t.lineJoin = 'round';
  t.lineCap = 'butt';
  const line = (...p: Pt[]) => { t.beginPath(); p.forEach(([u, v], i) => (i ? t.lineTo(px(u), py(v)) : t.moveTo(px(u), py(v)))); t.stroke(); };
  line([0.035, 1], [0.035, 0.42], [0.08, 0.3], [0.25, 0.3]);
  line([0.035, 0.64], [0.2, 0.64]);
  line([0.29, 0.22], [0.29, 0.82], [0.325, 0.92], [0.44, 0.92], [0.475, 0.82], [0.475, 0.22]);
  line([0.69, 0.3], [0.58, 0.3], [0.545, 0.42], [0.545, 0.82], [0.58, 0.92], [0.92, 0.92], [0.965, 0.82], [0.965, 0.42], [0.92, 0.3], [0.82, 0.3], [0.78, 0.42], [0.78, 0.92]);
  t.lineWidth = h * 0.09;
  line([0.58, 0.02], [0.63, 0.13], [0.68, 0.02]);
}

/** Dark poster on the second door: open scissors over the outline of the letters. */
function poster(t: CanvasRenderingContext2D, W: number, H: number): void {
  fill(t, W, H, '#2a2a33');
  logo(t, W * 0.14, H * 0.16, W * 0.72, H * 0.2, '#3a3a45');
  t.strokeStyle = '#e8e6e2';
  t.lineCap = 'round';
  t.lineWidth = W * 0.035;
  for (const [x0, y0, x1, y1] of [[0.3, 0.62, 0.9, 0.14], [0.52, 0.66, 0.72, 0.08]]) { t.beginPath(); t.moveTo(W * x0, H * y0); t.lineTo(W * x1, H * y1); t.stroke(); }
  t.lineWidth = W * 0.03;
  for (const [x, y] of [[0.24, 0.65], [0.5, 0.71]]) { t.beginPath(); t.arc(W * x, H * y, W * 0.09, 0, 7); t.stroke(); }
  write(t, 'VSTUP VEDĽA', W / 2, H * 0.87, H * 0.045, W * 0.8, '#e8e6e2');
}

/** Pattern like a square code; it leads nowhere. */
function code(t: CanvasRenderingContext2D, W: number, H: number): void {
  fill(t, W, H, '#f7f7f4');
  t.fillStyle = '#1d1e21';
  const n = 21, s = W / (n + 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const eye = [[0, 0], [n - 7, 0], [0, n - 7]].find(([a, b]) => i >= a && i < a + 7 && k >= b && k < b + 7);
    const on = eye ? [0, 3].includes(Math.min(i - eye[0], 6 - i + eye[0], k - eye[1], 6 - k + eye[1])) || (Math.abs(i - eye[0] - 3) < 2 && Math.abs(k - eye[1] - 3) < 2) : (i * 7 + k * 13 + i * k * 3) % 5 < 2;
    if (on) t.fillRect((i + 2) * s, (k + 2) * s, s + 0.5, s + 0.5);
  }
}
