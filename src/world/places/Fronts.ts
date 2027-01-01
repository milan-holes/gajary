import type { BuildingData } from '../../types';
import type { Place } from '../Kit';
import type * as THREE from 'three';
import { lettering } from '../Lettering';
import { doorOf, glassDoors, type PlaceSite, type Pt } from './Rooms';

/** Both ends of a thing `half` metres to each side of its frame, for a wall one bumps into. */
export function ends(g: Place, half: number): [number, number, number, number] {
  const [a, b] = [g.p(-half, 0, 0), g.p(half, 0, 0)];
  return [a[0], a[2], b[0], b[2]];
}

/** Steel posts and lit edge of a roof over petrol pumps that the map knows as a building: its corners are measured, pumps and posts estimated. */
export function pumpRoof(site: PlaceSite, id: number, main: number): void {
  const b = site.map.buildings.find((q) => q.id === id);
  if (!b) return;
  const w = site.out.at(0, 0, 0), i = b.pts.reduce((k, p, n) => { const len = (m: number) => Math.hypot(b.pts[(m + 1) % b.pts.length][0] - b.pts[m][0], b.pts[(m + 1) % b.pts.length][1] - b.pts[m][1]); return p && len(n) > len(k) ? n : k; }, 0);
  const [p, q] = [b.pts[i], b.pts[(i + 1) % b.pts.length]], yaw = Math.atan2(q[0] - p[0], q[1] - p[1]), long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  b.pts.forEach((a, n) => { const c = b.pts[(n + 1) % b.pts.length]; site.out.quad([a[0], b.h - 0.7, a[1]], [c[0], b.h - 0.7, c[1]], [c[0], b.h + 0.02, c[1]], [a[0], b.h + 0.02, a[1]], main); });
  w.flat(b.pts, b.h - 0.7, 0xf1f3f3);
  for (const t of [-0.27, 0.27]) {
    const g = site.out.at(b.cx + Math.sin(yaw) * long * t, b.cz + Math.cos(yaw) * long * t, yaw + Math.PI / 2);
    g.box(1.1, 0.16, 3.4, 0, 0, 0, 0xc9c8c2).box(0.36, b.h - 0.7, 0.36, 0, 0, 0, 0xe4e6e6);
    for (const s of [-1.1, 1.1]) g.box(0.55, 1.75, 0.9, 0, 0.16, s, 0xf0f1f1).box(0.57, 0.5, 0.92, 0, 1.4, s, main).box(0.58, 0.3, 0.6, 0, 1, s, 0x1d2b22);
    const [u, v] = [g.p(0, 0, -1.5), g.p(0, 0, 1.5)];
    site.addWall(u[0], u[2], v[0], v[2], 0.7, 2);
  }
}

export function shopText(signs: THREE.Group, g: Place, text: string): void {
  lettering(signs, g, [text], 1.9, 0.34, 0, 1.75, 0.06, '#e9e4da', '#2f4a3c', 0, false, 320);
}

/** Shop window with closed doors, a grey canopy and the sign over it. */
export function shopFront(site: PlaceSite, b: BuildingData, door: Pt, name: string, paper: string, ink: string): void {
  const o = doorOf(b, door, 0), g = site.out.at(o.x, o.z, o.yaw);
  g.box(6, 2.9, 0.1, 0, 0, 0.05, 0x3a4a54).box(6.6, 0.18, 2.2, 0, 3.05, 1.1, 0x383d42);
  for (const x of [-3, -1.4, 1.4, 3]) g.box(0.08, 2.9, 0.12, x, 0, 0.07, 0xb4b9bd);
  glassDoors(g, 0, 0.14, 2.2, 2.4, 0x5b6166, 0x4f6a78);
  g.box(4.3, 0.96, 0.1, 0, 3.9, 0.06, 0x3a3f44);
  lettering(site.signs, g, [name], 4.2, 0.86, 0, 3.95, 0.13, paper, ink, 0, false, 384);
}
