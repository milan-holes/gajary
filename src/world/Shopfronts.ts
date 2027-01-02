import type { Town } from '../towns/Town';
import type { BuildingData, GajaryMapData, PoiData } from '../types';
import { closestOnSegment, pointInPolygon, type MapIndex } from './Footprint';

/** Pictures in the strip of shop windows, one bay each: `textures.walls.shop`. */
export const PANES = { clothes: 0, food: 1, cafe: 2, health: 3, goods: 4, door: 5, count: 6 } as const;
/** One bay, m. */
const BAY = 2.5;
/** What is behind the glass, by the kind of the place. Which shop sells what the map does not say, so for shops it is a guess. */
const BEHIND: Record<string, number[]> = {
  shop: [PANES.clothes, PANES.food, PANES.goods], restaurant: [PANES.cafe], cafe: [PANES.cafe], pub: [PANES.cafe], ice_cream: [PANES.cafe], clinic: [PANES.health], post_office: [PANES.goods],
};

/** A shop front on one wall of a building. */
export interface Shopfront {
  /** Wall of the map data, and from where to where on it, in metres from its first corner. */
  side: number;
  from: number;
  to: number;
  /** Bays from the first corner on. */
  bays: number[];
}

/** Where the sign of a place belongs once it has a front of its own. */
export interface Mounted { x: number; z: number; yaw: number; y: number }

/** Height of a front on this building. */
export const frontTop = (b: Pick<BuildingData, 'h'>): number => Math.min(3.3, b.h - 0.3);

/**
 * Gives every shop, café, pub and surgery of a town a glass front in the nearest wall towards a street. That the ground floors look like that is seen in Street View; on which metre of the wall the
 * front begins is estimated from the point of the place on the map.
 */
export function planShopfronts(town: Town, map: GajaryMapData, index: MapIndex): Map<PoiData, Mounted> {
  const out = new Map<PoiData, Mounted>();
  if (town.home) return out;
  const { places } = town, doors = Object.values(places?.rooms ?? {}).map((r) => r.door);
  const shut = new Set<number>([...Object.keys(town.landmarks).map(Number), ...(places?.open ?? []), ...(places?.bare ?? [])]);
  for (const p of map.pois) {
    const behind = BEHIND[p.kind];
    if (!behind || places?.signed?.has(p.name) || doors.some((d) => Math.hypot(d[0] - p.x, d[1] - p.z) < 14)) continue;
    const road = index.nearestRoad(p.x, p.z, 80, (r) => r.drivable) ?? index.nearestRoad(p.x, p.z, 60, () => true);
    let best: { d: number; b: BuildingData; side: number; at: number; len: number; nx: number; nz: number } | null = null;
    for (const b of map.buildings) {
      if (Math.abs(b.cx - p.x) > 70 || Math.abs(b.cz - p.z) > 70 || shut.has(b.id) || b.h < 2.7 || b.kind === 'shed' || b.kind === 'church' || b.kind === 'bastion' || b.blank === 'all') continue;
      const own = pointInPolygon(p.x, p.z, b.pts);
      for (let i = 0; i < b.pts.length; i++) {
        const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (len < BAY * 2 + 0.6) continue;
        const near = closestOnSegment(p.x, p.z, a, c);
        if (near.d > (own ? 26 : 9)) continue;
        let nx = -(c[1] - a[1]) / len, nz = (c[0] - a[0]) / len;
        if (pointInPolygon((a[0] + c[0]) / 2 + nx * 0.2, (a[1] + c[1]) / 2 + nz * 0.2, b.pts)) { nx = -nx; nz = -nz; }
        const away = road ? nx * (road.x - near.x) + nz * (road.z - near.z) <= 0.5 : false;
        // A wall towards the street counts more than a nearer one towards the yard or a gap between houses; its own house more than the one next door
        const shutIn = index.buildingAt(near.x + nx * 5, near.z + nz * 5) || index.buildingAt(near.x + nx * 2.5, near.z + nz * 2.5);
        const d = near.d + (away ? 14 : 0) + (own ? 0 : 6) + (shutIn ? 16 : 0);
        if (!best || d < best.d) best = { d, b, side: i, at: Math.hypot(near.x - a[0], near.z - a[1]), len, nx, nz };
      }
    }
    if (!best) continue;
    const { b, side, at, len, nx, nz } = best, [x0, z0] = b.pts[side], [x1, z1] = b.pts[(side + 1) % b.pts.length], dx = (x1 - x0) / len, dz = (z1 - z0) / len;
    const taken = [...(b.shops ?? []).filter((s) => s.side === side).map((s) => [s.from, s.to]), ...(b.ways ?? []).filter((w) => w[0] === side).map((w) => [w[1] - w[2] / 2, w[1] + w[2] / 2])];
    const free = (from: number, to: number) => from > 0.25 && to < len - 0.25 && taken.every(([f, t]) => to < f - 0.15 || from > t + 0.15)
      && [0.05, 0.35, 0.65, 0.95].every((k) => {
        const l = from + (to - from) * k, x = x0 + dx * l + nx * 0.7, z = z0 + dz * l + nz * 0.7;
        return !index.buildingAt(x, z) && !index.fenceNear(x, z, 0.5);
      });
    const n0 = p.name.length % 3 === 0 ? 4 : 3;
    search: for (const n of [n0, 3, 2]) for (const off of [0, 1.5, -1.5, 3, -3, 5, -5, 8, -8, 11, -11]) {
      const from = at - (n * BAY) / 2 + off, to = from + n * BAY;
      if (!free(from, to)) continue;
      const kind = behind[(Math.abs(Math.round(p.x * 3 + p.z * 7)) + p.name.length) % behind.length], way = n > 2 ? 1 : 0;
      (b.shops ??= []).push({ side, from, to, bays: Array.from({ length: n }, (_, k) => (k === way ? PANES.door : kind)) });
      const l = (from + to) / 2, top = frontTop(b);
      out.set(p, { x: x0 + dx * l + nx * 0.14, z: z0 + dz * l + nz * 0.14, yaw: Math.atan2(nx, nz), y: top });
      break search;
    }
  }
  return out;
}
