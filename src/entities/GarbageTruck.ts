import * as THREE from 'three';
import { join, paint, stick } from './Shapes';

/** Refuse lorry with a press and a lift at the back: of the usual kind, orange and white; which one really comes to Gajary is not known. Origin on the ground in the middle. */
export const GARBAGE = { width: 2.4, length: 7.6, height: 3.15, wheelR: 0.5, wheels: [[0.98, 2.55], [-0.98, 2.55], [0.98, -1.35], [-0.98, -1.35], [0.98, -2.45], [-0.98, -2.45]] as [number, number][] };
/** From the middle of the truck: where one stands with a bin, where the lift takes it, and the step of the mate. */
export const REAR = { stand: -5.1, lift: -4.1, step: { x: -0.86, y: 0.5, z: -4.02 } };

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y + h / 2, z), c);
const ORANGE = 0xf07d1a, WHITE = 0xeceeea, DARK = 0x1d1f22, GREY = 0x6d747a, GLASS = 0x2b3842;

export function garbageBody(): THREE.BufferGeometry {
  const parts = [
    box(0.95, 0.26, 7, 0, 0.66, 0, DARK),
    // Cab
    box(2.3, 1.05, 1.7, 0, 0.72, 2.8, ORANGE), box(2.22, 0.86, 1.56, 0, 1.77, 2.76, GLASS), box(2.3, 0.18, 1.7, 0, 2.6, 2.78, ORANGE), box(2.32, 0.42, 0.12, 0, 0.45, 3.68, DARK), box(1.5, 0.3, 0.04, 0, 1.12, 3.66, DARK),
    // Body with ribs
    box(2.36, 2.05, 4.35, 0, 0.95, -0.35, WHITE), box(2.1, 0.12, 4.1, 0, 3, -0.4, WHITE), box(2.4, 0.3, 4.37, 0, 1.2, -0.35, ORANGE),
    // Press at the back: a sloping hood above an open trough
    box(2.36, 1.2, 1.25, 0, 1.85, -3.05, ORANGE, 0.12), box(2.36, 0.85, 0.14, 0, 0.78, -3.62, ORANGE), box(2.1, 0.7, 0.9, 0, 1.12, -3.12, DARK), box(2.4, 0.1, 0.5, 0, 0.42, -3.92, GREY),
    // Lift with its rail
    box(1.5, 0.14, 0.12, 0, 1.18, -3.76, GREY), box(1.5, 0.1, 0.1, 0, 0.78, -3.76, GREY),
    box(0.5, 0.12, 0.3, 0, 2.78, 2.4, 0xff9a1f),
  ];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) parts.push(box(0.05, 1.9, 0.08, s * 1.2, 1, 1.5 - i * 0.74, 0xd2d6d2));
    parts.push(box(1.18 - 1.1, 1.05, 0.12, s * 1.11, 1.68, 3.55, ORANGE), box(0.08, 0.95, 0.14, s * 1.11, 1.72, 1.98, ORANGE), box(0.36, 0.22, 0.05, s * 0.86, 0.84, 3.67, 0xfff6d8), box(0.05, 0.5, 0.22, s * 1.36, 1.8, 3.72, DARK));
    parts.push(stick([s * 1.16, 2.45, 3.55], [s * 1.36, 2.3, 3.72], 0.02, 0.02, DARK), box(0.42, 0.06, 1.15, s * 1.02, 1.06, 2.55, DARK), box(0.42, 0.06, 2.3, s * 1.02, 1.06, -1.9, DARK));
    // Handrail of the man on the step
    parts.push(stick([s * 1.24, 1.15, -3.66], [s * 1.24, 2.35, -3.6], 0.022, 0.022, 0xe9c22a), box(0.16, 0.16, 0.05, s * 1.02, 0.6, -3.72, 0xb3262a));
    for (let i = 0; i < 4; i++) parts.push(box(0.05, 0.14, 0.02, s * 1.0 - 0.18 + i * 0.12, 0.8, -3.7, i % 2 ? 0xd8232a : 0xf4f4f0));
  }
  return join(parts);
}

export const BIN_COLOURS = [0x24272a, 0x2f5a3b, 0x24272a, 0x3a3e42];
/** The bin of 120 litres on two wheels, its handle towards -z. White here; the copies are coloured. */
export function binBody(): THREE.BufferGeometry {
  const shell = new THREE.CylinderGeometry(0.33, 0.26, 0.82, 4).rotateY(Math.PI / 4).translate(0, 0.49, 0);
  return join([
    paint(shell, 0xffffff), box(0.5, 0.06, 0.55, 0, 0.9, 0, 0xe2e2e2, -0.05), box(0.4, 0.035, 0.05, 0, 0.9, -0.31, 0xd0d0d0),
    ...[-1, 1].map((s) => paint(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 10).rotateZ(Math.PI / 2).translate(s * 0.22, 0.1, -0.2), 0x202020)),
  ]);
}
