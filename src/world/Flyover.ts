import type * as THREE from 'three';
import type { GajaryMapData, RoadData } from '../types';
import type { AddWall } from './Fences';
import { closestOnSegment } from './Footprint';
import { Kit } from './Kit';
import { beside, mainLines } from './Railway';
import type { Ridge } from './Relief';

type Pt = [number, number];

/** A road on a bridge over the railway, with a ramp at either end. */
export interface Flyover {
  ridge: Ridge;
  /** Metres along the road at which the tracks pass under it. */
  tracks: number;
}

/** The ramps are this long where the road is, m; on either side of the tracks the bridge is open for `GAP` metres. */
const CLIMB = 150, GAP = 15, SLAB = 0.7;

const lengths = (pts: Pt[]): number[] => pts.reduce<number[]>((all, p, i) => [...all, i ? all[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0], []);

/** Straight climb with rounded ends, 0 … 1. */
function climb(t: number): number {
  const e = 0.18, v = 1 / (1 - e), k = Math.max(0, Math.min(1, t));
  return k < e ? (v * k * k) / (2 * e) : k > 1 - e ? 1 - (v * (1 - k) ** 2) / (2 * e) : v * (k - e / 2);
}

export function planFlyovers(map: Pick<GajaryMapData, 'roads' | 'rails'>, wanted: { road: number; height: number }[]): Flyover[] {
  const line = wanted.length ? mainLines(map.rails ?? [])[0] ?? [] : [];
  return wanted.flatMap(({ road, height }) => {
    const r = map.roads.find((q) => q.id === road);
    if (!r) return [];
    // A point every four metres carries the height
    const fine: Pt[] = [];
    r.pts.forEach((p, i) => {
      const q = r.pts[i - 1], n = i ? Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 4)) : 1;
      for (let k = 1; k <= n; k++) fine.push(i ? [q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n] : p);
    });
    const at = lengths(fine), all = at[at.length - 1];
    let tracks = all / 2, best = Infinity;
    fine.forEach((p, i) => { for (let k = 1; k < line.length; k++) { const { d } = closestOnSegment(p[0], p[1], line[k - 1], line[k]); if (d < best) [best, tracks] = [d, at[i]]; } });
    const up = Math.min(CLIMB, tracks - GAP), down = Math.min(CLIMB, all - tracks - GAP);
    const rise = at.map((s) => height * Math.min(climb((s - (tracks - GAP - up)) / up), climb((tracks + GAP + down - s) / down)));
    return [{ tracks, ridge: { pts: fine, half: r.width / 2 + 0.9, height, rise, slope: 0.05 } }];
  });
}

/** What else is on the map there ends at the foot of the ramps: there is one height for every place, so only trains pass underneath. */
export function passUnder(map: GajaryMapData, over: Flyover[]): GajaryMapData {
  const blocked = (x: number, z: number, room: number) => over.some(({ ridge: r }) => r.pts.some((p, i) => i > 0 && Math.max(r.rise![i], r.rise![i - 1]) > 0.7 && Math.abs(p[0] - x) < 30 && closestOnSegment(x, z, r.pts[i - 1], p).d < r.half + room));
  const own = new Set(over.map((o) => o.ridge.pts[0].join()));
  const roads = map.roads.flatMap((r): RoadData[] => {
    if (own.has(r.pts[0].join()) && r.bridge) return [r];
    const parts: Pt[][] = [[]];
    r.pts.forEach((p, i) => {
      const q = r.pts[i - 1] ?? p, far = Math.hypot(p[0] - q[0], p[1] - q[1]), near = over.some((o) => o.ridge.pts.some((f) => closestOnSegment(f[0], f[1], q, p).d < 20)), n = near ? Math.max(1, Math.ceil(far / 2)) : 1;
      for (let k = 1; k <= n; k++) {
        const at: Pt = [q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n];
        if (near && blocked(at[0], at[1], r.width / 2 + 0.3)) {
          if (parts[parts.length - 1].length) parts.push([]);
        } else if (k === n || !parts[parts.length - 1].length || blocked(q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n, r.width / 2 + 0.3)) parts[parts.length - 1].push(at);
      }
    });
    const kept = parts.filter((p) => p.length > 1);
    return kept.length === 1 && kept[0].length === r.pts.length ? [r] : kept.map((pts) => ({ ...r, pts }));
  });
  return { ...map, roads, trees: map.trees?.filter(([x, z]) => !blocked(x, z, 2.5)) };
}

/** Walls of concrete beside the ramps, an open bridge over the tracks, and railings. */
export function buildFlyover({ ridge: r, tracks }: Flyover, addWall: AddWall): THREE.Object3D {
  const kit = new Kit(), g = kit.at(0, 0, 0), at = lengths(r.pts), WALL = 0xa9a59b, EDGE = 0xc2beb3, STEEL = 0x5b7f8c;
  for (const side of [1, -1]) {
    const edge = beside(r.pts, side * r.half);
    for (let i = 1; i < edge.length; i++) {
      const [p, q] = [edge[i - 1], edge[i]], [h, k] = [r.rise![i - 1], r.rise![i]];
      if (Math.max(h, k) < 0.25) continue;
      const open = Math.abs((at[i - 1] + at[i]) / 2 - tracks) < GAP - 3, low = (y: number) => (open ? y - SLAB : -0.2);
      kit.quad([p[0], low(h), p[1]], [q[0], low(k), q[1]], [q[0], k + 0.22, q[1]], [p[0], h + 0.22, p[1]], WALL);
      g.bar([p[0], h + 0.2, p[1]], [q[0], k + 0.2, q[1]], 0.14, EDGE, 5);
      g.bar([p[0], h + 1.1, p[1]], [q[0], k + 1.1, q[1]], 0.035, STEEL, 5).bar([p[0], h + 0.7, p[1]], [q[0], k + 0.7, q[1]], 0.02, STEEL, 4).bar([p[0], h, p[1]], [p[0], h + 1.1, p[1]], 0.03, STEEL, 4);
      addWall(p[0], p[1], q[0], q[1], 0.25, Math.max(h, k) + 1.1);
    }
  }
  // Slab over the tracks, and the two walls it lies on
  const [left, right] = [beside(r.pts, r.half), beside(r.pts, -r.half)];
  for (let i = 1; i < r.pts.length; i++) {
    const was = Math.abs((at[i - 1] + at[i]) / 2 - tracks) < GAP - 3, next = i + 1 < r.pts.length && Math.abs((at[i] + at[i + 1]) / 2 - tracks) < GAP - 3;
    if (was) kit.quad([left[i - 1][0], r.rise![i - 1] - SLAB, left[i - 1][1]], [left[i][0], r.rise![i] - SLAB, left[i][1]], [right[i][0], r.rise![i] - SLAB, right[i][1]], [right[i - 1][0], r.rise![i - 1] - SLAB, right[i - 1][1]], 0x8f8b82);
    if (was !== next) kit.quad([left[i][0], -0.2, left[i][1]], [right[i][0], -0.2, right[i][1]], [right[i][0], r.rise![i], right[i][1]], [left[i][0], r.rise![i], left[i][1]], WALL);
  }
  return kit.build(0, true);
}
