import type { MapBounds, MapMeta } from '../types';

type Meta = Pick<MapMeta, 'bounds' | 'beyond'>;

export const within = (b: MapBounds, x: number, z: number, edge = 0): boolean => x > b.minX + edge && x < b.maxX - edge && z > b.minZ + edge && z < b.maxZ - edge;

/** The village, and the parts that touch it in the west and in the east. */
export const partsOf = (meta: Meta): MapBounds[] => [meta.bounds, ...(meta.beyond ?? [])];

/** One frame round some parts, for the big map. */
export const around = (parts: MapBounds[]): MapBounds => ({ minX: Math.min(...parts.map((b) => b.minX)), maxX: Math.max(...parts.map((b) => b.maxX)), minZ: Math.min(...parts.map((b) => b.minZ)), maxZ: Math.max(...parts.map((b) => b.maxZ)) });

/** The part of the world a place lies in, or else the one nearest to it. */
export function partAt(meta: Meta, x: number, z: number): MapBounds {
  let best = meta.bounds, far = Infinity;
  for (const b of partsOf(meta)) {
    const p = into(b, x, z), d = Math.hypot(p.x - x, p.z - z);
    if (d < far) [best, far] = [b, d];
  }
  return best;
}

const into = (b: MapBounds, x: number, z: number) => ({ x: Math.max(b.minX, Math.min(b.maxX, x)), z: Math.max(b.minZ, Math.min(b.maxZ, z)) });

/** Is this in the village or in a part beside it? Where two of them touch there is no edge. */
export function insideWorld(meta: Meta, x: number, z: number): boolean {
  return partsOf(meta).some((b) => within(b, x, z)) || onSeam(meta, x, z);
}

function onSeam({ bounds: b, beyond = [] }: Meta, x: number, z: number): boolean {
  return beyond.some((o) => Math.abs(x - (o.minX < b.minX ? b.minX : b.maxX)) < 1 && z > Math.max(b.minZ, o.minZ) && z < Math.min(b.maxZ, o.maxZ));
}

/** The nearest place inside. */
export function holdInside(meta: Meta, x: number, z: number): { x: number; z: number } {
  return insideWorld(meta, x, z) ? { x, z } : into(partAt(meta, x, z), x, z);
}
