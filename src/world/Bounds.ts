import type { MapBounds, MapMeta } from '../types';

export const within = (b: MapBounds, x: number, z: number, edge = 0): boolean => x > b.minX + edge && x < b.maxX - edge && z > b.minZ + edge && z < b.maxZ - edge;

/** Is this in the village or in the part beside it, down to the river? Where the two touch there is no edge. */
export function insideWorld(meta: Pick<MapMeta, 'bounds' | 'river'>, x: number, z: number): boolean {
  return within(meta.bounds, x, z) || (meta.river !== undefined && within(meta.river, x, z)) || onSeam(meta, x, z);
}

function onSeam({ bounds: b, river: r }: Pick<MapMeta, 'bounds' | 'river'>, x: number, z: number): boolean {
  return r !== undefined && Math.abs(x - b.minX) < 1 && z > Math.max(b.minZ, r.minZ) && z < Math.min(b.maxZ, r.maxZ);
}

/** The nearest place inside. */
export function holdInside(meta: Pick<MapMeta, 'bounds' | 'river'>, x: number, z: number): { x: number; z: number } {
  if (insideWorld(meta, x, z)) return { x, z };
  let best = { x, z }, far = Infinity;
  for (const b of [meta.bounds, meta.river]) {
    if (!b) continue;
    const p = { x: Math.max(b.minX, Math.min(b.maxX, x)), z: Math.max(b.minZ, Math.min(b.maxZ, z)) }, d = Math.hypot(p.x - x, p.z - z);
    if (d < far) [best, far] = [p, d];
  }
  return best;
}
