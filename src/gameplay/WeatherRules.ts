import type { Icon } from '../ui/Icons';
import { feastAt, feastOn } from './Calendar';

/** What falls from the sky, or does not. Free of drawing, so that it can be tested. */
export type Sky = 'clear' | 'clouds' | 'rain' | 'snow';
/** `auto`: as the season of the day has it; otherwise what the player wants. */
export type WeatherChoice = 'auto' | Sky;
export const CHOICES: readonly WeatherChoice[] = ['auto', 'clear', 'clouds', 'rain', 'snow'];

/** The sky changes at most this often, in hours of the game. */
const SLOT = 4;
/** Shares of clear sky, clouds and rain or snow. A guess for the lowland of Záhorie, not taken from measurements. */
const ODDS = { spring: [0.5, 0.25], summer: [0.65, 0.2], autumn: [0.3, 0.35], winter: [0.25, 0.25] } as const;

const dice = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The weather of a moment: always the same for the same day and hour. Nobody's feast is rained off, and the sky is clear for the fireworks. */
export function skyAt(day: number, hour: number): Sky {
  const { season } = feastOn(day), feast = feastAt(day, hour)?.feast;
  if (feast?.id === 'silvester') return 'clear';
  const d = dice(Math.floor(day) * 6 + Math.floor(hour / SLOT)), [clear, clouds] = ODDS[season];
  if (d < clear) return 'clear';
  if (d < clear + clouds) return 'clouds';
  return season === 'winter' ? 'snow' : feast ? 'clouds' : 'rain';
}

/** How much of the ground is white, 0 … 1: in winter it stays white between the snowfalls. */
export const coverAt = (day: number, sky: Sky, choice: WeatherChoice): number => (sky === 'snow' ? 1 : choice === 'auto' && feastOn(day).season === 'winter' ? 0.82 : 0);

/** What tyres hold on to: 1 on a dry road. Ratios are rounded down from dry 0.8, wet 0.6 and packed snow 0.3, or nobody could drive (guess). */
export const gripOf = (wet: number, snow: number): number => 1 - 0.14 * wet - 0.38 * snow;

export const SIGN: Record<Sky, Icon> = { clear: 'sun', clouds: 'cloud', rain: 'rain', snow: 'snow' };
