import * as THREE from 'three';
import { blob, join, paint, stick } from './Shapes';

/** Old vehicles as seen at Gajarský Fičák: kinds and colours after pictures in Gajarské noviny, shapes simplified and drawn from memory of the type. */
export type VeteranKind = 'tourer' | 'saloon' | 'beetle' | 'hvan' | 'kamion';
export interface Veteran { body: THREE.BufferGeometry; wheelR: number; wheels: [number, number][]; length: number; width: number; seat: [number, number, number] }

const BLACK = 0x17181b, CHROME = 0xc6cacf, GLASS = 0x3a4852, LEATHER = 0x6b3f28;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y + h / 2, z), c);
/** Wing over a wheel: half a ring, wider than it is thick. */
const wing = (x: number, z: number, r: number, c: number, wide = 1.5): THREE.BufferGeometry =>
  paint(new THREE.TorusGeometry(r, 0.07, 6, 12, Math.PI).rotateY(Math.PI / 2).scale(wide * 1.6, 1, 1).translate(x, r * 0.86, z), c);

/** Car of the thirties with separate wings and running boards; `open` is a tourer with the hood down. */
function prewar(colour: number, open: boolean): Veteran {
  const parts = [
    box(1.1, 0.12, 3.5, 0, 0.42, 0, BLACK), box(0.66, 0.5, 1.2, 0, 0.55, 0.98, colour), blob(0.33, 0.12, 0.62, [0, 1.04, 0.98], colour, 12),
    box(0.68, 0.62, 0.09, 0, 0.5, 1.62, CHROME), box(0.54, 0.5, 0.1, 0, 0.55, 1.63, BLACK), blob(0.05, 0.07, 0.05, [0, 1.17, 1.62], CHROME, 6),
    box(1.32, 0.56, 1.85, 0, 0.5, -0.52, colour), blob(0.66, 0.34, 0.42, [0, 0.8, -1.4], colour, 12),
    box(1.3, 0.05, 0.06, 0, 0.42, 1.86, CHROME), box(1.3, 0.05, 0.06, 0, 0.42, -1.92, CHROME),
    paint(new THREE.TorusGeometry(0.29, 0.085, 8, 16).translate(0, 0.86, -1.86), BLACK), blob(0.18, 0.18, 0.05, [0, 0.86, -1.88], colour, 10),
  ];
  for (const s of [-1, 1]) {
    parts.push(wing(s * 0.68, 1.22, 0.43, open ? BLACK : colour), wing(s * 0.68, -1.12, 0.43, open ? BLACK : colour), box(0.3, 0.05, 1.45, s * 0.7, 0.36, 0.05, BLACK));
    parts.push(blob(0.12, 0.12, 0.1, [s * 0.44, 0.95, 1.6], CHROME, 10), blob(0.09, 0.09, 0.03, [s * 0.44, 0.95, 1.69], 0xfff6d8, 8), stick([-0.44, 0.88, 1.58], [0.44, 0.88, 1.58], 0.015, 0.015, CHROME));
    parts.push(box(0.012, 0.42, 0.02, s * 0.665, 0.58, -0.2, BLACK), box(0.03, 0.03, 0.12, s * 0.68, 0.9, -0.3, CHROME));
  }
  if (open) {
    parts.push(box(1.05, 0.42, 0.14, 0, 0.92, -0.75, LEATHER, -0.15), box(1.05, 0.42, 0.14, 0, 0.92, -1.35, LEATHER, -0.15), box(1.2, 0.36, 0.02, 0, 1.06, 0.36, 0x9fb4bf, -0.2), stick([-0.6, 1.06, 0.38], [-0.6, 1.45, 0.28], 0.018, 0.018, CHROME), stick([0.6, 1.06, 0.38], [0.6, 1.45, 0.28], 0.018, 0.018, CHROME));
    parts.push(blob(0.62, 0.13, 0.24, [0, 1.13, -1.55], 0xb7a887, 10));
  } else {
    parts.push(box(1.22, 0.5, 1.62, 0, 1.06, -0.5, GLASS), blob(0.68, 0.17, 0.96, [0, 1.57, -0.52], BLACK, 14));
    for (const s of [-1, 1]) for (const z of [0.3, -0.45, -1.28]) parts.push(stick([s * 0.62, 1.04, z], [s * 0.6, 1.6, z - (z > 0 ? 0.06 : 0)], 0.035, 0.035, colour));
  }
  return { body: join(parts), wheelR: 0.36, wheels: [[0.66, 1.22], [-0.66, 1.22], [0.66, -1.12], [-0.66, -1.12]], length: 3.9, width: 1.65, seat: [-0.3, 0.38, open ? -0.55 : -0.5] };
}

function beetle(colour: number): Veteran {
  const parts = [
    blob(0.68, 0.4, 1.95, [0, 0.72, 0], colour, 18), blob(0.62, 0.52, 1.18, [0, 1.0, -0.2], colour, 18), blob(0.632, 0.24, 1.08, [0, 1.17, -0.2], GLASS, 18), blob(0.6, 0.2, 0.98, [0, 1.38, -0.22], colour, 16),
    box(1.3, 0.09, 0.05, 0, 0.4, 1.98, CHROME), box(1.3, 0.09, 0.05, 0, 0.4, -1.98, CHROME),
  ];
  for (const s of [-1, 1]) {
    for (const z of [1.2, -1.2]) parts.push(blob(0.2, 0.36, 0.5, [s * 0.66, 0.52, z], colour, 12));
    parts.push(blob(0.1, 0.12, 0.05, [s * 0.62, 0.72, 1.62], 0xfff6d8, 9), box(0.24, 0.05, 1.4, s * 0.68, 0.3, 0, BLACK), blob(0.05, 0.09, 0.03, [s * 0.62, 0.66, -1.66], 0xb3262a, 7));
    parts.push(stick([s * 0.52, 1.0, 0.72], [s * 0.4, 1.42, 0.38], 0.035, 0.035, colour), stick([s * 0.63, 1.0, -0.3], [s * 0.5, 1.45, -0.28], 0.035, 0.035, colour));
  }
  return { body: join(parts), wheelR: 0.33, wheels: [[0.62, 1.2], [-0.62, 1.2], [0.62, -1.2], [-0.62, -1.2]], length: 4.05, width: 1.55, seat: [-0.3, 0.3, 0] };
}

/** Citroën H: ribbed sheet all round, flat face. */
function hvan(colour: number): Veteran {
  const parts = [box(1.9, 1.6, 3.2, 0, 0.45, -0.55, colour), box(1.8, 0.72, 1.1, 0, 1.33, 1.45, GLASS), box(1.86, 0.1, 1.25, 0, 2.03, 1.42, colour), box(1.86, 0.9, 1.15, 0, 0.45, 1.5, colour), box(1.1, 0.72, 0.5, 0, 0.45, 2.12, colour), box(0.9, 0.5, 0.03, 0, 0.6, 2.38, BLACK)];
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) parts.push(box(0.03, 1.5, 0.05, s * 0.96, 0.5, -2.05 + i * 0.185, 0x8d969b));
  for (let i = 0; i < 9; i++) parts.push(box(0.05, 0.03, 3.1, -0.8 + i * 0.2, 2.04, -0.55, 0x8d969b));
  for (const s of [-1, 1]) parts.push(blob(0.12, 0.12, 0.06, [s * 0.72, 0.98, 2.1], 0xfff6d8, 9), wing(s * 0.86, 1.42, 0.42, colour, 1), wing(s * 0.94, -1.35, 0.42, colour, 0.8), stick([s * 0.9, 1.3, 2], [s * 0.9, 2.05, 1.9], 0.04, 0.04, colour), box(0.02, 0.5, 1.5, s * 0.97, 1.2, -0.4, 0xf1ead8));
  return { body: join(parts), wheelR: 0.35, wheels: [[0.84, 1.42], [-0.84, 1.42], [0.84, -1.35], [-0.84, -1.35]], length: 4.6, width: 1.95, seat: [-0.45, 0.6, 1.2] };
}

/** Lorry with its cab over the engine and a box behind, of the kind that LIAZ built; the strongmen pull it. Drawn from memory of the type. */
function kamion(): Veteran {
  const CAB = 0xd8611f, WALL = 0xf0ece0, STRIPE = 0x1f5fa8, parts = [
    box(0.9, 0.22, 6.3, 0, 0.72, 0, BLACK), box(2.3, 1.15, 1.75, 0, 0.85, 2.3, CAB), box(2.2, 0.78, 1.55, 0, 2, 2.25, GLASS), box(2.3, 0.2, 1.75, 0, 2.76, 2.3, CAB), box(2.1, 0.3, 0.7, 0, 2.94, 1.95, CAB),
    box(1.5, 0.42, 0.05, 0, 1.18, 3.18, BLACK), box(1.2, 0.09, 0.06, 0, 1.35, 3.2, CHROME), box(2.3, 0.34, 0.14, 0, 0.5, 3.2, 0x3a3d42),
    box(2.35, 2.5, 4.5, 0, 0.98, -1.1, WALL), box(2.37, 0.5, 4.52, 0, 1.5, -1.1, STRIPE), box(2.39, 0.1, 4.54, 0, 2.1, -1.1, CAB), box(2.2, 0.12, 0.1, 0, 0.6, -3.3, BLACK),
  ];
  for (const s of [-1, 1]) {
    parts.push(wing(s * 0.98, 2.35, 0.6, BLACK, 1.6), box(0.34, 0.2, 0.05, s * 0.86, 0.9, 3.19, 0xfff6d8), box(0.1, 0.8, 0.12, s * 1.08, 2, 3.02, CAB), box(0.1, 0.8, 0.14, s * 1.08, 2, 1.55, CAB), stick([s * 1.15, 2.5, 3.1], [s * 1.36, 2.4, 3.2], 0.02, 0.02, BLACK), box(0.05, 0.42, 0.2, s * 1.38, 1.98, 3.2, BLACK), box(0.02, 0.04, 1, s * 1.16, 1.6, 2.3, BLACK));
  }
  return { body: join(parts), wheelR: 0.52, wheels: [[0.9, 2.35], [-0.9, 2.35], [0.95, -0.9], [-0.95, -0.9], [0.95, -2.15], [-0.95, -2.15]], length: 6.5, width: 2.35, seat: [-0.5, 1.2, 1] };
}

export const veteran = (kind: VeteranKind, colour: number): Veteran =>
  kind === 'tourer' ? prewar(colour, true) : kind === 'saloon' ? prewar(colour, false) : kind === 'beetle' ? beetle(colour) : kind === 'hvan' ? hvan(colour) : kamion();
