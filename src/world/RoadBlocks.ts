import type { GajaryMapData, RoadData } from '../types';
import type { AddWall } from './Fences';
import type { Kit } from './Kit';
import { insideWorld, within } from './Bounds';
import type { Link } from '../towns/Town';

type Pt = [number, number];

/** Police roadblock where a road leaves the map. */
export interface RoadBlock {
  /** The road goes on into the next place: no barrier, only a board. */
  link?: Link;
  road: number;
  /** Height over the plain: some roads leave the map on a bridge. */
  y: number;
  x: number;
  z: number;
  /** Direction from the barrier back into the village. */
  yaw: number;
  width: number;
  /** 2 = street with two cars and two officers, 1 = paved lane with one of each, 0 = field track with a barrier only. */
  size: 0 | 1 | 2;
  cars: { x: number; z: number; yaw: number }[];
  officers: { x: number; z: number; yaw: number }[];
}

/** Metres of road between the barrier and the edge of the map: room for the cars behind it. */
export const SETBACK = 13;

const rank = (r: RoadData): 0 | 1 | 2 => (r.name || ['primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(r.type) ? 2 : ['asphalt', 'concrete', 'concrete:plates'].includes(r.surface) ? 1 : 0);

/** Every place where a drivable road crosses the edge of the map, seen from the map data alone. */
export function planRoadBlocks(map: Pick<GajaryMapData, 'roads' | 'meta'>, links: Link[] = []): RoadBlock[] {
  const inside = ([x, z]: Pt) => insideWorld(map.meta, x, z);
  const found: RoadBlock[] = [];
  // Of two that meet at the edge the street with a name counts, not the slip road that joins it
  const roads = map.roads.filter((r) => r.drivable).sort((p, q) => rank(q) - rank(p) || Number(!p.name) - Number(!q.name));
  for (const road of roads) for (let i = 0; i + 1 < road.pts.length; i++) {
    if (inside(road.pts[i]) === inside(road.pts[i + 1])) continue;
    const forward = inside(road.pts[i]);
    const [a, c] = forward ? [road.pts[i], road.pts[i + 1]] : [road.pts[i + 1], road.pts[i]];
    // Point on the edge
    let [lo, hi] = [0, 1];
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      if (inside([a[0] + (c[0] - a[0]) * m, a[1] + (c[1] - a[1]) * m])) lo = m;
      else hi = m;
    }
    // Back along the road from there
    let at: Pt = [a[0] + (c[0] - a[0]) * lo, a[1] + (c[1] - a[1]) * lo], from = at, left = SETBACK;
    for (let k = forward ? i : i + 1; left > 0 && k >= 0 && k < road.pts.length; k += forward ? -1 : 1) {
      const p = road.pts[k], d = Math.hypot(p[0] - at[0], p[1] - at[1]);
      if (d < 0.01) continue;
      from = at;
      const t = Math.min(1, left / d);
      at = [at[0] + (p[0] - at[0]) * t, at[1] + (p[1] - at[1]) * t];
      left -= d;
      if (left > 0 && (forward ? k === 0 : k === road.pts.length - 1)) {
        // The way ends here, the street goes on: in the piece that leads on straightest
        const ahead = [at[0] - from[0], at[1] - from[1]], size = Math.hypot(ahead[0], ahead[1]) || 1;
        const on = roads.filter((r) => r !== road).flatMap((r) => [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]])
          .filter(([q]) => Math.hypot(q[0] - at[0], q[1] - at[1]) < 0.3)
          .map(([q, n]) => { const long = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1; return { n, long, straight: ((n[0] - q[0]) * ahead[0] + (n[1] - q[1]) * ahead[1]) / long / size }; })
          .sort((p, q) => q.straight - p.straight)[0];
        if (on && on.straight > 0.8) {
          const t = Math.min(1, left / on.long);
          from = at;
          at = [at[0] + (on.n[0] - at[0]) * t, at[1] + (on.n[1] - at[1]) * t];
        }
      }
    }
    if (found.some((f) => Math.hypot(f.x - at[0], f.z - at[1]) < 20)) continue;
    const yaw = Math.atan2(at[0] - from[0], at[1] - from[1]);
    // Out in the fields a barrier will do, except on the main roads
    const size = within(map.meta.bounds, a[0], a[1]) || /primary|secondary|tertiary/.test(road.type) ? rank(road) : 0;
    const link = size === 2 ? links.find((l) => Math.hypot(l.x - at[0], l.z - at[1]) < (l.within ?? 60)) : undefined;
    if (link) {
      found.push({ link, road: road.id, y: 0, x: at[0], z: at[1], yaw, width: road.width, size, cars: [], officers: [] });
      continue;
    }
    const place = (u: number, v: number, turn: number) => ({ x: at[0] + Math.cos(yaw) * u + Math.sin(yaw) * v, z: at[1] - Math.sin(yaw) * u + Math.cos(yaw) * v, yaw: yaw + turn });
    found.push({
      road: road.id, y: 0, x: at[0], z: at[1], yaw, width: road.width, size,
      cars: size === 2 ? [place(-2.6, -3.6, 1.25), place(2.7, -5.6, -1.3)] : size === 1 ? [place(0.3, -4, 1.3)] : [],
      officers: size === 2 ? [place(-road.width / 2 - 0.9, 1.5, 0.15), place(1.6, 1.3, -0.1)] : size === 1 ? [place(-road.width / 2 - 0.7, 1.4, 0.2)] : [],
    });
  }
  return found;
}

/** Barriers, cones and boards. The blocks are part of the game, not of the real village. */
export function buildRoadBlocks(blocks: RoadBlock[], kit: Kit, small: Kit, addWall: AddWall, board: (x: number, z: number, y: number, yaw: number) => void, lift: (b: RoadBlock) => number = () => 0): void {
  const RED = 0xcf2230, WHITE = 0xf4f3ee;
  for (const b of blocks) {
    const up = lift(b), g = kit.at(b.x, b.z, b.yaw, up), s = small.at(b.x, b.z, b.yaw, up);
    const half = b.width / 2 + 1.6;
    const [p, q] = [g.p(-half, 0, 0), g.p(half, 0, 0)];
    const wall = addWall(p[0], p[2], q[0], q[2], 0.5, up + 3);
    if (up > 1) Object.assign(wall, { deck: true, base: up - 1 });
    const count = Math.max(2, Math.round((half * 2) / 2.3)), w = (half * 2) / count;
    for (let i = 0; i < count; i++) {
      const x = -half + (i + 0.5) * w, z = i % 2 ? 0.12 : -0.12;
      for (const e of [-w / 2 + 0.16, w / 2 - 0.16]) g.box(0.06, 1.12, 0.06, x + e, 0, z, 0x6b7075).box(0.07, 0.06, 0.62, x + e, 0, z, 0x3a3d40);
      const n = Math.round((w - 0.1) / 0.28), each = (w - 0.1) / n;
      for (const y of [0.86, 0.42]) for (let k = 0; k < n; k++) g.box(each, 0.24, 0.05, x - (w - 0.1) / 2 + (k + 0.5) * each, y, z + 0.05, (k + i) % 2 ? WHITE : RED);
      s.cyl(0.07, 0.07, 0.12, x, 1.12, z, 0xf0a020, 7);
    }
    for (let i = 0; i < 4 + b.size; i++) {
      const x = -half + 0.5 + (i * (half * 2 - 1)) / (3 + b.size), z = 2.4 + (i % 2) * 0.5;
      s.box(0.36, 0.03, 0.36, x, 0.12, z, 0x26282b).cyl(0.14, 0.03, 0.5, x, 0.15, z, 0xe8601c, 9).cyl(0.105, 0.08, 0.1, x, 0.34, z, WHITE, 9);
    }
    // STOP board on two legs beside the carriageway
    const x = half + 0.75;
    for (const e of [-0.55, 0.55]) g.box(0.06, 1.9, 0.06, x + e, 0, 0.6, 0x6b7075);
    const at = g.p(x, 0, 0.66);
    board(at[0], at[2], up + 1.45, b.yaw);
  }
}
