import { describe, expect, it } from 'vitest';
import { factLines } from '../../src/ui/Report';
import { bearing, frameUrl, lookFrom, mapsUrl, refine } from '../../src/ui/StreetView';

const AT = { lat: 48.4664, lon: 16.92 }, SOUTH = { lat: 48.4662, lon: 16.92 };
const answers = (body: unknown): typeof fetch => () => Promise.resolve(new Response(JSON.stringify(body)));

describe('Street View in the report', () => {
  it('looks from the street at the house', () => {
    expect(bearing(SOUTH, AT)).toBeCloseTo(0);
    expect(bearing(AT, SOUTH)).toBeCloseTo(180);
    expect(bearing(AT, { lat: AT.lat, lon: AT.lon + 0.001 })).toBeCloseTo(90);
    expect(lookFrom(SOUTH, AT, 77).heading).toBeCloseTo(0);
    // In the middle of the street: where the player looks
    expect(lookFrom(AT, AT, 77).heading).toBe(77);
  });

  it('makes the address of Google\'s own player and of Google Maps', () => {
    const l = { ...SOUTH, heading: 12.4 };
    expect(Object.fromEntries(new URL(frameUrl('K', l)).searchParams)).toMatchObject({ key: 'K', location: '48.466200,16.920000', heading: '12' });
    const known = new URL(frameUrl('K', { ...l, pano: 'abc' })).searchParams;
    expect([known.get('pano'), known.get('location')]).toEqual(['abc', null]);
    expect(mapsUrl({ ...l, pano: 'a b' })).toContain('heading=12&pano=a%20b');
    expect(mapsUrl(l)).not.toContain('key');
  });

  it('aims from where the camera really stood, and stays put when Google does not answer', async () => {
    const look = lookFrom(SOUTH, AT, 0);
    const better = await refine('K', look, AT, answers({ status: 'OK', pano_id: 'p1', date: '2023-08', location: { lat: AT.lat, lng: AT.lon - 0.0002 } }));
    expect(better).toMatchObject({ pano: 'p1', date: '2023-08' });
    expect(better.heading).toBeCloseTo(90);
    expect(await refine('K', look, AT, answers({ status: 'ZERO_RESULTS' }))).toBe(look);
    expect(await refine('K', look, AT, () => Promise.reject(new Error('offline')))).toBe(look);
  });

  it('puts the picked facts into words', () => {
    expect(factLines({})).toEqual([]);
    expect(factLines({ floors: '2', wall: '#aabbcc' })).toHaveLength(2);
    expect(factLines({ floors: '99' })).toEqual([]);
  });
});
