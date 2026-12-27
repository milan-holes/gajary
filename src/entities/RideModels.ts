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

/** Turning plate of the Calypso with its lit column. */
export const calypsoPlate = (r: number): THREE.BufferGeometry => join([
  striped(r, 0.7, 0.1, 0.3, [0x31508c, 0x3f66ab, 0x31508c, 0x4f7cc4], 32), striped(r, r, 0.26, 0.06, [YELLOW, RED, WHITE, RED], 32),
  striped(0.72, 0.5, 1.6, 0.36, [YELLOW, RED], 12), striped(0.5, 1.25, 0.5, 1.96, [WHITE, BLUE], 12), striped(1.25, 0.1, 0.5, 2.46, [RED, YELLOW], 12), blob(0.24, 0.24, 0.24, [0, 3.02, 0], YELLOW, 8),
]);
/** One of the four crosses with its four tubs for two, side by side under a high rounded back; they look along the way they fly. */
export const calypsoCross = (r: number, colour: number): THREE.BufferGeometry => {
  const parts = [round(0.42, 0.3, 0.3, 0.38, STEEL, 12), round(0.34, 0.1, 0.22, 0.68, YELLOW, 12)];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, turn = (g: THREE.BufferGeometry) => g.rotateY(-a);
    for (const e of [-0.13, 0.13]) parts.push(turn(stick([0.2, 0.52, e], [r, 0.52, e], 0.05, 0.045, STEEL)));
    parts.push(
      turn(round(0.56, 0.66, 0.34, 0.5, colour, 18).scale(1, 1, 0.92).translate(r, 0, 0)), turn(round(0.67, 0.67, 0.05, 0.84, WHITE, 18).scale(1, 1, 0.92).translate(r, 0, 0)),
      turn(blob(0.62, 0.62, 0.16, [r, 1.18, -0.5], colour, 16)), turn(blob(0.54, 0.5, 0.08, [r, 1.18, -0.38], DARK, 14)),
      turn(blob(0.42, 0.2, 0.3, [r, 0.8, 0.52], colour, 12)), turn(box(0.09, 0.2, 0.62, r, 0.84, 0.02, WHITE)),
      turn(stick([r - 0.56, 1.16, 0.3], [r + 0.56, 1.16, 0.3], 0.028, 0.028, STEEL)),
    );
    for (const e of [-0.22, 0.22]) parts.push(turn(blob(0.045, 0.045, 0.03, [r + e, 0.86, 0.8], 0xfff0b0, 6)));
  }
  return join(parts);
};
/** What stands still: skirt closing the gap under the tilted plate, steps, and the painted wall behind with its frame. +Z is the low side. */
export const calypsoStand = (r: number, lean: number, mid: number): THREE.BufferGeometry => {
  const parts: THREE.BufferGeometry[] = [], n = 32, R = r + 0.12;
  const at = (i: number): [number, number, number] => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * R, Math.max(0.06, mid - Math.sin(a) * r * Math.sin(lean)), Math.sin(a) * R * Math.cos(lean)]; };
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i), at(i + 1)], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], 0, p[2], q[0], 0, q[2], q[0], q[1], q[2], p[0], 0, p[2], q[0], q[1], q[2], p[0], p[1], p[2]], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
    g.computeVertexNormals();
    parts.push(paint(g, [RED, YELLOW, BLUE, WHITE][i % 4]));
  }
  for (const a of CALYPSO_WALL.posts) {
    const [x, z] = [Math.cos(a) * (r + 0.42), -Math.sin(a) * (r + 0.42)];
    parts.push(stick([x, 0, z], [x, CALYPSO_WALL.top + 0.1, z], 0.06, 0.05, STEEL), blob(0.12, 0.12, 0.12, [x, CALYPSO_WALL.top + 0.2, z], YELLOW, 7));
  }
  return join(parts);
};
/** Painted wall behind the ride: angles of its posts (0 = right, 90° = back), underside and top. */
export const CALYPSO_WALL = { foot: 1.1, top: 4.3, posts: Array.from({ length: 8 }, (_, i) => Math.PI * (0.12 + (0.76 * i) / 7)) };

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
