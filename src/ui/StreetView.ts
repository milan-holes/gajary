export interface LatLon { lat: number; lon: number }

/** From where, and in which direction, the real place is looked at. */
export interface Look extends LatLon {
  /** Degrees from north. */
  heading: number;
  /** Google's name of the panorama and the month it was taken, if they have said so. */
  pano?: string;
  date?: string;
}

const RAD = Math.PI / 180, EARTH = 111_320;

/** Metres east and north, exact enough across one street. */
const apart = (a: LatLon, b: LatLon): [number, number] => [(b.lon - a.lon) * EARTH * Math.cos(a.lat * RAD), (b.lat - a.lat) * EARTH];

export function bearing(from: LatLon, to: LatLon): number {
  const [e, n] = apart(from, to);
  return ((Math.atan2(e, n) / RAD) + 360) % 360;
}

/** Standing in the street and looking at the place; `else`: the direction if the place is in the street itself. */
export function lookFrom(stand: LatLon, at: LatLon, otherwise: number): Look {
  const [e, n] = apart(stand, at);
  return { lat: stand.lat, lon: stand.lon, heading: Math.hypot(e, n) < 1.5 ? otherwise : bearing(stand, at) };
}

/** Google's official player for one's own page. Pictures come from Google straight into the frame; the game cannot read or keep them. */
export const frameUrl = (key: string, l: Look): string => `https://www.google.com/maps/embed/v1/streetview?${new URLSearchParams({
  key, ...(l.pano ? { pano: l.pano } : { location: `${l.lat.toFixed(6)},${l.lon.toFixed(6)}` }), heading: String(Math.round(l.heading)), pitch: '3', fov: '80',
})}`;

/** The same view on Google Maps itself, which needs no key. */
export const mapsUrl = (l: Look): string => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${l.lat.toFixed(6)},${l.lon.toFixed(6)}&heading=${Math.round(l.heading)}${l.pano ? `&pano=${encodeURIComponent(l.pano)}` : ''}`;

/**
 * Where the camera of the car really stood: one free question per place looked at, and the view is aimed from there. Needs the Street View Static API on the key; without
 * it, or with nothing near, the point in the street stays.
 */
export async function refine(key: string, look: Look, at: LatLon, ask: typeof fetch = fetch): Promise<Look> {
  try {
    const r = await ask(`https://maps.googleapis.com/maps/api/streetview/metadata?${new URLSearchParams({ location: `${look.lat.toFixed(6)},${look.lon.toFixed(6)}`, radius: '40', source: 'outdoor', key })}`);
    const d = (await r.json()) as { status?: unknown; pano_id?: unknown; date?: unknown; location?: { lat?: unknown; lng?: unknown } };
    const { lat, lng } = d.location ?? {};
    if (d.status !== 'OK' || typeof d.pano_id !== 'string' || typeof lat !== 'number' || typeof lng !== 'number') return look;
    return { ...lookFrom({ lat, lon: lng }, at, look.heading), pano: d.pano_id, ...(typeof d.date === 'string' && /^\d{4}(-\d\d)?$/.test(d.date) ? { date: d.date } : {}) };
  } catch {
    return look;
  }
}
