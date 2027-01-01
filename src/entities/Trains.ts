import * as THREE from 'three';
import { tr } from '../i18n';
import type { Hint } from '../ui/Icons';
import type { MapBounds } from '../types';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Kit } from '../world/Kit';
import type { TownId } from '../towns';
import { mainLines, railPath, trimmed } from '../world/Railway';

type Pt = [number, number];
export type TrainKind = 'passenger' | 'freight';

/** Metres per second on the open line, and what a train manages when it starts and brakes. */
const FAST = 23, SLOW = 16, PULL = 0.8, BRAKE = 0.95;
/** Seconds at the platform, and between two trains on the same track. */
const DWELL = 18, PAUSE = [14, 40];
export const TICKET = 2;
const LONG = 26.4, HALF = 1.42;

interface Goal { to: string; town?: TownId; km: number }

interface Track {
  pts: Pt[];
  at: number[];
  length: number;
  /** Where the middle of a train stands at the platform. */
  stop: number;
  /** Where its trains go, in turn. */
  goals: Goal[];
  past: TownId[];
}

interface Train {
  kind: TrainKind;
  track: number;
  goal: Goal;
  /** Middle of the train, metres along its track. */
  s: number;
  v: number;
  wait: number;
  called: boolean;
  cars: { group: THREE.Object3D; off: number; long: number; x: number; z: number; yaw: number }[];
  half: number;
}

export interface TrainHost {
  /** A train has hit whoever stands on the track. */
  hit: (from: { x: number; z: number }) => void;
  horn: (away: number) => void;
  clack: (away: number) => void;
  chime: () => void;
  /** The train with the player in it has left the map. */
  edge: (to: string) => void;
  /** The same, and there it goes on. */
  away: (to: TownId, km: number) => void;
}

/** One car of a double-deck unit in white, red and blue. The livery is our own; that such units run here is known, not measured. */
function coach(end: -1 | 0 | 1): THREE.Object3D {
  const kit = new Kit(), g = kit.at(0, 0, 0), WHITE = 0xf1f2f0, RED = 0xc8202c, BLUE = 0x1d3f86, GLASS = 0x1c252c, DARK = 0x33373b;
  const nose = end ? 2.6 : 0, from = -LONG / 2 + (end < 0 ? nose : 0.25), to = LONG / 2 - (end > 0 ? nose : 0.25), long = to - from, mid = (from + to) / 2;
  g.box(2 * HALF, 0.75, long, 0, 0.42, mid, BLUE).box(2 * HALF, 2.9, long, 0, 1.17, mid, WHITE).box(2 * HALF + 0.02, 0.16, long, 0, 2.42, mid, RED).box(2 * HALF - 0.5, 0.35, long - 0.4, 0, 4.07, mid, 0xc9ccce);
  for (const s of [1, -1]) {
    for (let z = from + 1.5; z < to - 1.2; z += 1.9) {
      if (Math.abs(Math.abs(z) - 7.4) < 1.6) continue;
      g.box(0.05, 0.75, 1.45, s * HALF, 1.35, z, GLASS).box(0.05, 0.7, 1.45, s * HALF, 2.85, z, GLASS);
    }
    for (const z of [-7.4, 7.4]) g.box(0.06, 2.05, 1.5, s * HALF, 0.55, z, RED).box(0.07, 0.95, 0.5, s * HALF, 1.45, z - 0.36, GLASS).box(0.07, 0.95, 0.5, s * HALF, 1.45, z + 0.36, GLASS);
  }
  for (const z of [-9.4, 9.4]) {
    g.box(2, 0.35, 3.2, 0, 0.35, z, DARK);
    for (const o of [-1.2, 1.2]) for (const s of [-0.72, 0.72]) g.bar([s - 0.06, 0.62, z + o], [s + 0.06, 0.62, z + o], 0.42, 0x4a4d50, 10);
  }
  if (end) {
    // The nose leans back; windscreen, lamps
    const z0 = end * (LONG / 2 - nose), z1 = end * LONG / 2, w = HALF, c = (x: number, y: number, z: number) => [x, y, z];
    kit.quad(c(-w, 0.42, z0), c(-w, 1.6, z0), c(-w + 0.25, 1.6, z1), c(-w + 0.25, 0.42, z1), BLUE);
    kit.quad(c(w, 0.42, z0), c(w, 1.6, z0), c(w - 0.25, 1.6, z1), c(w - 0.25, 0.42, z1), BLUE);
    kit.quad(c(-w + 0.25, 0.42, z1), c(w - 0.25, 0.42, z1), c(w - 0.25, 1.6, z1), c(-w + 0.25, 1.6, z1), RED);
    const top = z0 + (z1 - z0) * 0.35;
    kit.quad(c(-w + 0.25, 1.6, z1), c(w - 0.25, 1.6, z1), c(w - 0.2, 3.3, top), c(-w + 0.2, 3.3, top), GLASS);
    kit.quad(c(-w + 0.2, 3.3, top), c(w - 0.2, 3.3, top), c(w - 0.1, 4.07, z0), c(-w + 0.1, 4.07, z0), WHITE);
    for (const s of [-1, 1]) {
      kit.quad(c(s * w, 1.6, z0), c(s * (w - 0.25), 1.6, z1), c(s * (w - 0.2), 3.3, top), c(s * w, 4.07, z0), WHITE);
      g.box(0.3, 0.16, 0.08, s * 0.8, 1.25, z1, 0xfff7dc);
    }
  } else g.bar([-0.7, 4.4, -2], [-0.7, 5.6, 0.2], 0.05, DARK, 5).bar([0.7, 4.4, -2], [0.7, 5.6, 0.2], 0.05, DARK, 5).box(1.8, 0.06, 0.2, 0, 5.62, 0.2, DARK).box(1.7, 0.2, 2.6, 0, 4.4, -1.2, DARK);
  return kit.build(0, true);
}

/** Electric engine, tank wagons, covered wagons and flat ones with timber. */
function wagon(n: number): THREE.Object3D {
  const kit = new Kit(), g = kit.at(0, 0, 0), DARK = 0x33373b, long = n === 0 ? 16.8 : 14;
  g.box(2.5, 0.35, long - 1, 0, 0.95, 0, DARK);
  for (const z of [-long / 2 + 3, long / 2 - 3]) for (const o of [-1, 1]) for (const s of [-0.72, 0.72]) g.bar([s - 0.06, 0.62, z + o], [s + 0.06, 0.62, z + o], 0.44, 0x4a4d50, 10);
  if (n === 0) {
    g.box(2.8, 2.5, long - 1.2, 0, 1.3, 0, 0x1f5a3c).box(2.84, 0.5, long - 1.1, 0, 1.7, 0, 0xe3c04a).box(2.2, 0.35, long - 3, 0, 3.8, 0, 0x8b9092);
    for (const e of [-1, 1]) g.box(2.3, 0.85, 0.06, 0, 2.6, e * (long / 2 - 0.6), 0x1c252c).box(0.3, 0.2, 0.08, -0.9, 1.45, e * (long / 2 - 0.6), 0xfff7dc).box(0.3, 0.2, 0.08, 0.9, 1.45, e * (long / 2 - 0.6), 0xfff7dc);
    g.bar([-0.7, 4.1, -3], [-0.7, 5.6, -1], 0.05, DARK).bar([0.7, 4.1, -3], [0.7, 5.6, -1], 0.05, DARK).box(1.8, 0.06, 0.2, 0, 5.62, -1, DARK);
  } else if (n % 3 === 1) g.bar([0, 2.55, -long / 2 + 0.9], [0, 2.55, long / 2 - 0.9], 1.35, 0x9a9da0, 14).cyl(0.4, 0.4, 0.4, 0, 3.8, 0, DARK, 10);
  else if (n % 3 === 2) g.box(2.7, 2.6, long - 0.8, 0, 1.3, 0, 0x7a3b2a).box(2.5, 0.3, long - 0.8, 0, 3.9, 0, 0x5c5f61).box(2.76, 2, 2.4, 0, 1.5, 0, 0x64301f);
  else for (const [x, y] of [[-0.9, 1.6], [-0.3, 1.6], [0.3, 1.6], [0.9, 1.6], [-0.6, 2.12], [0, 2.12], [0.6, 2.12]]) g.bar([x, y, -long / 2 + 0.8], [x, y, long / 2 - 0.8], 0.29, 0x8a6a45, 8);
  return kit.build(0, true);
}

/** Trains on the two running lines: a passenger train stops, a goods train goes through. Rolling to the right, as everywhere in the country. */
export class Trains {
  public readonly group = new THREE.Group();
  public readonly tracks: Track[];
  public readonly list: Train[] = [];
  /** Both ways use the same rails for a stretch: then only one train at a time is under way. */
  public readonly single: boolean;
  /** The one the player sits in. */
  public on: Train | null = null;
  /** Where the player's body is, in the coordinates of the car. */
  public readonly seat = new THREE.Object3D();
  private readonly due: { left: number; kind: TrainKind }[];
  /** Where the trains of each track stop. */
  private readonly platforms: { x: number; z: number }[];
  private readonly models = new Map<string, THREE.Object3D>();
  private made = 0;
  /** Passenger trains sent on each track so far. */
  private readonly sent = [0, 0];
  private knock = 0;
  private struck = 0;

  constructor(private readonly world: GajaryWorld, private readonly host: TrainHost) {
    const { rails, meta: { bounds: b } } = world.mapData, ways = world.town.rail?.ways, rings = trimmed(world.mapData);
    const halts = rings.map((r) => ({ x: (r[0][0] + r[2][0]) / 2, z: (r[0][1] + r[2][1]) / 2 })), nearest = ([x, z]: Pt) => halts.reduce((p, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z) ? q : p));
    this.platforms = !rings.length ? [] : [0, 1].map((i) => { const at = ways?.[i].platform; return at ? nearest(at) : halts[0]; });
    // The western line leads south, the eastern one north
    const lines: Pt[][] = ways?.[0].via ? ways.map((w) => railPath(rails ?? [], w.via!)) : mainLines(rails ?? []).slice(0, 2).map((l, i) => (i ? [...l].reverse() : l));
    this.tracks = !rings.length ? [] : lines.map((pts, i) => {
      const at = pts.reduce<number[]>((all, p, k) => [...all, k ? all[k - 1] + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0], []);
      const t: Track = { pts, at, length: at[at.length - 1], stop: 0, goals: [{ to: ways?.[i].to ?? (i ? 'Kúty' : 'Bratislava hl. st.'), town: ways?.[i].town, km: ways?.[i].km ?? 0 }, ...(ways?.[i].also ?? [])], past: ways?.[i].past ?? [] };
      let best = Infinity;
      for (let s = 0; s < t.length; s += 2) {
        const p = this.point(t, s), d = Math.hypot(p.x - this.platforms[i].x, p.z - this.platforms[i].z);
        if (d < best) [best, t.stop] = [d, s];
      }
      return t;
    });
    const [one, other] = this.tracks;
    this.single = one !== undefined && other !== undefined && one.pts.filter(([x, z]) => other.pts.some(([u, v]) => Math.hypot(u - x, v - z) < 1)).length > 5;
    this.due = this.tracks.map((_, i) => ({ left: 3 + i * 25, kind: 'passenger' }));
    this.edge = b;
    this.group.visible = this.tracks.length > 0;
  }

  private readonly edge: MapBounds;

  private point(t: Track, s: number): { x: number; z: number; yaw: number } {
    let i = 1;
    while (i < t.at.length - 1 && t.at[i] < s) i++;
    const [a, b] = [t.pts[i - 1], t.pts[i]], k = (s - t.at[i - 1]) / (t.at[i] - t.at[i - 1] || 1);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }

  private car(kind: TrainKind, n: number, of: number): { group: THREE.Object3D; long: number } {
    // The front of the train is the end with the larger s
    const end = n === 0 ? 1 : n === of - 1 ? -1 : 0, id = kind === 'passenger' ? `p${end}` : `f${n === 0 ? 0 : 1 + (n % 3)}`;
    let m = this.models.get(id);
    if (!m) this.models.set(id, (m = kind === 'passenger' ? coach(end) : wagon(n === 0 ? 0 : 1 + (n % 3))));
    return { group: m.clone(), long: kind === 'passenger' ? LONG : n === 0 ? 16.8 : 14 };
  }

  /** The destination of the next passenger train on this track. */
  private goal(track: number): Goal {
    const { goals } = this.tracks[track];
    return goals[this.sent[track] % goals.length];
  }

  public send(track: number, kind: TrainKind): Train {
    const of = kind === 'passenger' ? 3 : 11, cars: Train['cars'] = [];
    let off = 0;
    for (let n = 0; n < of; n++) {
      const { group, long } = this.car(kind, n, of);
      off -= n ? long / 2 + 0.3 : 0;
      cars.push({ group, off, long, x: 0, z: 0, yaw: 0 });
      off -= long / 2 + 0.3;
      this.group.add(group);
    }
    const whole = -off, half = whole / 2;
    for (const c of cars) c.off += half - cars[0].long / 2;
    const goal = this.goal(track);
    if (kind === 'passenger') this.sent[track]++;
    const t: Train = { kind, track, goal, s: -half, v: kind === 'passenger' ? FAST : SLOW, wait: -1, called: false, cars, half };
    this.list.push(t);
    this.pose(t);
    return t;
  }

  private pose(t: Train): void {
    const track = this.tracks[t.track];
    for (const c of t.cars) {
      const s = t.s + c.off, a = this.point(track, s - c.long * 0.36), b = this.point(track, s + c.long * 0.36);
      c.x = (a.x + b.x) / 2;
      c.z = (a.z + b.z) / 2;
      c.yaw = Math.atan2(b.x - a.x, b.z - a.z);
      c.group.position.set(c.x, 0.05, c.z);
      c.group.rotation.y = c.yaw;
      c.group.visible = c.z > this.edge.minZ - 40 && c.z < this.edge.maxZ + 40 && c.x > this.edge.minX - 40 && c.x < this.edge.maxX + 40;
    }
    if (this.on === t) this.sit(t);
  }

  private sit(t: Train): void {
    const c = t.cars[1];
    this.seat.position.set(c.x - Math.cos(c.yaw) * 0.8, 2.4, c.z + Math.sin(c.yaw) * 0.8);
    this.seat.rotation.set(0, c.yaw, 0);
    this.seat.updateMatrixWorld(true);
  }

  public update(dt: number, me: { x: number; y: number; z: number }, onFoot: boolean): void {
    if (!this.tracks.length) return;
    this.struck = Math.max(0, this.struck - dt);
    this.due.forEach((d, i) => {
      if (this.list.some((t) => this.single || t.track === i)) return;
      d.left -= dt;
      if (d.left > 0) return;
      this.send(i, d.kind);
      // Every third train carries goods; where there is one track for both ways the wait would be too long
      this.made++;
      this.due[i] = { left: PAUSE[0] + ((this.made * 17) % (PAUSE[1] - PAUSE[0])), kind: this.made % 3 === 2 && !this.single ? 'freight' : 'passenger' };
    });
    for (const t of [...this.list]) {
      const track = this.tracks[t.track], stops = t.kind === 'passenger' && t.wait === -1, left = track.stop - t.s;
      if (t.wait > 0) {
        t.wait -= dt;
        if (t.wait <= 0) {
          t.wait = 0;
          if (this.distance(t, me) < 80) this.host.chime();
        }
      } else {
        const wanted = Math.min(t.kind === 'passenger' ? FAST : SLOW, stops && left > -1 ? Math.sqrt(2 * BRAKE * Math.max(0, left)) + 0.15 : Infinity);
        t.v = wanted < t.v ? Math.max(wanted, t.v - BRAKE * 1.6 * dt) : Math.min(wanted, t.v + PULL * dt);
        t.s += t.v * dt;
        if (stops && left < 0.4) Object.assign(t, { s: track.stop, v: 0, wait: DWELL });
      }
      if (!t.called && left < 260) {
        t.called = true;
        this.host.horn(this.distance(t, me));
      }
      if (t.s - t.half > track.length) {
        this.leaveMap(t);
        continue;
      }
      this.pose(t);
      if (onFoot && me.y < 2 && t.v > 1.5 && this.struck <= 0) {
        const c = t.cars.find((q) => this.beside(q, me, HALF + 0.25));
        if (c) {
          this.struck = 4;
          this.host.hit({ x: c.x, z: c.z });
        }
      }
    }
    const close = Math.min(...this.list.filter((t) => t.v > 3).map((t) => this.distance(t, me)));
    this.knock -= dt;
    if (close < 65 && this.knock <= 0) {
      this.knock = this.knock < -5 ? 0.12 : 0.62;
      this.host.clack(this.on ? 25 : close);
    }
  }

  private leaveMap(t: Train): void {
    for (const c of t.cars) this.group.remove(c.group);
    this.list.splice(this.list.indexOf(t), 1);
    if (this.on !== t) return;
    const { to, town, km } = t.goal;
    if (town) return this.host.away(town, km);
    // There and back again: the player comes home on the other track
    this.host.edge(to);
    for (const o of this.list.filter((q) => q.track === 1 - t.track)) this.leaveMap(o);
    this.on = this.send(1 - t.track, 'passenger');
    this.on.s = 60;
    this.pose(this.on);
  }

  /** Somebody comes by train from another place: they sit in it as it enters the map. */
  public arrive(from: TownId): boolean {
    const back = this.tracks.findIndex((t) => t.goals.some((g) => g.town === from) || t.past.includes(from));
    if (back < 0 || this.tracks.length < 2) return false;
    this.on = this.send(1 - back, 'passenger');
    this.on.s = 60;
    this.pose(this.on);
    // On a single track the next one goes the other way
    if (this.single) this.due[1 - back].left = PAUSE[1];
    return true;
  }

  private distance(t: Train, p: { x: number; z: number }): number {
    return Math.min(...t.cars.map((c) => Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - c.long / 3)));
  }

  /** Is a point beside this car, no further than `wide` from its middle line? */
  private beside(c: Train['cars'][0], p: { x: number; z: number }, wide: number): boolean {
    const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    return Math.abs(dx * k - dz * s) < wide && Math.abs(dx * s + dz * k) < c.long / 2;
  }

  /** Nobody walks through a train that stands. */
  public keepOff(x: number, z: number, r: number): { x: number; z: number; nx: number; nz: number } | null {
    for (const t of this.list) for (const c of t.cars) {
      if (!this.beside(c, { x, z }, HALF + r)) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), off = (x - c.x) * k - (z - c.z) * s, side = off < 0 ? -1 : 1, push = side * (HALF + r) - off;
      return { x: x + k * push, z: z - s * push, nx: k * side, nz: -s * side };
    }
    return null;
  }

  /** The train at the platform whose doors are open right here. */
  private open(x: number, z: number): Train | null {
    return this.list.find((t) => t.kind === 'passenger' && t.wait > 0 && t.cars.some((c) => this.beside(c, { x, z }, 4))) ?? null;
  }

  /** Seconds until the next train stops here, for whoever waits on a platform. */
  private next(): { to: string; seconds: number } | null {
    const all = this.tracks.map((t, i) => {
      const now = this.list.find((q) => q.track === i), way = (s: number) => Math.max(0, (t.stop - s) / FAST) + 9;
      const seconds = now?.kind === 'passenger' && now.wait === -1 ? way(now.s) : (now ? (t.length - now.s) / FAST : 0) + this.due[i].left + way(0) + (this.due[i].kind === 'freight' ? t.length / SLOW + 40 : 0);
      // On a single track the one coming the other way has to be gone first
      const against = this.single && !now ? this.list[0] : undefined;
      return { to: now?.kind === 'passenger' && now.wait === -1 ? now.goal.to : this.goal(i).to, seconds: seconds + (against ? (this.tracks[against.track].length - against.s) / FAST : 0) };
    });
    return all.sort((a, b) => a.seconds - b.seconds)[0] ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.on) return this.on.wait > 0 ? { use: 'exit', text: tr('Vystúpiť z vlaku', 'Get off the train') } : null;
    const t = this.open(x, z);
    return t && { use: 'train', text: `${tr('Nastúpiť do vlaku', 'Board the train')} → ${t.goal.to} (€${TICKET})` };
  }

  /** On the platform: which train comes next. */
  public board(x: number, z: number): string | null {
    if (!this.tracks.length || this.platforms.every((p) => Math.hypot(x - p.x, z - p.z) > 125) || !this.world.onDeck(x, z)) return null;
    const n = this.next();
    return n && `${tr('Vlak', 'Train')} → ${n.to} · ${tr('o', 'in')} ${Math.floor(n.seconds / 60)}:${String(Math.floor(n.seconds) % 60).padStart(2, '0')}`;
  }

  public enter(x: number, z: number): string | null {
    const t = this.open(x, z);
    if (!t) return null;
    this.on = t;
    this.sit(t);
    return t.goal.to;
  }

  /** Down to the platform, or wherever the train stands. */
  public leave(): { x: number; z: number; yaw: number } | null {
    const t = this.on;
    if (!t) return null;
    this.on = null;
    // The edge of a mapped platform lies 1.6 to 2.9 m from the middle of its track
    const c = t.cars[1], at = (d: number) => ({ x: c.x + Math.cos(c.yaw) * d, z: c.z - Math.sin(c.yaw) * d }), out = [2.1, -2.1, 2.6, -2.6, 3.1, -3.1].find((d) => this.world.onDeck(at(d).x, at(d).z)) ?? 2.1;
    return { ...at(out), yaw: c.yaw + (Math.sign(out) * Math.PI) / 2 };
  }

  public get speed(): number {
    return this.on?.v ?? 0;
  }

  public get heading(): string {
    const t = this.on;
    return !t ? '' : t.wait >= 0 ? t.goal.to : this.world.town.name;
  }

  /** From outside round the train, or through its window. */
  public film(camera: THREE.PerspectiveCamera, yaw: number, pitch: number, first: boolean): void {
    const { position: p } = this.seat, c = this.seat.rotation.y, side = Math.sin(yaw - c) > 0 ? 1 : -1;
    if (first) camera.position.set(p.x + Math.cos(c) * (0.8 + side * (HALF + 0.12)), 3.2, p.z - Math.sin(c) * (0.8 + side * (HALF + 0.12)));
    else camera.position.set(p.x - Math.sin(yaw) * 26 * Math.cos(pitch), Math.max(1.5, 3 + Math.sin(pitch) * 26), p.z - Math.cos(yaw) * 26 * Math.cos(pitch));
    if (first) camera.lookAt(p.x + Math.sin(yaw) * 60, 3.2 - Math.sin(pitch - 0.2) * 30, p.z + Math.cos(yaw) * 60);
    else camera.lookAt(p.x, 3, p.z);
    camera.updateMatrixWorld();
  }
}


