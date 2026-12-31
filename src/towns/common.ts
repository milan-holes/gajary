import type { StreetProfile, Town } from './Town';

const FENCES: StreetProfile['fences'] = ['masonry', 'wood', 'concrete'];

/** Paved on both sides, as the aerial photographs show it of nearly every street of the town (estimated for the single street). */
export const PAVED: Town['plain'] = { major: { walk: { side: 'both', verge: 0.2 }, kerb: true, fences: FENCES }, minor: { walk: { side: 'both', verge: 0.2 }, kerb: true, fences: FENCES } };

/** What the smaller villages have in common until somebody has seen more of them: a pavement along the through road only (estimated). */
export const VILLAGE = {
  home: false,
  streets: {},
  plain: { major: { walk: { side: 'both', verge: 1.2 }, kerb: true, fences: FENCES }, minor: { fences: FENCES } } as Town['plain'],
  zones: [], ramps: [], crowns: [],
} satisfies Partial<Town>;
