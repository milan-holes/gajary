import { TOWNS, type TownId } from '../towns';

/** How the player gets from one place to another. */
export type Way = 'road' | 'bus' | 'train' | 'tram' | 'map' | 'air';

/**
 * What the player takes along. Every place is a map of its own and only one of them is in memory, so the page loads anew; money, crowns and
 * all other progress are in the settings anyway.
 */
export interface Trip {
  from: TownId;
  to: TownId;
  way: Way;
  hour: number;
  hp: number;
  wanted: number;
  /** Exactly here, instead of at the end of the road or the first place of the town. */
  at?: { x: number; z: number; yaw?: number; label: string };
  /** Where the road left the other map: all maps share their coordinates, so it goes on at the nearest way in. */
  gate?: { x: number; z: number };
  /** Flown over the edge of the other map: it goes on here, this high. */
  air?: { x: number; y: number; z: number; yaw: number };
  /** The vehicle the player sat in. */
  car?: { kind: string; colour: number; plate: string; hp: number; speed: number };
  /** Number of the bus or tram line. */
  line?: string;
  /** The player drives the tram. */
  drives?: boolean;
}

const KEY = 'gta-gajary-trip';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function pack(trip: Trip, store: Store = sessionStorage): boolean {
  try {
    store.setItem(KEY, JSON.stringify(trip));
    return true;
  } catch {
    return false;
  }
}

/** The trip that is under way to this place. It is taken only once: a reload afterwards shows the start screen as always. */
export function unpack(here: TownId, store: Store = sessionStorage): Trip | null {
  try {
    const t = JSON.parse(store.getItem(KEY) ?? 'null') as Trip | null;
    store.removeItem(KEY);
    return t && t.to === here && t.from in TOWNS && Number.isFinite(t.hour) ? t : null;
  } catch {
    return null;
  }
}

/** Hours of the game for the road between two maps: 60 km/h, by bus 40, by stopping train 65, by tram 25, by helicopter 170. */
export const hoursOnRoad = (km: number, way: Way): number => km / (way === 'bus' ? 40 : way === 'train' ? 65 : way === 'tram' ? 25 : way === 'air' ? 170 : 60);

/** Kilometres from one place to the other by the shortest way over the roads that lead on. */
export function distance(from: TownId, to: TownId): number {
  const far = new Map<TownId, number>([[from, 0]]);
  for (const [id, km] of far) for (const l of TOWNS[id].links) if ((far.get(l.to) ?? Infinity) > km + l.km + 1.5) {
    far.delete(l.to);
    far.set(l.to, km + l.km + 1.5);
  }
  return far.get(to) ?? 0;
}

/** In which place a point lies; all maps share the coordinates of Gajary. */
export function townAt(x: number, z: number): TownId {
  for (const t of Object.values(TOWNS)) if (!t.home && x >= t.area[0] && z >= t.area[1] && x <= t.area[2] && z <= t.area[3]) return t.id;
  return 'gajary';
}

/** The other place whose map goes on here; `null` over land nobody has drawn. */
export const beyond = (x: number, z: number, here: TownId): TownId | null =>
  Object.values(TOWNS).find((t) => t.id !== here && x >= t.area[0] && z >= t.area[1] && x <= t.area[2] && z <= t.area[3])?.id ?? null;
