import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blob, join, paint, stick } from './Shapes';

/** Moving parts of the rides on Templ, as one geometry each with the colours in the vertices. Shapes are typical of such rides, not of one real fair. */
const WHITE = 0xf6f4ee, RED = 0xc9302c, YELLOW = 0xf2bd33, BLUE = 0x2f62ad, STEEL = 0xb7bdc3, DARK = 0x2a2c30;

const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour);
const round = (r0: number, r1: number, h: number, y: number, colour: number, sides = 24): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(r1, r0, h, sides).translate(0, y + h / 2, 0), colour);

/** Cone or ring cut into slices of two colours. */
function striped(r0: number, r1: number, h: number, y: number, colours: number[], n = 16): THREE.BufferGeometry {
  return join(Array.from({ length: n }, (_, i) => paint(new THREE.CylinderGeometry(r1, r0, h, 2, 1, true, (i / n) * Math.PI * 2, (Math.PI * 2) / n).translate(0, y + h / 2, 0), colours[i % colours.length])));
}

/** Rows of bulbs, drawn with a material of their own that lights up in the evening. */
export function bulbs(r: number, y: number, n: number, size = 0.06): THREE.BufferGeometry {
  return mergeGeometries(Array.from({ length: n }, (_, i) => new THREE.IcosahedronGeometry(size, 0).translate(Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r)));
}

/** A white swan one sits in: hollow back with a red seat, wings laid on, long neck. Faces +Z, its underside is at 0. */
export const swan = (): THREE.BufferGeometry => {
  const neck: [number, number, number][] = [[0, 0.62, 0.62], [0, 0.95, 0.96], [0, 1.28, 0.99], [0, 1.55, 0.84], [0, 1.72, 0.84], [0, 1.76, 0.97]];
  const parts = [
    blob(0.47, 0.42, 0.92, [0, 0.42, 0], WHITE, 14), blob(0.3, 0.2, 0.42, [0, 0.72, -0.82], WHITE, 10), blob(0.16, 0.12, 0.3, [0, 0.9, -1.12], WHITE, 8),
    blob(0.3, 0.3, 0.32, [0, 0.62, 0.66], WHITE, 10), blob(0.34, 0.36, 0.09, [0, 0.98, -0.42], RED, 10),
    blob(0.12, 0.11, 0.17, [0, 1.76, 0.98], WHITE, 9), stick([0, 1.75, 1.1], [0, 1.69, 1.34], 0.06, 0.02, 0xe8791e, 7), blob(0.05, 0.05, 0.06, [0, 1.8, 1.12], DARK, 6),
    stick([0, 1.02, 0.62], [0, 1.02, 0.36], 0.02, 0.02, STEEL),
  ];
  for (let i = 0; i + 1 < neck.length; i++) parts.push(stick(neck[i], neck[i + 1], 0.15 - i * 0.018, 0.13 - i * 0.018, WHITE, 10), blob(0.132 - i * 0.018, 0.132 - i * 0.018, 0.132 - i * 0.018, neck[i + 1], WHITE, 9));
  for (const s of [-1, 1]) {
    parts.push(blob(0.04, 0.03, 0.04, [s * 0.09, 1.8, 1.05], DARK, 5));
    for (let k = 0; k < 3; k++) parts.push(blob(0.07, 0.2 - k * 0.03, 0.62 - k * 0.12, [s * (0.47 + k * 0.03), 0.66 + k * 0.07, -0.22 - k * 0.12], k % 2 ? 0xe4e6e8 : WHITE, 9));
  }
  return join(parts);
};
export const swanArm = (r: number): THREE.BufferGeometry => join([stick([0.4, 0, 0.12], [r - 0.35, 0, 0.12], 0.05, 0.04, BLUE), stick([0.4, 0, -0.12], [r - 0.35, 0, -0.12], 0.05, 0.04, BLUE), box(0.12, 0.1, 0.5, r - 0.32, 0, 0, STEEL)]);
/** Middle of the swan carousel: painted drum and a small striped roof with a ball on top. */
export const swanHub = (): THREE.BufferGeometry => join([
  round(1.05, 0.95, 0.75, 0.12, BLUE), striped(0.72, 0.72, 2, 0.85, [WHITE, 0x8fc3e8, WHITE, 0xf3a9bf]), striped(2, 0.05, 0.95, 2.95, [RED, WHITE]), striped(2, 2, 0.22, 2.75, [YELLOW, BLUE]), blob(0.17, 0.17, 0.17, [0, 3.98, 0], YELLOW, 8),
]);

/** Mast and turning crown of the chain carousel. */
export const mast = (h: number): THREE.BufferGeometry => join([round(0.42, 0.3, h, 0.3, BLUE, 14), striped(1.35, 0.42, 1.2, 0.35, [WHITE, RED], 12), round(0.5, 0.5, 0.3, h - 0.5, YELLOW, 14)]);
export const crown = (r: number): THREE.BufferGeometry => {
  const parts = [striped(r + 0.45, 0.25, 1.15, 0.12, [RED, YELLOW], 16), striped(r + 0.45, r + 0.45, 0.55, -0.42, [WHITE, BLUE, WHITE, RED], 16), striped(0.9, 0.6, 0.9, -1.1, [YELLOW, RED], 12), blob(0.22, 0.22, 0.22, [0, 1.42, 0], YELLOW, 8)];
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    parts.push(stick([0, 0, 0], [Math.cos(a) * (r + 0.4), -0.05, Math.sin(a) * (r + 0.4)], 0.05, 0.04, STEEL));
  }
  return join(parts);
};
/** Seat on four chains; hangs from the origin, looks towards +Z. The seat itself is `long` below. */
export const chainSeat = (long: number, colour: number): THREE.BufferGeometry => {
  const y = -long, parts = [box(0.46, 0.05, 0.42, 0, y, 0, colour), box(0.46, 0.4, 0.05, 0, y + 0.2, -0.22, colour), stick([-0.24, y + 0.3, 0.24], [0.24, y + 0.3, 0.24], 0.012, 0.012, STEEL, 5)];
  for (const s of [-1, 1]) {
    parts.push(stick([s * 0.13, 0, 0], [s * 0.24, y + 0.75, 0], 0.011, 0.011, 0x8f969c, 4), stick([s * 0.24, y + 0.75, 0], [s * 0.24, y, 0.2], 0.01, 0.01, 0x8f969c, 4), stick([s * 0.24, y + 0.75, 0], [s * 0.24, y, -0.2], 0.01, 0.01, 0x8f969c, 4));
  }
  return join(parts);
};

/**
 * The Calypso after three pictures the user sent on 2026-12-28: a leaning cone with rays in white and sea green, cars all along its rim, each under a parasol and behind a
 * painted panel, on a stage with the name along its front, yellow steps with spots, a cash box and stars. Measures are estimated from the people in the pictures.
 */
export const CALYPSO = {
  /** Cone, where the cars sit, how many of them, how far it leans and how high its middle is. */
  r: 5.05, seat: 4.35, cars: 14, lean: 0.17, mid: 2.05,
  /** The stage: floor from here to there and how high; the way up is towards +Z. */
  deck: 1, from: 5.2, to: 5.98, half: 1.75, steps: 6.98,
  booth: { x: -2.95, z: 6.85, w: 1.7, d: 1.3 },
};
const SEA = 0x6f9ea3, FOAM = 0xe3ebe8, MAGENTA = 0xb01f7a, PURPLE = 0x6a2a94, GOLD = 0xffd21f;

/** The turning cone. Its rim is at 0, the tip in the middle is flat enough to stand on. */
export const calypsoCone = (): THREE.BufferGeometry => {
  const { r } = CALYPSO, parts = [striped(r - 1.35, 0.5, 0.95, 0.14, [FOAM, SEA], 36), round(0.52, 0.5, 0.05, 1.08, GOLD, 18), round(r, r, 0.14, 0, 0x9aa3a8, 42), striped(r + 0.01, r + 0.01, 0.16, -0.01, [GOLD, MAGENTA], 42), striped(r - 0.05, 1.2, -0.5, 0, [DARK, 0x34363c], 42)];
  return join(parts);
};
/** Car for two side by side, looking along +Z with the way out of the ride at +X. */
export const calypsoCar = (i: number): THREE.BufferGeometry => {
  const inner = [0x2f62ad, 0x1f8fc4, 0x3a55b8][i % 3], swirl = [0xe84a9a, 0xf0642c][i % 2], parts = [
    box(1.16, 0.12, 0.9, 0, 0.2, 0.05, STEEL), box(1.12, 0.1, 0.5, 0, 0.5, -0.12, RED), box(1.16, 0.62, 0.1, 0, 0.82, -0.42, RED), blob(0.58, 0.2, 0.06, [0, 1.13, -0.43], RED, 12), box(1.16, 0.32, 0.08, 0, 0.42, 0.52, WHITE),
    stick([-0.56, 0.98, 0.3], [0.56, 0.98, 0.3], 0.03, 0.03, STEEL), stick([-0.56, 0.98, 0.3], [-0.58, 0.6, -0.2], 0.025, 0.025, STEEL),
    // Bent pole and parasol, tipped outwards
    stick([-0.45, 0.4, -0.5], [-0.38, 1.7, -0.56], 0.028, 0.028, YELLOW, 6), stick([-0.38, 1.7, -0.56], [0.05, 2.18, -0.2], 0.026, 0.026, YELLOW, 6),
  ];
  // Panel at the outside: yellow edge, blue within, scrolls
  for (const [z, y, h, d] of [[0.02, 0.62, 0.42, 0.66], [0.38, 0.86, 0.42, 0.3]]) parts.push(blob(0.035, h, d, [0.63, y, z], GOLD, 16), blob(0.045, h - 0.08, d - 0.08, [0.63, y, z], inner, 16));
  // Leaves and one long scroll, as on the panels in the pictures
  for (const [y, z, h, d, turn, c] of [[0.5, -0.3, 0.09, 0.24, 0.5, swirl], [0.72, -0.12, 0.07, 0.26, -0.5, GOLD], [0.52, 0.12, 0.08, 0.24, 0.7, swirl], [0.98, 0.42, 0.18, 0.08, 0.5, swirl]]) parts.push(paint(new THREE.SphereGeometry(1, 10, 7).scale(0.025, h, d).rotateX(turn).translate(0.67, y, z), c));
  parts.push(paint(new THREE.TorusGeometry(0.17, 0.03, 6, 14, 4.4).rotateY(Math.PI / 2).translate(0.675, 0.74, 0.32), GOLD));
  const shade = join([striped(0.84, 0.06, 0.24, 0, [RED, RED, YELLOW], 18), striped(0.86, 0.84, 0.06, -0.05, [GOLD], 18), blob(0.05, 0.05, 0.05, [0, 0.27, 0], GOLD, 7)]);
  parts.push(shade.rotateZ(-0.16).translate(0.05, 2.12, -0.12));
  return join(parts);
};
/** Seen from above a five-pointed star, upright at a place. */
const star = (x: number, y: number, z: number, r: number, colour: number): THREE.BufferGeometry[] =>
  Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI * 2) / 5; return stick([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], r * 0.33, 0.01, colour, 5); });

/** What stands still: stage, its posts and rails, skirt under the leaning cone, steps with spots, cash box, stars. +Z is the low side. */
export const calypsoStand = (): THREE.BufferGeometry => {
  const { r, lean, mid, deck, from, to, half, steps, booth } = CALYPSO, parts: THREE.BufferGeometry[] = [], n = 40, R = r + 0.08;
  const at = (i: number): [number, number, number] => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * R, mid - Math.sin(a) * r * Math.sin(lean) - 0.02, Math.sin(a) * R * Math.cos(lean)]; };
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i), at(i + 1)], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], deck - 0.1, p[2], q[0], deck - 0.1, q[2], q[0], q[1], q[2], p[0], deck - 0.1, p[2], q[0], q[1], q[2], p[0], p[1], p[2]], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
    g.computeVertexNormals();
    parts.push(paint(g, [MAGENTA, PURPLE, 0x8a2390, PURPLE][i % 4]));
    // Stars on the skirt where it is high enough
    if (i % 4 === 0 && p[1] > deck + 0.9) parts.push(blob(0.13, 0.13, 0.13, [p[0], (p[1] + deck) / 2, p[2]], GOLD, 6));
  }
  parts.push(paint(new THREE.RingGeometry(from, to, 48).rotateX(-Math.PI / 2).translate(0, deck, 0), 0x9ba2a6));
  // Red posts with rails, open at the steps
  const gap = Math.asin(half / to), m = 22, post = (i: number): [number, number] => { const a = Math.PI / 2 + gap + (i / m) * (Math.PI * 2 - gap * 2); return [Math.cos(a) * (to - 0.05), Math.sin(a) * (to - 0.05)]; };
  for (let i = 0; i <= m; i++) {
    const [x, z] = post(i);
    parts.push(stick([x, 0, z], [x, deck + 1.05, z], 0.04, 0.04, RED, 7));
    if (i === m) continue;
    const [u, w] = post(i + 1);
    for (const y of [0.98, 0.55]) parts.push(stick([x, deck + y, z], [u, deck + y, w], 0.022, 0.022, STEEL, 5));
    parts.push(stick([x, deck + 0.1, z], [u, deck + 0.98, w], 0.012, 0.012, STEEL, 4));
  }
  const inner = Math.sqrt(to * to - half * half), depth = (steps - inner) / 4, dots = [0xe84a9a, 0x2fa3d8, 0xf0642c, 0x3cae5a, 0x8a4aa8];
  for (let i = 0; i < 4; i++) {
    const top = (deck * (4 - i)) / 4, z = inner + depth * (i + 0.5);
    parts.push(box(half * 2, top, depth, 0, top / 2, z, GOLD), box(half * 2, 0.02, depth, 0, top + 0.01, z, 0xb9bfc2));
    for (let k = 0; k < 9; k++) parts.push(blob(0.085, 0.085, 0.02, [-half + 0.22 + k * 0.385, top - 0.125, z + depth / 2], dots[(k * 2 + i) % 5], 9));
  }
  for (const s of [-1, 1]) {
    parts.push(stick([s * half, deck + 0.95, inner], [s * half, 0.95, steps], 0.028, 0.028, GOLD), stick([s * half, 0, steps], [s * half, 0.95, steps], 0.028, 0.028, GOLD));
    const x = s * (half + 0.12) + (s < 0 ? booth.x + 0.1 : 0.4), z = s < 0 ? booth.z - 0.2 : 5.75;
    parts.push(stick([x, 0, z], [x, 4.1, z], 0.045, 0.035, STEEL), ...star(x, 4.35, z, 0.42, s < 0 ? 0xf4a51c : 0xe84a9a), ...star(x, 4.35, z + 0.05, 0.22, WHITE));
  }
  // Cash box: painted wall below, windows, flat yellow roof
  const { x, z, w, d } = booth, f = z + d / 2;
  parts.push(box(w, 1.05, d, x, 0.525, z, GOLD), box(w - 0.1, 0.95, d - 0.1, x, 1.5, z, 0x2b3a46), box(w + 0.3, 0.22, d + 0.3, x, 2.2, z, GOLD), box(w + 0.36, 0.05, d + 0.36, x, 2.33, z, MAGENTA), box(w + 0.1, 0.06, 0.34, x, 1.06, f + 0.05, FOAM));
  for (const a of [-1, 0, 1]) for (const b of [-1, 1]) parts.push(box(0.09, 1.05, 0.09, x + a * (w / 2 - 0.045), 1.56, z + b * (d / 2 - 0.045), a ? GOLD : RED));
  [[-0.55, 0.62, 0.26, 0x2fa3d8], [0.02, 0.45, 0.33, 0x9ac93a], [0.56, 0.66, 0.22, 0xe84a9a], [0.38, 0.24, 0.15, 0xf0642c], [-0.32, 0.22, 0.13, 0x8a4aa8]].forEach(([a, y, q, c]) => parts.push(blob(q, q, 0.03, [x + a, y, f], c, 14)));
  return join(parts);
};

/** Dodgem: rubber ring, rounded body, wheel, and the pole up to the live netting. */
export const dodgem = (colour: number, up: number): THREE.BufferGeometry => {
  const ring = paint(new THREE.TorusGeometry(0.66, 0.13, 8, 20).rotateX(Math.PI / 2).scale(0.92, 1, 1.32).translate(0, 0.27, 0), DARK);
  return join([
    ring, blob(0.6, 0.3, 0.86, [0, 0.36, 0], colour, 14), blob(0.42, 0.22, 0.36, [0, 0.56, 0.5], colour, 10), blob(0.4, 0.4, 0.12, [0, 0.82, -0.48], colour, 10), blob(0.32, 0.3, 0.07, [0, 0.82, -0.4], DARK, 10),
    stick([0, 0.62, 0.5], [0, 0.86, 0.24], 0.02, 0.02, DARK), paint(new THREE.TorusGeometry(0.15, 0.018, 6, 14).rotateX(-0.75).translate(0, 0.87, 0.23), DARK),
    stick([0, 0.4, -0.66], [0, up, -0.86], 0.022, 0.014, STEEL), box(0.04, 0.04, 0.34, 0, up, -0.86, STEEL),
    blob(0.07, 0.06, 0.03, [-0.24, 0.52, 0.82], 0xfff3c4, 6), blob(0.07, 0.06, 0.03, [0.24, 0.52, 0.82], 0xfff3c4, 6),
  ]);
};

/** Car of the roller coaster for two side by side, wheels on the rails at 0. The first one carries the head of a dragon, as on many such rides. */
export const coasterCar = (colour: number, first: boolean): THREE.BufferGeometry => {
  const parts = [
    box(1.02, 0.12, 1.28, 0, 0.16, 0, DARK), box(1.06, 0.34, 1.3, 0, 0.36, 0, colour), box(0.94, 0.05, 0.52, 0, 0.5, -0.2, DARK), box(0.98, 0.62, 0.1, 0, 0.82, -0.52, colour), box(0.86, 0.46, 0.05, 0, 0.84, -0.45, DARK),
    box(1.08, 0.05, 1.32, 0, 0.54, 0, YELLOW), stick([-0.46, 0.9, 0.24], [0.46, 0.9, 0.24], 0.03, 0.03, STEEL), stick([-0.46, 0.9, 0.24], [-0.5, 0.5, 0.42], 0.025, 0.025, STEEL), stick([0.46, 0.9, 0.24], [0.5, 0.5, 0.42], 0.025, 0.025, STEEL),
    box(0.1, 0.08, 0.36, 0, 0.16, -0.78, DARK),
  ];
  for (const a of [-1, 1]) for (const b of [-0.42, 0.42]) parts.push(paint(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10).rotateZ(Math.PI / 2).translate(a * 0.38, 0.09, b), 0x4a4f54));
  if (first) {
    const green = 0x3c9a55;
    parts.push(blob(0.5, 0.3, 0.5, [0, 0.42, 0.72], green, 12), stick([0, 0.5, 0.86], [0, 0.98, 1.14], 0.24, 0.17, green, 10), blob(0.25, 0.2, 0.3, [0, 1.06, 1.24], green, 12), blob(0.19, 0.11, 0.24, [0, 1.0, 1.5], green, 10), blob(0.15, 0.03, 0.2, [0, 0.93, 1.5], RED, 8));
    for (const e of [-1, 1]) parts.push(blob(0.07, 0.08, 0.05, [e * 0.14, 1.2, 1.4], WHITE, 8), blob(0.035, 0.045, 0.03, [e * 0.14, 1.2, 1.445], DARK, 6), stick([e * 0.12, 1.2, 1.12], [e * 0.22, 1.5, 0.92], 0.05, 0.01, YELLOW, 6));
    for (let i = 0; i < 4; i++) parts.push(stick([0, 0.66 + i * 0.14, 0.8 + i * 0.09], [0, 0.88 + i * 0.14, 0.62 + i * 0.1], 0.07, 0.01, YELLOW, 5));
  }
  return join(parts);
};
