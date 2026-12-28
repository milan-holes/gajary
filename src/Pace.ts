import type { Quality } from './settings';

export type Tier = 'low' | 'medium' | 'high';
const TIERS: Tier[] = ['low', 'medium', 'high'];

/** The lower of two quality levels. */
export const lower = (a: Tier, b: Tier): Tier => TIERS[Math.min(TIERS.indexOf(a), TIERS.indexOf(b))];

/** Below this many frames per second the game counts as stuttering; screens with 50 Hz are left in peace. */
const SMOOTH = 48;
/** No more pixels than this in one picture, whatever the monitor offers: 1600 × 900, 1920 × 1200, 2560 × 1440. */
const PIXELS: Record<Tier, number> = { low: 1.44e6, medium: 2.3e6, high: 3.69e6 };

/** Pixels per CSS pixel for a window. `limit` is off for whoever has chosen every detail or switched the adjusting off. */
export function pixelRatio(w: number, h: number, device: number, wish: number, tier: Tier | null): number {
  const ratio = Math.min(device, wish);
  return tier ? Math.min(ratio, Math.sqrt(PIXELS[tier] / Math.max(1, w * h))) : ratio;
}

/** What the name of the graphics card says. Browsers without hardware acceleration let the processor draw: `software`. */
export function cardLevel(name: string): 'software' | Tier {
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)) return 'software';
  if (/intel/i.test(name)) return /\barc\b/i.test(name) ? 'high' : 'medium';
  // Graphics inside AMD processors have no model number of their own: "Radeon(TM) Graphics", "Vega 8 Graphics"
  if (/radeon(\(tm\)|™)? (r\d |vega \d+ )?graphics|vega \d+ (mobile )?graphics|radeon(\(tm\)|™)? \d{3}m\b|adreno|mali|powervr/i.test(name)) return 'medium';
  return 'high';
}

/** What to do about the pace: other sharpness, or another level of details. */
export type Advice = { sharpness: number; tier?: Tier } | null;

/**
 * Watches the frames per second and gives up first some sharpness, then details, until the picture is smooth. Every step is checked: what
 * brings nothing is taken back, because then it is not the pixels, or the screen itself shows only 30 pictures a second.
 */
export class Pace {
  sharpness = 1;
  private slow = 0;
  private fast = 0;
  /** Seconds in which nothing is judged: a change makes the picture stumble once. */
  private rest = 4;
  private trial: { fps: number; sharpness: number; tier: Tier } | null = null;
  /** Giving up pixels, or details, has brought nothing. */
  private useless = { pixels: false, details: false };
  /** Seconds of smooth play before more sharpness is tried again, longer after every failure. */
  private patience = 12;
  private climbed = 0;
  private sum = 0;

  /** Start judging anew, after the player has changed something or play begins. */
  begin(): void {
    Object.assign(this, { sharpness: 1, slow: 0, fast: 0, rest: 4, trial: null, useless: { pixels: false, details: false }, patience: 12, climbed: 0, sum: 0 });
  }

  /** Once a second. `tier` is the level of details now, `free` whether it may be changed. */
  note(fps: number, tier: Tier, free: boolean): Advice {
    if (this.rest > 0) {
      this.rest--;
      return null;
    }
    if (this.climbed > 0) this.climbed--;
    if (fps >= SMOOTH) {
      this.slow = this.sum = 0;
      this.trial = null;
      if (fps < 57 || this.sharpness >= 1 || ++this.fast < this.patience) return null;
      this.climbed = 8;
      return this.change(Math.min(1, this.sharpness / 0.9));
    }
    this.fast = 0;
    this.sum += fps;
    if (++this.slow < 2) return null;
    const now = this.sum / this.slow;
    this.slow = this.sum = 0;
    if (this.climbed > 0) {
      // It was smooth before the last step up
      this.climbed = 0;
      this.patience = Math.min(300, this.patience * 3);
      return this.change(this.sharpness * 0.9);
    }
    const t = this.trial;
    this.trial = null;
    if (t && now < t.fps * 1.06) {
      this.useless[t.tier !== tier ? 'details' : 'pixels'] = true;
      return this.change(t.sharpness, t.tier !== tier ? t.tier : undefined);
    }
    const next = free && !this.useless.details && tier !== 'low' ? TIERS[TIERS.indexOf(tier) - 1] : undefined;
    const least = next ? 0.75 : 0.5;
    if (this.sharpness <= least + 0.01 || this.useless.pixels) {
      if (!next) return null;
      this.trial = { fps: now, sharpness: this.sharpness, tier };
      return this.change(this.sharpness, next);
    }
    this.trial = { fps: now, sharpness: this.sharpness, tier };
    // As many pixels as there is time for, but at most a third fewer each side at once
    return this.change(Math.max(least, this.sharpness * Math.max(0.7, Math.min(0.9, Math.sqrt(now / 58)))));
  }

  private change(sharpness: number, tier?: Tier): Advice {
    this.sharpness = sharpness;
    this.fast = 0;
    this.rest = 1;
    return { sharpness, tier };
  }
}

/** The level a quality stands for; what the player has put together by hand has none. */
export const tierOf = (q: Quality, auto: () => Tier): Tier | null => (q === 'custom' ? null : q === 'auto' ? auto() : q);
