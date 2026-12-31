import * as THREE from 'three';
import type { BuildingData } from '../../types';
import { pointInPolygon } from '../Footprint';
import { Kit, type Place } from '../Kit';

export type Pt = [number, number];

/** A building with a model of its own. The world gives it the outline as a solid wall and draws nothing else of it. */
export type Landmark = (b: BuildingData, kit: Kit) => void;

export interface Side {
  /** Frame in the middle of this wall: +X along it, +Z out of the house. */
  g: Place;
  length: number;
  a: Pt;
  b: Pt;
  /** Way the wall looks. */
  yaw: number;
}

/** The walls of an outline, each seen from outside. */
export function sides(kit: Kit, pts: Pt[], y = 0): Side[] {
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    let nx = -(b[1] - a[1]) / (length || 1), nz = (b[0] - a[0]) / (length || 1);
    if (pointInPolygon(x + nx * 0.1, z + nz * 0.1, pts)) [nx, nz] = [-nx, -nz];
    const yaw = Math.atan2(nx, nz);
    return { g: kit.at(x, z, yaw, y), length, a, b, yaw };
  });
}

/** Walls along an outline up to `h`, closed by a flat lid. */
export function block(kit: Kit, pts: Pt[], h: number, wall: number, lid: number): Side[] {
  const all = sides(kit, pts);
  for (const { a, b } of all) kit.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], wall);
  kit.at(0, 0, 0).flat(pts, h, lid);
  return all;
}

/** Opening with a round top, drawn just in front of a wall at `z`. */
export function arch(kit: Kit, g: Place, x: number, y: number, z: number, w: number, h: number, col: number): void {
  const c = new THREE.Color(col), r = w / 2, up = h - r;
  kit.quad(g.p(x - r, y, z), g.p(x + r, y, z), g.p(x + r, y + up, z), g.p(x - r, y + up, z), c);
  for (let i = 0; i < 8; i++) {
    const [s, t] = [(i / 8) * Math.PI, ((i + 1) / 8) * Math.PI];
    kit.tri(g.p(x, y + up, z), g.p(x + Math.cos(s) * r, y + up + Math.sin(s) * r, z), g.p(x + Math.cos(t) * r, y + up + Math.sin(t) * r, z), c);
  }
}

/** The same kit, with everything drawn through it made taller by `k`. For a model whose proportions are known better than its size. */
export function stretched(kit: Kit, k: number): Kit {
  const up = (p: number[]) => [p[0], p[1] * k, p[2]];
  return new (class extends Kit {
    override tri(a: number[], b: number[], c: number[], col: THREE.Color): void { kit.tri(up(a), up(b), up(c), col); }
    override quad(a: number[], b: number[], c: number[], d: number[], col: THREE.Color | number | string): void { kit.quad(up(a), up(b), up(c), up(d), col); }
  })();
}
