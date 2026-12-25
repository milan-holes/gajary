import * as THREE from 'three';
import type { TextureBundle } from '../textures';
import type { Kit, Place } from './Kit';
import type { Platform } from './Interiors';
import type { AddWall } from './Fences';

/**
 * The rides on Templ, the green between Skuteckého and Štúrova where the travelling fair stands at the parish feast (Gajarské noviny). The green,
 * its worn tracks, trees and houses are measured in the orthophoto; which rides come and where each one stands is a guess, laid out so that the
 * tracks stay free. In the village the fair stays for a few days, here it is there all year by the user's wish.
 */
export const TEMPL = { x: -28, z: -176 };

export type RideId = 'chains' | 'calypso' | 'swans' | 'cars';
export interface RidePlan {
  id: RideId;
  sk: string;
  en: string;
  sign: string;
  x: number;
  z: number;
  /** Radius of the railing; for the dodgems half the length. */
  r: number;
  /** Where one pays and gets on, just outside the railing. */
  gate: { x: number; z: number };
}

const plan = (id: RideId, sk: string, en: string, sign: string, x: number, z: number, r: number, towards: [number, number]): RidePlan => {
  const dx = towards[0] - x, dz = towards[1] - z, d = Math.hypot(dx, dz);
  return { id, sk, en, sign, x, z, r, gate: { x: x + (dx / d) * (r + 1.1), z: z + (dz / d) * (r + 1.1) } };
};

export const RIDES: RidePlan[] = [
  plan('chains', 'Reťazový kolotoč', 'Chain carousel', 'REŤAZÁK', -19.5, -200, 7.1, [-24, -184]),
  plan('calypso', 'Calypso', 'Calypso', 'CALYPSO', -20, -164, 5.3, [-27, -172]),
  plan('swans', 'Labute', 'Swans', 'LABUTE', -46, -161, 5.3, [-37, -171]),
  { id: 'cars', sk: 'Autodróm', en: 'Dodgems', sign: 'AUTODRÓM', x: -14.1, z: -179.2, r: 8, gate: { x: -14.1 - 0.906 * 6.2, z: -179.2 - 0.42 * 6.2 } },
];

/** The floor of the dodgems: its long side runs along the worn track beside it. */
export const TRACK = { x: -14.1, z: -179.2, yaw: Math.atan2(0.42, -0.906), w: 10, l: 16, floor: 0.3 };

const RED = 0xc62f2c, WHITE = 0xf4f1e8, BLUE = 0x2f62ad, YELLOW = 0xf0b92c, STEEL = 0xb4bac0;

/** Low railing round a ride, open at the gate. */
function railing(kit: Kit, addWall: AddWall, p: RidePlan): void {
  const g = kit.at(p.x, p.z, 0), n = 20, open = Math.atan2(p.gate.z - p.z, p.gate.x - p.x);
  const at = (i: number): [number, number] => [Math.cos(open + ((i + 0.5) / n) * Math.PI * 2) * p.r, Math.sin(open + ((i + 0.5) / n) * Math.PI * 2) * p.r];
  for (let i = 0; i < n; i++) {
    const a = at(i), b = at(i + 1);
    g.cyl(0.03, 0.03, 0.98, a[0], 0, a[1], STEEL, 6);
    if (i === n - 1) {
      // A chain across the way in: people keep out, whoever pays steps over it
      g.bar([a[0], 0.8, a[1]], [(a[0] + b[0]) / 2, 0.62, (a[1] + b[1]) / 2], 0.012, 0x7d848a, 4).bar([(a[0] + b[0]) / 2, 0.62, (a[1] + b[1]) / 2], [b[0], 0.8, b[1]], 0.012, 0x7d848a, 4);
    } else for (const [y, col] of [[0.95, i % 2 ? RED : WHITE], [0.55, STEEL]] as const) g.bar([a[0], y, a[1]], [b[0], y, b[1]], y > 0.9 ? 0.035 : 0.018, col);
    addWall(p.x + a[0], p.z + a[1], p.x + b[0], p.z + b[1], 0.1, 1);
  }
}

/** Trailer with a counter, open shutter and striped awning. */
function stall(kit: Kit, addWall: AddWall, x: number, z: number, yaw: number, w: number, col: number, goods: (g: Place) => void): void {
  const g = kit.at(x, z, yaw), d = 2.1;
  for (const s of [-1, 1]) g.cyl(0.3, 0.3, 0.18, s * w * 0.28, 0, -0.2, 0x222428, 10);
  g.box(w, 0.75, d, 0, 0.32, 0, col).box(w, 0.12, d, 0, 2.5, 0, WHITE);
  g.box(w, 1.45, 0.06, 0, 1.06, -d / 2 + 0.03, 0xe9e2cf);
  for (const s of [-1, 1]) g.box(0.06, 1.45, d, s * (w / 2 - 0.03), 1.06, 0, col);
  g.box(w, 0.05, 0.45, 0, 1.04, d / 2 + 0.15, 0xd9cfb8);
  const n = Math.round(w / 0.3);
  for (let i = 0; i < n; i++) g.box(w / n, 0.03, 1.1, -w / 2 + ((i + 0.5) * w) / n, 2.36, d / 2 + 0.48, i % 2 ? RED : WHITE, 0.3);
  goods(g);
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c];
  const pts = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)];
  pts.forEach((p, i) => addWall(...p, ...pts[(i + 1) % 4], 0.12, 2.6));
}

/** Everything of the fair that does not move. What turns is drawn by gameplay/Rides.ts. */
export function buildFair(kit: Kit, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[], textures: TextureBundle, group: THREE.Group): void {
  const sign = (text: string, x: number, y: number, z: number, yaw: number, w: number, bg = '#b3202c') => {
    for (const turn of [0, Math.PI]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.28), new THREE.MeshLambertMaterial({ map: textures.createSignTexture(text, '', bg, '#ffe9a8', '#f0b92c') }));
      m.position.set(x + Math.sin(yaw + turn) * 0.05, y, z + Math.cos(yaw + turn) * 0.05);
      m.rotation.y = yaw + turn;
      m.userData.level = 1;
      group.add(m);
    }
  };

  for (const p of RIDES) {
    if (p.id === 'cars') continue;
    railing(kit, addWall, p);
    // Arch with the name over the way in
    const g = kit.at(p.x, p.z, Math.atan2(p.gate.x - p.x, p.gate.z - p.z)), side = Math.sin(Math.PI / 20) * p.r;
    for (const s of [-1, 1]) g.box(0.1, 3, 0.1, s * (side + 0.02), 0, p.r - 0.05, YELLOW);
    const at = g.p(0, 0, p.r - 0.05);
    sign(p.sign, at[0], 3.15, at[2], Math.atan2(p.gate.x - p.x, p.gate.z - p.z), side * 2 + 0.5, p.id === 'swans' ? '#24528f' : '#b3202c');
    lamps.push({ x: p.x, y: 4.2, z: p.z });
  }

  const c = kit.at(RIDES[0].x, RIDES[0].z, 0);
  c.cyl(1.5, 1.4, 0.35, 0, 0, 0, 0x565c62, 16);
  for (let i = 0; i < 6; i++) c.box(0.22, 0.14, 3.4, 0, 0.02, 0, 0x6d7379, 0, (i * Math.PI) / 6);
  const y = kit.at(RIDES[1].x, RIDES[1].z, 0);
  y.cyl(4.75, 4.75, 0.16, 0, 0, 0, 0x7b5a3a, 24);
  const s = kit.at(RIDES[2].x, RIDES[2].z, 0);
  s.cyl(4.7, 4.7, 0.12, 0, 0, 0, 0x3f78ad, 24).cyl(4.4, 4.4, 0.02, 0, 0.12, 0, 0x5b9bd0, 24);

  // Dodgems: steel floor, rubber edge, roof on posts with the live netting below it
  const { x, z, yaw, w, l, floor } = TRACK, g = kit.at(x, z, yaw);
  g.box(w + 0.7, floor, l + 0.7, 0, 0, 0, 0x4c5157).box(w, 0.012, l, 0, floor, 0, 0x7f868c);
  for (const [a, b, e, f] of [[w + 0.5, 0.25, 0, l / 2 + 0.12], [w + 0.5, 0.25, 0, -l / 2 - 0.12], [0.25, l, w / 2 + 0.12, 0], [0.25, l, -w / 2 - 0.12, 0]] as const) g.box(a, 0.3, b, e, floor, f, 0x25272a);
  for (let i = 0; i < 24; i++) for (const e of [-1, 1]) g.box((l + 0.7) / 24, 0.26, 0.03, e * (w / 2 + 0.36), 0.03, -l / 2 - 0.35 + ((i + 0.5) * (l + 0.7)) / 24, i % 2 ? RED : YELLOW, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) for (const e of [-1, 1]) g.cyl(0.07, 0.07, 3.1, e * (w / 2 + 0.2), floor, -l / 2 + (i * l) / 4, i % 2 ? BLUE : WHITE, 8);
  g.box(w + 1, 0.16, l + 1, 0, 3.75, 0, 0x8a2f35);
  for (const e of [-1, 1]) {
    g.box(0.08, 0.75, l + 1, e * (w / 2 + 0.5), 3.35, 0, BLUE);
    g.box(w + 1, 0.75, 0.08, 0, 3.35, e * (l / 2 + 0.5), BLUE);
  }
  for (let i = -4; i <= 4; i++) g.bar([(i * w) / 9, 3.38, -l / 2], [(i * w) / 9, 3.38, l / 2], 0.012, 0x9aa1a7, 4);
  for (let i = -7; i <= 7; i++) g.bar([-w / 2, 3.38, (i * l) / 15], [w / 2, 3.38, (i * l) / 15], 0.012, 0x9aa1a7, 4);
  for (const e of [-1, 1]) {
    const q = g.p(e * (w / 2 + 0.56), 0, 0);
    sign('AUTODRÓM', q[0], 3.74, q[2], yaw + (Math.PI / 2) * e, 4.2, '#24528f');
  }
  const corner = (a: number, b: number): [number, number] => { const q = g.p(a, 0, b); return [q[0], q[2]]; };
  const edge = [corner(-w / 2 - 0.35, -l / 2 - 0.35), corner(w / 2 + 0.35, -l / 2 - 0.35), corner(w / 2 + 0.35, l / 2 + 0.35), corner(-w / 2 - 0.35, l / 2 + 0.35)];
  edge.forEach((p, i) => addWall(...p, ...edge[(i + 1) % 4], 0.12, 0.95));
  platforms.push({ x, z, yaw, hw: w / 2 + 0.35, hd: l / 2 + 0.35, y0: floor, y1: floor });
  lamps.push({ x, y: 3.2, z });

  // Shooting gallery with paper roses and bears, candy floss, and the trailer the showmen live in
  stall(kit, addWall, -40.5, -183.5, 1.2, 4.2, 0x3f7a4c, (p) => {
    for (let i = 0; i < 26; i++) p.ball(0.07, -1.9 + (i % 13) * 0.31, 1.5 + Math.floor(i / 13) * 0.42, -0.9, [RED, YELLOW, 0xe88fb0, WHITE][i % 4], 1, 5);
    for (let i = 0; i < 4; i++) p.ball(0.17, -1.4 + i * 0.95, 1.24, -0.6, [0x9a6a3c, 0xe8b0c4, 0x6f8fc0, 0xc9a26a][i], 1.15, 6).ball(0.12, -1.4 + i * 0.95, 1.52, -0.6, [0x9a6a3c, 0xe8b0c4, 0x6f8fc0, 0xc9a26a][i], 1, 6);
    for (const e of [-0.9, 0.4]) p.bar([e, 1.13, 1.2], [e + 0.1, 1.13, 0.3], 0.022, 0x3a2d22);
  });
  stall(kit, addWall, -27.6, -174, -1.1, 2.4, 0xd98aa8, (p) => {
    p.cyl(0.32, 0.36, 0.2, 0.55, 1.09, 0.3, STEEL, 12);
    for (let i = 0; i < 5; i++) p.bar([-0.9 + i * 0.28, 1.1, 0.55], [-0.9 + i * 0.28, 1.45, 0.55], 0.008, WHITE, 4).ball(0.14, -0.9 + i * 0.28, 1.6, 0.55, i % 2 ? 0xf4b6cf : 0xf7eef0, 1.25, 7);
  });
  sign('STRELNICA', -40.5 + Math.sin(1.2) * 1.12, 2.72, -183.5 + Math.cos(1.2) * 1.12, 1.2, 2, '#2f5c39');
  sign('CUKROVÁ VATA', -27.6 + Math.sin(-1.1) * 1.12, 2.72, -174 + Math.cos(-1.1) * 1.12, -1.1, 1.7, '#a8486c');
  const m = kit.at(-51.5, -177, 0.72);
  m.box(2.3, 2, 5.2, 0, 0.55, 0, 0xe6e0d0).box(2.32, 0.3, 5.22, 0, 1.0, 0, 0x5a7f9c).box(2.4, 0.1, 5.3, 0, 2.55, 0, 0xc9c4b6);
  for (const e of [-1.4, 0.9]) m.box(0.05, 0.65, 0.9, 1.15, 1.45, e, 0x2f3a44).box(0.05, 0.65, 0.9, -1.15, 1.45, e, 0x2f3a44);
  for (const e of [-1, 1]) m.cyl(0.32, 0.32, 0.02, e * 1.02, 0.3, 0.3, 0x222428, 12).box(0.18, 0.62, 0.62, e * 1.02, 0.02, 0.3, 0x222428);
  m.bar([0, 0.5, 2.6], [0, 0.4, 3.7], 0.05, 0x4a4f54);
  const M = (a: number, b: number): [number, number] => { const q = m.p(a, 0, b); return [q[0], q[2]]; };
  const van = [M(-1.15, -2.6), M(1.15, -2.6), M(1.15, 2.6), M(-1.15, 2.6)];
  van.forEach((p, i) => addWall(...p, ...van[(i + 1) % 4], 0.12, 2.6));
}
