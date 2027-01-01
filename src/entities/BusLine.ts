import * as THREE from 'three';
import { apart, effort, wayFree } from './Overtaking';
import { insideWorld } from '../world/Bounds';
import { SETBACK } from '../world/RoadBlocks';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Vehicle, VehicleSystem } from './VehicleSystem';
import { TOWNS, isTown, type TownId } from '../towns';
import type { LineData } from '../types';

type Pt = [number, number];

/** ARRIVA red. */
const RED = 0xc8102e;
const CRUISE = 12.5;
const DWELL = 9;
/** So far out of its lane the bus goes at most, metres: then it is well in the other half of Hlavná. */
const ROOM = 3.1;

export interface LineStop {
  name: string;
  /** Distance along the round trip where the front door stands at the sign. */
  s: number;
  /** On the way out or on the way back. */
  out: boolean;
  /** Number of the line, and where this bus is going. */
  no: string;
  to: string;
  /** The bus waits a little longer: here it turns. */
  last: boolean;
  x: number;
  z: number;
}

/** An end of the round trip: the terminus, or the edge of the map, where the bus drives on into another place. */
interface End {
  s: number;
  leaves: boolean;
  town: TownId | null;
}

/** What a line is driven from: one closed way in the lane, with its stops in order. */
interface Route {
  no: string;
  way: Pt[];
  stops: [name: string, x: number, z: number, out: boolean][];
  /** Where it turns round to come back, and where the round begins. */
  far: Omit<End, 's'>;
  near: Omit<End, 's'>;
  /** Point at which the way back begins. */
  turn: Pt;
  /** On the front of the bus and at the stops. */
  boards: [out: string, back: string];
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
  /** This driver's speed on a clear street. */
  cruise: number;
  /** Whom it is overtaking, and how far to the left of its lane it is now, in metres. */
  passing: Vehicle | null;
  left: number;
}

/**
 * One bus line in this place on its real streets and stops. The buses follow one smooth closed path in the right-hand lane, out and back.
 * Where the path ends at the edge of the map the bus drives on into the next place, and whoever sits in it goes there with it.
 */
export class BusLine {
  public readonly stops: LineStop[] = [];
  private readonly path: Pt[] = [];
  /** Height over the plain so many metres along the path: bridges. */
  private readonly rise: (s: number) => number;
  private readonly at: number[] = [];
  /** Highest speed at every path point, from its curvature. */
  private readonly limit: number[] = [];
  private readonly length: number;
  /** Where the way back begins. */
  private readonly edge: number;
  private readonly far: End;
  private readonly near: End;
  private readonly boardTexts: [string, string];
  private readonly runs: Run[] = [];
  private readonly boards = new Map<string, THREE.Texture>();

  constructor(world: GajaryWorld, private readonly fleet: VehicleSystem, private readonly route: Route = gajaryRoute(world)) {
    const rounded = round(route.way);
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
    this.rise = world.decks.along([...this.path, this.path[0]]);
    const turn = route.turn, off = (p: Pt) => Math.hypot(p[0] - turn[0], p[1] - turn[1]);
    this.edge = this.at[this.path.reduce((m, p, i) => (off(p) < off(this.path[m]) ? i : m), 0)];
    this.far = { ...route.far, s: this.edge };
    this.near = { ...route.near, s: 0 };
    this.boardTexts = [`${route.no}  ${route.boards[0].toUpperCase()}`, `${route.no}  ${route.boards[1].toUpperCase()}`];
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
    // The stop where it turns: the last one on the way out or the first one back, for a terminus has one post on one side of the street
    const home = route.stops.findIndex((q) => !q[3]), away = (i: number) => (route.stops[i] ? off([route.stops[i][1], route.stops[i][2]]) : Infinity);
    const terminus = route.far.leaves ? -1 : home < 0 ? route.stops.length - 1 : away(home - 1) <= away(home) ? home - 1 : home;
    let s = 0;
    route.stops.forEach(([name, x, z, out], i, all) => {
      s = near(x, z, s + 15, out ? this.edge : this.length);
      const p = this.point(s);
      const last = i === terminus || (!out && !route.near.leaves && i === all.length - 1);
      this.stops.push({ name, s, out, x: p.x, z: p.z, no: route.no, to: last ? route.boards[out ? 1 : 0] : !out && world.town.home ? 'Garáže' : route.boards[out ? 0 : 1], last });
    });

    for (const [i, start] of [0.02, 0.52].entries()) this.runs.push({ bus: this.spawn(start * total), s: start * total, next: this.after(start * total), wait: 0, blocked: 0, away: 0, doors: false, cruise: i ? 11 : CRUISE, passing: null, left: 0 });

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
    this.destination(v, this.boardTexts[s < this.edge ? 0 : 1]);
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

  public get no(): string {
    return this.route.no;
  }

  /** Somebody arrives from another place in this bus: it drives in at that end of the line. */
  public enter(from: TownId): Vehicle | null {
    const end = [this.near, this.far].find((e) => e.leaves && e.town === from), r = this.runs[0];
    if (!end) return null;
    r.s = end.s + 16;
    r.next = this.after(r.s);
    r.away = r.wait = r.blocked = r.left = 0;
    r.doors = false;
    r.passing = null;
    r.bus ??= this.spawn(r.s);
    r.bus.speed = 6;
    this.destination(r.bus, this.boardTexts[end === this.near ? 0 : 1]);
    this.place(r.bus, r.s, 0);
    return r.bus;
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
  public arrival(x: number, z: number): { name: string; seconds: number; no: string; to: string } | null {
    const here = this.stops.map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).filter((o) => o.d < 13).sort((a, b) => a.d - b.d)[0];
    if (!here) return null;
    let best = Infinity;
    for (const r of this.runs) {
      if (!r.bus) continue;
      const gap = (here.p.s - r.s + this.length) % this.length;
      const between = this.stops.filter((p) => (p.s - r.s + this.length) % this.length < gap - 1).length;
      const beyond = (this.far.leaves && r.s < this.edge && here.p.s > this.edge ? 25 : 0) + (this.near.leaves && here.p.s < r.s ? 25 : 0);
      best = Math.min(best, r.doors && gap < 3 ? 0 : gap / 9.5 + between * (DWELL + 3) + beyond + r.away);
    }
    return { name: here.p.name, seconds: Math.round(best), no: here.p.no, to: here.p.to };
  }

  public update(dt: number, player: { x: number; z: number }, passenger: Vehicle | null, hooks: { horn: () => void; arrive: (v: Vehicle, s: LineStop) => void; edge: (v: Vehicle, town: TownId | null, line: string) => void }): void {
    for (const r of this.runs) {
      let v = r.bus;
      if (v && (v.isPlayer || !v.onLine)) {
        // Someone drove off with it: the garage sends another one
        v.onLine = false;
        r.bus = v = null;
        r.away = 75;
        r.s = 0;
        r.next = 0;
        r.passing = null;
        r.left = 0;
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
      if (!v || v.held) continue;
      const stop = this.stops[r.next];
      if (r.doors) {
        v.speed = 0;
        r.wait -= dt;
        if (r.wait <= 0) {
          r.doors = false;
          r.next = (r.next + 1) % this.stops.length;
          if (r.next === 0 && !this.near.leaves) this.destination(v, this.boardTexts[0]);
        }
        this.place(v, r.s, dt);
        continue;
      }
      const toStop = (stop.s - r.s + this.length) % this.length;
      // Brake in time for the stop, for bends and for whatever stands in the lane
      let want = Math.min(r.cruise, Math.sqrt(2 * 1.5 * Math.max(0, toStop)) + 0.25);
      const i0 = Math.floor(((r.s % this.length) / this.length) * this.at.length);
      for (let k = 0; k < 40; k += 4) want = Math.min(want, Math.sqrt(this.limit[(i0 + k) % this.limit.length] ** 2 + 2 * 1.4 * Math.max(0, k - 6)));
      const before = r.left;
      this.overtake(r, v, toStop, dt);
      const person = this.personAhead(r.s, r.left);
      want = Math.min(want, Math.sqrt(2 * 2.4 * Math.max(0, person - 2.4)), this.behind(v, this.point(r.s).yaw));
      if (want < 0.4 && toStop > 1) {
        r.blocked += dt;
        const patience = person < 6 ? 1.2 : 3;
        if (r.blocked > patience && r.blocked - dt <= patience) hooks.horn();
        // It cannot wait for ever: it shoves an abandoned car aside, but never a person
        if (r.blocked > 7 && person > 9 && !this.fleet.vehicles.some((o) => o.working && Math.hypot(o.x - v.x, o.z - v.z) < 14)) want = 1.6;
      } else if (v.speed > 2.5) r.blocked = 0;
      // Full braking for a person who steps out in front of it
      v.speed += THREE.MathUtils.clamp(want - v.speed, (person < 14 ? -7.5 : -4.5) * dt, 1.35 * dt);
      v.speed = Math.max(0, v.speed);
      r.s += v.speed * dt;
      const round = r.s >= this.length;
      if (round) r.s -= this.length;
      if (toStop < 0.7 || (toStop < 2 && v.speed < 0.3)) {
        r.doors = true;
        r.wait = stop.last ? 14 : DWELL;
        v.speed = 0;
        hooks.arrive(v, stop);
      }
      const end = round ? this.near : r.s >= this.edge && r.s - v.speed * dt < this.edge ? this.far : null;
      if (end) {
        this.destination(v, this.boardTexts[round ? 0 : 1]);
        if (end.leaves) {
          if (passenger === v) hooks.edge(v, end.town, this.route.no);
          else r.away = 25;
          v.speed = 6;
          r.s += 14;
        }
      }
      const sway = v.speed > 1 ? Math.atan2(r.left - before, v.speed * dt) : 0;
      this.place(v, r.s, dt, r.left, sway);
    }
  }

  private place(v: Vehicle, s: number, dt: number, left = 0, sway = 0): void {
    const p = this.point(s);
    v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, THREE.MathUtils.clamp(angle(this.point(s + 5).yaw - p.yaw) * 1.6, -1, 1), Math.min(1, dt * 4));
    v.x = p.x + Math.cos(p.yaw) * left;
    v.z = p.z - Math.sin(p.yaw) * left;
    v.yaw = p.yaw + sway;
    v.y = this.rise(((s % this.length) + this.length) % this.length);
  }

  /** Metres from the front bumper to the first person standing where the bus is about to drive. It looks along its own path, also round bends. */
  private personAhead(s: number, left: number): number {
    const at = this.point(s), level = this.rise(((s % this.length) + this.length) % this.length), close = this.fleet.people.filter((p) => Math.abs((p.y ?? 0) - level) < 2.6 && Math.abs(p.x - at.x) < 45 && Math.abs(p.z - at.z) < 45);
    if (close.length) for (let k = 0; k < 34; k += 1) {
      const q = this.point(s + 6 + k), x = q.x + Math.cos(q.yaw) * left, z = q.z - Math.sin(q.yaw) * left;
      if (close.some((p) => Math.hypot(p.x - x, p.z - z) < 1.75)) return k;
    }
    return Infinity;
  }

  private gap(v: { x: number; z: number; yaw: number }, x: number, z: number, half: number): number {
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const along = (x - v.x) * fx + (z - v.z) * fz;
    const across = Math.abs((x - v.x) * fz - (z - v.z) * fx);
    return along > 4 && across < half ? along - 6 : Infinity;
  }

  /** Highest speed with which it does not run into the vehicle ahead. */
  private behind(v: Vehicle, yaw: number): number {
    let most = Infinity;
    for (const o of this.fleet.vehicles) {
      const same = Math.cos(o.yaw - yaw), far = same > 0.5 ? 40 : 24;
      if (o === v || Math.abs(o.x - v.x) > far || Math.abs(o.z - v.z) > far) continue;
      // Oncoming traffic in the other lane does not count
      const slower = same > 0.5 && o.speed > 0.5;
      const d = this.gap({ x: v.x, z: v.z, yaw }, o.x, o.z, (slower ? v.spec.width / 2 + 0.2 : 0.9) + o.spec.width / 2) - (o.spec.length / 2) * Math.abs(same);
      most = Math.min(most, (same > 0.5 ? Math.max(0, same * o.speed) : 0) + Math.sqrt(2 * 2.4 * Math.max(0, d - 2.4)));
    }
    return most;
  }

  /** Out of the lane, past somebody slower and back again, if street, stop and oncoming traffic allow it. */
  private overtake(r: Run, v: Vehicle, toStop: number, dt: number): void {
    // Along the street, not along the nose, which swings out with every change of lane
    const { yaw } = this.point(r.s), s = Math.sin(yaw), c = Math.cos(yaw), from = { x: v.x, z: v.z, yaw, speed: v.speed, spec: v.spec };
    const ahead = (o: Vehicle) => (o.x - v.x) * s + (o.z - v.z) * c - (v.spec.length + o.spec.length) / 2;
    /** How far to the left of the lane the bus has to be beside them. */
    const beside = (o: Vehicle) => (o.x - v.x) * c - (o.z - v.z) * s + r.left + apart(v, o) + 0.1;
    let o = r.passing;
    if (o && (ahead(o) < -(v.spec.length + o.spec.length) - 1.5 || o.parked || ahead(o) > 40)) o = r.passing = null;
    if (!o) {
      let best = 8 + v.speed * 1.4;
      for (const q of this.fleet.vehicles) {
        if (q === v || q.parked || q.sunk !== undefined || q.puppet || Math.cos(q.yaw - yaw) < 0.85) continue;
        const gap = ahead(q), side = beside(q);
        if (gap > 0 && gap < best && side > 0.1 && side < ROOM) [o, best] = [q, gap];
      }
    }
    if (o && (!r.passing || ahead(o) > 0.5)) {
      const need = effort(v, o, ahead(o), r.cruise), to = beside(o);
      // Beside them in time, at the pace at which it changes lanes
      const late = !r.passing && ((to - r.left) / 1.9 + 0.4) * Math.max(0, v.speed - o.speed) > ahead(o);
      if (!need || late || to > ROOM || need.metres + 14 > toStop || !this.even(r.s, need.metres + 6) || !wayFree(from, o, need, to - r.left, this.fleet.vehicles.filter((q) => q !== v && !q.parked), this.fleet.people)) o = null;
    }
    r.passing = o;
    const goal = o ? Math.min(ROOM, Math.max(0, beside(o))) : 0;
    r.left += THREE.MathUtils.clamp(goal - r.left, -1.5 * dt, 1.9 * dt) * Math.min(1, v.speed / 4);
  }

  /** No bend and not the end of the map for so many metres. */
  private even(s: number, metres: number): boolean {
    const yaw = this.point(s).yaw;
    if ((s < this.edge && s + metres > this.edge - 10) || (this.near.leaves && s + metres > this.length - 10)) return false;
    for (let k = 10; k < metres; k += 10) if (Math.cos(this.point(s + k).yaw - yaw) < 0.955) return false;
    return true;
  }
}

/** The right-hand lane of a street given by its middle; `drawn`: points that already lie where the bus drives. */
const lane = (pts: Pt[], drawn: Pt[] = []): Pt[] => clean(pts).map((p, i, l) => {
  const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)];
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const k = drawn.some((q) => q[0] === p[0] && q[1] === p[1]) ? 0 : 1.75;
  return [p[0] - ((b[1] - a[1]) / d) * k, p[1] + ((b[0] - a[0]) / d) * k];
});

/** Line 260 in Gajary: from Garáže through Na Riadku and along Hlavná to the edge of the village and back. Read off the map and the orthophoto. */
function gajaryRoute(world: GajaryWorld): Route {
  const road = (id: number): Pt[] => world.mapData.roads.find((r) => r.id === id)?.pts ?? [];
  // As far as this map goes; there the bus drives on to Kostolište
  const ends = (world.exits[0]?.x ?? world.mapData.meta.bounds.maxX - SETBACK) - 17;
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
  // The way back begins where the bus is furthest in the east
  const way = [...lane(out, [...loop, ...garage]), ...lane(back, [...loop, ...garage]), ...garage], turn = way.reduce((m, p) => (p[0] > m[0] ? p : m));
  return {
    no: '260', way, turn, boards: ['Malacky', 'Gajary'], far: { leaves: true, town: 'kostoliste' }, near: { leaves: false, town: null },
    stops: [
      ['Na Riadku', -615.5, -198, true], ['Kostol', -130.5, 2, true], ['Záhorácka', 298, 183, true], ['Gagarinova', 640, 266, true],
      ['Gagarinova', 649, 260, false], ['Záhorácka', 293, 174, false], ['Kostol', -134, -11, false], ['Na Riadku', -615.5, -198, false], ['Garáže', -831, 9, false],
    ],
  };
}

/** Where a line of this number starts and ends, whatever place one looks at it in. */
const TERMINI: Record<string, [out: string, back: string]> = { 260: ['Malacky', 'Gajary'], 240: ['Malacky', 'Jakubov'] };

/** A line as the map gives it. An end close to the edge of the map leads on; any other is a terminus. */
function mappedRoute(world: GajaryWorld, l: LineData): Route {
  const { bounds: b } = world.mapData.meta, edge = ([x, z]: Pt) => Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z) < 45;
  /** The map knows a little more of the street than there is land under it. */
  const cut = (pts: Pt[]): Pt[] => pts.flatMap((p, i): Pt[] => {
    if (insideWorld(world.mapData.meta, ...p)) return [p];
    const q = [pts[i - 1], pts[i + 1]].find((n) => n && insideWorld(world.mapData.meta, ...n));
    if (!q) return [];
    let [lo, hi] = [0, 1];
    for (let k = 0; k < 20; k++) {
      const m = (lo + hi) / 2;
      if (insideWorld(world.mapData.meta, q[0] + (p[0] - q[0]) * m, q[1] + (p[1] - q[1]) * m)) lo = m;
      else hi = m;
    }
    return [[q[0] + (p[0] - q[0]) * lo, q[1] + (p[1] - q[1]) * lo]];
  });
  const out = lane(cut(l.out)), back = lane(cut(l.back)), town = (id: string) => (isTown(id) ? id : null), [there, home] = TERMINI[l.no] ?? [TOWNS[l.to as TownId]?.name ?? world.town.name, TOWNS[l.from as TownId]?.name ?? world.town.name];
  return {
    no: l.no, way: [...out, ...back], turn: back[0], boards: l.boards ?? [edge(out[out.length - 1]) ? there : 'Žel. stanica', home],
    far: { leaves: edge(out[out.length - 1]), town: town(l.to) }, near: { leaves: edge(out[0]), town: town(l.from) },
    stops: [...l.stopsOut.map((p): Route['stops'][0] => [...p, true]), ...l.stopsBack.map((p): Route['stops'][0] => [...p, false])],
  };
}

type Hooks = Parameters<BusLine['update']>[3];

/** All the bus lines of this place. */
export class Buses {
  public readonly lines: BusLine[];

  constructor(world: GajaryWorld, fleet: VehicleSystem) {
    this.lines = world.mapData.lines ? world.mapData.lines.map((l) => new BusLine(world, fleet, mappedRoute(world, l))) : [new BusLine(world, fleet)];
  }

  public get stops(): LineStop[] {
    return this.lines.flatMap((l) => l.stops);
  }

  public stoppedAt(v: Vehicle): LineStop | null {
    for (const l of this.lines) { const s = l.stoppedAt(v); if (s) return s; }
    return null;
  }

  public nextStop(v: Vehicle): LineStop | null {
    for (const l of this.lines) { const s = l.nextStop(v); if (s) return s; }
    return null;
  }

  /** The next bus at the stop close by, whichever line it is. */
  public arrival(x: number, z: number): ReturnType<BusLine['arrival']> {
    return this.lines.flatMap((l) => l.arrival(x, z) ?? []).sort((a, b) => a.seconds - b.seconds)[0] ?? null;
  }

  public enter(from: TownId, no: string): Vehicle | null {
    return (this.lines.find((l) => l.no === no) ?? this.lines[0]).enter(from);
  }

  public update(dt: number, player: { x: number; z: number }, passenger: Vehicle | null, hooks: Hooks): void {
    for (const l of this.lines) l.update(dt, player, passenger, hooks);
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
