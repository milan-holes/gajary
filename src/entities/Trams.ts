import * as THREE from 'three';
import { tr } from '../i18n';
import type { Hint } from '../ui/Icons';
import type { TramWay } from '../types';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Kit } from '../world/Kit';
import { buildTunnel, tunnelled, WIRE } from '../world/Tramway';
import type { TownId } from '../towns';
import type { Vehicle } from './VehicleSystem';

type Pt = [number, number];

/** A single ticket; what it costs is rounded. */
export const FARE = 1;
/** Metres per second, and what a tram manages when it starts, brakes and brakes for a person. */
const FAST = 12.5, PULL = 1.05, BRAKE = 1.15, HARD = 2.9;
/** The same with the player at the lever. */
const WILD = 19;
/** Seconds with the doors open; seconds until the next one comes in where one has left the map. */
const DWELL = 11, AWAY = [9, 34];
/** Sections: a low-floor tram of 32 m in four parts, 2.5 m wide, as they run here; the shape is simplified. */
const PARTS = 4, LONG = 7.6, JOINT = 0.5, HALF = 1.25, REACH = (PARTS * LONG + (PARTS - 1) * JOINT) / 2;
/** Beyond this nobody sees it. */
const FAR = 480;

interface Part { group: THREE.Object3D; x: number; z: number; yaw: number; under: boolean; ghost: Vehicle }

export interface TramRun {
  way: number;
  /** Middle of the tram, metres along its way. */
  s: number;
  v: number;
  next: number;
  /** Seconds the doors stay open. */
  wait: number;
  /** Seconds it has stood behind something. */
  held: number;
  /** Seconds until it comes back onto the map. */
  away: number;
  parts: Part[];
  board: string;
  plates: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
}

interface Way extends TramWay { at: number[]; length: number; limit: number[]; under: [number, number] | null; rise: (s: number) => number }

export interface TramHost {
  hit: (from: { x: number; z: number }) => void;
  bell: (away: number) => void;
  clack: (away: number) => void;
  chime: () => void;
  /** At the next stop, with the player on board. */
  stop: (name: string, board: string) => void;
  /** The tram with the player in it goes on into the next borough. */
  away: (to: TownId, line: string, driven: boolean) => void;
}

/** One part of a tram, its middle at the origin, +Z ahead. `end`: 1 the front, -1 the rear. Red and grey, as the trams of the city are; the details are ours. */
function part(end: -1 | 0 | 1): THREE.Object3D {
  const kit = new Kit(), g = kit.at(0, 0, 0), RED = 0xc4161c, GREY = 0xd9dcdd, GLASS = 0x1b2329, DARK = 0x2e3235;
  const nose = end ? 1.5 : 0, from = -LONG / 2 + (end < 0 ? nose : 0), to = LONG / 2 - (end > 0 ? nose : 0), long = to - from, mid = (from + to) / 2;
  g.box(2 * HALF - 0.1, 0.5, long, 0, 0.14, mid, DARK).box(2 * HALF, 0.72, long, 0, 0.3, mid, RED).box(2 * HALF - 0.04, 1.35, long, 0, 1.02, mid, GLASS).box(2 * HALF, 0.46, long, 0, 2.37, mid, RED).box(2 * HALF - 0.16, 0.16, long, 0, 2.83, mid, GREY);
  for (const s of [1, -1]) {
    for (let z = from + 0.05; z <= to + 0.01; z += (long - 0.1) / 4) g.box(0.03, 1.36, 0.14, s * HALF, 1.02, z, RED);
    // Doors on the right only, like the platforms; -X is the right-hand side
    if (s < 0) for (const z of [-1.9, 1.9]) g.box(0.05, 2, 1.35, s * HALF, 0.34, z, GREY).box(0.07, 1.5, 0.5, s * HALF, 0.7, z - 0.32, GLASS).box(0.07, 1.5, 0.5, s * HALF, 0.7, z + 0.32, GLASS);
  }
  for (const s of [-0.5, 0.5]) for (const z of [-0.95, 0.95]) g.bar([s - 0.05, 0.3, z], [s + 0.05, 0.3, z], 0.3, 0x4a4d50, 10);
  if (end) {
    const z0 = end * (LONG / 2 - nose), z1 = end * LONG / 2, w = HALF, c = (x: number, y: number, z: number) => [x, y, z], n = w - 0.28, top = z0 + (z1 - z0) * 0.45;
    for (const s of [-1, 1]) {
      kit.quad(c(s * w, 0.2, z0), c(s * w, 1.02, z0), c(s * n, 1.02, z1), c(s * n, 0.2, z1), RED);
      kit.quad(c(s * w, 1.02, z0), c(s * n, 1.02, z1), c(s * n, 2.4, top), c(s * w, 2.4, z0), GLASS);
      kit.quad(c(s * w, 2.37, z0), c(s * n, 2.37, top), c(s * (n - 0.05), 2.9, z0 + (z1 - z0) * 0.2), c(s * w, 2.9, z0), RED);
      g.box(0.34, 0.14, 0.06, s * 0.66, 0.72, z1, end > 0 ? 0xfff7dc : 0xd02020);
    }
    kit.quad(c(-n, 0.2, z1), c(n, 0.2, z1), c(n, 1.02, z1), c(-n, 1.02, z1), RED);
    kit.quad(c(-n, 1.02, z1), c(n, 1.02, z1), c(n, 2.4, top), c(-n, 2.4, top), GLASS);
    kit.quad(c(-n, 2.37, top), c(n, 2.37, top), c(n - 0.05, 2.9, z0 + (z1 - z0) * 0.2), c(-n + 0.05, 2.9, z0 + (z1 - z0) * 0.2), RED);
  }
  // Bellows to the part behind
  if (end >= 0) g.box(2 * HALF - 0.3, 2.45, JOINT + 0.1, 0, 0.3, -LONG / 2 - JOINT / 2, 0x3c3f42);
  if (end < 1 && end > -1) g.box(1.5, 0.25, 2.6, 0, 2.99, 0, 0x9a9ea1).bar([0, 3.2, -1.1], [0, 4.4, 0.5], 0.04, DARK, 4).bar([0, 4.4, 0.5], [0, WIRE - 0.06, -0.5], 0.04, DARK, 4).box(1.5, 0.05, 0.14, 0, WIRE - 0.08, -0.5, DARK);
  return kit.build(0, true);
}

/** The trams of a place: each follows its way over the real tracks, serves the stops of its line and goes on into the next borough. */
export class Trams {
  public readonly group = new THREE.Group();
  public readonly ways: Way[];
  public readonly runs: TramRun[] = [];
  /** The one the player is in. */
  public on: TramRun | null = null;
  /** Whether the player has thrown its driver out. */
  public driven = false;
  public readonly seat = new THREE.Object3D();
  private aboard = 1;
  private readonly models = new Map<number, THREE.Object3D>();
  private readonly texts = new Map<string, THREE.Texture>();
  private tube: THREE.Object3D | null = null;
  private knock = 0;
  private rang = 0;
  private struck = 0;
  private made = 0;

  constructor(private readonly world: GajaryWorld, private readonly fleet: { people: { x: number; z: number; y?: number }[]; near: Vehicle[]; ghosts: Vehicle[] }, private readonly host: TramHost) {
    const data = world.mapData.trams, below = data ? tunnelled(data) : () => false;
    this.ways = (data?.lines ?? []).map((l) => {
      const at = l.pts.reduce<number[]>((all, p, k) => [...all, k ? all[k - 1] + Math.hypot(p[0] - l.pts[k - 1][0], p[1] - l.pts[k - 1][1]) : 0], []), length = at[at.length - 1];
      const way: Way = { ...l, at, length, limit: [], under: null, rise: world.decks.along(l.loop ? [...l.pts, l.pts[0]] : l.pts) };
      // What a bend allows, every four metres
      for (let s = 0; s <= length; s += 4) {
        const a = this.point(way, s - 4).yaw, b = this.point(way, s + 4).yaw, turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
        way.limit.push(Math.max(4, Math.min(FAST, Math.sqrt(1.1 / Math.max(turn / 8, 0.0005)))));
        const p = this.point(way, s);
        if (below(p.x, p.z)) way.under = [way.under?.[0] ?? s, s];
      }
      return way;
    });
    for (const [i, w] of this.ways.entries()) {
      const n = Math.max(1, Math.min(3, Math.round(w.length / 2700)));
      for (let k = 0; k < n; k++) this.runs.push(this.put(i, (w.length * (k + 0.25 + (i % 3) * 0.2)) / n));
    }
  }

  /** The middle of the track at a distance along the way. */
  private point(w: Way, d: number): { x: number; z: number; yaw: number } {
    const s = w.loop ? ((d % w.length) + w.length) % w.length : d;
    let lo = 0, hi = w.at.length - 2;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (w.at[m] <= s) lo = m;
      else hi = m - 1;
    }
    const [a, b] = [w.pts[lo], w.pts[lo + 1]], k = (s - w.at[lo]) / (w.at[lo + 1] - w.at[lo] || 1);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }

  private put(way: number, s: number): TramRun {
    const plates: TramRun['plates'] = [], parts = Array.from({ length: PARTS }, (_, n): Part => {
      const end = n === 0 ? 1 : n === PARTS - 1 ? -1 : 0;
      if (!this.models.has(end)) this.models.set(end, part(end));
      const group = this.models.get(end)!.clone();
      if (end) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.3), new THREE.MeshBasicMaterial());
        plate.position.set(0, 2.62, end * (LONG / 2 - 0.9));
        plate.rotation.set(0, end > 0 ? 0 : Math.PI, 0);
        group.add(plate);
        plates.push(plate);
      }
      this.group.add(group);
      // What cars see of it: they brake for it and bounce off it, it never gives way
      const ghost = { id: -1 - this.made * 10 - n, x: 0, z: 0, yaw: 0, speed: 0, parked: false, puppet: true, onLine: true, isPlayer: false, hp: 100, spec: { length: LONG + JOINT, width: 2 * HALF, kind: 'bus' } } as unknown as Vehicle;
      return { group, x: 0, z: 0, yaw: 0, under: false, ghost };
    });
    this.made++;
    const run: TramRun = { way, s, v: FAST * 0.7, next: 0, wait: 0, held: 0, away: 0, parts, board: '', plates };
    this.aim(run);
    this.pose(run);
    return run;
  }

  /** The next stop ahead of it, and what its front says. */
  private aim(r: TramRun): void {
    const w = this.ways[r.way], n = w.stops.findIndex(([, at]) => at > r.s + 0.5);
    r.next = n < 0 ? (w.loop ? 0 : w.stops.length) : n;
    this.label(r);
  }

  private label(r: TramRun): void {
    const w = this.ways[r.way], text = `${w.no}  ${(w.stops[r.next] ?? w.stops[w.stops.length - 1])[2].toUpperCase()}`;
    if (text === r.board) return;
    r.board = text;
    let tex = this.texts.get(text);
    if (!tex && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 680;
      c.height = 120;
      const g = c.getContext('2d')!;
      g.fillStyle = '#0b0c0e';
      g.fillRect(0, 0, 680, 120);
      g.fillStyle = '#ffb62e';
      g.font = 'bold 84px "Courier New", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 340, 64, 650);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.texts.set(text, tex);
    }
    for (const p of r.plates) {
      p.material.map = tex ?? null;
      p.material.needsUpdate = true;
    }
  }

  /** How far under the plain everything is reckoned on the floor of the tunnel lies here: it runs straight from portal to portal while the hill goes up and down. */
  private depth(x: number, z: number): number {
    const t = this.world.mapData.trams?.tunnel, { land } = this.world;
    if (!t || !land) return 0;
    const [[ax, az], [bx, bz]] = t, l2 = (bx - ax) ** 2 + (bz - az) ** 2, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
    return land.at(ax, az) * (1 - k) + land.at(bx, bz) * k - land.at(x, z);
  }

  private pose(r: TramRun): void {
    const w = this.ways[r.way];
    r.parts.forEach((p, n) => {
      const s = r.s + REACH - LONG / 2 - n * (LONG + JOINT), a = this.point(w, s - LONG * 0.36), b = this.point(w, s + LONG * 0.36);
      p.x = (a.x + b.x) / 2;
      p.z = (a.z + b.z) / 2;
      p.yaw = Math.atan2(b.x - a.x, b.z - a.z);
      p.under = w.under !== null && s > w.under[0] && s < w.under[1];
      const on = (d: number) => w.rise(w.loop ? ((d % w.length) + w.length) % w.length : d), [low, high] = p.under ? [this.depth(a.x, a.z), this.depth(b.x, b.z)] : [on(s - LONG * 0.36), on(s + LONG * 0.36)];
      p.group.position.set(p.x, 0.08 + (low + high) / 2, p.z);
      p.group.rotation.set(-Math.atan2(high - low, LONG * 0.72), p.yaw, 0, 'YXZ');
      Object.assign(p.ghost, { x: p.x, y: p.group.position.y, z: p.z, yaw: p.yaw, speed: r.v });
    });
    if (this.on === r) this.sit(r);
  }

  private sit(r: TramRun): void {
    const p = r.parts[this.driven ? 0 : this.aboard], side = this.driven ? 0 : 0.7, ahead = this.driven ? 2.2 : 0.3, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    this.seat.position.set(p.x + c * side + s * ahead, p.group.position.y + 0.72, p.z - s * side + c * ahead);
    this.seat.rotation.set(0, p.yaw, 0);
    this.seat.updateMatrixWorld(true);
  }

  /** `lever`: what the player does with it while driving, -1 … 1. */
  public update(dt: number, me: { x: number; y: number; z: number }, onFoot: boolean, lever = 0): void {
    if (!this.ways.length) return;
    this.struck = Math.max(0, this.struck - dt);
    this.rang = Math.max(0, this.rang - dt);
    this.fleet.ghosts.length = 0;
    let close = Infinity;
    for (const r of this.runs) {
      if (r.away > 0) {
        r.away -= dt;
        if (r.away > 0) continue;
        Object.assign(r, { s: -REACH, v: FAST * 0.7, held: 0, wait: 0 });
        this.aim(r);
      }
      const w = this.ways[r.way], mine = this.on === r, near = mine || Math.min(...r.parts.map((p) => Math.abs(p.x - me.x) + Math.abs(p.z - me.z))) < FAR;
      if (mine && this.driven) this.drive(r, w, dt, lever);
      else this.roll(r, w, dt, near, mine, me);
      if (w.loop && r.s >= w.length) r.s -= w.length;
      if (!w.loop && mine && r.s > w.length - 4) return this.host.away(w.to as TownId, w.no, this.driven);
      if (!w.loop && r.s - REACH > w.length) {
        this.made++;
        r.away = AWAY[0] + ((this.made * 11) % (AWAY[1] - AWAY[0]));
        for (const p of r.parts) p.group.visible = false;
        continue;
      }
      this.pose(r);
      const { bounds: b } = this.world.mapData.meta;
      for (const p of r.parts) {
        const d = Math.hypot(p.x - me.x, p.z - me.z), out = p.x < b.minX - 30 || p.x > b.maxX + 30 || p.z < b.minZ - 30 || p.z > b.maxZ + 30;
        p.group.visible = d < FAR && (mine || (!p.under && !out));
        if (!p.under && d < 220) this.fleet.ghosts.push(p.ghost);
        if (!p.under && r.v > 2) close = Math.min(close, Math.max(0, d - LONG / 2));
        if (onFoot && !p.under && Math.abs(me.y - p.group.position.y) < 2 && r.v > 2 && this.struck <= 0 && this.beside(p, me, HALF + 0.2)) {
          this.struck = 4;
          this.host.hit({ x: p.x, z: p.z });
        }
      }
    }
    this.knock -= dt;
    if (close < 50 && this.knock <= 0) {
      this.knock = 0.75;
      this.host.clack(this.on ? 30 : close);
    }
    this.show();
  }

  /** The timetable's driver: brakes for stops, bends, people and whatever stands on the track, and rings the bell. */
  private roll(r: TramRun, w: Way, dt: number, near: boolean, mine: boolean, me: { x: number; z: number }): void {
    if (r.wait > 0) {
      r.wait -= dt;
      r.v = 0;
      if (r.wait <= 0) {
        r.wait = 0;
        r.next = r.next + 1 < w.stops.length ? r.next + 1 : w.loop ? 0 : w.stops.length;
        this.label(r);
        if (near && Math.hypot(r.parts[1].x - me.x, r.parts[1].z - me.z) < 60) this.host.chime();
      }
      return;
    }
    const stop = w.stops[r.next], left = stop ? (w.loop ? (stop[1] - r.s + w.length) % w.length : stop[1] - r.s) : Infinity;
    let want = Math.min(FAST, Math.sqrt(2 * BRAKE * Math.max(0, left)) + 0.2);
    for (let k = -REACH; k < 60 + REACH; k += 4) {
      const limit = w.limit[Math.floor((w.loop ? (r.s + k + w.length) % w.length : Math.max(0, Math.min(w.length, r.s + k))) / 4)] ?? FAST;
      want = Math.min(want, Math.sqrt(limit ** 2 + 2 * BRAKE * Math.max(0, k - REACH)));
    }
    const [gap, soft] = this.ahead(r, w, near);
    // It gives up waiting for a car that nobody moves, or for another tram at a switch; for a person never
    if (gap < 60 && (!soft || r.held < 9)) want = Math.min(want, Math.sqrt(2 * 1.6 * Math.max(0, gap - 2.5)));
    if (want < 0.5 && left > 2) {
      r.held += dt;
      if (near && this.rang <= 0 && r.held > 0.6) {
        this.rang = 3.5;
        this.host.bell(Math.hypot(r.parts[0].x - me.x, r.parts[0].z - me.z));
      }
    } else if (r.held > 0) r.held = r.v > 3 ? 0 : r.held + dt;
    r.v = want < r.v ? Math.max(want, r.v - (gap < 25 ? HARD : BRAKE * 1.5) * dt) : Math.min(want, r.v + PULL * dt);
    r.s += r.v * dt;
    if (stop && (left < 0.5 || left > w.length - 3)) {
      Object.assign(r, { v: 0, wait: DWELL, held: 0 });
      if (mine) this.host.stop(stop[0], stop[2]);
    }
  }

  private drive(r: TramRun, w: Way, dt: number, lever: number): void {
    r.wait = r.held = 0;
    const limit = (w.limit[Math.floor(r.s / 4) % w.limit.length] ?? FAST) * 1.7;
    r.v += (lever > 0.1 ? PULL * 1.5 * lever : lever < -0.1 ? 3.4 * lever : -0.25) * dt;
    r.v = Math.max(0, Math.min(WILD, r.v > limit ? Math.max(limit, r.v - 5 * dt) : r.v));
    r.s += r.v * dt;
    this.aim(r);
  }

  /** Metres from the nose to the first thing on the track, and whether it is one that may be pushed on after a while. */
  private ahead(r: TramRun, w: Way, near: boolean): [number, boolean] {
    const nose = r.parts[0], far = 10 + r.v * 4;
    const trams = this.runs.filter((o) => o !== r && o.away <= 0).flatMap((o) => o.parts).filter((p) => Math.abs(p.x - nose.x) < 70 && Math.abs(p.z - nose.z) < 70 && p.under === nose.under);
    const people = near ? this.fleet.people.filter((p) => Math.abs((p.y ?? 0) - nose.group.position.y) < 2.6 && Math.abs(p.x - nose.x) < 60 && Math.abs(p.z - nose.z) < 60) : [];
    const cars = near ? this.fleet.near.filter((v) => Math.abs(v.y - nose.group.position.y) < 2.6 && !v.parked && !v.spec.boat && Math.abs(v.x - nose.x) < 60 && Math.abs(v.z - nose.z) < 60) : [];
    if (!trams.length && !people.length && !cars.length) return [Infinity, false];
    for (let k = 0.5; k < far; k += 1.5) {
      const q = this.point(w, r.s + REACH + k);
      if (people.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 1.9)) return [k, false];
      // Cars that only cross or come the other way are gone before it is there
      if (cars.some((v) => k < 16 && this.covers(v, q.x, q.z, 0.9) && (Math.abs(v.speed) < 2 || Math.cos(v.yaw - q.yaw) > 0.5))) return [k, true];
      if (trams.some((p) => Math.cos(p.yaw - q.yaw) > 0.4 && this.beside(p, q, HALF + 0.9))) return [k - 1, true];
    }
    return [Infinity, false];
  }

  private covers(v: Vehicle, x: number, z: number, room: number): boolean {
    const dx = x - v.x, dz = z - v.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    return Math.abs(dx * c - dz * s) < v.spec.width / 2 + room && Math.abs(dx * s + dz * c) < v.spec.length / 2;
  }

  private beside(c: { x: number; z: number; yaw: number }, p: { x: number; z: number }, wide: number): boolean {
    const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    return Math.abs(dx * k - dz * s) < wide && Math.abs(dx * s + dz * k) < (LONG + JOINT) / 2;
  }

  /** How far the two tracks in the tunnel lie beside the straight line between its portals, on average. */
  private middle([[ax, az], [bx, bz]]: [Pt, Pt]): (along: number) => number {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    const tracks = this.ways.filter((w) => w.under).map((w) => w.pts.map(([x, z]): Pt => [(x - ax) * ux + (z - az) * uz, (x - ax) * uz - (z - az) * ux]).filter((p) => p[0] > -60 && p[0] < l + 30 && Math.abs(p[1]) < 40).sort((p, q) => p[0] - q[0]));
    return (along) => tracks.reduce((sum, t) => {
      const i = Math.max(1, t.findIndex((p) => p[0] >= along)), [p, q] = [t[i - 1], t[i]];
      return sum + p[1] + ((q[1] - p[1]) * (along - p[0])) / (q[0] - p[0] || 1);
    }, 0) / (tracks.length || 1);
  }

  /** In the tunnel one sees the tunnel and nothing else. */
  private show(): void {
    const t = this.world.mapData.trams?.tunnel, inside = this.inTunnel;
    if (inside && t && !this.tube) this.group.add((this.tube = buildTunnel(t, (x, z) => this.depth(x, z), this.middle(t))));
    if (this.tube) this.tube.visible = inside;
    if (t) this.world.group.visible = !inside;
  }

  public get inTunnel(): boolean {
    return this.on !== null && this.on.parts[this.driven ? 0 : this.aboard].under;
  }

  public keepOff(x: number, z: number, r: number, y = 0): { x: number; z: number; nx: number; nz: number } | null {
    for (const t of this.runs) if (t.away <= 0 && Math.abs(t.parts[1].x - x) < 40 && Math.abs(t.parts[1].z - z) < 40) for (const c of t.parts) {
      if (c.under || Math.abs(c.group.position.y - y) > 2.6 || !this.beside(c, { x, z }, HALF + r)) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), off = (x - c.x) * k - (z - c.z) * s, side = off < 0 ? -1 : 1, push = side * (HALF + r) - off;
      return { x: x + k * push, z: z - s * push, nx: k * side, nz: -s * side };
    }
    return null;
  }

  /** The tram with open doors right here, which part of it, and whether that is the front door, next to the driver. */
  private open(x: number, z: number): { run: TramRun; part: number; cab: boolean } | null {
    for (const run of this.runs) {
      if (run.wait <= 0 || run.away > 0) continue;
      const part = run.parts.findIndex((p) => this.beside(p, { x, z }, 4.2));
      if (part < 0) continue;
      const c = run.parts[0], on = (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw);
      return { run, part, cab: part === 0 && on > 2.3 };
    }
    return null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.on) return this.driven ? (this.on.v < 1.5 ? { use: 'exit', text: tr('Vystúpiť z električky', 'Leave the tram') } : null) : this.on.wait > 0 ? { use: 'exit', text: tr('Vystúpiť', 'Get off') } : null;
    const t = this.open(x, z);
    if (!t) return null;
    const w = this.ways[t.run.way];
    return t.cab ? { use: 'train', text: `${tr('Vyhodiť vodiča a šoférovať električku', 'Throw the driver out and drive the tram')} ${w.no}` } : { use: 'train', text: `${tr('Nastúpiť do električky', 'Board tram')} ${w.no} → ${w.stops[t.run.next]?.[2] ?? ''} (€${FARE})` };
  }

  /** At a stop: which one comes next and when. */
  public board(x: number, z: number): string | null {
    let best: { text: string; seconds: number } | null = null;
    for (const [i, w] of this.ways.entries()) for (const [name, at, board] of w.stops) {
      const p = this.point(w, at);
      if (Math.hypot(p.x - x, p.z - z) > 11) continue;
      for (const r of this.runs) {
        if (r.way !== i) continue;
        const from = r.away > 0 ? -REACH : r.s, far = w.loop ? (at - from + w.length) % w.length : at >= from - 1 ? at - from : w.length - from + at + 170, between = w.stops.filter(([, q]) => (w.loop ? (q - from + w.length) % w.length < far - 1 : q > from && q < at - 1)).length;
        const seconds = Math.max(0, far / 8.5 + between * DWELL + Math.max(0, r.away));
        if (!best || seconds < best.seconds) best = { seconds, text: `${name} · ${tr('električka', 'tram')} ${w.no} → ${board} · ${tr('o', 'in')} ${Math.floor(seconds / 60)}:${String(Math.floor((seconds % 60) / 5) * 5).padStart(2, '0')}` };
      }
    }
    return best?.text ?? null;
  }

  public enter(x: number, z: number): { no: string; to: string; driven: boolean } | null {
    const t = this.open(x, z);
    if (!t) return null;
    this.on = t.run;
    this.driven = t.cab;
    this.aboard = Math.max(1, Math.min(PARTS - 1, t.part));
    this.sit(t.run);
    const w = this.ways[t.run.way];
    return { no: w.no, to: w.stops[t.run.next]?.[2] ?? '', driven: t.cab };
  }

  /** Somebody comes in by tram from the next borough. */
  public arrive(from: TownId, no: string, driven: boolean): boolean {
    const way = this.ways.findIndex((w) => w.from === from && w.no === no);
    if (way < 0) return false;
    const r = this.runs.find((o) => o.way === way)!;
    Object.assign(r, { s: 62 + REACH, v: 7, away: 0, wait: 0, held: 0 });
    this.aim(r);
    this.on = r;
    this.driven = driven;
    this.aboard = 1;
    this.pose(r);
    return true;
  }

  /** Out by the doors on the right. */
  public leave(): { x: number; z: number; yaw: number } | null {
    const r = this.on;
    if (!r) return null;
    const p = r.parts[this.driven ? 0 : this.aboard], c = Math.cos(p.yaw), s = Math.sin(p.yaw), out = HALF + 0.9;
    if (this.driven) this.aim(r);
    this.on = null;
    this.driven = false;
    this.show();
    return { x: p.x - c * out, z: p.z + s * out, yaw: p.yaw - Math.PI / 2 };
  }

  public get heading(): string {
    const r = this.on, w = r && this.ways[r.way];
    return r && w ? (w.stops[r.next]?.[0] ?? w.stops[w.stops.length - 1][2]) : '';
  }

  public get speed(): number {
    return this.on?.v ?? 0;
  }

  /** From outside round the tram, or through its windows; in the tunnel from close behind, or the eye would be in the rock. */
  public film(camera: THREE.PerspectiveCamera, yaw: number, pitch: number, first: boolean): void {
    const r = this.on!, { position: p } = this.seat, y = p.y - 0.72, c = this.seat.rotation.y, inside = this.inTunnel;
    if (first) {
      const ahead = this.driven ? 1.1 : 0;
      camera.position.set(p.x + Math.sin(c) * ahead, y + 1.95, p.z + Math.cos(c) * ahead);
      camera.lookAt(p.x + Math.sin(yaw) * 60, y + 1.95 - Math.sin(pitch - 0.2) * 30 + (inside ? this.depth(p.x + Math.sin(yaw) * 60, p.z + Math.cos(yaw) * 60) - y : 0), p.z + Math.cos(yaw) * 60);
    } else if (inside) {
      const w = this.ways[r.way], [a, b] = w.under!, s = Math.max(a + 3, Math.min(b - 3, r.s - REACH - 9)), q = this.point(w, s);
      camera.position.set(q.x, 3.9 + this.depth(q.x, q.z), q.z);
      camera.lookAt(p.x, y + 1.8, p.z);
    } else {
      const far = 19 * Math.cos(pitch);
      camera.position.set(p.x - Math.sin(yaw) * far, y + Math.max(1.5, 3 + Math.sin(pitch) * 19), p.z - Math.cos(yaw) * far);
      camera.lookAt(p.x, y + 2.2, p.z);
    }
    camera.updateMatrixWorld();
  }
}

