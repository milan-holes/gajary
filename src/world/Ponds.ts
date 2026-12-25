import type { GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import type { Kit } from './Kit';
import { hash } from './Decorations';

/**
 * Ponds: the two called Habán and the fishing lake behind Pivovar. Shorelines from OpenStreetMap, reeds and colour after the aerial
 * photo. Nobody can swim here, so the shore stops people and cars.
 */
export function buildPonds(map: GajaryMapData, kit: Kit, addWall: AddWall): void {
  const g = kit.at(0, 0, 0);
  map.areas.filter((a) => a.kind === 'water' && a.pts.length > 2).forEach((pond, n) => {
    const { pts, cx, cz } = pond;
    const grow = (k: number): [number, number][] => pts.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz) || 1; return [x + ((x - cx) / d) * k, z + ((z - cz) / d) * k]; });
    g.flat(grow(1.3), 0.075, 0x5c6240);
    g.flat(pts, 0.095, 0x2f4a4c);
    g.flat(grow(-3), 0.105, 0x35565b);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      addWall(a[0], a[1], b[0], b[1], 0.3, 3);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0.5; s < len; s += 0.9) {
        const k = Math.round(a[0] * 7 + a[1] * 3 + s * 10);
        // Reeds in stretches, with open shore between them
        if (Math.sin((a[0] + s) * 0.13 + n) + Math.cos((a[1] - s) * 0.11) < -0.35) continue;
        const t = s / len, o = (hash(k, 1) - 0.35) * 1.6;
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, d = Math.hypot(x - cx, z - cz) || 1;
        g.plant('grass', x + ((x - cx) / d) * o, 0.06, z + ((z - cz) / d) * o, 1.1 + hash(k, 2) * 0.5, 1.3 + hash(k, 3) * 0.9, hash(k, 4) * 3, 0.72 + hash(k, 5) * 0.2);
      }
    });
    // Water lilies in the middle
    for (let i = 0; i < 26; i++) {
      const p = pts[Math.floor(hash(i, n + 50) * pts.length)], k = 0.25 + hash(i, n + 60) * 0.5;
      g.cyl(0.32, 0.32, 0.012, cx + (p[0] - cx) * k + hash(i, 70) * 3, 0.106, cz + (p[1] - cz) * k + hash(i, 71) * 3, i % 3 ? 0x5d7a3a : 0x6f8c45, 7);
    }
  });
}
