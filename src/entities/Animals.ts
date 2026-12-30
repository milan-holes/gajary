import * as THREE from 'three';
import type { AreaData } from '../types';
import type { GajaryWorld } from '../world/GajaryWorld';
import { onGround } from '../world/Stadium';
import { WATER_LEVEL } from '../world/Lakes';
import { hash } from '../world/Decorations';
import { turnTo } from '../gameplay/Fight';
import { tr } from '../i18n';
import { blob, Copies, join, leaf, stick } from './Shapes';

/** What the main loop has to tell the animals. */
export interface Around {
  x: number;
  z: number;
  /** m/s of the player, whatever they move with. */
  speed: number;
  onFoot: boolean;
  swimming: boolean;
  hour: number;
  /** Everything on wheels that moves. */
  cars: { x: number; z: number; speed: number }[];
}

/** Metres up to which a hen is heard. */
const HEARD = 16;

export type AnimalSound = 'bark' | 'whine' | 'cluck' | 'crow' | 'flutter' | 'quack' | 'chirp';

export interface Dog {
  x: number;
  z: number;
  yaw: number;
  coat: number;
  size: number;
  mood: 'roam' | 'sniff' | 'lie' | 'follow' | 'flee';
  /** Seconds left in this mood. */
  left: number;
  to: { x: number; z: number };
  phase: number;
  gait: number;
  y: number;
  says: string;
  saying: number;
  bark: number;
}

interface Hen {
  x: number;
  z: number;
  yaw: number;
  home: { x: number; z: number };
  rooster: boolean;
  coat: number;
  /** Seconds left walking, pecking or running away. */
  walk: number;
  peck: number;
  scared: number;
  phase: number;
  y: number;
}

interface Pigeon {
  x: number;
  y: number;
  z: number;
  yaw: number;
  home: { x: number; z: number };
  coat: number;
  /** 0 on the ground, otherwise how far through the flight it is. */
  flight: number;
  seconds: number;
  from: { x: number; y: number; z: number };
  to: { x: number; z: number };
  bend: number;
  peck: number;
}

interface Duck {
  x: number;
  z: number;
  yaw: number;
  pond: AreaData;
  to: { x: number; z: number };
  drake: boolean;
  hurry: number;
}

/** How far animals are drawn and kept moving. */
const REACH = 95;
/** Places with people, crumbs and flat ground. That pigeons sit there is a guess. */
const SQUARES: [number, number][] = [[-20, 30], [30, 34], [100, 87], [80, 104], [150, -8], [92, -5], [-66, -4]];

const EYE = 0x14110f;

const dogBody = () => join([
  blob(0.14, 0.155, 0.32, [0, 0.49, -0.08]), blob(0.15, 0.185, 0.2, [0, 0.48, 0.17]), blob(0.135, 0.15, 0.14, [0, 0.51, -0.28]), stick([0, 0.54, 0.24], [0, 0.7, 0.38], 0.1, 0.075),
]);
const dogHead = () => join([
  blob(0.085, 0.085, 0.11, [0, 0.03, 0.05]), stick([0, 0.01, 0.12], [0, -0.01, 0.25], 0.055, 0.036), blob(0.022, 0.018, 0.018, [0, 0.008, 0.255], EYE, 6),
  blob(0.014, 0.014, 0.012, [0.045, 0.055, 0.135], EYE, 5), blob(0.014, 0.014, 0.012, [-0.045, 0.055, 0.135], EYE, 5),
  leaf([[0.03, 0.09, 0.03], [0.09, 0.07, 0], [0.085, 0.17, 0.01]]), leaf([[-0.03, 0.09, 0.03], [-0.09, 0.07, 0], [-0.085, 0.17, 0.01]]),
]);
const dogLeg = () => join([stick([0, 0.03, 0], [0, -0.2, 0], 0.052, 0.032), stick([0, -0.2, 0], [0, -0.4, 0.01], 0.032, 0.024), blob(0.034, 0.022, 0.05, [0, -0.4, 0.025])]);
const dogTail = () => join([stick([0, 0, 0], [0, 0.12, -0.12], 0.035, 0.028), stick([0, 0.12, -0.12], [0, 0.27, -0.14], 0.028, 0.012)]);
const henBody = () => join([
  blob(0.1, 0.11, 0.16, [0, 0.26, 0]), stick([0, 0.3, 0.09], [0, 0.45, 0.14], 0.06, 0.035), blob(0.036, 0.04, 0.042, [0, 0.47, 0.15]),
  leaf([[0, 0.28, -0.1], [0, 0.47, -0.22], [0, 0.42, -0.29], [0, 0.29, -0.2]]), leaf([[0.02, 0.28, -0.1], [0.05, 0.42, -0.25], [0.03, 0.28, -0.2]]), leaf([[-0.02, 0.28, -0.1], [-0.05, 0.42, -0.25], [-0.03, 0.28, -0.2]]),
  leaf([[0, 0.49, 0.18], [0, 0.55, 0.17], [0, 0.54, 0.12], [0, 0.49, 0.11]], 0xc4242a), blob(0.01, 0.022, 0.014, [0, 0.425, 0.185], 0xc4242a, 5), stick([0, 0.47, 0.18], [0, 0.46, 0.225], 0.014, 0.002, 0xd9a13a, 5),
  blob(0.007, 0.007, 0.007, [0.034, 0.48, 0.165], EYE, 4), blob(0.007, 0.007, 0.007, [-0.034, 0.48, 0.165], EYE, 4), blob(0.02, 0.07, 0.11, [0.095, 0.27, -0.01], 0xd8d8d8, 6), blob(0.02, 0.07, 0.11, [-0.095, 0.27, -0.01], 0xd8d8d8, 6),
]);
const henLeg = () => join([stick([0, 0, 0], [0, -0.17, 0], 0.011, 0.009, 0xd9a13a, 4), leaf([[0, -0.17, -0.02], [0.03, -0.17, 0.05], [0, -0.165, 0.03], [-0.03, -0.17, 0.05]], 0xd9a13a)]);
/** Root on the ground, 16 cm tall. */
const birdBody = () => join([
  blob(0.05, 0.055, 0.11, [0, 0.09, 0], 0xffffff, 7), blob(0.03, 0.032, 0.036, [0, 0.16, 0.085], 0xb8c4bc, 6), stick([0, 0.155, 0.11], [0, 0.15, 0.14], 0.009, 0.002, 0x3a3430, 4),
  leaf([[-0.03, 0.09, -0.08], [0.03, 0.09, -0.08], [0.045, 0.085, -0.2], [-0.045, 0.085, -0.2]], 0x8a8e94), stick([0.02, 0.05, 0.01], [0.02, 0, 0.01], 0.006, 0.006, 0xb0584a, 4), stick([-0.02, 0.05, 0.01], [-0.02, 0, 0.01], 0.006, 0.006, 0xb0584a, 4),
]);
/** Left wing, hinged at the shoulder; mirrored for the right one. */
const wing = () => leaf([[0, 0, 0.05], [0.16, 0, 0.06], [0.33, 0, -0.03], [0.17, 0, -0.07], [0, 0, -0.07]], 0xe6e6e6);
const duckBody = () => join([blob(0.12, 0.09, 0.22, [0, 0.05, 0]), leaf([[-0.05, 0.08, -0.17], [0.05, 0.08, -0.17], [0, 0.15, -0.3]]), blob(0.03, 0.06, 0.14, [0.105, 0.07, -0.02], 0xb8b0a4, 6), blob(0.03, 0.06, 0.14, [-0.105, 0.07, -0.02], 0xb8b0a4, 6)]);
const duckHead = () => join([stick([0, 0.08, 0.15], [0, 0.2, 0.19], 0.05, 0.036), blob(0.046, 0.046, 0.06, [0, 0.22, 0.2]), leaf([[-0.022, 0.215, 0.25], [0.022, 0.215, 0.25], [0.026, 0.2, 0.32], [-0.026, 0.2, 0.32]], 0xd8a93a)]);

const COATS = [0x9a6a40, 0x544a42, 0xc49a68, 0xd8cfc0, 0x74604e, 0xb07c46, 0x625d5a];
const HENS = [0x8f4f2a, 0xe9e4d8, 0x2f2a28, 0xb27a45, 0x8f4f2a];
const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * Stray dogs, chickens in the yards, pigeons, swallows and ducks. All of them are drawn as copies of eleven small shapes, so the whole
 * menagerie costs at most eleven draw calls. Nobody counted the animals of Gajary: kinds, numbers and places are invented.
 */
export class Animals {
  public readonly group = new THREE.Group();
  public readonly dogs: Dog[] = [];
  public readonly hens: Hen[] = [];
  public readonly pigeons: Pigeon[] = [];
  public readonly ducks: Duck[] = [];
  private readonly parts: Record<'dog' | 'dogHead' | 'dogLeg' | 'dogTail' | 'hen' | 'henLeg' | 'bird' | 'wing' | 'duck' | 'duckHead', Copies>;
  private time = 0;
  private flock = { x: 0, z: 0 };
  private nextChirp = 5;
  private nextCluck = 6;
  private clucked = 0;
  private crowed = 0;

  constructor(private readonly world: GajaryWorld, private readonly sound: (what: AnimalSound, distance: number) => void) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.parts = {
      dog: new Copies(dogBody(), m, 9, true), dogHead: new Copies(dogHead(), m, 9), dogLeg: new Copies(dogLeg(), m, 36), dogTail: new Copies(dogTail(), m, 9),
      hen: new Copies(henBody(), m, 40, true), henLeg: new Copies(henLeg(), m, 80), bird: new Copies(birdBody(), m, 60), wing: new Copies(wing(), m, 120),
      duck: new Copies(duckBody(), m, 24), duckHead: new Copies(duckHead(), m, 24),
    };
    for (const p of Object.values(this.parts)) this.group.add(p.mesh);
    this.placeDogs();
    this.placeHens();
    this.placePigeons();
    this.placeDucks();
  }

  private free(x: number, z: number, r: number): boolean {
    return !this.world.resolveCircleCollision(x, z, r).hit && !this.world.roomAt(x, z) && !this.world.lakes.under(x, z);
  }

  private placeDogs(): void {
    // Spread over the village: every time the street point farthest from the dogs already there, among a few drawn by lot
    const streets = this.world.drivableRoads.filter((r) => r.name);
    for (let i = 0; i < 9; i++) {
      let best: { x: number; z: number } | null = null, far = -1;
      for (let k = 0; k < 14; k++) {
        const r = streets[Math.floor(hash(i * 14 + k, 1) * streets.length)], [px, pz] = r.pts[Math.floor(hash(i * 14 + k, 2) * r.pts.length)];
        if (i === 0 ? Math.hypot(px, pz) > 90 : Math.hypot(px, pz) > 750) continue;
        const at = this.world.resolveCircleCollision(px + 3, pz + 3, 0.6);
        const d = Math.min(400, ...this.dogs.map((o) => Math.hypot(o.x - at.x, o.z - at.z)));
        if (d > far && this.free(at.x, at.z, 0.5) && !onGround(at.x, at.z, 5)) [best, far] = [at, d];
      }
      const at = best ?? this.world.resolveCircleCollision(-24 + i, 38, 0.6);
      this.dogs.push({
        x: at.x, z: at.z, yaw: hash(i, 3) * 6.28, coat: COATS[i % COATS.length], size: 0.82 + hash(i, 4) * 0.38, mood: 'sniff', left: hash(i, 5) * 5,
        to: { x: at.x, z: at.z }, phase: 0, gait: 0, y: 0, says: '', saying: 0, bark: 3 + hash(i, 6) * 8,
      });
    }
  }

  /** Behind or beside houses, on free ground away from the street. */
  private placeHens(): void {
    const homes: { x: number; z: number }[] = [];
    for (const [i, b] of this.world.mapData.buildings.entries()) {
      if (b.kind !== 'house' || hash(i, 11) > 0.12) continue;
      const road = this.world.index.nearestRoad(b.cx, b.cz, 40, (r) => r.drivable);
      if (!road) continue;
      const away = Math.atan2(b.cx - road.x, b.cz - road.z);
      for (const [turn, far] of [[0, 11], [0.6, 11], [-0.6, 11], [1.3, 10], [-1.3, 10], [0, 15]]) {
        const x = b.cx + Math.sin(away + turn) * far, z = b.cz + Math.cos(away + turn) * far;
        if (homes.some((h) => Math.hypot(h.x - x, h.z - z) < 110) || !this.free(x, z, 1.8) || onGround(x, z, 14) || this.world.index.nearestRoad(x, z, 6, () => true)) continue;
        homes.push({ x, z });
        break;
      }
    }
    homes.forEach((home, n) => {
      const count = 4 + Math.floor(hash(n, 12) * 4);
      for (let k = 0; k < count; k++) {
        const a = hash(n * 9 + k, 13) * 6.28, r = hash(n * 9 + k, 14) * 1.4;
        this.hens.push({ x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r, yaw: a, home, rooster: k === 0, coat: k === 0 ? 0x9c3f1c : HENS[(n + k) % HENS.length], walk: 0, peck: hash(k, 15) * 3, scared: 0, phase: 0, y: 0 });
      }
    });
  }

  private placePigeons(): void {
    SQUARES.forEach(([hx, hz], n) => {
      const home = this.world.resolveCircleCollision(hx, hz, 1.5);
      for (let k = 0; k < 7; k++) {
        const at = this.landing(home, k + n * 7);
        this.pigeons.push({ ...at, y: 0, yaw: hash(k, 21) * 6.28, home: { x: home.x, z: home.z }, coat: [0x8d939c, 0x757b86, 0xa7a9ac, 0x5c6069, 0xd2d0ca][(n + k) % 5], flight: 0, seconds: 1, from: { ...at, y: 0 }, to: at, bend: 0, peck: hash(k, 22) * 4 });
      }
    });
  }

  /** Free ground within a few metres. */
  private landing(near: { x: number; z: number }, seed: number, shy?: { x: number; z: number }): { x: number; z: number } {
    for (let i = 0; i < 12; i++) {
      const a = hash(seed + i * 131, 23) * 6.28, r = 0.6 + hash(seed + i * 57, 24) * (shy ? 16 : 4.5);
      const x = near.x + Math.sin(a) * r, z = near.z + Math.cos(a) * r;
      if (this.free(x, z, 0.3) && !(shy && Math.hypot(x - shy.x, z - shy.z) < 9)) return { x, z };
    }
    return { x: near.x, z: near.z };
  }

  private placeDucks(): void {
    let seed = 0;
    const rand = () => hash(++seed, 31);
    for (const pond of this.world.lakes.waters.filter((w) => ['Špek', 'Habán', 'Požiarna nádrž'].includes(w.name))) {
      for (let k = 0; k < 6; k++) this.ducks.push({ ...this.world.lakes.somewhere(pond, rand), yaw: rand() * 6.28, pond, to: this.world.lakes.somewhere(pond, rand), drake: k % 2 === 0, hurry: 0 });
    }
  }

  /** The dog within reach of a hand. */
  public dogAt(x: number, z: number): Dog | null {
    return this.dogs.find((d) => d.mood !== 'flee' && Math.hypot(d.x - x, d.z - z) < 1.7) ?? null;
  }

  /** A stroke behind the ears: it comes along for a while. */
  public pet(d: Dog): void {
    d.mood = 'follow';
    d.left = 60;
    d.says = tr('Haf!', 'Woof!');
    d.saying = 2;
    this.sound('whine', 0);
  }

  /** A blow, a shot or a crash nearby: everything runs or flies. */
  public startle(x: number, z: number, r = 9): void {
    for (const d of this.dogs) if (Math.hypot(d.x - x, d.z - z) < r) this.chase(d, { x, z });
    for (const h of this.hens) if (Math.hypot(h.x - x, h.z - z) < r) h.scared = 2.5;
    for (const p of this.pigeons) if (!p.flight && Math.hypot(p.x - x, p.z - z) < r * 1.6) this.takeOff(p, { x, z });
  }

  private chase(d: Dog, from: { x: number; z: number }): void {
    if (d.mood !== 'flee') this.sound('whine', Math.hypot(d.x - from.x, d.z - from.z));
    d.mood = 'flee';
    d.left = 3.5;
    d.yaw = Math.atan2(d.x - from.x, d.z - from.z);
  }

  private takeOff(p: Pigeon, from: { x: number; z: number }): void {
    p.from = { x: p.x, y: p.y, z: p.z };
    p.to = this.landing(p.home, Math.floor(Math.random() * 9999), from);
    p.flight = 0.0001;
    p.seconds = 5 + Math.random() * 4;
    p.bend = (Math.random() - 0.5) * 26;
  }

  /** Barks to show above the heads. */
  public speeches(): { x: number; y: number; z: number; text: string }[] {
    return this.dogs.filter((d) => d.saying > 0).map((d) => ({ x: d.x, y: d.y + 0.95 * d.size, z: d.z, text: d.says }));
  }

  public update(dt: number, a: Around): void {
    this.time += dt;
    for (const p of Object.values(this.parts)) p.begin();
    const day = a.hour > 5.4 && a.hour < 20.6;
    const cars = a.cars.filter((c) => Math.abs(c.speed) > 3 && Math.hypot(c.x - a.x, c.z - a.z) < REACH);
    for (const [i, d] of this.dogs.entries()) if (Math.hypot(d.x - a.x, d.z - a.z) < REACH) this.dog(d, i, dt, a, cars);
    if (day) {
      for (const h of this.hens) if (Math.hypot(h.x - a.x, h.z - a.z) < REACH * 0.7) this.hen(h, dt, a, cars);
      for (const [i, p] of this.pigeons.entries()) if (Math.hypot(p.x - a.x, p.z - a.z) < REACH) this.pigeon(p, i, dt, a, cars);
      this.swallows(dt, a);
    }
    // On a frozen pond there is nothing to swim in: they have gone to the river
    if (!this.world.lakes.frozen) for (const [i, d] of this.ducks.entries()) if (Math.hypot(d.x - a.x, d.z - a.z) < REACH) this.duck(d, i, dt, a);
    this.voices(dt, a, day);
    for (const p of Object.values(this.parts)) p.end();
  }

  private voices(dt: number, a: Around, day: boolean): void {
    this.nextChirp -= dt;
    if (this.nextChirp <= 0) {
      this.nextChirp = 4 + Math.random() * 9;
      if (day) this.sound('chirp', 12 + Math.random() * 25);
    }
    this.nextCluck -= dt;
    if (this.nextCluck <= 0) {
      this.nextCluck = 9 + Math.random() * 16;
      const h = day ? one(this.hens) : null;
      const near = h && this.hens.find((o) => Math.hypot(o.x - a.x, o.z - a.z) < 16);
      if (near) this.cluck(Math.hypot(near.x - a.x, near.z - a.z));
    }
    // Cocks crow at dawn, one after the other
    if (a.hour > 4.4 && a.hour < 7.2 && this.time > this.crowed) {
      this.crowed = this.time + 25 + Math.random() * 35;
      const d = Math.min(...this.hens.filter((h) => h.rooster).map((h) => Math.hypot(h.x - a.x, h.z - a.z)));
      if (d < 90) this.sound('crow', d * 0.7);
    }
  }

  /** Hens are quiet birds: heard in the yard next to one, and one of the flock at a time. Every car frightening every hen could be heard all over the village. */
  private cluck(away: number): void {
    if (away > HEARD || this.time < this.clucked) return;
    this.clucked = this.time + 3;
    this.sound('cluck', 25 + (away / HEARD) * 30);
  }

  private dog(d: Dog, i: number, dt: number, a: Around, cars: Around['cars']): void {
    const away = Math.hypot(d.x - a.x, d.z - a.z);
    d.left -= dt;
    d.saying = Math.max(0, d.saying - dt);
    d.bark -= dt;
    const danger = cars.find((c) => Math.hypot(c.x - d.x, c.z - d.z) < 5 + Math.abs(c.speed) * 0.35);
    if (danger) this.chase(d, danger);
    let pace = 0;
    if (d.mood === 'follow') {
      // At heel, not between the feet
      if (away > 2.1) {
        d.yaw += turnTo(d.yaw, Math.atan2(a.x - d.x, a.z - d.z)) * Math.min(1, dt * 7);
        pace = Math.min(8.5, Math.max(1.2, (away - 1.8) * 1.6));
      }
      if (d.left <= 0 || away > 45 || a.swimming) [d.mood, d.left] = ['sniff', 3];
    } else if (d.mood === 'flee') {
      pace = 7;
      if (d.left <= 0) [d.mood, d.left] = ['sniff', 2];
    } else {
      if (d.left <= 0) this.next(d, a);
      if (d.mood === 'roam') {
        const dx = d.to.x - d.x, dz = d.to.z - d.z;
        d.yaw += turnTo(d.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 3);
        pace = 1.5;
        if (Math.hypot(dx, dz) < 1) [d.mood, d.left] = ['sniff', 2 + Math.random() * 4];
      }
      // Somebody comes close: a look, a bark, and one in three comes along
      if (away < 7 && a.onFoot && d.bark <= 0) {
        d.bark = 9 + Math.random() * 16;
        d.says = one([tr('Haf!', 'Woof!'), tr('Haf, haf!', 'Woof, woof!'), tr('Vrr…', 'Grr…')]);
        d.saying = 1.6;
        d.yaw = Math.atan2(a.x - d.x, a.z - d.z);
        this.sound('bark', away);
        if (i % 3 === 0) [d.mood, d.left] = ['follow', 18];
        else [d.mood, d.left] = ['sniff', 2.5];
      }
    }
    if (pace > 0) {
      const col = this.world.resolveCircleCollision(d.x + Math.sin(d.yaw) * pace * dt, d.z + Math.cos(d.yaw) * pace * dt, 0.3);
      [d.x, d.z] = [col.x, col.z];
      if (col.hit) {
        d.yaw += d.mood === 'follow' ? 0.5 : 1.3;
        if (d.mood === 'roam') this.next(d, a);
      }
      d.phase += dt * (4 + pace * 1.9);
    }
    d.gait += (Math.min(1, pace / 1.2) * (0.45 + Math.min(0.4, pace * 0.07)) - d.gait) * Math.min(1, dt * 8);
    d.y += (this.world.floorHeight(d.x, d.z) - d.y) * Math.min(1, dt * 10);
    const lie = d.mood === 'lie' ? 1 : 0;
    C.setHex(d.coat);
    const bob = Math.abs(Math.sin(d.phase)) * 0.03 * d.gait;
    BASE.compose(P.set(d.x, d.y + (bob + 0.015 - lie * 0.35) * d.size, d.z), Q.setFromEuler(E.set(0, d.yaw, 0)), S.setScalar(d.size));
    this.parts.dog.put(BASE, C);
    const nose = d.mood === 'sniff' ? 0.95 + Math.sin(this.time * 5 + i) * 0.12 : d.mood === 'lie' ? 0.35 : d.saying > 0 ? -0.35 + Math.sin(this.time * 22) * 0.12 : 0.05;
    this.limb(this.parts.dogHead, 0, d.mood === 'sniff' ? 0.62 : 0.72, d.mood === 'sniff' ? 0.4 : 0.38, nose, Math.sin(this.time * 0.7 + i) * 0.35 * (1 - d.gait));
    const happy = d.mood === 'follow' ? 13 : 3;
    this.limb(this.parts.dogTail, 0, 0.56, -0.38, d.mood === 'flee' ? -1.7 : 0, Math.sin(this.time * happy) * (d.mood === 'follow' ? 0.8 : 0.25));
    for (const [x, z, ph] of [[0.085, 0.2, 0], [-0.085, 0.2, Math.PI], [0.08, -0.3, Math.PI], [-0.08, -0.3, 0]]) {
      this.limb(this.parts.dogLeg, x, 0.41, z, lie ? (z > 0 ? -1.45 : 1.35) : Math.sin(d.phase + ph) * d.gait, 0);
    }
  }

  /** What a stray does next: usually along the street to the next smell. */
  private next(d: Dog, a: Around): void {
    const night = a.hour < 5 || a.hour > 22;
    if (Math.random() < (night ? 0.45 : 0.14)) {
      [d.mood, d.left] = ['lie', 12 + Math.random() * 20];
      return;
    }
    for (let i = 0; i < 6; i++) {
      const turn = d.yaw + (Math.random() - 0.5) * (i < 3 ? 1.8 : 6), far = 9 + Math.random() * 16;
      const x = d.x + Math.sin(turn) * far, z = d.z + Math.cos(turn) * far;
      const road = this.world.index.nearestRoad(x, z, 14, (r) => r.drivable);
      if (!road) continue;
      const l = road.d || 1, off = road.road.width / 2 + 0.7;
      const to = { x: road.x + ((x - road.x) / l) * off, z: road.z + ((z - road.z) / l) * off };
      if (!this.free(to.x, to.z, 0.4) || onGround(to.x, to.z)) continue;
      Object.assign(d, { mood: 'roam', to, left: 25 });
      return;
    }
    Object.assign(d, { mood: 'roam', to: { x: d.x - Math.sin(d.yaw) * 6, z: d.z - Math.cos(d.yaw) * 6 }, left: 5 });
  }

  private limb(part: Copies, x: number, y: number, z: number, rx: number, ry: number, rz = 0, sx = 1): void {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, 1, 1)).premultiply(BASE);
    part.put(M, C);
  }

  private hen(h: Hen, dt: number, a: Around, cars: Around['cars']): void {
    const away = Math.hypot(h.x - a.x, h.z - a.z);
    const from = away < 2.6 ? a : cars.find((c) => Math.hypot(c.x - h.x, c.z - h.z) < 7) ?? this.dogs.find((d) => Math.hypot(d.x - h.x, d.z - h.z) < 2.4);
    if (from) {
      if (!h.scared && from === a) this.cluck(away);
      h.scared = 1.4;
      h.yaw = Math.atan2(h.x - from.x, h.z - from.z) + Math.sin(this.time * 9 + h.phase) * 0.5;
    }
    h.scared = Math.max(0, h.scared - dt);
    h.peck -= dt;
    h.walk -= dt;
    if (!h.scared && h.peck <= 0 && h.walk <= 0) {
      if (Math.random() < 0.55) h.peck = 1 + Math.random() * 3;
      else {
        h.walk = 0.8 + Math.random() * 1.8;
        const home = Math.hypot(h.home.x - h.x, h.home.z - h.z);
        h.yaw = home > 2.6 ? Math.atan2(h.home.x - h.x, h.home.z - h.z) + (Math.random() - 0.5) : h.yaw + (Math.random() - 0.5) * 3;
      }
    }
    const pace = h.scared ? 3.2 : h.walk > 0 ? 0.45 : 0;
    if (pace) {
      const col = this.world.resolveCircleCollision(h.x + Math.sin(h.yaw) * pace * dt, h.z + Math.cos(h.yaw) * pace * dt, 0.16);
      [h.x, h.z] = [col.x, col.z];
      if (col.hit) h.yaw += 1.4;
      h.phase += dt * (6 + pace * 6);
    }
    h.y += (this.world.floorHeight(h.x, h.z) - h.y) * Math.min(1, dt * 10);
    const size = h.rooster ? 1.22 : 0.95;
    const peck = h.peck > 0 && !pace ? Math.max(0, Math.sin(this.time * 7 + h.home.x + h.coat)) * 1.05 : Math.sin(h.phase) * 0.07;
    C.setHex(h.coat);
    BASE.compose(P.set(h.x, h.y + 0.012 + (h.scared ? Math.abs(Math.sin(h.phase)) * 0.12 : 0), h.z), Q.setFromEuler(E.set(0, h.yaw, 0)), S.setScalar(size));
    // The body tips over the legs
    M.compose(P.set(0, 0.19 - Math.cos(peck) * 0.19, -Math.sin(peck) * 0.19), Q.setFromEuler(E.set(peck, 0, h.scared ? Math.sin(h.phase * 1.7) * 0.2 : 0)), S.set(1, 1, 1)).premultiply(BASE);
    this.parts.hen.put(M, C);
    C.setHex(0xffffff);
    for (const s of [1, -1]) this.limb(this.parts.henLeg, s * 0.04, 0.18, 0, pace ? Math.sin(h.phase + (s > 0 ? 0 : Math.PI)) * 0.6 : 0, 0);
  }

  private pigeon(p: Pigeon, i: number, dt: number, a: Around, cars: Around['cars']): void {
    C.setHex(p.coat);
    if (!p.flight) {
      const away = Math.hypot(p.x - a.x, p.z - a.z);
      const scare = away < 2.2 + a.speed * 0.55 ? a : cars.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < 6);
      if (scare) {
        this.takeOff(p, scare);
        if (i % 3 === 0) this.sound('flutter', away);
      }
      p.peck -= dt;
      if (p.peck < -2.5) p.peck = 1 + Math.random() * 3;
      const walk = p.peck < 0 && Math.sin(this.time * 0.9 + i) > 0.2;
      if (walk) {
        p.yaw += Math.sin(this.time * 0.7 + i * 2) * dt * 1.6;
        const col = this.world.resolveCircleCollision(p.x + Math.sin(p.yaw) * 0.3 * dt, p.z + Math.cos(p.yaw) * 0.3 * dt, 0.15);
        const door = this.world.roomAt(col.x, col.z) !== null;
        if (!door) [p.x, p.z] = [col.x, col.z];
        if (col.hit || door || Math.hypot(p.x - p.home.x, p.z - p.home.z) > 18) p.yaw += 2;
      }
      p.y = this.world.floorHeight(p.x, p.z);
      const tip = p.peck > 0 ? Math.max(0, Math.sin(this.time * 8 + i)) * 0.8 : Math.sin(this.time * 11 + i) * (walk ? 0.08 : 0);
      BASE.compose(P.set(p.x, p.y + 0.01, p.z), Q.setFromEuler(E.set(tip, p.yaw, 0, 'YXZ')), S.setScalar(1.25));
      this.parts.bird.put(BASE, C);
      return;
    }
    p.flight = Math.min(1, p.flight + dt / p.seconds);
    const t = p.flight, ease = t * t * (3 - 2 * t), arc = 4 * t * (1 - t);
    const dx = p.to.x - p.from.x, dz = p.to.z - p.from.z, l = Math.hypot(dx, dz) || 1;
    const x = p.from.x + dx * ease - (dz / l) * p.bend * arc, z = p.from.z + dz * ease + (dx / l) * p.bend * arc;
    const floor = this.world.floorHeight(p.to.x, p.to.z);
    const y = p.from.y + (floor - p.from.y) * ease + arc * (8 + (i % 5));
    if (Math.hypot(x - p.x, z - p.z) > 1e-4) p.yaw = Math.atan2(x - p.x, z - p.z);
    const climb = (y - p.y) / Math.max(dt, 1e-3);
    [p.x, p.y, p.z] = [x, y, z];
    if (t >= 1) Object.assign(p, { flight: 0, peck: 0 });
    this.flying(1.25, -climb * 0.06, Math.sin(this.time * (climb > -0.5 ? 38 : 14) + i) * (climb > -0.5 ? 0.85 : 0.3), p);
  }

  /** Body and two wings; `flap` is the angle of the wings. */
  private flying(size: number, pitch: number, flap: number, at: { x: number; y: number; z: number; yaw: number }, bank = 0): void {
    BASE.compose(P.set(at.x, at.y, at.z), Q.setFromEuler(E.set(THREE.MathUtils.clamp(pitch, -0.7, 0.5), at.yaw, bank, 'YXZ')), S.setScalar(size));
    this.parts.bird.put(BASE, C);
    this.limb(this.parts.wing, 0.03, 0.11, 0.01, 0, 0, flap);
    this.limb(this.parts.wing, -0.03, 0.11, 0.01, 0, 0, -flap, -1);
  }

  /** A dozen circles above the roofs near the player. */
  private swallows(dt: number, a: Around): void {
    this.flock.x += (a.x - this.flock.x) * Math.min(1, dt * 0.15);
    this.flock.z += (a.z - this.flock.z) * Math.min(1, dt * 0.15);
    if (Math.hypot(this.flock.x - a.x, this.flock.z - a.z) > 120) this.flock = { x: a.x, z: a.z };
    C.setHex(0x2a2f42);
    for (let i = 0; i < 12; i++) {
      const at = (t: number) => {
        const w = t * (0.42 + hash(i, 41) * 0.2) + i * 1.9, r = 13 + hash(i, 42) * 15;
        return { x: this.flock.x + Math.sin(w) * r + Math.sin(w * 2.3 + i) * 7, y: 12 + hash(i, 43) * 7 + Math.sin(w * 1.7 + i) * 2.6, z: this.flock.z + Math.cos(w * 0.9) * r + Math.cos(w * 1.9) * 7 };
      };
      const p = at(this.time), q = at(this.time + 0.1);
      const glide = Math.sin(this.time * 0.9 + i * 3) > 0.1;
      this.flying(0.8, -(q.y - p.y) * 0.4, glide ? 0.12 : Math.sin(this.time * 26 + i) * 0.6, { ...p, yaw: Math.atan2(q.x - p.x, q.z - p.z) }, 0.35);
    }
  }

  private duck(d: Duck, i: number, dt: number, a: Around): void {
    const away = Math.hypot(d.x - a.x, d.z - a.z);
    d.hurry = Math.max(0, d.hurry - dt);
    if (away < (a.swimming ? 6 : 3.5) && !d.hurry) {
      d.hurry = 3;
      d.to = { x: d.x + (d.x - a.x) * 3, z: d.z + (d.z - a.z) * 3 };
      if (!this.world.lakes.under(d.to.x, d.to.z)) d.to = this.world.lakes.somewhere(d.pond, Math.random);
      this.sound('quack', away);
    }
    if (Math.hypot(d.to.x - d.x, d.to.z - d.z) < 1) d.to = this.world.lakes.somewhere(d.pond, Math.random);
    d.yaw += turnTo(d.yaw, Math.atan2(d.to.x - d.x, d.to.z - d.z)) * Math.min(1, dt * (d.hurry ? 4 : 0.8));
    const pace = d.hurry ? 2.2 : 0.28, x = d.x + Math.sin(d.yaw) * pace * dt, z = d.z + Math.cos(d.yaw) * pace * dt;
    if (this.world.lakes.under(x, z) && this.world.lakes.toShore(x, z) > 0.5) [d.x, d.z] = [x, z];
    else d.to = this.world.lakes.somewhere(d.pond, Math.random);
    BASE.compose(P.set(d.x, WATER_LEVEL + Math.sin(this.time * 2 + i) * 0.012, d.z), Q.setFromEuler(E.set(Math.sin(this.time * 1.6 + i) * 0.03, d.yaw, 0)), S.setScalar(1.1));
    this.parts.duck.put(BASE, C.setHex(d.drake ? 0xa8a59c : 0x7a5f42));
    this.parts.duckHead.put(BASE, C.setHex(d.drake ? 0x1f5a3c : 0x80664a));
  }
}

const BASE = new THREE.Matrix4(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
