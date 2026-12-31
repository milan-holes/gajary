import * as THREE from 'three';
import type { AddWall } from './Fences';
import { Kit, type Place } from './Kit';
import type { Platform } from './Interiors';
import { buildMasts } from './Floodlights';
import { lettering } from './Lettering';

/** Ground of another place: pitch, and the team shelters `[x, z, width]` of the guests and of the home team, measured in the orthophoto. */
export interface GroundPlan { x: number; z: number; yaw: number; halfLength: number; halfWidth: number; shelters: [guests: [number, number, number], home: [number, number, number]] }

/** Pitch of ŠK Gajary, from the orthophoto: middle, direction of play and half sizes in metres. In the other places `useGround` puts theirs here. */
export const PITCH = { x: -109.14, z: -583.8, yaw: Math.atan2(82.89, 63.16), halfLength: 50.7, halfWidth: 31, goalWidth: 7.32, goalHeight: 2.44 };

/** The whole fenced ground: pitch, stand and court, with `margin` metres around. By the user's wish only footballers are to be met here. */
export function onGround(x: number, z: number, margin = 0): boolean {
  if (away) return Math.hypot(x - PITCH.x, z - PITCH.z) < 64 + margin;
  const s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw), dx = x - PITCH.x, dz = z - PITCH.z;
  const along = dx * s + dz * c, across = dx * c - dz * s;
  return (Math.abs(along) < 57 + margin && across > -48 - margin && across < 36 + margin) || (along > 0 && along < 89 + margin && across > -24 - margin && across < 16 + margin);
}

/** Shelters of the ground in use, if it is not that of Gajary. */
let away: GroundPlan['shelters'] | null = null;

/** Everything about football looks at `PITCH`; this moves it to the ground of the place the game is in, once, before anything is built. */
export function useGround({ shelters, ...pitch }: GroundPlan): void {
  Object.assign(PITCH, pitch);
  away = shelters;
}

/** Height at which the grass of the pitch is drawn. */
export const GRASS = 0.07;

/** Mown grass with thin worn lines, as it looks from the air. */
export function pitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 700;
  c.height = 1040;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? '#5b7f41' : '#547839';
    g.fillRect(0, i * 40, 700, 40);
  }
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(40,60,20,0.12)' : 'rgba(150,160,90,0.12)';
    g.fillRect(rnd() * 700, rnd() * 1040, 2, 5);
  }
  // Worn ground in the goal mouths
  for (const y of [20, 1020]) {
    const m = g.createRadialGradient(350, y, 4, 350, y, 60);
    m.addColorStop(0, 'rgba(150,130,90,0.7)');
    m.addColorStop(1, 'rgba(150,130,90,0)');
    g.fillStyle = m;
    g.fillRect(280, y - 60, 140, 120);
  }
  // 10 pixels to the metre
  g.strokeStyle = 'rgba(240,240,232,0.75)';
  g.lineWidth = 1.4;
  const [cx, cy, w, l] = [350, 520, 310, 507];
  g.strokeRect(cx - w, cy - l, w * 2, l * 2);
  g.beginPath();
  g.moveTo(cx - w, cy);
  g.lineTo(cx + w, cy);
  g.moveTo(cx + 91.5, cy);
  g.arc(cx, cy, 91.5, 0, 7);
  g.stroke();
  for (const s of [-1, 1]) {
    for (const [half, deep] of [[201.6, 165], [91.6, 55]]) g.strokeRect(cx - half, s < 0 ? cy - l : cy + l - deep, half * 2, deep);
    g.beginPath();
    g.arc(cx, cy + s * (l - 110), 91.5, s < 0 ? 0.64 : -Math.PI + 0.64, s < 0 ? Math.PI - 0.64 : -0.64);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Middle, direction and half sizes of the multi-purpose court, from the orthophoto. Its goals stand in recesses at the short ends. */
export const COURT = { x: -60.03, z: -539.9, yaw: Math.atan2(24.48, -31.7), halfWidth: 9.7, halfLength: 20, goalWidth: 3, goalHeight: 2, barrier: 1.05 };

/** Green court with a red field, white tennis lines and yellow lines for football and handball, as in the pictures of the football school. */
function courtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  // 40 pixels to the metre
  c.width = 776;
  c.height = 1600;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7d8f45';
  g.fillRect(0, 0, 776, 1600);
  g.fillStyle = '#a5523f';
  g.fillRect(169, 324, 438, 952);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(30,30,10,0.07)' : 'rgba(255,250,220,0.06)';
    g.fillRect(rnd() * 776, rnd() * 1600, 4, 4);
  }
  g.strokeStyle = '#eeece4';
  g.lineWidth = 3;
  g.strokeRect(169, 324, 438, 952);
  g.strokeRect(224, 324, 328, 952);
  g.strokeRect(224, 544, 328, 512);
  g.beginPath();
  g.moveTo(388, 544); g.lineTo(388, 1056); g.moveTo(169, 800); g.lineTo(607, 800);
  g.stroke();
  g.strokeStyle = 'rgba(226,190,60,0.85)';
  g.strokeRect(28, 28, 720, 1544);
  g.beginPath();
  g.moveTo(28, 800); g.lineTo(748, 800);
  g.moveTo(488, 800); g.arc(388, 800, 100, 0, 7);
  g.moveTo(628, 28); g.arc(388, 28, 240, 0, Math.PI);
  g.moveTo(148, 1572); g.arc(388, 1572, 240, Math.PI, 0);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function netMaterial(): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#f2f2ee';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
}

/** Goal with a net hanging behind it; faces +Z of its frame. */
export function buildGoal(group: THREE.Group, kit: Kit, addWall: AddWall, x: number, z: number, yaw: number, w: number, h: number, deep: number, net = netMaterial()): void {
  const g = kit.at(x, z, yaw);
  const r = w > 6 ? 0.06 : 0.045;
  for (const s of [-1, 1]) {
    g.bar([(s * w) / 2, 0, 0], [(s * w) / 2, h, 0], r, 0xf6f6f3, 7).bar([(s * w) / 2, h, 0], [(s * w) / 2, h, -deep * 0.45], 0.025, 0xd5d7d8).bar([(s * w) / 2, h, -deep * 0.45], [(s * w) / 2, 0, -deep], 0.025, 0xd5d7d8);
    const [a, b] = [g.p((s * w) / 2, 0, 0), g.p((s * w) / 2, 0, -deep)];
    addWall(a[0], a[2], b[0], b[2], 0.12, h);
  }
  g.bar([-w / 2, h, 0], [w / 2, h, 0], r, 0xf6f6f3, 7).bar([-w / 2, 0.03, -deep], [w / 2, 0.03, -deep], 0.025, 0xd5d7d8);
  const [a, b] = [g.p(-w / 2, 0, -deep), g.p(w / 2, 0, -deep)];
  addWall(a[0], a[2], b[0], b[2], 0.12, h);
  const pos: number[] = [], uv: number[] = [];
  const quad = (p: number[][], u: number, v: number) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...g.p(p[i][0], p[i][1], p[i][2]));
      uv.push(i === 1 || i === 2 ? u : 0, i > 1 ? v : 0);
    }
  };
  const H = w / 2, m = -deep * 0.45, k = 5;
  quad([[-H, 0, -deep], [H, 0, -deep], [H, h, m], [-H, h, m]], w * k, h * k);
  quad([[-H, h, m], [H, h, m], [H, h, 0], [-H, h, 0]], w * k, deep * 0.45 * k);
  for (const s of [-H, H]) quad([[s, 0, 0], [s, 0, -deep], [s, h, m], [s, h, 0]], deep * k, h * k);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, net);
  mesh.userData.level = 2;
  group.add(mesh);
}

/** Thin dark net that keeps balls in: wide meshes, hardly visible from afar. */
function ballNetMaterial(): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(38,58,48,0.55)';
  g.lineWidth = 1.6;
  for (let i = 0; i < 128; i += 12.8) {
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
}

/**
 * Football ground, court, stand and shed. Where things stand is measured in the orthophoto; how they look was observed in the pictures the
 * football school publishes from its camps in Gajary and in photographs of the club of 2019 (looked at, not shipped).
 */
export function buildStadium(kit: Kit, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[]): THREE.Group {
  const group = new THREE.Group();
  /** What stands under a roof: no snow lies on it and no rain darkens it. */
  const dry = new Kit();
  const flat = (tex: THREE.Texture, w: number, l: number, x: number, z: number, yaw: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshLambertMaterial({ map: tex }));
    m.rotation.set(-Math.PI / 2, 0, yaw, 'XYZ');
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
  };
  flat(pitchTexture(), 68.4, 104, PITCH.x, PITCH.z, PITCH.yaw, 0.07);
  const net = netMaterial();
  const goal: Goal = (...at) => buildGoal(group, kit, addWall, ...at, net);
  const dir = [Math.sin(PITCH.yaw), Math.cos(PITCH.yaw)];
  for (const s of [1, -1]) goal(PITCH.x + dir[0] * s * PITCH.halfLength, PITCH.z + dir[1] * s * PITCH.halfLength, PITCH.yaw + (s > 0 ? Math.PI : 0), PITCH.goalWidth, PITCH.goalHeight, 2);
  // Small training goals beside the pitch, standing where the photograph shows them
  goal(-164.3, -601.6, PITCH.yaw, 5, 2, 1.4);
  goal(-84.2, -537.8, PITCH.yaw + Math.PI, 5, 2, 1.4);

  // Team shelters along the south-west side
  const side = PITCH.yaw + Math.PI / 2;
  for (const [x, z, w, open] of SHELTERS) {
    const g = kit.at(x, z, side);
    for (const e of [-w / 2, w / 2]) g.box(0.06, 2, 0.06, e, 0, -0.7, 0x8d9296).box(0.06, 2.1, 0.06, e, 0, 0.7, 0x8d9296);
    if (!open) g.box(w + 0.2, 0.06, 1.8, 0, 2.05, 0, w > 8 ? 0x8fa6b5 : 0xeef0ef, 0.06).box(w, 1.6, 0.05, 0, 0.3, -0.72, 0xb9c6cc);
    g.box(w - 0.3, 0.06, 0.36, 0, 0.44, -0.4, 0x2f5d9a);
    for (let i = 0; i <= 2; i++) g.box(0.06, 0.44, 0.3, (i - 1) * (w / 2 - 0.3), 0, -0.4, 0x4d5358);
    const [a, b] = [g.p(-w / 2, 0, -0.7), g.p(w / 2, 0, -0.7)];
    addWall(a[0], a[2], b[0], b[2], 0.12, 2);
  }
  buildFans(kit.at(FANS.x, FANS.z, FANS.yaw), addWall, group);
  const rail = kit.at(PITCH.x, PITCH.z, PITCH.yaw);
  group.add(buildMasts(rail, addWall));
  // Corner flags
  for (const u of [-31, 31]) for (const v of [-50.7, 50.7]) rail.cyl(0.02, 0.02, 1.5, u, 0, v, 0xf2e24a, 5).box(0.4, 0.28, 0.02, u + 0.2, 1.2, v, 0xd8232a);

  const wire = ballNetMaterial();
  /** Ball net between two local points: posts every few metres and a mesh from `low` to `high`. */
  const ballNet = (g: Place, a: Pt, b: Pt, low: number, high: number, post: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5));
    for (let k = 0; k <= n; k++) g.cyl(0.05, 0.05, high + 0.1, a[0] + ((b[0] - a[0]) * k) / n, 0, a[1] + ((b[1] - a[1]) * k) / n, post, 6);
    g.bar([a[0], high, a[1]], [b[0], high, b[1]], 0.015, post, 3);
    const [P, Q] = [g.p(a[0], 0, a[1]), g.p(b[0], 0, b[1])];
    const geo = new THREE.BufferGeometry(), u = l / 2.5, v = (high - low) / 1.5;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([P[0], low, P[2], Q[0], low, Q[2], Q[0], high, Q[2], P[0], low, P[2], Q[0], high, Q[2], P[0], high, P[2]], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, wire);
    m.userData.level = 1;
    group.add(m);
  };

  // Rust-brown fence of trapezoidal sheet along the south-west side, behind the shelters, with a low blue rail before it
  const side1: Pt[] = [[-36.4, -63.5], [-36.4, 57]];
  for (let v = side1[0][1]; v < side1[1][1]; v += 0.42) rail.box(0.05, 2.35, 0.3, side1[0][0], 0, v, Math.round(v * 7) % 3 ? 0x6e4431 : 0x5d3829);
  rail.box(0.03, 2.3, side1[1][1] - side1[0][1], side1[0][0] - 0.04, 0, (side1[0][1] + side1[1][1]) / 2, 0x4a2c20);
  const [f0, f1] = side1.map((p) => rail.p(p[0], 0, p[1]));
  addWall(f0[0], f0[2], f1[0], f1[2], 0.2, 2.35);
  // Tall net on dark red posts behind the north-west goal
  ballNet(rail, [-30, -58.5], [27, -58.5], 0.4, 6, 0x6b2f28);
  for (const [a, b] of [[-30, 27]]) {
    const [p, q] = [rail.p(a, 0, -58.5), rail.p(b, 0, -58.5)];
    addWall(p[0], p[2], q[0], q[2], 0.1, 6);
  }

  buildCourt(kit, addWall, flat, goal, ballNet);
  buildStand(kit, dry, addWall, platforms);
  buildShed(kit, dry, addWall, platforms, lamps);
  buildTerrace(kit, addWall, group);
  const under = dry.build(1, true);
  under.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).userData.bare = 1; });
  group.add(under);
  return group;
}

type Pt = [number, number];
type Goal = (x: number, z: number, yaw: number, w: number, h: number, deep: number) => void;

/** Multi-purpose court: yellow boards all round, tall nets above them, a goal in a recess at each short end, a tennis net in the middle. */
function buildCourt(
  kit: Kit, addWall: AddWall,
  flat: (tex: THREE.Texture, w: number, l: number, x: number, z: number, yaw: number, y: number) => void,
  goal: Goal, ballNet: (g: Place, a: Pt, b: Pt, low: number, high: number, post: number) => void,
): void {
  const { halfWidth: W, halfLength: L, barrier } = COURT;
  flat(courtTexture(), W * 2, L * 2, COURT.x, COURT.z, COURT.yaw, 0.09);
  const g = kit.at(COURT.x, COURT.z, COURT.yaw);
  // Tennis net on steel posts
  g.box(12, 0.9, 0.02, 0, 0.1, 0, 0x39443c).box(12.1, 0.07, 0.04, 0, 1, 0, 0xf0f0ec);
  for (const s of [-1, 1]) g.cyl(0.05, 0.05, 1.12, s * 6.1, 0, 0, 0x5d6f66, 6);
  const [n0, n1] = [g.p(-6.1, 0, 0), g.p(6.1, 0, 0)];
  addWall(n0[0], n0[2], n1[0], n1[2], 0.1, 1.05);

  const GREEN = 0x2b5a41;
  /** Boards one above the other on green posts, on the outer side of them. */
  const boards = (a: Pt, b: Pt) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let k = 0; k < 5; k++) g.box(l, 0.17, 0.035, mx, 0.08 + k * 0.196, mz, [0xe3bd1f, 0xd9b21c, 0xe8c52c][(k + Math.round(l)) % 3], 0, turn);
    const n = Math.max(1, Math.round(l / 2));
    for (let k = 0; k <= n; k++) g.box(0.07, barrier + 0.02, 0.07, a[0] + ((b[0] - a[0]) * k) / n, 0, a[1] + ((b[1] - a[1]) * k) / n, GREEN);
    const [p, q] = [g.p(a[0], 0, a[1]), g.p(b[0], 0, b[1])];
    addWall(p[0], p[2], q[0], q[2], 0.12, barrier);
  };
  const G = COURT.goalWidth / 2 + 0.12;
  for (const s of [-1, 1]) {
    // Short ends, open where the goal stands
    boards([-W, s * L], [-G, s * L]);
    boards([G, s * L], [W, s * L]);
    ballNet(g, [-W, s * (L + 0.06)], [-G, s * (L + 0.06)], barrier, 4.6, GREEN);
    ballNet(g, [G, s * (L + 0.06)], [W, s * (L + 0.06)], barrier, 4.6, GREEN);
    ballNet(g, [-G, s * (L + 0.06)], [G, s * (L + 0.06)], COURT.goalHeight + 0.1, 4.6, GREEN);
    const p = g.p(0, 0, s * L);
    goal(p[0], p[2], COURT.yaw + (s > 0 ? Math.PI : 0), COURT.goalWidth, COURT.goalHeight, 1.1);
  }
  // Long sides; the one towards the pitch has the entrance
  boards([-W, -L], [-W, L]);
  boards([W, -L], [W, -0.8]);
  boards([W, 0.8], [W, L]);
  for (const s of [-1, 1]) ballNet(g, [s * (W + 0.06), -L], [s * (W + 0.06), L], s > 0 ? 2.3 : barrier, 4.6, GREEN);
  // Twin floodlights at the corners, and the two small shelters on the side away from the pitch
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    g.cyl(0.06, 0.09, 7.4, s * (W + 0.5), 0, e * (L - 2), 0x5b6166, 7).box(1.1, 0.06, 0.06, s * (W + 0.5), 7.35, e * (L - 2), 0x5b6166);
    for (const o of [-0.4, 0.4]) g.box(0.42, 0.3, 0.2, s * (W + 0.5) + o, 7.4, e * (L - 2), 0x3a3f44, 0.3);
  }
  for (const v of [-5.5, 2.5]) {
    g.box(0.05, 1.9, 3, -W - 1.7, 0, v, 0x8f9a92).box(1.5, 0.06, 3.2, -W - 1.05, 1.95, v, 0x2f6b4a).box(0.36, 0.06, 2.6, -W - 1.35, 0.45, v, 0x7a5a3a);
    for (const e of [-1.5, 1.5]) g.box(1.3, 1.9, 0.05, -W - 1.05, 0, v + e, 0x8f9a92);
  }
}

/** Parts of the stand along its front, in metres from the middle, and its levels. Lengths are read from the orthophoto, heights from pictures (error about 0.3 m). */
export const STAND = { left: -26.4, right: 16, rows: 4, tread: 0.8, floor: 1.5, wall: -6.4, stairs: [-19.5, 10.5] };

/** Team shelters: place, width, and whether they have no roof. The guests sit in the first, the home team in the last. */
const SHELTERS = [[-146.4, -567.6, 4.6, 0], [-137.6, -565.6, 4.4, 1], [-113.8, -543.4, 4.4, 0]];
/** Seat `i` of 0 … 4 on the bench of a team, 1 metre from the next. */
export const benchSeat = (side: 0 | 1, i: number): { x: number; z: number; yaw: number } => {
  const [x, z] = away ? away[side ? 0 : 1] : SHELTERS[side ? 0 : 2], yaw = PITCH.yaw + Math.PI / 2, a = (i - 2) * 0.86, b = -0.36;
  return { x: x + a * Math.cos(yaw) + b * Math.sin(yaw), z: z - a * Math.sin(yaw) + b * Math.cos(yaw), yaw };
};

/** Place of a spectator: floor under the feet, height of the bench above it. */
export interface Seat { x: number; y: number; z: number; yaw: number; bench: number; stands: boolean }

const seatAt = (o: { x: number; z: number; yaw: number }, x: number, z: number, y: number, bench: number, stands: boolean): Seat => ({
  x: o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), z: o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw), y, yaw: o.yaw, bench, stands,
});

/** Where people sit on the three rows of benches, and stand at the rail of the walkway. */
export function standSeats(): Seat[] {
  const { left, right, rows, tread, floor, stairs } = STAND, o = { x: (-102.63 - 60.79) / 2, z: (-628.2 - 595.02) / 2, yaw: Math.atan2(-33.18, 41.84) }, out: Seat[] = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < 12; i++) {
    // Never quite in line, and nobody on the stairs
    const x = left + 2 + ((right - left - 4) * (i + ((r * 5 + i * 3) % 7) * 0.09)) / 11.6;
    if (stairs.some((s) => Math.abs(x - s) < 1.3)) continue;
    if (r < rows - 1) out.push(seatAt(o, x, -(r + 0.5) * tread - 0.05, ((r + 1) * floor) / rows, 0.38, false));
    else if (i % 3 === 1) out.push(seatAt(o, x, -rows * tread - 0.35, floor, 0, true));
  }
  return out;
}

const FANS = { x: -127.6, z: -553.6, yaw: PITCH.yaw + Math.PI / 2 };

/** The three rows of the fans across the pitch. */
export const fanSeats = (): Seat[] => [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((i) => seatAt(FANS, -3.3 + i * 2.1 + (r % 2) * 0.6, 0.6 - r * 0.62 + 0.16, r * 0.34, 0.46, false)));

/**
 * Stand of ŠK Gajary (building 69872391): a covered terrace before the changing rooms. Four rows of red benches lead up to a walkway, a
 * roof on red steel girders hangs over it with a blue edge, and the last ten metres are a closed white building with five windows.
 */
function buildStand(kit: Kit, dry: Kit, addWall: AddWall, platforms: Platform[]): void {
  // Local frame: X along the pitch side, Z towards the pitch; origin in the middle of the front edge
  const a = [-102.63, -628.2], b = [-60.79, -595.02];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  const g = dry.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-dz, dx));
  const { left, right, rows, tread, floor, wall: back, stairs } = STAND;
  const deep = 13.2, half = len / 2, rise = floor / rows, edge = -rows * tread, H = 4.9;
  const RED = 0xb8322a, BENCH = 0xc23a30, WHITE = 0xe4e2db, CONCRETE = 0xaaa79f, BLUE = 0x24479a;
  const wide = right - left, mid = (left + right) / 2;
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number, thick = 0.2) => {
    const [p, q] = [g.p(x0, 0, z0), g.p(x1, 0, z1)];
    addWall(p[0], p[2], q[0], q[2], thick, h);
  };
  const isStair = (x: number, more = 0) => stairs.some((s) => Math.abs(x - s) < 0.8 + more);

  // Concrete steps with a red bench on each, except on the two stairs
  for (let r = 0; r < rows; r++) {
    const y = (r + 1) * rise, z = -(r + 0.5) * tread;
    g.box(wide, y, tread, mid, 0, z, r % 2 ? 0xb3b0a8 : CONCRETE);
    const cuts = [left + 0.2, ...stairs.flatMap((s) => [s - 0.8, s + 0.8]), right - 0.2];
    if (r < rows - 1) for (let k = 0; k < cuts.length; k += 2) {
      const [p, q] = [cuts[k], cuts[k + 1]], w = q - p;
      for (const o of [-0.13, 0.03]) g.box(w, 0.045, 0.14, (p + q) / 2, y + 0.34, z + o, BENCH);
      for (let i = 0, n = Math.max(1, Math.round(w / 2.2)); i <= n; i++) g.box(0.06, 0.34, 0.26, p + 0.15 + ((w - 0.3) * i) / n, y, z - 0.05, 0x7d2a24);
    }
  }
  g.box(wide, floor, back - edge, mid, 0, (back + edge) / 2, 0xb9b6ad);
  const place = (x: number, z: number) => frame(g, x, z);
  platforms.push({ ...place(mid, edge / 2), hw: wide / 2, hd: -edge / 2, y0: rise, y1: floor, steps: rows });
  platforms.push({ ...place(mid, (back + edge) / 2), hw: wide / 2, hd: (edge - back) / 2, y0: floor, y1: floor });

  // Red rails: before the walkway, and a lower one at the foot of the benches
  const railing = (from: number, to: number, z: number, y: number, h: number) => {
    for (const t of [h, h * 0.55]) g.bar([from, y + t, z], [to, y + t, z], 0.03, RED, 5);
    for (let i = 0, n = Math.max(1, Math.round((to - from) / 2.1)); i <= n; i++) g.bar([from + ((to - from) * i) / n, y, z], [from + ((to - from) * i) / n, y + h, z], 0.026, RED, 5);
    wall(from, z, to, z, y + h, 0.1);
  };
  const ends = [left + 0.1, ...stairs.flatMap((s) => [s - 0.8, s + 0.8]), right - 0.1];
  for (let k = 0; k < ends.length; k += 2) {
    railing(ends[k], ends[k + 1], edge + 0.05, floor, 0.95);
    railing(ends[k], ends[k + 1], 0.25, 0, 0.95);
  }

  // Wall of the changing rooms: rough pale plaster, small windows in pairs, two doors, notice board
  g.box(wide, H, 0.2, mid, 0, back - 0.1, WHITE);
  wall(left, back - 0.1, right, back - 0.1, H);
  const pane = (x: number, y: number, z: number, w: number, h: number, frameCol = 0xf4f3ee) => {
    g.box(w + 0.12, h + 0.12, 0.06, x, y - 0.06, z, frameCol).box(w, h, 0.05, x, y, z + 0.015, 0x46545f);
  };
  for (const x of [-12.5, -5.5, 2]) for (const o of [-0.6, 0.6]) {
    pane(x + o, floor + 1.05, back + 0.03, 0.62, 1.15);
    g.box(0.8, 0.05, 0.2, x + o, floor + 0.95, back + 0.1, 0xd5d3cc);
  }
  const door = (x: number, w: number) => {
    g.box(w + 0.14, 2.17, 0.06, x, floor, back + 0.03, 0xf4f3ee).box(w, 2.1, 0.05, x, floor, back + 0.045, 0xd7dadb);
    for (const o of w > 1.4 ? [-w / 4, w / 4] : [0]) g.box((w > 1.4 ? w / 2 : w) - 0.24, 1.75, 0.03, x + o, floor + 0.2, back + 0.07, 0x3d4a55);
  };
  door(-19.5, 1.7);
  door(10.5, 1.9);
  g.box(1.9, 1.1, 0.06, 13.4, floor + 1, back + 0.04, 0x3d5a72).box(1.7, 0.9, 0.03, 13.4, floor + 1.1, back + 0.07, 0xdfe3e2);
  for (const [k, x] of [-22.8, -9, 5.8].entries()) g.box(1.5, 0.7, 0.03, x, floor + 2.35, back + 0.02, [0xb8322a, 0x24479a, 0xf0efe9][k]);

  // Closed part towards the pub: five barred windows above a grey foot
  const from = right, to = half, w1 = to - from;
  g.box(w1, H, deep + 0.1, (from + to) / 2, 0, (-deep + 0.1) / 2, 0xdcdcd4).box(w1 + 0.04, 0.85, 0.06, (from + to) / 2, 0, 0.12, 0xb9bcba);
  for (let i = 0; i < 5; i++) {
    const x = from + (w1 * (i + 0.7)) / 5.4;
    pane(x, 1.9, 0.13, 0.95, 1.25, i === 2 ? 0x7a4a30 : 0xcfd3d2);
    // The middle one is boarded up, with a grille of the ventilation above it
    if (i === 2) g.box(0.95, 1.25, 0.05, x, 1.9, 0.16, 0xa07a50).box(0.5, 0.4, 0.05, x, 3.75, 0.12, 0xb4b8b6);
    else for (let k = -2; k <= 2; k++) g.box(0.02, 1.25, 0.02, x + k * 0.19, 1.9, 0.18, 0x8d9296);
  }
  wall(from, 0, to, 0, H);
  // Its side closes the terrace and carries the boards of the sponsors
  wall(from, 0, from, back, H);
  for (const [k, z] of [-1.4, -3, -4.7].entries()) g.box(0.04, 0.9, 1.3, from - 0.03, floor + 1.3, z, [0xf0f0ec, 0xe7e9ea, 0x3a6ea8][k]);
  g.box(0.05, 0.35, 5, from - 0.03, floor + 2.5, -3, 0x2f6b3f);

  // Far end, back towards Športová and the roof
  g.box(0.2, H, deep, left - 0.1, 0, -deep / 2, WHITE);
  wall(left - 0.1, 0, left - 0.1, -deep, H);
  g.box(len, H, 0.2, 0, 0, -deep, WHITE);
  wall(-half, -deep, half, -deep, H);
  for (let x = -half + 2.4; x < half - 1.5; x += 4.1) g.box(1.3, 0.62, 0.05, x, 3.1, -deep - 0.11, 0xf4f3ee).box(1.16, 0.48, 0.05, x, 3.17, -deep - 0.13, 0x54636f);
  const top = (z: number) => H + 0.2 + ((z + deep) / deep) * 0.35;
  kit.quad(g.p(-half - 0.2, top(0.7), 0.7), g.p(half + 0.1, top(0.7), 0.7), g.p(half + 0.1, top(-deep - 0.3), -deep - 0.3), g.p(-half - 0.2, top(-deep - 0.3), -deep - 0.3), 0x8d9ca6);
  g.box(len + 0.3, 0.3, 0.1, 0, top(-deep) - 0.3, -deep - 0.3, 0x8d9296);
  // Soffit and blue edge over the terrace, hung on red lattice girders
  const under = (z: number) => 4.15 + ((z - back) / (0.7 - back)) * 0.75;
  kit.quad(g.p(left, under(0.7), 0.7), g.p(right, under(0.7), 0.7), g.p(right, under(back), back), g.p(left, under(back), back), 0xa9583f);
  g.box(wide + 0.3, 0.62, 0.08, mid - 0.1, top(0.7) - 0.6, 0.74, BLUE);
  g.box(w1, 0.25, 0.08, (from + to) / 2, top(0.7) - 0.24, 0.74, 0x8d9296);
  for (let i = 0; i <= 14; i++) {
    const x = left + 0.3 + ((wide - 0.6) * i) / 14;
    const lo = (z: number) => under(z) - 0.12 - 0.5 * Math.max(0, 1 - (z - back) / 6);
    g.bar([x, under(back) - 0.05, back], [x, under(0.6) - 0.05, 0.6], 0.045, RED, 4).bar([x, lo(back), back], [x, lo(0.5), 0.5], 0.035, RED, 4);
    for (let z = back; z < -0.6; z += 0.9) g.bar([x, lo(z), z], [x, under(z + 0.45), z + 0.45], 0.02, RED, 3).bar([x, under(z + 0.45), z + 0.45], [x, lo(z + 0.9), z + 0.9], 0.02, RED, 3);
  }
  for (const z of [-5, -3.4, -1.8]) g.bar([left, under(z) - 0.04, z], [right, under(z) - 0.04, z], 0.03, RED, 4);
  for (let x = left + 0.5; x < right; x += 1) if (isStair(x, -0.5)) g.box(1.5, 0.02, 0.05, x, floor + 0.01, edge + 0.05, 0xf2e24a);
}

/** Small covered stand of the fans across the pitch: three rows of light blue benches under a flat dark roof, their banners before it (observed, 2019). */
function buildFans(g: Place, addWall: AddWall, group: THREE.Group): void {
  const w = 9, BLUE = 0x6d9fc4, DARK = 0x3b3f44;
  for (let r = 0; r < 3; r++) {
    const z = 0.6 - r * 0.62, y = r * 0.34;
    if (r) g.box(w, y, 0.62, 0, 0, z, 0x6a5444);
    for (const o of [-0.1, 0.08]) g.box(w - 0.3, 0.04, 0.15, 0, y + 0.42, z + o, BLUE);
    g.box(w - 0.3, 0.16, 0.03, 0, y + 0.66, z - 0.24, BLUE);
    for (let i = 0; i <= 4; i++) g.box(0.05, 0.8, 0.05, (i - 2) * (w / 4 - 0.12), y, z - 0.21, 0x4d5358);
  }
  for (const x of [-w / 2, 0, w / 2]) for (const z of [-1, 1.05]) g.cyl(0.05, 0.05, 2.75, x, 0, z, DARK, 6);
  g.box(w + 0.6, 0.12, 2.9, 0, 2.75, 0.1, DARK, 0.04);
  for (const s of [-1, 1]) g.bar([s * (w / 2 + 0.3), 0, -1.1], [s * (w / 2 + 0.3), 4.6, -1.1], 0.03, 0xd5d7d8, 5).box(1.1, 0.35, 0.02, s * (w / 2 + 0.3) + 0.56, 4.2, -1.1, 0x24479a).box(1.1, 0.35, 0.02, s * (w / 2 + 0.3) + 0.56, 3.85, -1.1, 0xc8262c);
  g.bar([-w / 2, 0.95, 1.2], [w / 2, 0.95, 1.2], 0.03, 0x2f5d9a);
  for (let i = 0; i <= 4; i++) g.bar([(i - 2) * (w / 4), 0, 1.2], [(i - 2) * (w / 4), 0.95, 1.2], 0.025, 0x2f5d9a);
  lettering(group, g, ['SLOBODA FANÚŠIKOM'], 4.9, 0.6, -1.9, 0.12, 1.25, '#eeece4', '#1b1b1d');
  lettering(group, g, ['GAJARANE'], 3, 0.6, 2.75, 0.12, 1.25, '#eeece4', '#1b1b1d');
  const [p, q] = [g.p(-w / 2, 0, 0.1), g.p(w / 2, 0, 0.1)];
  addWall(p[0], p[2], q[0], q[2], 2.3, 2.7);
}

/**
 * The long shed left of the stand (building 69872333), in metres from its far front corner: X along the pitch towards the stand, Z towards the pitch.
 * Outline and heights of the roof from lidar; the height of the floor and where the tables stand are estimated from photographs.
 */
export const SHED = {
  x: -135.42, z: -654.05, yaw: Math.atan2(-24.94, 32.76), length: 41.17, depth: 12.9, floor: 0.5, front: 5.6, back: 2.56,
  /** Middles of the tables: three rows along the pitch, with a free way before them. */
  tables: [-4.1, -7.9, -10.9].flatMap((z) => [7.2, 12.4, 17.6, 22.8, 28, 33.2].map((x) => ({ x, z }))),
  table: 4,
  /** Where the bench at the front edge and the blue rail are open. */
  gaps: [2.5, 20.6, 38.7],
};

/** Open shed with long tables, where the village sits at tournaments and after matches. Built after photographs of the club of 2019. */
function buildShed(kit: Kit, dry: Kit, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[]): void {
  const { length: L, depth: D, floor: F, front, back, gaps } = SHED;
  const g = dry.at(SHED.x, SHED.z, SHED.yaw), o = kit.at(SHED.x, SHED.z, SHED.yaw);
  const STEEL = 0x5f3a30, WOOD = 0x65483a, PLASTER = 0xdeddd6, SHEET = 0xc9cdcb, CONCRETE = 0xa5a39c, BLUE = 0x2f5d9a;
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number, thick = 0.2) => {
    const [p, q] = [g.p(x0, 0, z0), g.p(x1, 0, z1)];
    addWall(p[0], p[2], q[0], q[2], thick, h);
  };
  /** Underside of the roof: it falls away from the pitch. */
  const under = (z: number) => back + ((z + D) / D) * (front - back);

  // Slab of old concrete with cracks, and the grass bank down to the pitch
  g.box(L, F, D, L / 2, 0, -D / 2, CONCRETE);
  for (const [x0, z0, x1, z1] of [[3, -0.3, 4.2, -5], [4.2, -5, 3.4, -12], [4.2, -5, 9.8, -3], [15, -0.2, 15.3, -3.1], [25.5, -0.2, 25, -6], [36, -0.4, 36.4, -12.5], [31, -2.8, 36.1, -3.4]]) g.bar([x0, F, z0], [x1, F, z1], 0.012, 0x6f6d67, 3);
  const BANK = 1.6;
  kit.quad(o.p(0, 0.02, BANK), o.p(L, 0.02, BANK), o.p(L, F - 0.03, 0.02), o.p(0, F - 0.03, 0.02), 0x5d7d3c);
  platforms.push({ ...frame(g, L / 2, -D / 2), hw: L / 2, hd: D / 2, y0: F, y1: F });
  platforms.push({ ...frame(g, L / 2, BANK / 2), hw: L / 2, hd: BANK / 2, y0: 0, y1: F });

  // Blue pipe rail at the foot of the bank and a low bench along the edge of the floor, both open where one walks in
  const cuts = [0.1, ...gaps.flatMap((x) => [x - 1, x + 1]), L - 0.1];
  for (let k = 0; k < cuts.length; k += 2) {
    const [a, b] = [cuts[k], cuts[k + 1]], n = Math.max(1, Math.round((b - a) / 2.4));
    for (const y of [0.95, 0.5]) o.bar([a, y, BANK + 0.15], [b, y, BANK + 0.15], 0.028, BLUE, 5);
    for (let i = 0; i <= n; i++) o.bar([a + ((b - a) * i) / n, 0, BANK + 0.15], [a + ((b - a) * i) / n, 0.95, BANK + 0.15], 0.028, BLUE, 5);
    wall(a, BANK + 0.15, b, BANK + 0.15, 0.95, 0.1);
    if (b - a < 3) continue;
    g.box(b - a, 0.05, 0.32, (a + b) / 2, F + 0.42, -0.6, WOOD).bar([a, F + 0.95, -0.2], [b, F + 0.95, -0.2], 0.022, 0x8d9296, 5);
    for (let i = 0; i <= n; i++) g.box(0.06, 0.42, 0.28, a + 0.1 + ((b - a - 0.2) * i) / n, F, -0.6, STEEL).bar([a + ((b - a) * i) / n, F, -0.2], [a + ((b - a) * i) / n, F + 0.95, -0.2], 0.02, 0x8d9296, 4);
    wall(a, -0.45, b, -0.45, F + 0.95, 0.6);
  }

  // Low plastered wall with upright sheet above it at the back and at the far end
  const low = 1.35;
  g.box(L, F + low, 0.2, L / 2, 0, -D + 0.1, PLASTER).box(0.2, F + low, D, 0.1, 0, -D / 2, PLASTER);
  g.box(L, under(-D) - F - low, 0.05, L / 2, F + low, -D + 0.1, SHEET);
  for (let x = 0.2; x < L; x += 0.5) g.box(0.12, under(-D) - F - low, 0.03, x, F + low, -D + 0.14, 0xb3b8b6);
  const gable = (x: number, y0: number, z0: number, z1: number, col: number) => kit.quad(g.p(x, y0, z0), g.p(x, y0, z1), g.p(x, under(z1), z1), g.p(x, under(z0), z0), col);
  gable(0.1, F + low, -D, 0, SHEET);
  for (let z = -D + 0.4; z < -0.1; z += 0.5) g.box(0.03, under(z) - F - low - 0.02, 0.12, 0.14, F + low, z, 0xb3b8b6);
  wall(0, -D + 0.1, L, -D + 0.1, front);
  wall(0.1, -D, 0.1, 0, front);
  // End at the stand: a wall painted in green, orange and white
  gable(L - 0.05, F, -D, 0, PLASTER);
  for (const [k, z] of [-1.2, -2.6, -4].entries()) g.box(0.04, 2.1, 1.4, L - 0.1, F + 0.1, z, [0x3f7d49, 0xd9772e, 0xf0efe9][k]);
  wall(L - 0.05, -D, L - 0.05, 0, front);

  // Steel frame: posts at the front, in the middle and at the back, girders across with small openings, one lattice along the middle
  const bays = 10, step = (L - 0.4) / bays, MID = -6.1;
  for (let i = 0; i <= bays; i++) {
    const x = 0.2 + i * step;
    for (const z of [-0.08, MID, -D + 0.3]) g.box(0.13, under(z) - F * (z < -0.1 ? 1 : 0), 0.13, x, z < -0.1 ? F : 0, z, STEEL);
    if (i && i < bays) wall(x - 0.07, MID, x + 0.07, MID, front, 0.14);
    for (const d of [0.06, 0.34]) g.bar([x, under(0) - d, 0], [x, under(-D) - d, -D + 0.2], 0.03, STEEL, 4);
    for (let z = -0.6; z > -D + 0.3; z -= 0.8) g.bar([x, under(z) - 0.06, z], [x, under(z) - 0.34, z], 0.028, STEEL, 4);
  }
  for (const d of [0.45, 1]) g.bar([0.2, under(MID) - d, MID], [L - 0.2, under(MID) - d, MID], 0.032, STEEL, 4);
  for (let i = 0; i < bays * 4; i++) {
    const x = 0.2 + (i * step) / 4;
    g.bar([x, under(MID) - (i % 2 ? 0.45 : 1), MID], [x + step / 4, under(MID) - (i % 2 ? 1 : 0.45), MID], 0.02, STEEL, 3);
  }
  for (let z = -1.6; z > -D; z -= 1.9) g.bar([0, under(z) - 0.03, z], [L, under(z) - 0.03, z], 0.03, STEEL, 4);
  // Bracing in the second bay
  g.bar([0.2 + step, F, -0.08], [0.2 + step * 2, front - 1, -0.08], 0.03, STEEL, 4).bar([0.2 + step, front - 1, -0.08], [0.2 + step * 2, F, -0.08], 0.03, STEEL, 4);

  // Roof of pale sheet, and the tall band of upright sheet along its front
  const top = 0.09;
  kit.quad(o.p(-0.15, front + top, 0.25), o.p(L, front + top, 0.25), o.p(L, back + top, -D - 0.25), o.p(-0.15, back + top, -D - 0.25), 0xb9bdbd);
  dry.quad(g.p(0, front, 0.2), g.p(L, front, 0.2), g.p(L, back, -D), g.p(0, back, -D), 0xa9b0ab);
  const BAND = 0.95;
  o.box(L + 0.2, BAND, 0.05, L / 2 - 0.05, front + top - BAND, 0.25, 0xd9dcdb);
  for (let x = 0; x < L; x += 0.42) o.box(0.16, BAND, 0.05, x, front + top - BAND, 0.29, 0xc3c8c8);

  // Tables of dark planks with fixed benches on steel legs
  for (const { x, z } of SHED.tables) {
    const w = SHED.table;
    for (const e of [-0.25, 0, 0.25]) g.box(w, 0.05, 0.23, x, F + 0.72, z + e, e ? WOOD : 0x6f5040);
    for (const s of [-1, 1]) for (const e of [-0.08, 0.08]) g.box(w, 0.045, 0.14, x, F + 0.42, z + s * 0.66 + e, WOOD);
    for (const e of [-w / 2 + 0.45, w / 2 - 0.45]) {
      g.box(0.07, 0.72, 0.07, x + e, F, z, 0x3a2d29).box(0.05, 0.05, 1.5, x + e, F + 0.36, z, 0x3a2d29);
      for (const s of [-1, 1]) g.box(0.05, 0.4, 0.05, x + e, F, z + s * 0.66, 0x3a2d29);
    }
    wall(x - w / 2, z, x + w / 2, z, F + 0.77, 1.5);
  }
  // Low wooden stage in the far corner
  g.box(3.4, 0.35, 6, 2, F, -9.2, 0x6d5038);
  platforms.push({ ...frame(g, 2, -9.2), hw: 1.7, hd: 3, y0: F + 0.35, y1: F + 0.35 });
  // Counter with fridges at the end by the stand
  g.box(0.7, 1.05, 4.6, L - 2.7, F, -9.4, 0x6f4c34).box(0.85, 0.05, 4.8, L - 2.7, F + 1.05, -9.4, 0xb9b3a6);
  wall(L - 2.7, -11.7, L - 2.7, -7.1, F + 1.1, 0.8);
  for (const z of [-11.8, -10.9]) g.box(0.7, 1.75, 0.75, L - 0.55, F, z, 0xe9ebea).box(0.02, 1.4, 0.6, L - 0.92, F + 0.2, z, 0x3d5a72);
  for (let i = 0; i < 6; i++) g.cyl(0.035, 0.04, 0.14, L - 2.8, F + 1.1, -8 - i * 0.24, 0xe2b04a, 7);
  g.cyl(0.24, 0.28, 0.85, L - 0.8, F, -5.6, 0x3f7d49, 9);

  // Round lamps under the girders
  for (let i = 1; i < bays; i += 2) for (const z of [-3.2, -9]) {
    const x = 0.2 + i * step;
    g.cyl(0.05, 0.16, 0.08, x, under(z) - 0.47, z, 0x55534e, 8).ball(0.12, x, under(z) - 0.52, z, 0xfff0c8);
  }
  for (const x of [7, 20, 33]) { const p = g.p(x, 0, -5); lamps.push({ x: p[0], y: F + 2.9, z: p[2] }); }
}

/** Terrace of the Matelko pub towards the pitch: white wall with a grey rail, and a red awning lettered CORGOŇ on thin posts (observed, 2019). */
function buildTerrace(kit: Kit, addWall: AddWall, group: THREE.Group): void {
  // The front of building 7000001441; the door is at 6.6 m, see buildPub()
  const g = kit.at(-60.79, -595.02, Math.atan2(-7.27, 9.54)), L = 11.99, D = 2.6, door = 6.6, GREY = 0x7f868a;
  const roof = (z: number) => 3.5 - z * 0.14;
  kit.quad(g.p(0, roof(0), 0.05), g.p(L, roof(0), 0.05), g.p(L, roof(D), D), g.p(0, roof(D), D), 0xc3272d);
  g.box(L, 0.52, 0.04, L / 2, roof(D) - 0.5, D, 0xc3272d);
  lettering(group, g, ['CORGOŇ', 'CORGOŇ', 'CORGOŇ', 'CORGOŇ'], L - 0.1, 0.5, L / 2, roof(D) - 0.49, D + 0.03, '#c3272d', '#ffffff');
  for (const x of [0.08, 2.9, door - 1.1, door + 1.1, 9.6, L - 0.08]) g.bar([x, 0, D - 0.06], [x, roof(D), D - 0.06], 0.03, GREY, 6);
  for (const [a, b] of [[0, door - 1.1], [door + 1.1, L]]) {
    g.box(b - a, 0.55, 0.16, (a + b) / 2, 0, D - 0.06, 0xe4e2db);
    for (const y of [0.78, 1.02]) g.bar([a, y, D - 0.06], [b, y, D - 0.06], 0.02, GREY, 4);
    for (let i = 0, n = Math.round((b - a) / 0.5); i <= n; i++) g.bar([a + ((b - a) * i) / n, 0.55, D - 0.06], [a + ((b - a) * i) / n, 1.02, D - 0.06], 0.012, GREY, 3);
    const [p, q] = [g.p(a, 0, D - 0.06), g.p(b, 0, D - 0.06)];
    addWall(p[0], p[2], q[0], q[2], 0.16, 1.02);
  }
  for (const x of [1.6, 4, 9.9]) {
    g.box(1.2, 0.05, 0.7, x, 0.72, 1.55, 0x8a5d3a).box(0.1, 0.58, 0.4, x, 0.14, 1.55, 0x4d5358);
    for (const s of [-1, 1]) g.box(1.1, 0.05, 0.26, x, 0.44, 1.55 + s * 0.58, 0x8a5d3a).box(0.9, 0.3, 0.05, x, 0.14, 1.55 + s * 0.58, 0x4d5358);
    const [p, q] = [g.p(x - 0.6, 0, 1.55), g.p(x + 0.6, 0, 1.55)];
    addWall(p[0], p[2], q[0], q[2], 1.3, 0.77);
  }
}

const frame = (g: ReturnType<Kit['at']>, x: number, z: number) => {
  const [o, u] = [g.p(x, 0, z), g.p(x + 1, 0, z)];
  return { x: o[0], z: o[2], yaw: Math.atan2(-(u[2] - o[2]), u[0] - o[0]) };
};
