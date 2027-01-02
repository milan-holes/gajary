import * as THREE from 'three';
import type { GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import type { Kit } from './Kit';

const STOREY = 2.9, BAY = 3;
const PANE = 0x3a4650, FRAME = 0xe9e6df;

/** Houses over a street that goes through them, and canopies: walls with windows from the top of the passage up, a ceiling and a flat roof. Windows and pillars are made up. */
export function buildOverhead(list: NonNullable<GajaryMapData['overhead']>, kit: Kit, houseAt: (x: number, z: number) => boolean, addWall: AddWall, onStreet: (x: number, z: number) => boolean = () => false): void {
  for (const { pts, from, h, wall, roofColor } of list) {
    const signed = pts.reduce((s, [x, z], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * z, 0);
    const ring = signed > 0 ? [...pts].reverse() : pts, storeys = Math.max(1, Math.round(h / STOREY)), tile = h / storeys, low = new THREE.Color(wall).multiplyScalar(0.72);
    for (const [i, [x1, z1]] of ring.entries()) {
      const [x2, z2] = ring[(i + 1) % ring.length], len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.05) continue;
      const [dx, dz] = [(x2 - x1) / len, (z2 - z1) / len], [nx, nz] = [-dz, dx];
      // The house on both sides of the passage goes on behind this wall
      if (houseAt((x1 + x2) / 2 + nx * 0.4, (z1 + z2) / 2 + nz * 0.4)) continue;
      const at = (l: number, y: number, o = 0) => [x1 + dx * l + nx * o, y, z1 + dz * l + nz * o];
      const plate = (a: number, b: number, y0: number, y1: number, o: number, col: number | string) => kit.quad(at(a, y0, o), at(b, y0, o), at(b, y1, o), at(a, y1, o), col);
      plate(0, len, from, h, 0, wall);
      const bays = len > 2.2 ? Math.max(1, Math.round(len / BAY)) : 0;
      for (let s = 1; s < storeys; s++) for (let k = 0; k < bays; k++) {
        const c = ((k + 0.5) / bays) * len, y = s * tile + tile * 0.28;
        if (y < from + 0.2) continue;
        plate(c - 0.85, c + 0.85, y, y + tile * 0.48, 0.03, FRAME);
        plate(c - 0.77, c + 0.77, y + 0.08, y + tile * 0.48 - 0.08, 0.045, PANE);
      }
    }
    // Nothing below hangs in the air: a corner no house holds up gets a pillar (guess)
    for (const [x, z] of ring) {
      if ([[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([a, b]) => houseAt(x + a, z + b)) || onStreet(x, z)) continue;
      kit.at(x, z, 0).box(0.4, from, 0.4, 0, 0, 0, wall);
      addWall(x - 0.2, z, x + 0.2, z, 0.4, from);
    }
    const outline = ring.map(([x, z]) => new THREE.Vector2(x, z)), top = new THREE.Color(roofColor);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) {
      const [p, q, r] = [ring[a], ring[b], ring[c]], up = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]) < 0;
      const tri = (y: number, flip: boolean, col: THREE.Color) => kit.tri([p[0], y, p[1]], flip ? [r[0], y, r[1]] : [q[0], y, q[1]], flip ? [q[0], y, q[1]] : [r[0], y, r[1]], col);
      tri(h, !up, top);
      tri(from, up, low);
    }
  }
}
