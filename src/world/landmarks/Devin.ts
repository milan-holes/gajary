import * as THREE from 'three';
import type { Kit } from '../Kit';
import type { PlaceSite } from '../places/Rooms';
import { chance, crag } from './Crag';
import { DEVIN_WALLS } from './DevinWalls';
import type { Landmark, Pt } from './Landmark';

const STONE = [0xb7ab92, 0xaa9e86, 0xc2b79e, 0x9f947d], DARK = 0x2e2a25, STEEL = 0xe4e8ea;

/** Middle of the Maiden Tower, and height of its walls. */
export const MAIDEN = { x: 3888.6, z: 32588 } as const;

/**
 * Walls of the castle of Devín. Where they stand and how high is measured (scripts/build_devin_castle.py); which stones have fallen from the top, the colours and the openings are a guess.
 * The blown-up state is that since 1809 (published).
 */
export function devinCastle(site: PlaceSite): void {
  const kit = site.out;
  for (const wall of DEVIN_WALLS) {
    const pts = wall.map(([x, z]): Pt => [3960 + x, 32570 + z]), n = pts.length;
    const top = wall.map(([x, z, h]) => (h < 2.5 ? h * (0.7 + 0.3 * chance(x, z)) : h * (0.8 + 0.2 * chance(x, z))));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [a, b] = [pts[i], pts[j]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), col = STONE[Math.floor(chance(a[0], b[1]) * 4)];
      kit.quad([a[0], -0.6, a[1]], [b[0], -0.6, b[1]], [b[0], top[j], b[1]], [a[0], top[i], a[1]], col);
      if (l > 1) site.addWall(a[0], a[1], b[0], b[1], 0.25, Math.min(top[i], top[j]));
      // Holes of windows and loopholes in the high ones
      const low = Math.min(top[i], top[j]);
      if (l < 2.6 || low < 5 || chance(b[0], a[1]) > 0.34) continue;
      const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2 + nx * 0.05, mz = (a[1] + b[1]) / 2 + nz * 0.05, y = low * 0.5;
      const v = (s: number, h: number) => [mx + tx * s, y + h, mz + tz * s];
      kit.quad(v(-0.45, 0), v(0.45, 0), v(0.45, 1.5), v(-0.45, 1.5), DARK);
      kit.tri(v(-0.45, 1.5), v(0.45, 1.5), v(0, 2), new THREE.Color(DARK));
    }
    const col = new THREE.Color(STONE[0]);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, -z)), [])) kit.tri([pts[i][0], top[i], pts[i][1]], [pts[j][0], top[j], pts[j][1]], [pts[k][0], top[k], pts[k][1]], col);
  }
  crag(site, [3860, 32480, 4100, 32660], 0.85, [0x9a9182, 0x8a8172, 0xa79d8b, 0x7f7869]);
  maidenTower(kit);
  site.addWall(MAIDEN.x - 1.9, MAIDEN.z, MAIDEN.x + 1.9, MAIDEN.z, 3.8, 11);
  well(site);
}

/** Slim round tower on a crag of its own over the confluence. Place and width after the map, its top 178 m above the sea from the lidar; battlements and loopholes are observed in pictures, their number is a guess. */
function maidenTower(kit: Kit): void {
  const g = kit.at(MAIDEN.x, MAIDEN.z, 0.4);
  g.cyl(2.4, 1.95, 2.4, 0, -1.6, 0, STONE[3], 14).cyl(1.95, 1.9, 9.2, 0, 0.8, 0, STONE[0], 14).cyl(1.9, 2.15, 0.5, 0, 9.9, 0, STONE[1], 14);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(0.85, 1, 0.5, Math.sin(a) * 1.9, 10.4, Math.cos(a) * 1.9, STONE[i % 3], 0, a); }
  for (const [a, y] of [[0, 2.6], [1.7, 5.4], [3.3, 3.4], [4.8, 6.6]]) g.box(0.3, 1.1, 0.12, Math.sin(a) * 1.96, y, Math.cos(a) * 1.96, DARK, 0, a);
}

/** The well of the middle castle, 55 m deep (published). Its ring is seen in the aerial photo. */
export const WELL = { x: 3999.4, z: 32580.6 } as const;
function well(site: PlaceSite): void {
  const g = site.out.at(WELL.x, WELL.z, 0.3);
  g.cyl(1.75, 1.7, 0.95, 0, 0, 0, STONE[2], 16).cyl(1.3, 1.3, 0.05, 0, 0.94, 0, 0x14110f, 16);
  for (const s of [-1, 1]) g.box(0.16, 2.3, 0.16, s * 1.5, 0, 0, 0x5c3a20);
  g.box(3.3, 0.16, 0.16, 0, 2.3, 0, 0x5c3a20).bar([-1.4, 1.9, 0], [1.4, 1.9, 0], 0.11, 0x6a4326, 8).bar([0, 1.85, 0], [0, 1.1, 0], 0.02, 0x8a8478, 4).cyl(0.16, 0.2, 0.32, 0, 0.98, 0, 0x6a4326, 9);
  site.addWall(WELL.x - 1.6, WELL.z, WELL.x + 1.6, WELL.z, 3.2, 1);
}

/** Top floor of the lookout tower over the ground. */
export const LOOKOUT = 18.6;

/**
 * Lookout tower on Devínska Kobyla: three posts of steel, flights of stairs between them and seven platforms, 21 m high with 112 steps, in the old missile base (published). Foot after the map;
 * that it is white and turns like a star from floor to floor is seen in the aerial photo, how the flights run is estimated.
 */
export const lookout: Landmark = (b, kit) => {
  const g = kit.at(b.cx, b.cz, 0), R = 5.4, H = 21, at = (a: number, r: number, y: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r], third = (Math.PI * 2) / 3;
  for (let i = 0; i < 3; i++) {
    g.bar(at(i * third, R, 0), at(i * third, R, H), 0.17, STEEL, 7).bar(at(i * third + third / 2, R * 0.92, 0), at(i * third + third / 2, R * 0.92, H - 2.6), 0.13, STEEL, 7);
    for (let k = 0; k < 4; k++) g.bar(at(i * third, R, k * 5.2), at(i * third + third / 2, R * 0.92, k * 5.2 + 4.6), 0.07, STEEL, 5).bar(at(i * third + third, R, k * 5.2), at(i * third + third / 2, R * 0.92, k * 5.2 + 4.6), 0.07, STEEL, 5);
  }
  for (let f = 0; f < 7; f++) {
    const y = LOOKOUT * ((f + 1) / 7), turn = (f % 2) * (third / 2), tri = [0, 1, 2].map((i): Pt => { const p = at(turn + i * third, f === 6 ? R * 0.9 : R * 0.72, 0); return [p[0], p[2]]; });
    g.flat(tri, y, 0xaeb6ba).flat(tri, y - 0.14, 0x8d959a);
    tri.forEach((p, i) => { const q = tri[(i + 1) % 3]; for (const h of [0.55, 1.05]) g.bar([p[0], y + h, p[1]], [q[0], y + h, q[1]], 0.035, STEEL, 4); g.bar([p[0], y, p[1]], [p[0], y + 1.05, p[1]], 0.04, STEEL, 4); });
    // Flight from the floor below
    const a = at(turn, 1.9, y - LOOKOUT / 7), c = at(turn + third * 1.5, 1.9, y);
    for (let s = 0; s < 16; s++) { const t = s / 15; g.box(0.95, 0.05, 0.3, a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 0.05, a[2] + (c[2] - a[2]) * t, 0x9aa2a6, 0, turn); }
  }
};
