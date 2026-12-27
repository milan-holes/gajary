/** What the player's body does on the football pitch besides running: a slide tackle and three ways to celebrate a goal. It draws nothing. */
export type Stunt = 'tackle' | 'knees' | 'plane' | 'hop';
export const PARTY: readonly Stunt[] = ['knees', 'plane', 'hop'];

/** Seconds of sliding, seconds until one stands again, and metres per second at the start; all a guess, tried out in the game. */
export const STUNTS: Record<Stunt, { slide: number; rise: number; speed: number }> = {
  tackle: { slide: 0.62, rise: 0.5, speed: 10.5 },
  knees: { slide: 0.8, rise: 1.5, speed: 8 },
  // Goes on while the player runs where they like
  plane: { slide: 0, rise: 3, speed: 0 },
  hop: { slide: 0, rise: 2.4, speed: 0 },
};

/** How fast one still slides after `t` seconds. */
export function slideSpeed(what: Stunt, t: number): number {
  const { slide, speed } = STUNTS[what];
  return t < slide ? speed * (1 - (t / slide) ** 2 * 0.75) : 0;
}

/** How far down on the grass one is, 0 … 1. */
export function lowness(what: Stunt, t: number): number {
  const { slide, rise } = STUNTS[what], end = slide + rise, up = what === 'tackle' ? rise : 0.45;
  return Math.max(0, Math.min(1, t / 0.13, (end - t) / up));
}

export const over = (what: Stunt, t: number): boolean => t >= STUNTS[what].slide + STUNTS[what].rise;
