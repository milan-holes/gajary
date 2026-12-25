import * as THREE from 'three';
import { SETBACK } from '../world/RoadBlocks';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Vehicle, VehicleSystem } from './VehicleSystem';

type Pt = [number, number];

/** ARRIVA red. */
const RED = 0xc8102e;
const CRUISE = 12.5;
const DWELL = 9;

export interface LineStop {
  name: string;
  /** Distance along the round trip where the front door stands at the sign. */
  s: number;
  /** Towards Malacky or back to the terminus. */
  out: boolean;
  x: number;
  z: number;
}

interface Run {
  bus: Vehicle | null;
  s: number;
  /** Index of the next stop. */
  next: number;
  wait: number;
  blocked: number;
  /** Seconds until it comes back from Malacky, or a replacement leaves the garage. */
  away: number;
  doors: boolean;
}

/**
 * Line 260 (Gajary – Malacky) on its real streets and stops. The buses follow one smooth closed path in
 * the right-hand lane: from Garáže through Na Riadku and along Hlavná to the village boundary and back.
 */
export class BusLine {
  public readonly stops: LineStop[] = [];
  private readonly path: Pt[] = [];
  private readonly at: number[] = [];
  /** Highest speed at every path point, from its curvature. */
  private readonly limit: number[] = [];
  private readonly length: number;
  /** Where the buses leave the map on the way to Malacky. */
  private readonly edge: number;
  private readonly runs: Run[] = [];
  private readonly boards = new Map<string, THREE.Texture>();

  constructor(private readonly world: GajaryWorld, private readonly fleet: VehicleSystem) {
    const road = (id: number): Pt[] => world.mapData.roads.find((r) => r.id === id)?.pts ?? [];
    // It turns in front of the police roadblock at the edge of the map
    const ends = world.mapData.meta.bounds.maxX - SETBACK - 17;
    const main: Pt[] = [...road(326740782), ...road(326740781).slice(1)]; // Garáže, bend, …, junction, bend, Hlavná
    const hlavna = [...road(175842946), ...[...road(171941328)].reverse().slice(1)];
    const east = [...road(24672422)].reverse().slice(1);
    const last = east.findIndex((p) => p[0] > ends);
    if (last > 0) {
      const [a, b] = [east[last - 1], east[last]], t = (ends - a[0]) / (b[0] - a[0]);
      east.splice(last, east.length, [ends, a[1] + (b[1] - a[1]) * t]);
    }
    // Round the flower bed at Na Riadku, so that the shelter is on the door side in both directions
    const bend: Pt[] = [[-597, -198], [-603.5, -205.6], [-611, -205], [-614.8, -198]];
    const loop: Pt[] = [[-594, -186], ...bend, [-615.6, -190], [-611, -183.4], [-602, -180.9], [-592, -188], [-620.4, -186], [-627, -175.6]];
    const garage: Pt[] = [[-811.6, -18.4], [-813.4, -8], [-815.8, 8], [-820.4, 14.8], [-829, 9.6], [-835.5, 1.6], [-831, -4]];
    const out: Pt[] = [...main.slice(1, 5), loop[0], ...bend, ...loop.slice(5, 8), main[5], ...hlavna.slice(1), ...east];
    const back: Pt[] = [...[...east].reverse(), ...[...hlavna].reverse(), loop[8], ...bend, ...loop.slice(9), main[2]];
    const lane = (pts: Pt[], o: number): Pt[] => clean(pts).map((p, i, l) => {
      const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      // Right-hand side of travel; the turning loops are already drawn where the bus drives
      const k = [...loop, ...garage].some((q) => q[0] === p[0] && q[1] === p[1]) ? 0 : o;
      return [p[0] - ((b[1] - a[1]) / d) * k, p[1] + ((b[0] - a[0]) / d) * k];
    });
    const rounded = round([...lane(out, 1.75), ...lane(back, 1.75), ...garage]);
    // Even steps of one metre
    let total = 0;
    for (let i = 0; i < rounded.length; i++) {
      const a = rounded[i], b = rounded[(i + 1) % rounded.length];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(d));
      for (let k = 0; k < n; k++) {
        this.path.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
        this.at.push(total + (d * k) / n);
      }
      total += d;
    }
    this.length = total;
    this.edge = this.at[this.path.reduce((m, p, i) => (p[0] > this.path[m][0] ? i : m), 0)];
    for (let i = 0; i < this.path.length; i++) {
      const n = this.path.length;
      const [a, b, c] = [this.path[(i + n - 5) % n], this.path[i], this.path[(i + 5) % n]];
      const turn = Math.abs(angle(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])));
      this.limit.push(Math.max(3.2, Math.min(CRUISE, Math.sqrt(1.7 / Math.max(turn / 5, 0.001)))));
    }

    // Stops in the order they are served
    const near = (x: number, z: number, from: number, to: number): number => {
      let best = from, bd = Infinity;
      this.at.forEach((s, i) => {
        if (s < from || s > to) return;
        const d = Math.hypot(this.path[i][0] - x, this.path[i][1] - z);
        if (d < bd) { bd = d; best = s; }
      });
      return best;
    };
    let s = 0;
    for (const [name, x, z, out] of [
      ['Na Riadku', -615.5, -198, true], ['Kostol', -130.5, 2, true], ['Záhorácka', 298, 183, true], ['Gagarinova', 640, 266, true],
      ['Gagarinova', 649, 260, false], ['Záhorácka', 293, 174, false], ['Kostol', -134, -11, false], ['Na Riadku', -615.5, -198, false], ['Garáže', -831, 9, false],
    ] as [string, number, number, boolean][]) {
      s = near(x, z, s + 15, out ? this.edge : this.length);
      const p = this.point(s);
      this.stops.push({ name, s, out, x: p.x, z: p.z });
    }

    for (const start of [0.02, 0.52]) this.runs.push({ bus: this.spawn(start * total), s: start * total, next: this.after(start * total), wait: 0, blocked: 0, away: 0, doors: false });

    const parked = world.mapData.parkedBus;
    if (parked) {
      const v = fleet.spawnVehicle('bus', parked[0], parked[1], parked[2], RED, 'MA-260AR');
      v.parked = true;
      this.destination(v, 'MIMO PREVÁDZKY');
    }
  }

  private spawn(s: number): Vehicle {
    const p = this.point(s);
    const v = this.fleet.spawnVehicle('bus', p.x, p.z, p.yaw, RED, `MA-${260 + this.runs.length * 11}BK`);
    v.onLine = true;
    this.destination(v, s < this.edge ? '260  MALACKY' : '260  GAJARY');
    return v;
  }

  private after(s: number): number {
    const i = this.stops.findIndex((p) => p.s > s + 1);
    return i < 0 ? 0 : i;
  }

  /** Middle of the bus and its heading when it has driven `s` metres. */
  private point(s: number): { x: number; z: number; yaw: number } {
    const pick = (d: number): Pt => {
      const t = ((d % this.length) + this.length) % this.length;
      let lo = 0, hi = this.at.length - 1;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (this.at[m] <= t) lo = m;
        else hi = m - 1;
      }
      const a = this.path[lo], b = this.path[(lo + 1) % this.path.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(1, (t - this.at[lo]) / l);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    };
    // Both axles run on the path, so the tail cuts corners like a real one
    const f = pick(s + 3.2), r = pick(s - 2.8);
    return { x: (f[0] + r[0]) / 2, z: (f[1] + r[1]) / 2, yaw: Math.atan2(f[0] - r[0], f[1] - r[1]) };
  }

  private destination(v: Vehicle, text: string): void {
    const mesh = v.mesh.getObjectByName('destination') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined;
    if (!mesh) return;
    let tex = this.boards.get(text);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 810;
      c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = '#0b0c0e';
      g.fillRect(0, 0, 810, 128);
      g.fillStyle = '#ffb62e';
      g.font = 'bold 96px "Courier New", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 405, 68, 780);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.boards.set(text, tex);
    }
    mesh.material.map = tex;
  }

  /** Is this bus standing at a stop with its doors open? */
  public stoppedAt(v: Vehicle): LineStop | null {
    const r = this.runs.find((o) => o.bus === v);
    return r && r.doors ? this.stops[r.next] : null;
  }

  public nextStop(v: Vehicle): LineStop | null {
    const r = this.runs.find((o) => o.bus === v);
    return r && r.bus ? this.stops[r.next] : null;
  }

  /** The nearest stop sign and how long until a bus gets there. */
  public arrival(x: number, z: number): { name: string; seconds: number; out: boolean } | null {
    const here = this.stops.map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).filter((o) => o.d < 13).sort((a, b) => a.d - b.d)[0];
    if (!here) return null;
    let best = Infinity;
    for (const r of this.runs) {
      if (!r.bus) continue;
      const gap = (here.p.s - r.s + this.length) % this.length;
      const between = this.stops.filter((p) => (p.s - r.s + this.length) % this.length < gap - 1).length;
      const viaMalacky = r.s < this.edge && here.p.s > this.edge ? 25 : 0;
      best = Math.min(best, r.doors && gap < 3 ? 0 : gap / 9.5 + between * (DWELL + 3) + viaMalacky + r.away);
    }
    return { name: here.p.name, seconds: Math.round(best), out: here.p.out };
  }

  public update(dt: number, player: { x: number; z: number }, passenger: Vehicle | null, hooks: { horn: () => void; arrive: (v: Vehicle, s: LineStop) => void; edge: (v: Vehicle) => void }): void {
    for (const r of this.runs) {
      let v = r.bus;
      if (v && (v.isPlayer || !v.onLine)) {
        // Someone drove off with it: the garage sends another one
        v.onLine = false;
        r.bus = v = null;
        r.away = 75;
        r.s = 0;
        r.next = 0;
      }
      if (r.away > 0) {
        r.away -= dt;
        if (r.away > 0) continue;
        if (!v) {
          const p = this.point(r.s);
          if (Math.hypot(p.x - player.x, p.z - player.z) < 60) { r.away = 5; continue; }
          r.bus = v = this.spawn(r.s);
        }
      }
      if (!v) continue;
      const stop = this.stops[r.next];
      if (r.doors) {
        v.speed = 0;
        r.wait -= dt;
        if (r.wait <= 0) {
          r.doors = false;
          r.next = (r.next + 1) % this.stops.length;
          if (r.next === 0) this.destination(v, '260  MALACKY');
        }
        this.place(v, r.s, dt);
        continue;
      }
      const toStop = (stop.s - r.s + this.length) % this.length;
      // Brake in time for the stop, for bends and for whatever stands in the lane
      let want = Math.min(CRUISE, Math.sqrt(2 * 1.5 * Math.max(0, toStop)) + 0.25);
      const i0 = Math.floor(((r.s % this.length) / this.length) * this.at.length);
      for (let k = 0; k < 40; k += 4) want = Math.min(want, Math.sqrt(this.limit[(i0 + k) % this.limit.length] ** 2 + 2 * 1.4 * Math.max(0, k - 6)));
      const person = this.personAhead(r.s), ahead = Math.min(this.clear(v), person);
      want = Math.min(want, Math.sqrt(2 * 2.4 * Math.max(0, ahead - 2.4)));
      if (want < 0.4 && toStop > 1) {
        r.blocked += dt;
        const patience = person < 6 ? 1.2 : 3;
        if (r.blocked > patience && r.blocked - dt <= patience) hooks.horn();
        // It cannot wait for ever: it shoves an abandoned car aside, but never a person
        if (r.blocked > 7 && person > 9) want = 1.6;
      } else if (v.speed > 2.5) r.blocked = 0;
      // Full braking for a person who steps out in front of it
      v.speed += THREE.MathUtils.clamp(want - v.speed, (person < 14 ? -7.5 : -4.5) * dt, 1.35 * dt);
      v.speed = Math.max(0, v.speed);
      r.s += v.speed * dt;
      if (r.s >= this.length) r.s -= this.length;
      if (toStop < 0.7 || (toStop < 2 && v.speed < 0.3)) {
        r.doors = true;
        r.wait = stop.name === 'Garáže' ? 14 : DWELL;
        v.speed = 0;
        hooks.arrive(v, stop);
      }
      if (r.s >= this.edge && r.s - v.speed * dt < this.edge) {
        this.destination(v, '260  GAJARY');
        if (passenger === v) hooks.edge(v);
        else r.away = 25;
        v.speed = 6;
        r.s += 14;
      }
      this.place(v, r.s, dt);
    }
  }

  private place(v: Vehicle, s: number, dt: number): void {
    const p = this.point(s);
    v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, THREE.MathUtils.clamp(angle(this.point(s + 5).yaw - p.yaw) * 1.6, -1, 1), Math.min(1, dt * 4));
    v.x = p.x;
    v.z = p.z;
    v.yaw = p.yaw;
    v.y = 0;
  }

  /** Metres from the front bumper to the first person standing where the bus is about to drive. It looks along its own path, also round bends. */
  private personAhead(s: number): number {
    const at = this.point(s), close = this.fleet.people.filter((p) => Math.abs(p.x - at.x) < 45 && Math.abs(p.z - at.z) < 45);
    if (close.length) for (let k = 0; k < 34; k += 1) {
      const q = this.point(s + 6 + k);
      if (close.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 1.75)) return k;
    }
    return Infinity;
  }

  private gap(v: Vehicle, x: number, z: number, half: number): number {
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const along = (x - v.x) * fx + (z - v.z) * fz;
    const across = Math.abs((x - v.x) * fz - (z - v.z) * fx);
    return along > 4 && across < half ? along - 6 : Infinity;
  }

  /** Free metres to the next vehicle ahead of the front bumper. */
  private clear(v: Vehicle): number {
    let d = Infinity;
    for (const o of this.fleet.vehicles) {
      if (o === v || Math.abs(o.x - v.x) > 24 || Math.abs(o.z - v.z) > 24) continue;
      // Oncoming traffic in the other lane does not count
      const reach = o.spec.length / 2 * Math.abs(Math.cos(o.yaw - v.yaw));
      d = Math.min(d, this.gap(v, o.x, o.z, 0.9 + o.spec.width / 2) - reach);
    }
    return d;
  }
}

const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const clean = (pts: Pt[]): Pt[] => pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.5);

/** Closed line with its corners replaced by curves a bus can drive. */
function round(pts: Pt[]): Pt[] {
  const l = clean(pts);
  const out: Pt[] = [];
  l.forEach((p, i) => {
    const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const turn = Math.abs(angle(Math.atan2(b[0] - p[0], b[1] - p[1]) - Math.atan2(p[0] - a[0], p[1] - a[1])));
    if (turn < 0.04) { out.push(p); return; }
    const cut = Math.min(la / 2, lb / 2, 4 + turn * 7);
    const e: Pt = [p[0] + ((a[0] - p[0]) / la) * cut, p[1] + ((a[1] - p[1]) / la) * cut];
    const f: Pt = [p[0] + ((b[0] - p[0]) / lb) * cut, p[1] + ((b[1] - p[1]) / lb) * cut];
    const n = Math.max(3, Math.ceil(turn * 6));
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      out.push([u * u * e[0] + 2 * u * t * p[0] + t * t * f[0], u * u * e[1] + 2 * u * t * p[1] + t * t * f[1]]);
    }
  });
  return clean(out);
}
