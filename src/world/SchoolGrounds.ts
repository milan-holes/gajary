import * as THREE from 'three';
import type { AddWall } from './Fences';
import type { Kit, Place } from './Kit';
import { buildGoal } from './Stadium';

type Pt = [number, number];

/**
 * Running track behind the gym, measured on the aerial photo of 2020-08-22: middle, long axis (+Z of its frame, towards the south), half the length of the
 * straights and the radius of the middle lane. Three lanes of one metre; along the inner edge that is 121 m, and the municipality writes 120 m.
 */
export const TRACK = { x: 276.8, z: 38, yaw: -0.4115, half: 7.95, r: 15.8, lanes: 3 };
/** Start and finish: the line across all lanes on the photo. One runs southwards from there. */
export const START = -7.05;
/** Sand pit and the worn run-up before it, in the frame of the track. Where the board lies is a guess. */
export const JUMP = { x: -18.75, half: 1.7, board: -13.2, from: 14, z0: -21.75, z1: -15.2 };
/** Small football pitch inside the oval. The photo shows worn grass there; lines, goals and size are a guess. */
export const SMALL_PITCH = { x: TRACK.x, z: TRACK.z, yaw: TRACK.yaw, halfLength: 16.5, halfWidth: 9.5, goalWidth: 3, goalHeight: 2, lost: { along: 32, across: 26 } };

/** World point in the frame of the track. */
export function onTrack(x: number, z: number): { u: number; v: number } {
  const s = Math.sin(TRACK.yaw), c = Math.cos(TRACK.yaw), dx = x - TRACK.x, dz = z - TRACK.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

export function fromTrack(u: number, v: number): { x: number; z: number } {
  const s = Math.sin(TRACK.yaw), c = Math.cos(TRACK.yaw);
  return { x: TRACK.x + u * c + v * s, z: TRACK.z - u * s + v * c };
}

const BEND = Math.PI * TRACK.r;
export const LAP_LENGTH = 4 * TRACK.half + 2 * BEND;

/** Metres run since the start line, along the middle lane, and how far beside that lane. */
export function lapAt(x: number, z: number): { s: number; off: number } {
  const { u, v } = onTrack(x, z), { half: h, r } = TRACK;
  let s: number, off: number;
  if (v > h) [s, off] = [2 * h + Math.atan2(v - h, -u) * r, Math.hypot(u, v - h) - r];
  else if (v < -h) [s, off] = [4 * h + BEND + Math.atan2(-h - v, u) * r, Math.hypot(u, v + h) - r];
  else if (u < 0) [s, off] = [v + h, -u - r];
  else [s, off] = [2 * h + BEND + h - v, u - r];
  return { s: (s - (START + h) + LAP_LENGTH) % LAP_LENGTH, off };
}

/** The other way round: the place after so many metres, `off` metres outside the middle lane, and the way one runs there. */
export function placeAt(s: number, off = 0): { x: number; z: number; yaw: number } {
  const { half: h, r } = TRACK, R = r + off;
  let l = (((s + START + h) % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH, u: number, v: number, a: number;
  if (l < 2 * h) [u, v, a] = [-R, l - h, 0];
  else if ((l -= 2 * h) < BEND) [u, v, a] = [-Math.cos(l / r) * R, h + Math.sin(l / r) * R, l / r];
  else if ((l -= BEND) < 2 * h) [u, v, a] = [R, h - l, Math.PI];
  else [u, v, a] = [Math.cos((l -= 2 * h) / r) * R, -h - Math.sin(l / r) * R, Math.PI + l / r];
  return { ...fromTrack(u, v), yaw: a + TRACK.yaw };
}

/** Worn grass with thin lines, 24 pixels to the metre. */
function pitchTexture(): THREE.CanvasTexture {
  const k = 24, w = (SMALL_PITCH.halfWidth + 0.6) * 2, l = (SMALL_PITCH.halfLength + 0.6) * 2, c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(l * k);
  const g = c.getContext('2d')!, [W, H] = [c.width, c.height];
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#66773f';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() < 0.55 ? 'rgba(48,66,26,0.2)' : 'rgba(168,150,104,0.2)';
    g.fillRect(rnd() * W, rnd() * H, 3, 6);
  }
  for (const [x, y, r] of [[W / 2, 26, 74], [W / 2, H - 26, 74], [W / 2, H / 2, 90]]) {
    const m = g.createRadialGradient(x, y, 6, x, y, r);
    m.addColorStop(0, 'rgba(160,140,98,0.75)');
    m.addColorStop(1, 'rgba(160,140,98,0)');
    g.fillStyle = m;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = 'rgba(244,244,236,0.85)';
  g.lineWidth = 2.2;
  const e = 0.6 * k;
  g.strokeRect(e, e, W - 2 * e, H - 2 * e);
  g.beginPath();
  g.moveTo(e, H / 2);
  g.lineTo(W - e, H / 2);
  g.moveTo(W / 2 + 3 * k, H / 2);
  g.arc(W / 2, H / 2, 3 * k, 0, 7);
  for (const s of [0, 1]) {
    const y = s ? H - e : e;
    g.moveTo(W / 2 + 5 * k, y);
    g.arc(W / 2, y, 5 * k, s ? Math.PI * 2 : 0, Math.PI, s === 1);
  }
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Frame of the school buildings (School.ts): X along the wings, Z from the street into the grounds. */
const SCHOOL = { x: 159.04, z: -12.48, yaw: -0.28563 };
const WOOD = 0xb08a5a, DARK = 0x6b4a2c, STEEL = 0x8b9499;

/**
 * Everything on the school grounds besides the houses. Track, pit, run-up, garden, hedge and paths are where the aerial photo of 2020 has them. That there are an
 * outdoor classroom in the back, bicycle shelters with planted roofs by both wings, and things to climb and learn on is from the municipality's pages; their
 * places and shapes are guesses.
 */
export function buildSchoolGrounds(kit: Kit, small: Kit, addWall: AddWall, group: THREE.Group): void {
  oval(kit.at(TRACK.x, TRACK.z, TRACK.yaw), small.at(TRACK.x, TRACK.z, TRACK.yaw), kit, addWall, group);
  const g = kit.at(SCHOOL.x, SCHOOL.z, SCHOOL.yaw), s = small.at(SCHOOL.x, SCHOOL.z, SCHOOL.yaw);
  const stop = (a: Pt, b: Pt, thick: number, h: number) => { const [p, q] = [g.p(a[0], 0, a[1]), g.p(b[0], 0, b[1])]; addWall(p[0], p[2], q[0], q[2], thick, h); };
  yard(g, s, stop);
  shelter(g, s, stop, 54.6, -6.6, true);
  shelter(g, s, stop, 54.4, 51.2, false);
  outdoorClassroom(g, s, stop, 57, 64);
  garden(g, s, stop);
}

type Stop = (a: Pt, b: Pt, thick: number, h: number) => void;

function oval(g: Place, s: Place, kit: Kit, addWall: AddWall, group: THREE.Group): void {
  const { half: h, r } = TRACK, n = 30;
  /** Closed band between two radii, `n` pieces to each bend. */
  const band = (p: Place, r0: number, r1: number, y: number, col: number) => {
    const at = (R: number, i: number): Pt => { const south = i <= n, a = ((south ? i : i - n - 1) / n) * Math.PI; return south ? [-Math.cos(a) * R, h + Math.sin(a) * R] : [Math.cos(a) * R, -h - Math.sin(a) * R]; };
    const N = 2 * n + 2;
    for (let i = 0; i < N; i++) p.flat([at(r0, i), at(r1, i), at(r1, (i + 1) % N), at(r0, (i + 1) % N)], y, col);
  };
  const white = 0xe9efdf, TURF = 0x4a6e36, top = 0.085;
  band(g, r - 1.5, r + 1.5, 0.075, TURF);
  for (const e of [-0.5, 0.5]) band(s, r + e - 0.05, r + e + 0.05, top, white);
  const line = (a: Pt, b: Pt) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * 0.05, nz = ((b[0] - a[0]) / l) * 0.05;
    s.flat([[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]], top, white);
  };
  // Outer edge of the straight, the line across, and the staggered marks for the lanes on the photo
  line([-r - 1.5, START], [-r - 1.5, 7.6]);
  line([-r - 1.6, START], [-r + 1.7, START]);
  for (const [k, v] of [[1, 0.2], [0, 3.4], [-1, 6.6]]) line([r + k - 0.45, v], [r + k + 0.45, v]);
  for (let i = 0; i < 3; i++) s.box(0.06, 0.012, 0.5, -r - 1 + i, top, START + 0.9, white);

  // Pit with a wooden edge, worn run-up, board
  const J = JUMP, len = J.z1 - J.z0, m = (J.z0 + J.z1) / 2;
  g.flat([[J.x - J.half, J.z0], [J.x + J.half, J.z0], [J.x + J.half, J.z1], [J.x - J.half, J.z1]], 0.09, 0xe6d3a0);
  for (const e of [-1, 1]) g.box(0.1, 0.12, len, J.x + e * J.half, 0, m, WOOD).box(J.half * 2 + 0.1, 0.12, 0.1, J.x, 0, m + (e * len) / 2, WOOD);
  g.flat([[J.x - 0.6, J.z1], [J.x + 0.6, J.z1], [J.x + 0.6, J.from], [J.x - 0.6, J.from]], 0.065, 0x9c8f64);
  s.box(1.2, 0.02, 0.2, J.x, 0.075, J.board, 0xf4f3ee).box(1.2, 0.02, 0.1, J.x, 0.075, J.board - 0.15, 0xd8432a);
  s.bar([J.x + J.half + 0.5, 0.05, J.z1 - 0.4], [J.x + J.half + 0.9, 1.2, J.z1 - 0.8], 0.02, WOOD).box(0.6, 0.05, 0.08, J.x + J.half + 0.5, 0.04, J.z1 - 0.4, STEEL);

  // Pitch
  const P = SMALL_PITCH, geo = new THREE.PlaneGeometry((P.halfWidth + 0.6) * 2, (P.halfLength + 0.6) * 2).rotateX(-Math.PI / 2), mat = new THREE.MeshLambertMaterial({ map: pitchTexture() });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(P.x, 0.07, P.z);
  mesh.rotation.y = P.yaw;
  mesh.receiveShadow = true;
  group.add(mesh);
  for (const e of [1, -1]) {
    const p = g.p(0, 0, e * P.halfLength);
    buildGoal(group, kit, addWall, p[0], p[2], P.yaw + (e > 0 ? Math.PI : 0), P.goalWidth, P.goalHeight, 0.9);
  }
  // Two rows of benches at the north bend: a guess
  for (const [i, z] of [-26.2, -27].entries()) {
    const y = 0.42 + i * 0.36;
    g.box(6, 0.06, 0.34, -7, y, z, i ? 0x9c3b3b : 0x2f5d9a);
    for (const x of [-9.7, -7, -4.3]) g.box(0.08, y, 0.3, x, 0, z, STEEL);
  }
  const [a, b] = [g.p(-10, 0, -26.6), g.p(-4, 0, -26.6)];
  addWall(a[0], a[2], b[0], b[2], 1.2, 0.8);
  // Board with the rules of the ground, and the landing of the back door of the gym
  s.bar([-20.6, 0, -9], [-20.6, 1.9, -9], 0.03, STEEL).bar([-20.6, 0, -7.9], [-20.6, 1.9, -7.9], 0.03, STEEL).box(0.04, 0.8, 1.1, -20.6, 1.1, -8.45, 0xf4f3ee).box(0.05, 0.14, 1.1, -20.6, 1.78, -8.45, 0x0f766e);
  g.box(3, 0.14, 1.4, -21.3, 0, 0.9, 0xc6c2b8);
}

/** Yard between the wings: hedge along the south wing, paving with games, things to climb on, benches and boards. */
function yard(g: Place, s: Place, stop: Stop): void {
  const HEDGE = 0x3f6b35;
  for (const [a, b] of [[12, 24.3], [27.9, 35]]) {
    g.box(b - a, 1, 0.8, (a + b) / 2, 0, 37.4, HEDGE);
    stop([a, 37.4], [b, 37.4], 0.8, 1);
  }
  const paved = (x0: number, z0: number, x1: number, z1: number) => g.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.1, 0xb9b4a8);
  // From the door of the south wing across the yard, and to the covered walk
  paved(25.2, 26, 27, 40);
  paved(22, 20.2, 32, 26);
  paved(32, 22.4, 47.5, 24);
  // Hopscotch, and a snake with numbers
  const col = [0xe8a02c, 0x3f7fc1, 0xd94f4f, 0x5aa65a];
  for (let i = 0; i < 7; i++) for (const e of i % 3 === 2 ? [-0.26, 0.26] : [0]) s.box(0.48, 0.012, 0.48, 23.4 + e, 0.103, 20.8 + i * 0.52, col[i % 4]);
  for (let i = 0; i < 16; i++) s.cyl(0.24, 0.24, 0.012, 26.2 + i * 0.32, 0.103, 22.6 + Math.sin(i * 0.8) * 0.9, col[i % 4], 10);
  // Three boards for learning: clock, letters, abacus
  for (const [i, x] of [15.6, 17.6, 19.6].entries()) {
    for (const e of [-0.7, 0.7]) s.box(0.09, 1.7, 0.09, x + e, 0, 20, WOOD);
    s.box(1.3, 0.95, 0.05, x, 0.65, 20, [0xf4f3ee, 0x1f4a38, 0xf2e2b0][i]);
    if (i === 0) s.cyl(0.02, 0.02, 0.05, x, 1.12, 20.04, 0x1b1d20).box(0.03, 0.3, 0.02, x, 1.12, 20.04, 0xd8232a).box(0.22, 0.03, 0.02, x + 0.11, 1.12, 20.04, 0x1b1d20);
    else for (let k = 0; k < 12; k++) s.box(0.09, 0.09, 0.05, x - 0.42 + (k % 4) * 0.28, 0.82 + Math.floor(k / 4) * 0.24, 20.03, i === 1 ? 0xe9ede8 : col[k % 4]);
    stop([x - 0.7, 20], [x + 0.7, 20], 0.14, 1.7);
  }
  // Exercise: three bars of different height, a beam, a climbing arch
  for (const [i, h] of [1.3, 1.7, 2.1].entries()) {
    const x = 5.4 + i * 1.5;
    for (const e of [0, 1.5]) g.cyl(0.05, 0.05, Math.max(h, i < 2 && e ? h + 0.4 : h), x + e, 0, 24, STEEL, 7);
    s.bar([x, h, 24], [x + 1.5, h, 24], 0.022, 0xc9ced2, 6);
  }
  for (const x of [5.4, 6.9, 8.4, 9.9]) stop([x - 0.05, 24], [x + 0.05, 24], 0.1, 2);
  g.box(4, 0.12, 0.14, 13.5, 0.28, 27.6, WOOD).box(0.12, 0.3, 0.3, 11.8, 0, 27.6, DARK).box(0.12, 0.3, 0.3, 15.2, 0, 27.6, DARK);
  stop([11.5, 27.6], [15.5, 27.6], 0.16, 0.4);
  for (const z of [22.6, 23.7]) for (let i = 0; i < 8; i++) {
    const p = (k: number) => [13 - Math.cos((k / 8) * Math.PI) * 1.5, Math.sin((k / 8) * Math.PI) * 1.6, z];
    g.bar(p(i), p(i + 1), 0.03, 0xd8432a);
  }
  for (let i = 1; i < 12; i++) s.bar([13 - Math.cos((i / 12) * Math.PI) * 1.5, Math.sin((i / 12) * Math.PI) * 1.6, 22.6], [13 - Math.cos((i / 12) * Math.PI) * 1.5, Math.sin((i / 12) * Math.PI) * 1.6, 23.7], 0.02, 0xf2c229, 4);
  stop([11.5, 23.15], [14.5, 23.15], 1.1, 1.6);
  for (const [x, z] of [[34.5, 21.4], [38.5, 21.4], [36, 25.2]]) {
    g.box(1.8, 0.06, 0.4, x, 0.42, z, WOOD);
    for (const e of [-0.7, 0.7]) g.box(0.1, 0.42, 0.34, x + e, 0, z, 0xa9a59b);
    stop([x - 0.9, z], [x + 0.9, z], 0.4, 0.45);
  }
  s.cyl(0.2, 0.17, 0.7, 33, 0, 20.9, 0x4e6b4a, 9);
}

/** Bicycle shelter with a planted roof; the long side lies along X or along Z. */
function shelter(g: Place, s: Place, stop: Stop, x: number, z: number, alongX: boolean): void {
  const L = 6, D = 2.1, at = (u: number, v: number): Pt => (alongX ? [x + u, z + v] : [x + v, z + u]);
  const box = (p: Place, w: number, h: number, d: number, u: number, y: number, v: number, col: number) => { const q = at(u, v); p.box(alongX ? w : d, h, alongX ? d : w, q[0], y, q[1], col); };
  for (const u of [-L / 2 + 0.1, 0, L / 2 - 0.1]) for (const v of [-D / 2 + 0.1, D / 2 - 0.1]) {
    box(g, 0.1, 2.2, 0.1, u, 0, v, 0x4d5358);
    stop(at(u - 0.05, v), at(u + 0.05, v), 0.1, 2.2);
  }
  box(g, L + 0.3, 0.2, D + 0.3, 0, 2.2, 0, 0x4d5358);
  box(g, L + 0.1, 0.06, D + 0.1, 0, 2.38, 0, 0x6f8f45);
  for (let i = 0; i < 16; i++) { const q = at(-L / 2 + 0.3 + (i % 8) * 0.76, i < 8 ? -0.5 : 0.5); s.plant(i % 3 ? 'grass' : i % 2 ? 'lavender' : 'yellow', q[0], 2.42, q[1], 0.55, 0.28, i, 1); }
  const c = [at(-L / 2, -D / 2), at(L / 2, -D / 2), at(L / 2, D / 2), at(-L / 2, D / 2)];
  g.flat(c, 0.1, 0xb3aea3);
  for (let i = 0; i < 6; i++) {
    const u = -2.4 + i * 0.95, p = (v: number, y: number) => { const q = at(u, v); return [q[0], y, q[1]]; };
    s.bar(p(-0.5, 0.1), p(-0.5, 0.75), 0.02, 0xc9ced2).bar(p(0.3, 0.1), p(0.3, 0.75), 0.02, 0xc9ced2).bar(p(-0.5, 0.75), p(0.3, 0.75), 0.02, 0xc9ced2);
    if (i % 3 === 1) continue;
    // A bicycle leans on the stand
    const col = [0xd8232a, 0, 0x2f62a8, 0x3c9a55, 0, 0xe8a02c][i], wheel = (v: number) => {
      for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, b = ((k + 1) / 10) * 6.283; s.bar([...p(v + Math.cos(a) * 0.3, 0.42 + Math.sin(a) * 0.3)].map((n, j) => (j === (alongX ? 0 : 2) ? n + 0.12 : n)), [...p(v + Math.cos(b) * 0.3, 0.42 + Math.sin(b) * 0.3)].map((n, j) => (j === (alongX ? 0 : 2) ? n + 0.12 : n)), 0.018, 0x24272b, 3); }
    };
    wheel(-0.55); wheel(0.45);
    const f = (v: number, y: number) => { const q = at(u + 0.12, v); return [q[0], y, q[1]]; };
    s.bar(f(-0.55, 0.42), f(-0.2, 0.85), 0.02, col).bar(f(-0.2, 0.85), f(0.32, 0.88), 0.02, col).bar(f(-0.1, 0.42), f(0.32, 0.88), 0.02, col).bar(f(-0.1, 0.42), f(-0.55, 0.42), 0.02, col).bar(f(0.45, 0.42), f(0.32, 1), 0.02, col);
    box(s, 0.1, 0.05, 0.24, u + 0.12, 0.92, -0.22, 0x24272b);
  }
}

/** Classroom in the open: posts and a roof, benches, a board. */
function outdoorClassroom(g: Place, s: Place, stop: Stop, x: number, z: number): void {
  const [W, D] = [7, 5.4];
  g.flat([[x - W / 2, z - D / 2], [x + W / 2, z - D / 2], [x + W / 2, z + D / 2], [x - W / 2, z + D / 2]], 0.1, 0xa8916a);
  for (const u of [-W / 2 + 0.2, 0, W / 2 - 0.2]) for (const v of [-D / 2 + 0.2, D / 2 - 0.2]) {
    g.box(0.16, 2.5, 0.16, x + u, 0, z + v, DARK);
    stop([x + u - 0.08, z + v], [x + u + 0.08, z + v], 0.16, 2.5);
  }
  const pitch = 0.36, slope = (D / 2 + 0.45) / Math.cos(pitch);
  for (const e of [-1, 1]) g.box(W + 0.7, 0.08, slope, x, 2.5 + Math.tan(pitch) * (D / 4) - 0.05, z + (e * (D / 2 + 0.45)) / 2, 0x7a4a34, e * pitch);
  g.box(W, 0.14, 0.14, x, 2.5 + Math.tan(pitch) * (D / 2) - 0.1, z, DARK);
  // Board at the west end, four rows of benches before it
  g.box(0.06, 1.15, 2.6, x - W / 2 + 0.35, 0.85, z, DARK).box(0.07, 1, 2.45, x - W / 2 + 0.37, 0.92, z, 0x1f4a38);
  s.box(0.08, 0.05, 1.2, x - W / 2 + 0.39, 1.6, z - 0.3, 0xe9ede8).box(0.08, 0.04, 0.8, x - W / 2 + 0.39, 1.35, z - 0.5, 0xe9ede8);
  stop([x - W / 2 + 0.35, z - 1.3], [x - W / 2 + 0.35, z + 1.3], 0.12, 2);
  for (let i = 0; i < 4; i++) for (const e of [-1, 1]) {
    const bx = x - 1 + i * 1.15, bz = z + e * 1.25;
    g.box(0.32, 0.07, 1.9, bx, 0.4, bz, WOOD).box(0.26, 0.4, 0.12, bx, 0, bz - 0.7, DARK).box(0.26, 0.4, 0.12, bx, 0, bz + 0.7, DARK);
    stop([bx, bz - 0.95], [bx, bz + 0.95], 0.32, 0.45);
  }
}

/** School garden south of the tennis court, where the photo shows rows of beds. */
function garden(g: Place, s: Place, stop: Stop): void {
  for (let i = 0; i < 6; i++) {
    const x = 85.5 + i * 2.3, z = 47;
    g.box(1.3, 0.3, 4.4, x, 0, z, WOOD).flat([[x - 0.58, z - 2.12], [x + 0.58, z - 2.12], [x + 0.58, z + 2.12], [x - 0.58, z + 2.12]], 0.31, 0x4c3a2a);
    stop([x, z - 2.2], [x, z + 2.2], 1.3, 0.35);
    for (let k = 0; k < 8; k++) s.plant((['shrub', 'grass', 'yellow', 'shrub', 'red', 'lavender'] as const)[i], x + (k % 2 ? 0.28 : -0.28), 0.31, z - 1.8 + Math.floor(k / 2) * 1.2, 0.5, i === 2 ? 0.7 : 0.4, k, 1);
  }
  g.box(1.6, 1.9, 1.3, 82.6, 0, 47.6, 0x8a6a45).box(1.9, 0.08, 1.7, 82.6, 1.92, 47.6, 0x7a4a34, 0.12);
  stop([81.8, 47.6], [83.4, 47.6], 1.3, 2);
  g.cyl(0.32, 0.32, 0.9, 82.4, 0, 45.6, 0x3f6f9a, 12);
}
