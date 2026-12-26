import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from './Humanoid';
import { blob, join, paint, stick } from './Shapes';

/** Costumes for Halloween, sewn at home: all invented. Pieces hang on the bones of an ordinary figure; measures are those of a grown-up, the figure is scaled down as a whole. */
const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/** What glows: candle light behind carved eyes. */
const glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
cloth.userData.bare = 1;
const made = new Map<string, THREE.BufferGeometry>();
const once = (key: string, mat: THREE.Material, make: () => THREE.BufferGeometry[]): THREE.Mesh => {
  let g = made.get(key);
  if (!g) made.set(key, (g = join(make())));
  const m = new THREE.Mesh(g, mat);
  m.castShadow = mat === cloth;
  return m;
};
const BLACK = 0x17151c, ORANGE = 0xe0701a, FLAME = 0xffc84a, BONE = 0xeeeade;
const tube = (top: number, bottom: number, h: number, y: number, z: number, c: number, sides = 14): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(top, bottom, h, sides, 1, true).translate(0, y, z), c);

/** Eyes, nose and grin on a round pumpkin of radius `r`, standing a little off its skin. */
function grin(r: number, y: number, z: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], at = (a: number, h: number): THREE.Vector3 => {
    const k = Math.sqrt(Math.max(0, 1 - (h / (r * 0.84)) ** 2)) * r * 1.035;
    return new THREE.Vector3(Math.sin(a) * k, y + h, z + Math.cos(a) * k);
  };
  const tri = (...p: [number, number][]): void => {
    const g = new THREE.BufferGeometry().setFromPoints(p.map(([a, h]) => at(a, h * r)));
    g.computeVertexNormals();
    out.push(paint(g, FLAME));
  };
  for (const s of [-1, 1]) tri([s * 0.2, 0.12], [s * 0.62, 0.12], [s * 0.41, 0.46]);
  tri([-0.09, -0.06], [0.09, -0.06], [0, 0.1]);
  for (let i = -4; i < 4; i++) {
    const a = i * 0.17, b = a + 0.17, low = (v: number) => -0.42 + v * v * 0.42;
    tri([a, low(a)], [b, low(b)], [b, low(b) + 0.2]);
    if (i % 2) tri([a, low(a)], [b, low(b) + 0.2], [a, low(a) + 0.2]);
  }
  return out;
}
const flesh = (r: number, y: number, z: number): THREE.BufferGeometry[] => [
  ...Array.from({ length: 9 }, (_, i) => blob(r * 0.42, r * 0.84, r * 0.5, [Math.sin(i * 0.698) * r * 0.55, y, z + Math.cos(i * 0.698) * r * 0.5], i % 2 ? ORANGE : 0xd2640f, 9)),
  stick([0, y + r * 0.7, z], [r * 0.12, y + r * 1.12, z], r * 0.13, r * 0.08, 0x4f6b2a, 6),
];
/** A carved pumpkin of radius `r` with its foot at the origin and its face towards +Z: flesh, and what glows. */
export const pumpkin = (r: number): THREE.BufferGeometry[] => [join(flesh(r, r * 0.8, 0)), join(grin(r, r * 0.8, 0))];
export const GLOW = glow, CLOTH = cloth;

/** Lantern in the hand. */
export function lantern(): THREE.Group {
  const g = new THREE.Group();
  g.add(once('lantern', cloth, () => [...flesh(0.12, -0.47, 0.03), stick([-0.1, -0.41, 0.03], [0, -0.28, 0.03], 0.005, 0.005, BLACK, 4), stick([0.1, -0.41, 0.03], [0, -0.28, 0.03], 0.005, 0.005, BLACK, 4)]), once('lantern!', glow, () => grin(0.12, -0.47, 0.03)));
  return g;
}

const cape = (c: number, lining: number): THREE.Mesh => once(`cape${c}`, cloth, () => [
  paint(new THREE.CylinderGeometry(0.2, 0.44, 0.98, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76).translate(0, -0.1, 0.02), c), paint(new THREE.CylinderGeometry(0.19, 0.42, 0.97, 12, 1, true, Math.PI * 0.63, Math.PI * 0.74).translate(0, -0.1, 0.03), lining),
  paint(new THREE.CylinderGeometry(0.17, 0.1, 0.16, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8).translate(0, 0.46, -0.01), lining),
]);

export const MASKS = ['ghost', 'witch', 'pumpkin', 'skeleton', 'vampire', 'devil', 'mummy'] as const;
export type Mask = (typeof MASKS)[number];

const DRESS: Record<Mask, Partial<Look>> = {
  ghost: { top: 0xf0efe9, bottoms: 0xf0efe9, sleeves: 'long' },
  witch: { build: 'f', top: BLACK, bottoms: 0x3b2355, lower: 'skirt', sleeves: 'long', hair: 0x7c3a1a, hairStyle: 'long' },
  pumpkin: { top: 0x2c5a2c, bottoms: BLACK, sleeves: 'long' },
  skeleton: { top: 0x101013, bottoms: 0x101013, shoes: 0x101013, hair: 0x101013, sleeves: 'long', skin: BONE },
  vampire: { top: 0xf2efe8, accent: 0x8a1420, bottoms: BLACK, hair: 0x0c0c0e, hairStyle: 'short', sleeves: 'long', skin: 0xe6ddd8 },
  devil: { top: 0xb01c1c, bottoms: 0x8a1414, shoes: BLACK, sleeves: 'long', skin: 0xd06050 },
  mummy: { top: 0xe3dcc6, bottoms: 0xddd5bd, shoes: 0xd2c9ae, skin: 0xe0d8c0, hair: 0xe0d8c0, hairStyle: 'bald', sleeves: 'long' },
};

/** Somebody in a mask; `i` tells them apart. Children are between 1.15 and 1.45 m tall. */
export function masked(mask: Mask, i: number, child = true): Humanoid {
  const v = villagerLook(i * 3 + 700);
  const h = new Humanoid({ ...v, beard: false, glasses: false, girth: 1, lower: 'trousers', hairStyle: v.hairStyle === 'bald' || v.hairStyle === 'scarf' ? 'short' : v.hairStyle, height: child ? 1.15 + ((i * 7) % 7) * 0.05 : v.height, ...DRESS[mask] });
  if (mask === 'ghost') {
    // A bed sheet with holes for the eyes, down to the knees
    h.attach('spine', once('sheet', cloth, () => [
      blob(0.15, 0.15, 0.16, [0, 0.62, 0], 0xf4f3ee, 14), tube(0.148, 0.27, 0.26, 0.46, 0, 0xf4f3ee, 16), tube(0.27, 0.34, 0.55, 0.06, 0, 0xefeee8, 16), tube(0.34, 0.41, 0.34, -0.38, 0, 0xeae9e2, 11),
      ...[-1, 1].map((s) => blob(0.032, 0.046, 0.02, [s * 0.052, 0.62, 0.147], BLACK, 8)), blob(0.03, 0.045, 0.016, [0, 0.51, 0.168], BLACK, 8),
    ]));
  } else if (mask === 'witch') {
    h.attach('head', once('witch', cloth, () => [
      paint(new THREE.CylinderGeometry(0.25, 0.26, 0.012, 18).translate(0, 0.21, 0), BLACK), tube(0.05, 0.125, 0.26, 0.34, 0, BLACK), stick([0, 0.46, 0], [0.09, 0.66, -0.05], 0.05, 0.006, BLACK, 8),
      tube(0.126, 0.13, 0.04, 0.235, 0, 0x7d3fb0), stick([0, 0.12, 0.1], [0, 0.09, 0.19], 0.02, 0.004, 0x7da05a, 6),
    ]));
    h.attach('spine', cape(BLACK, 0x3b2355));
  } else if (mask === 'pumpkin') {
    h.attach('head', once('head', cloth, () => flesh(0.21, 0.15, 0)));
    h.attach('head', once('head!', glow, () => grin(0.21, 0.15, 0)));
    h.attach('spine', cape(0x2c5a2c, 0x1d3d1d));
  } else if (mask === 'skeleton') {
    h.attach('spine', once('ribs', cloth, () => [
      stick([0, -0.02, 0.135], [0, 0.36, 0.118], 0.014, 0.014, BONE, 6), ...[0.08, 0.16, 0.24, 0.32].flatMap((y) => [-1, 1].map((s) => stick([0, y, 0.135], [s * 0.13, y + 0.03, 0.085], 0.013, 0.01, BONE, 5))),
    ]));
    h.attach('head', once('skull', cloth, () => [
      blob(0.098, 0.115, 0.115, [0, 0.19, 0.002], BONE, 14), blob(0.06, 0.045, 0.07, [0, 0.08, 0.05], BONE, 10), ...[-1, 1].map((s) => blob(0.03, 0.033, 0.02, [s * 0.04, 0.175, 0.103], BLACK, 8)), blob(0.011, 0.02, 0.01, [0, 0.125, 0.114], BLACK, 6),
      ...[-2, -1, 0, 1, 2].map((k) => paint(new THREE.BoxGeometry(0.004, 0.03, 0.006).translate(k * 0.013, 0.08, 0.121), BLACK)),
    ]));
  } else if (mask === 'vampire') {
    h.attach('spine', cape(BLACK, 0x9c1622));
    h.attach('head', once('fangs', cloth, () => [-1, 1].map((s) => stick([s * 0.012, 0.1, 0.099], [s * 0.012, 0.082, 0.101], 0.004, 0.001, 0xffffff, 4))));
  } else if (mask === 'devil') {
    h.attach('head', once('horns', cloth, () => [-1, 1].flatMap((s) => [stick([s * 0.055, 0.25, 0.04], [s * 0.095, 0.33, 0.05], 0.022, 0.014, 0x2a1512, 7), stick([s * 0.095, 0.33, 0.05], [s * 0.08, 0.4, 0.07], 0.014, 0.002, 0x2a1512, 7)])));
    h.attach('hips', once('tail', cloth, () => [stick([0, 0, -0.12], [0, -0.3, -0.3], 0.014, 0.012, 0x8a1414, 6), stick([0, -0.3, -0.3], [0, -0.22, -0.5], 0.012, 0.01, 0x8a1414, 6), blob(0.035, 0.05, 0.012, [0, -0.2, -0.53], 0x8a1414, 6)]));
    h.attach('spine', cape(0x6e1010, 0xb01c1c));
  } else {
    h.attach('head', once('wrap', cloth, () => [
      ...[0.06, 0.1, 0.2, 0.235, 0.27].map((y, k) => paint(new THREE.TorusGeometry(0.083 - Math.max(0, y - 0.2) * 0.35, 0.021, 6, 16).rotateX(Math.PI / 2 + (k % 2 ? 0.12 : -0.1)).scale(1, 1, 1.18).translate(0, y, 0.004), k % 2 ? 0xe9e2cd : 0xd8cfb4)),
    ]));
    h.attach('spine', once('wound', cloth, () => [0.02, 0.1, 0.18, 0.27, 0.35].map((y, k) => paint(new THREE.TorusGeometry(0.165, 0.02, 5, 18).rotateX(Math.PI / 2 + (k % 2 ? 0.2 : -0.16)).scale(1, 1, 0.72).translate(0, y, 0.005), k % 2 ? 0xe9e2cd : 0xcfc6aa))));
  }
  return h;
}
