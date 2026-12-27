import { CARD, RING, type Distance } from '../world/ShootingRange';

/**
 * The guns of the shooting range. That the club shoots historical muzzle-loaders at 50 and 100 m and holds matches with service pistols is known from its notices;
 * its shooters bring their own, so that one can borrow a gun here is invented. So are the choice, how they shake and kick, and the prizes.
 */
export type GunId = 'pistol' | 'revolver' | 'smallbore' | 'musket' | 'rifle';

export interface Gun {
  id: GunId;
  sk: string;
  en: string;
  distance: Distance;
  shots: number;
  /** Seconds until the next shot. */
  load: number;
  /** How far the hand wanders, in rings of the target. */
  shake: number;
  /** Rings the shot throws the aim up. */
  kick: number;
  /** Spread of the barrel itself, in rings. */
  spread: number;
  /** Degrees one sees through the sights. */
  fov: number;
  /** Black powder: a cloud that hides the target for a while. */
  smoke: boolean;
  scope: boolean;
  /** Loudness, 1 is the pistol. */
  bang: number;
}

export const GUNS: Gun[] = [
  { id: 'pistol', sk: 'Pištoľ 9 mm', en: '9 mm pistol', distance: 25, shots: 10, load: 0.45, shake: 2.6, kick: 5, spread: 0.35, fov: 5.6, smoke: false, scope: false, bang: 1 },
  { id: 'revolver', sk: 'Perkusný revolver .44', en: '.44 percussion revolver', distance: 25, shots: 6, load: 1.1, shake: 2.9, kick: 7, spread: 0.6, fov: 5.6, smoke: true, scope: false, bang: 1.15 },
  { id: 'smallbore', sk: 'Malokalibrovka .22', en: '.22 small-bore rifle', distance: 50, shots: 10, load: 1.2, shake: 1.5, kick: 0.8, spread: 0.2, fov: 2.8, smoke: false, scope: false, bang: 0.45 },
  { id: 'musket', sk: 'Perkusná puška (predovka)', en: 'Percussion muzzle-loader', distance: 50, shots: 5, load: 3.6, shake: 1.8, kick: 9, spread: 0.55, fov: 2.8, smoke: true, scope: false, bang: 1.4 },
  { id: 'rifle', sk: 'Guľovnica s ďalekohľadom', en: 'Hunting rifle with a scope', distance: 100, shots: 5, load: 2, shake: 1.9, kick: 10, spread: 0.25, fov: 1.35, smoke: false, scope: true, bang: 1.6 },
];

/** What one series costs: the club asked €5 for a discipline at its match in 2019. */
export const FEE = 5;

/** Points of a shot that lands this far from the middle, in metres; a hole that touches a line counts for the better ring. */
export const points = (x: number, y: number, bullet = 0.0045): number => {
  if (Math.abs(x) > CARD.w / 2 || Math.abs(y) > CARD.h / 2) return 0;
  return Math.max(0, Math.min(10, 11 - Math.ceil(Math.max(1e-9, Math.hypot(x, y) - bullet) / RING)));
};

/** Seconds one can hold the breath before the hand gets worse than before. */
export const BREATH = 3;

/** Where the hand has wandered after `t` seconds, in metres on the target. `held`: seconds without breathing, or `null`. */
export function wander(gun: Gun, t: number, held: number | null, drunk = 0): { x: number; y: number } {
  const calm = held === null ? 1 : held < BREATH ? 0.32 : Math.min(1.7, 0.32 + (held - BREATH) * 0.7);
  const a = gun.shake * RING * calm * (1 + drunk * 1.6);
  return { x: a * (0.62 * Math.sin(t * 1.13) + 0.3 * Math.sin(t * 2.71 + 1) + 0.08 * Math.sin(t * 9.1)), y: a * (0.66 * Math.sin(t * 0.87 + 2) + 0.26 * Math.sin(t * 2.23) + 0.08 * Math.cos(t * 8.3)) };
}

/** Money for a good series, by the share of the points one could get. */
export const prize = (sum: number, gun: Gun): number => { const k = sum / (gun.shots * 10); return k >= 0.95 ? 60 : k >= 0.85 ? 30 : k >= 0.7 ? 10 : 0; };

/** Best results by gun, kept in the settings as "pistol:87,rifle:44". */
export function readBest(text: string): Partial<Record<GunId, number>> {
  const out: Partial<Record<GunId, number>> = {};
  for (const part of text.split(',')) {
    const [id, n] = part.split(':'), gun = GUNS.find((g) => g.id === id);
    if (gun && Number(n) > 0) out[gun.id] = Math.min(gun.shots * 10, Math.floor(Number(n)));
  }
  return out;
}
export const writeBest = (best: Partial<Record<GunId, number>>): string => Object.entries(best).map(([id, n]) => `${id}:${n}`).join(',');
