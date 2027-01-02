import * as THREE from 'three';
import type { GajaryMapData } from '../../types';
import { closestOnSegment } from '../Footprint';
import type { PlaceSite } from '../places/Rooms';
import type { Pt } from './Landmark';

/** The same number between 0 and 1 for the same spot, so that stone looks alike every time. */
export const chance = (x: number, z: number): number => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Measured height of the ground between the points of the terrain. */
export function heightOf(map: GajaryMapData): (x: number, z: number) => number {
  const t = map.terrain;
  if (!t) return () => 0;
  return (x, z) => {
    const u = Math.max(0, Math.min(t.nx - 1.001, (x - t.x0) / t.step)), v = Math.max(0, Math.min(t.nz - 1.001, (z - t.z0) / t.step)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (a: number, b: number) => t.h[b * t.nx + a] / 100;
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  };
}

/** Bare rock where the measured ground is steeper than `steep`; paths stay free. That it is rock there is known from pictures, its roughness is a guess. */
export function crag(site: PlaceSite, [x0, z0, x1, z1]: [number, number, number, number], steep: number, colours: number[]): void {
  const STEP = 4, h = heightOf(site.map), cols = colours.map((c) => new THREE.Color(c));
  const paths = site.map.roads.filter((r) => r.pts.some(([x, z]) => x > x0 - 60 && x < x1 + 60 && z > z0 - 60 && z < z1 + 60)).flatMap((r) => r.pts.slice(1).map((b, i) => [r.pts[i], b, r.width / 2 + 1.2] as const));
  const free = (x: number, z: number) => !paths.some(([a, b, w]) => closestOnSegment(x, z, a, b).d < w);
  const at = (x: number, z: number): [number, number, number] => { const k = chance(x, z), l = chance(z, x); return [x + (k - 0.5) * 2.2, 0.08 + k * l * 0.9, z + (l - 0.5) * 2.2]; };
  const grade = (x: number, z: number) => Math.hypot(h(x + STEP, z) - h(x - STEP, z), h(x, z + STEP) - h(x, z - STEP)) / (2 * STEP);
  for (let x = x0; x < x1; x += STEP) for (let z = z0; z < z1; z += STEP) {
    const m: Pt = [x + STEP / 2, z + STEP / 2];
    if (grade(...m) < steep + (chance(...m) - 0.5) * 0.25 || ![[x, z], [x + STEP, z], [x, z + STEP], [x + STEP, z + STEP], m].every(([a, b]) => free(a, b))) continue;
    const [a, b, c, d] = [at(x, z), at(x, z + STEP), at(x + STEP, z + STEP), at(x + STEP, z)], k = Math.floor(chance(z, x) * cols.length);
    site.out.tri(a, b, c, cols[k]);
    site.out.tri(a, c, d, cols[(k + 1) % cols.length]);
  }
}

/** A face of bare earth cut into a slope from `a` to `b`, up to `high` metres, with the ground running out behind it. Layers in the order of `colours` from below. */
export function scar(site: PlaceSite, a: Pt, b: Pt, high: number, colours: number[]): void {
  const h = heightOf(site.map), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 1.6), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  const up = h(mx - tz * 9, mz + tx * 9) > h(mx + tz * 9, mz - tx * 9) ? 1 : -1, nx = -tz * up, nz = tx * up, BACK: [number, number][] = [[2.6, 0.97], [5, 0.7], [9, 0.3], [13, -0.05]];
  const top = (i: number) => high * Math.sqrt(Math.max(0, Math.sin((Math.PI * i) / n))) * (0.75 + 0.25 * chance(i, high));
  const at = (i: number, v: number, y: number): [number, number, number] => { const s = (l * i) / n, w = v + (chance(i, v + high) - 0.5) * 0.7; return [a[0] + tx * s + nx * w, y, a[1] + tz * s + nz * w]; };
  const turn = (p: number[], q: number[], r: number[], col: number) => { const c = new THREE.Color(col); if (up > 0) site.out.tri(p, q, r, c); else site.out.tri(p, r, q, c); };
  const rows = [...colours.map((_, k): [number, number] => [(k * 1.3) / colours.length, k / colours.length]), [1.4, 1] as [number, number], ...BACK];
  for (let i = 0; i < n; i++) for (let k = 1; k < rows.length; k++) {
    const [[v0, y0], [v1, y1]] = [rows[k - 1], rows[k]], col = colours[Math.min(k - 1, colours.length - 1)];
    const [p, q, r, s] = [at(i, v0, top(i) * y0 - (k === 1 ? 0.3 : 0)), at(i + 1, v0, top(i + 1) * y0 - (k === 1 ? 0.3 : 0)), at(i + 1, v1, top(i + 1) * y1), at(i, v1, top(i) * y1)];
    turn(p, r, q, col);
    turn(p, s, r, col);
  }
  const c = (v: number): Pt => [nx * v, nz * v], [px, pz] = c(1.6);
  site.addWall(a[0] + tx * 2 + px, a[1] + tz * 2 + pz, b[0] - tx * 2 + px, b[1] - tz * 2 + pz, 1.6, high * 0.7);
}
