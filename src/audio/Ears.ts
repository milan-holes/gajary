import type { Vehicle } from '../entities/VehicleSystem';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Around, Motor, SoundEngine } from './SoundEngine';

/** How the engine of this one sounds; `null` for whatever one moves by foot. */
export function motorOf(v: Vehicle | null, riding: boolean): Motor | null {
  if (riding) return 'heavy';
  if (!v || v.spec.bike === 'bicycle' || v.spec.bike === 'scooter') return null;
  return v.rotor ? 'rotor' : v.spec.boat ? 'boat' : v.spec.bike ? 'bike' : v.tank || v.spec.kind === 'tractor' || v.spec.kind === 'bus' ? 'heavy' : 'car';
}

export interface Moment {
  x: number;
  z: number;
  /** 0 day … 1 night. */
  night: number;
  hour: number;
  snow: number;
  rain: number;
  indoors: boolean;
  /** Room the player stands in. */
  room: string | null;
  /** How many of the crowd at the football ground can be heard, 0 … 1. */
  crowd: number;
}

/** The pub by the hour: quiet in the morning, full in the evening. */
export const pubNoise = (hour: number): number => (hour < 9 || hour > 23.5 ? 0 : hour < 16 ? 0.35 : 1);

/** Birds by day, crickets on a warm night, wind out in the fields and in winter, talk near the pub. */
export function around(m: Moment, pub: number): Around {
  const inside = m.indoors ? 0.25 : 1, dry = 1 - Math.min(1, m.rain * 1.4);
  // The built-up village lies within about 600 m of the church
  const open = Math.min(1, Math.max(0, (Math.hypot(m.x, m.z + 100) - 450) / 400));
  return {
    village: (1 - m.night) * dry * (1 - m.snow * 0.8) * inside,
    night: m.night * dry * (1 - m.snow) * inside,
    wind: Math.min(1, 0.15 + open * 0.6 + m.snow * 0.45 + m.rain * 0.3) * inside,
    pub: m.room === 'cermak' ? pubNoise(m.hour) : pubNoise(m.hour) * 0.35 * Math.max(0, 1 - pub / 22),
    crowd: m.crowd,
  };
}

/** What the player hears of the place and of their own feet. */
export class Ears {
  private walked = 0;
  private wait = 0;

  constructor(private readonly sound: SoundEngine, private readonly world: GajaryWorld) {}

  public listen(dt: number, m: Moment, pub: { x: number; z: number }): void {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.25;
    this.sound.setAround(around(m, Math.hypot(m.x - pub.x, m.z - pub.z)));
  }

  /** `metres` walked since the last picture. Longer strides when running. */
  public walk(metres: number, speed: number, m: Moment): void {
    if (metres > 1.5 || speed < 0.3) return;
    const running = speed > 3.2;
    if ((this.walked += metres) < (running ? 1.25 : 0.78)) return;
    this.walked = 0;
    this.sound.playStep(this.ground(m), running);
  }

  private ground(m: Moment): 'road' | 'grass' | 'snow' | 'wood' {
    if (m.room === 'cermak' || m.room === 'home' || m.room === 'flat' || this.world.onDeck(m.x, m.z)) return 'wood';
    if (m.indoors) return 'road';
    if (m.snow > 0.5) return 'snow';
    return this.world.pavingHeight(m.x, m.z) > 0.03 || this.world.index.nearestRoad(m.x, m.z, 9, () => true, 0) ? 'road' : 'grass';
  }
}
