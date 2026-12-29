import * as THREE from 'three';
import type { Humanoid } from '../../entities/Humanoid';
import { join, paint, stick } from '../../entities/Shapes';
import type { Gear } from './SkateRules';

/** Metres the soles stand above the ground. */
export const LIFT: Record<Gear, number> = { board: 0.115, rollers: 0.075 };

const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const made = new Map<string, THREE.BufferGeometry>();
function piece(name: string, parts: () => THREE.BufferGeometry[]): THREE.Mesh {
  let g = made.get(name);
  if (!g) made.set(name, (g = join(parts())));
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  return m;
}

const wheel = (r: number, w: number, x: number, y: number, z: number, colour: number): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(x, y, z), colour);

/** Deck of 80 × 20 cm with nose and tail bent up, trucks and four wheels. Its middle is the origin, the length runs along z, and the wheels touch y = −0.115. */
export function skateboard(): THREE.Object3D {
  return piece('board', () => {
    const deck = (y: number, colour: number): THREE.BufferGeometry => {
      const g = new THREE.BoxGeometry(0.2, 0.008, 0.8, 4, 1, 16), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i), end = Math.max(0, Math.abs(z) - 0.26);
        // Round ends, turned up
        p.setXYZ(i, p.getX(i) * Math.sqrt(Math.max(0.02, 1 - (end / 0.145) ** 2)), p.getY(i) + y + end * end * 2.6, z);
      }
      g.computeVertexNormals();
      return paint(g, colour);
    };
    const parts = [deck(-0.004, 0x1c1c1f), deck(-0.012, 0xc23b2e)];
    for (const z of [-0.2, 0.2]) {
      parts.push(paint(new THREE.BoxGeometry(0.06, 0.035, 0.08).translate(0, -0.034, z), 0x9aa1a6), stick([-0.085, -0.082, z], [0.085, -0.082, z], 0.009, 0.009, 0xaeb4b8), paint(new THREE.BoxGeometry(0.03, 0.04, 0.035).translate(0, -0.066, z), 0x9aa1a6));
      for (const x of [-0.085, 0.085]) parts.push(wheel(0.03, 0.032, x, -0.085, z, 0xe9e2cf));
    }
    // A stripe across the underside, to be seen when the board turns in the air
    parts.push(paint(new THREE.BoxGeometry(0.19, 0.002, 0.12).translate(0, -0.018, 0), 0xf0d04a));
    return parts;
  });
}

/** Inline skates over the shoes: a high boot and four wheels in a row. */
export function strapOn(body: Humanoid): THREE.Object3D[] {
  return (['shinL', 'shinR'] as const).map((bone) => {
    const m = piece('rollers', () => [
      paint(new THREE.SphereGeometry(1, 12, 9).scale(0.058, 0.055, 0.135).translate(0, -0.43, 0.045), 0x24272c),
      stick([0, -0.455, -0.015], [0, -0.25, -0.016], 0.06, 0.064, 0x24272c, 10), stick([0, -0.255, -0.016], [0, -0.235, -0.016], 0.068, 0.068, 0xd2433a, 10),
      paint(new THREE.BoxGeometry(0.125, 0.018, 0.06).translate(0, -0.36, 0.03), 0xd2433a),
      paint(new THREE.BoxGeometry(0.026, 0.04, 0.25).translate(0, -0.5, 0.045), 0xb9c2c9),
      ...[-0.06, 0.01, 0.08, 0.15].map((z) => wheel(0.036, 0.022, 0, -0.528, z, 0x7fd3c4)),
    ]);
    body.attach(bone, m);
    return m;
  });
}
