/**
 * A small camera drone. 120 m is the limit of the open category in the EU, and 15 m/s about what such a drone manages (estimated); the battery lasts four
 * minutes instead of half an hour, and the signal ends after 450 m, so that one stays over the village.
 */
export const DRONE = { fast: 15, slow: 8, climb: 5, ceiling: 120, range: 450, weak: 380, battery: 240, low: 40, crash: 7, eye: 0.35 };

export interface Air {
  /** Top of whatever stands there: ground, water or roof. */
  top(x: number, z: number): number;
}
/** `side` is positive to the left, all from −1 to 1. */
export interface Sticks { ahead: number; side: number; up: number; fast: boolean }

export type DroneEvent = 'crash' | 'landed' | 'low' | 'weak' | 'empty';

/** How the drone flies: it leans into the way it is pushed and hangs still when nobody touches the sticks. */
export class Drone {
  public x = 0;
  public y = 0;
  public z = 0;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public battery = DRONE.battery;
  public wind = 0;
  /** On its way home by itself. */
  public homing = false;
  private home = { x: 0, y: 0, z: 0 };
  private warned = new Set<DroneEvent>();
  private t = 0;

  constructor(private readonly air: Air) {}

  public launch(x: number, y: number, z: number): void {
    this.home = { x, y, z };
    Object.assign(this, { x, y: y + 2.2, z, vx: 0, vy: 0, vz: 0, battery: DRONE.battery, homing: false, t: 0 });
    this.warned.clear();
  }

  public get away(): number {
    return Math.hypot(this.x - this.home.x, this.z - this.home.z);
  }

  /** Seconds of power it takes to get home from here, and a few to spare. */
  public get needs(): number {
    return 9 + this.away / 16 + Math.max(0, this.y - 20) / 4;
  }

  public get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  private once(e: DroneEvent): DroneEvent[] {
    if (this.warned.has(e)) return [];
    this.warned.add(e);
    return [e];
  }

  /** One frame. `yaw` is the way the camera looks. */
  public update(dt: number, s: Sticks, yaw: number): DroneEvent[] {
    const out: DroneEvent[] = [], away = this.away, { home } = this;
    this.t += dt;
    this.battery = Math.max(0, this.battery - dt);
    if (this.battery < DRONE.low) out.push(...this.once('low'));
    if (away > DRONE.weak) out.push(...this.once('weak'));
    else if (away < DRONE.weak - 60) this.warned.delete('weak');
    // With the last of its power it comes back whatever the pilot wants
    if (this.battery < this.needs && !this.homing) {
      this.homing = true;
      out.push(...this.once('empty'));
    }
    const max = s.fast ? DRONE.fast : DRONE.slow, sin = Math.sin(yaw), cos = Math.cos(yaw), l = Math.max(1, Math.hypot(s.ahead, s.side));
    let [wx, wz, wy] = [((s.ahead * sin + s.side * cos) / l) * max, ((s.ahead * cos - s.side * sin) / l) * max, s.up * DRONE.climb];
    if (this.homing) {
      const d = away || 1, v = Math.min(DRONE.fast * 1.6, away * 1.4);
      [wx, wz] = [((home.x - this.x) / d) * v, ((home.z - this.z) / d) * v];
      wy = away > 6 ? Math.max(-4, Math.min(9, 24 - this.y)) : -Math.min(7, 1.2 + (this.y - home.y));
    }
    if (away > DRONE.range && !this.homing) {
      // Out of reach the sticks no longer push it any further
      const ox = (this.x - home.x) / away, oz = (this.z - home.z) / away, out0 = wx * ox + wz * oz;
      if (out0 > 0) [wx, wz] = [wx - (out0 + 2) * ox, wz - (out0 + 2) * oz];
    }
    const k = Math.min(1, dt * 2.2), gust = this.wind;
    this.vx += (wx + Math.sin(this.t * 0.9) * gust - this.vx) * k;
    this.vz += (wz + Math.cos(this.t * 0.7) * gust - this.vz) * k;
    this.vy += (wy - this.vy) * Math.min(1, dt * 3);
    const [nx, nz] = [this.x + this.vx * dt, this.z + this.vz * dt], wall = this.air.top(nx, nz) + DRONE.eye;
    if (this.y < wall - 0.5) {
      // Into the side of a house
      if (this.speed > DRONE.crash && !this.homing) return [...out, 'crash'];
      if (this.homing) this.y += 6 * dt;
      this.vx *= -0.3;
      this.vz *= -0.3;
    } else [this.x, this.z] = [nx, nz];
    this.y += this.vy * dt;
    const under = this.air.top(this.x, this.z) + DRONE.eye;
    if (this.y < under) {
      if (this.vy < -DRONE.climb * 1.5) return [...out, 'crash'];
      this.y = under;
      this.vy = Math.max(0, this.vy);
    }
    const lid = home.y + DRONE.ceiling;
    if (this.y > lid) [this.y, this.vy] = [lid, Math.min(0, this.vy)];
    if (this.homing && this.away < 6 && this.y < home.y + 1.1) out.push('landed');
    return out;
  }
}

/** What the municipality would like to have pictures of from above; `y` is about the middle of it. */
export const VIEWS: readonly { id: string; sk: string; en: string; x: number; y: number; z: number }[] = [
  { id: 'church', sk: 'Kostol', en: 'The church', x: 1, y: 18, z: 4 },
  { id: 'hall', sk: 'Spoločenský dom', en: 'The community hall', x: 92, y: 4, z: -36 },
  { id: 'school', sk: 'Základná škola', en: 'The primary school', x: 205, y: 4, z: 14 },
  { id: 'stadium', sk: 'Futbalové ihrisko', en: 'The football ground', x: -115, y: 0, z: -585 },
  { id: 'spek', sk: 'Špek', en: 'Špek', x: -230, y: 0, z: -820 },
  { id: 'haban', sk: 'Rybníky Habán', en: 'The Habán ponds', x: -1035, y: 0, z: 150 },
  { id: 'cermak', sk: 'Hostinec U Čermáka', en: 'The pub U Čermáka', x: 384, y: 3, z: 203 },
  { id: 'cemetery', sk: 'Cintorín', en: 'The cemetery', x: 290, y: 0, z: -375 },
];
export const PHOTO = { near: 14, far: 190, high: 12, off: 0.3, euros: 15, all: 60 };

/** Which view a picture shows: near the middle, from high enough and not too far off. `look` is a unit vector. */
export function viewed(from: { x: number; y: number; z: number }, look: { x: number; y: number; z: number }): string | null {
  let best: string | null = null, least = PHOTO.off;
  for (const v of VIEWS) {
    const dx = v.x - from.x, dy = v.y - from.y, dz = v.z - from.z, d = Math.hypot(dx, dy, dz);
    if (d < PHOTO.near || d > PHOTO.far || -dy < PHOTO.high) continue;
    const off = Math.acos(Math.min(1, (dx * look.x + dy * look.y + dz * look.z) / d));
    if (off < least) [best, least] = [v.id, off];
  }
  return best;
}
