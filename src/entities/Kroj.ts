import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from './Humanoid';
import { blob, join, paint, stick } from './Shapes';

/**
 * Folk dress and what people carry at the feasts. Colours after the pictures of the folk group in Gajarské noviny: men in white shirts with a blue
 * waistcoat, dark trousers, tall boots and a black hat with a white plume; women in white blouses, blue or red skirts, white aprons and red ribbons.
 * Cut and embroidery are simplified.
 */
const solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const made = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.Mesh => {
  let g = made.get(key);
  if (!g) made.set(key, (g = make()));
  const m = new THREE.Mesh(g, solid);
  m.castShadow = true;
  return m;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

const WHITE = 0xf5f3ec, BLACK = 0x17171a, RED = 0xbf2a2e, WILLOW = 0x8a6a3a;

export const hat = (): THREE.Mesh => once('hat', () => join([
  paint(new THREE.CylinderGeometry(0.19, 0.2, 0.02, 16).translate(0, 0.19, 0), BLACK), paint(new THREE.CylinderGeometry(0.105, 0.125, 0.12, 14).translate(0, 0.25, 0), BLACK),
  paint(new THREE.CylinderGeometry(0.127, 0.129, 0.03, 14).translate(0, 0.215, 0), RED), blob(0.02, 0.13, 0.05, [0.11, 0.33, -0.03], WHITE, 7), blob(0.02, 0.07, 0.04, [0.13, 0.45, -0.07], WHITE, 6),
]));
export const wreath = (): THREE.Mesh => once('wreath', () => {
  const parts = Array.from({ length: 14 }, (_, i) => blob(0.026, 0.026, 0.026, [Math.cos((i / 14) * 6.283) * 0.115, 0.2, Math.sin((i / 14) * 6.283) * 0.125], [RED, WHITE, 0xf0c23a, 0x3d7a3a][i % 4], 6));
  for (const s of [-1, 1]) parts.push(box(0.03, 0.42, 0.006, s * 0.05, -0.04, -0.14, RED));
  return join(parts);
});
export const apron = (): THREE.Mesh => once('apron', () => join([
  paint(new THREE.CylinderGeometry(0.17, 0.262, 0.52, 9, 1, true, -0.75, 1.5).translate(0, -0.19, 0.012), WHITE), paint(new THREE.CylinderGeometry(0.262, 0.266, 0.05, 9, 1, true, -0.75, 1.5).translate(0, -0.43, 0.014), 0xd9cfe4),
]));
/** Plaited willow whip with ribbons; `big` is a `kocar`, carried over the shoulder. */
export const whip = (big = false): THREE.Mesh => once(big ? 'kocar' : 'whip', () => {
  const l = big ? 1.7 : 0.85, r = big ? 0.026 : 0.013, parts: THREE.BufferGeometry[] = [stick([0, -0.27, 0.02], [0, -0.27, l * 0.3], r, r * 0.95, WILLOW, 7)];
  for (let i = 0; i < 6; i++) parts.push(stick([0, -0.27 + i * i * 0.004, l * (0.3 + i * 0.115)], [0, -0.27 + (i + 1) ** 2 * 0.004, l * (0.415 + i * 0.115)], r * (0.95 - i * 0.12), r * (0.83 - i * 0.12), i % 2 ? WILLOW : 0xa5834e, 6));
  for (const [i, c] of [RED, 0x2f62ad, 0xf0c23a, WHITE, 0x3d8a4a].entries()) parts.push(box(0.02, big ? 0.3 : 0.16, 0.006, (i - 2) * 0.018, -0.27 + 0.144 - (big ? 0.14 : 0.07), l * (0.95 + i * 0.012), c));
  return join(parts);
});
export const basket = (): THREE.Mesh => once('basket', () => join([
  paint(new THREE.CylinderGeometry(0.16, 0.11, 0.13, 12, 1, true).translate(0, -0.42, 0.04), 0xa67c42), paint(new THREE.TorusGeometry(0.14, 0.01, 5, 14, Math.PI).translate(0, -0.36, 0.04), 0x8a6432), paint(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 12).translate(0, -0.39, 0.04), WHITE),
  ...[0xc9302c, 0x2f6fc0, 0xe9b32a, 0x3c9a55, 0x8a4aa8, 0xc9302c].map((c, i) => blob(0.032, 0.042, 0.032, [Math.cos(i * 1.05) * 0.08, -0.36, 0.04 + Math.sin(i * 1.05) * 0.08], c, 7)),
]));
export const accordion = (): THREE.Mesh => once('accordion', () => {
  const parts = [box(0.1, 0.34, 0.17, -0.21, 0.2, 0.24, 0x8c1f27), box(0.1, 0.34, 0.17, 0.21, 0.2, 0.24, 0x8c1f27), box(0.02, 0.32, 0.05, -0.27, 0.2, 0.29, WHITE)];
  for (let i = 0; i < 9; i++) parts.push(box(0.022, 0.32, 0.15, -0.14 + i * 0.035, 0.2, 0.24, i % 2 ? 0x2a2a2e : 0x55272b));
  return join(parts);
});
/** The bass stands upright with its foot at the origin and its strings towards +Z. */
export const bass = (): THREE.Mesh => once('bass', () => {
  const W = 0x8a4b22, parts = [stick([0, 0, 0], [0, 0.16, 0], 0.012, 0.012, BLACK), blob(0.34, 0.34, 0.12, [0, 0.45, 0], W, 16), blob(0.25, 0.27, 0.11, [0, 0.98, 0], W, 14), blob(0.2, 0.22, 0.1, [0, 0.74, 0], W, 12), box(0.07, 0.72, 0.03, 0, 1.38, 0.1, BLACK), stick([0, 1.1, 0.06], [0, 1.78, 0.06], 0.03, 0.026, 0x5b2f15), blob(0.05, 0.06, 0.05, [0, 1.84, 0.05], 0x5b2f15, 8), box(0.14, 0.1, 0.02, 0, 0.62, 0.13, 0xc9a26a)];
  for (let i = 0; i < 4; i++) parts.push(stick([(i - 1.5) * 0.018, 0.4, 0.14], [(i - 1.5) * 0.013, 1.76, 0.115], 0.003, 0.003, 0xe4e4e4, 3));
  for (const s of [-1, 1]) parts.push(box(0.012, 0.16, 0.01, s * 0.12, 0.66, 0.112, BLACK), stick([s * 0.03, 1.84, 0.05], [s * 0.1, 1.86, 0.05], 0.01, 0.01, 0xc9a26a));
  return join(parts);
});
/** Long pole with a fork, for pushing the maypole up. */
export const prop = (l: number): THREE.Mesh => once(`prop${l}`, () => join([stick([0, 0, 0], [0, l, 0], 0.035, 0.028, 0xb08a55, 7), stick([0, l, 0], [0.12, l + 0.2, 0], 0.022, 0.016, 0xb08a55, 5), stick([0, l, 0], [-0.12, l + 0.2, 0], 0.022, 0.016, 0xb08a55, 5)]));

/** Somebody in the dress of the village; `i` tells them apart. */
export function inKroj(i: number, girl: boolean, child = false): Humanoid {
  const v = villagerLook(i * 2 + (girl ? 1 : 0));
  const look: Look = {
    ...v, height: child ? 1.3 + (i % 3) * 0.07 : v.height, girth: Math.min(v.girth, 1.05), sleeves: 'long', top: girl ? WHITE : [0x5f8fc4, 0x24406e][i % 2], accent: girl ? RED : WHITE, beard: !child && v.beard, glasses: false,
    hair: child ? 0x6b4a2c : v.hair, hairStyle: girl ? (i % 3 === 0 ? 'bun' : 'long') : 'short', bottoms: girl ? [0x2b4f8f, 0xb02a30][i % 2] : 0x1c2233, lower: girl ? 'skirt' : 'trousers', shoes: 0x17171a,
  };
  const h = new Humanoid(look);
  if (girl) {
    h.attach('head', wreath());
    h.attach('hips', apron());
  } else h.attach('head', hat());
  return h;
}
