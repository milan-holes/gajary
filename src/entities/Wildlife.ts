import * as THREE from 'three';
import { turnTo } from '../gameplay/Fight';
import type { AreaData } from '../types';
import { pointInPolygon } from '../world/Footprint';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Around } from './Animals';
import { blob, Copies, join, leaf, stick } from './Shapes';

type Pt = [number, number];
export type Kind = 'buck' | 'doe' | 'stag' | 'boar' | 'piglet' | 'fox';
export type WildSound = 'grunt' | 'rustle' | 'yap' | 'squeak';

interface Spec {
  /** m/s ambling and running away. */
  walk: number;
  run: number;
  /** Metres at which it takes notice of somebody walking, twice that when they run or drive. */
  shy: number;
  scale: number;
  coat: number;
  /** Height of the hips, how far forward and aside the legs stand. */
  leg: [height: number, along: number, aside: number];
  neck: [height: number, along: number];
}

/** Sizes are those of the real animals, roughly; behaviour is a guess. */
export const WILD: Record<Kind, Spec> = {
  buck: { walk: 0.8, run: 10, shy: 19, scale: 1, coat: 0xa8794f, leg: [0.52, 0.27, 0.075], neck: [0.73, 0.24] },
  doe: { walk: 0.8, run: 10, shy: 21, scale: 0.94, coat: 0xb28a60, leg: [0.52, 0.27, 0.075], neck: [0.73, 0.24] },
  stag: { walk: 0.9, run: 10.5, shy: 24, scale: 1.72, coat: 0x977250, leg: [0.52, 0.27, 0.075], neck: [0.73, 0.24] },
  boar: { walk: 0.7, run: 8, shy: 13, scale: 1, coat: 0x5b5149, leg: [0.36, 0.3, 0.11], neck: [0.5, 0.42] },
  piglet: { walk: 0.9, run: 7, shy: 14, scale: 0.42, coat: 0xb8986c, leg: [0.36, 0.3, 0.11], neck: [0.5, 0.42] },
  fox: { walk: 1.1, run: 9, shy: 15, scale: 1, coat: 0xd08048, leg: [0.25, 0.17, 0.055], neck: [0.36, 0.2] },
};
/** Who goes together, and how often such a group is met. */
const BANDS: { share: number; who: Kind[] }[] = [
  { share: 0.36, who: ['buck', 'doe', 'doe'] }, { share: 0.14, who: ['stag'] }, { share: 0.28, who: ['boar', 'piglet', 'piglet', 'piglet', 'piglet'] }, { share: 0.22, who: ['fox'] },
];

export interface Beast { kind: Kind; x: number; z: number; y: number; yaw: number; gait: number; phase: number; mood: 'graze' | 'amble' | 'watch' | 'flee' | 'charge'; left: number; band: number; off: Pt }
interface Hamster { home: Pt; x: number; z: number; yaw: number; run: number; up: number; hidden: number; phase: number }

/** Metres from the player: where they come into being, where they are given up, and how many groups there are at a time. */
const NEAR = 50, FAR = 92, GONE = 135, MOST = 3;
/** Squares in which the trees are counted, m. */
const CELL = 16;
const EYE = 0x14110f;

const deerBody = () => join([
  blob(0.15, 0.17, 0.36, [0, 0.68, -0.02], 0xffffff, 10), blob(0.15, 0.17, 0.2, [0, 0.69, 0.2], 0xffffff, 9), blob(0.15, 0.165, 0.18, [0, 0.69, -0.24], 0xffffff, 9),
  blob(0.09, 0.1, 0.03, [0, 0.72, -0.41], 0xf6efe2, 7), blob(0.1, 0.05, 0.28, [0, 0.55, 0], 0xe8d8c2, 7),
]);
/** Hinged where the neck leaves the shoulders: the neck goes down with the head. */
const onNeck = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.translate(0, 0.05, 0.12);
const deerHead = () => join([
  stick([0, -0.1, -0.14], [0, 0.22, 0.07], 0.105, 0.056, 0xffffff, 9),
  blob(0.062, 0.066, 0.09, [0, 0.22, 0.12]), stick([0, 0.2, 0.17], [0, 0.17, 0.3], 0.046, 0.028, 0xffffff, 8), blob(0.024, 0.02, 0.018, [0, 0.172, 0.305], EYE, 6), blob(0.013, 0.015, 0.013, [0.052, 0.235, 0.16], EYE, 5), blob(0.013, 0.015, 0.013, [-0.052, 0.235, 0.16], EYE, 5),
  leaf([[0.04, 0.27, 0.09], [0.13, 0.31, 0.05], [0.15, 0.38, 0.05], [0.07, 0.32, 0.07]]), leaf([[-0.04, 0.27, 0.09], [-0.13, 0.31, 0.05], [-0.15, 0.38, 0.05], [-0.07, 0.32, 0.07]]),
]);
const BONE = 0xb79c74;
const roeHorns = () => join([-1, 1].flatMap((s) => [stick([s * 0.03, 0.27, 0.11], [s * 0.055, 0.47, 0.1], 0.013, 0.008, BONE, 5), stick([s * 0.045, 0.37, 0.105], [s * 0.055, 0.42, 0.16], 0.008, 0.003, BONE, 4), stick([s * 0.055, 0.45, 0.1], [s * 0.065, 0.49, 0.05], 0.007, 0.003, BONE, 4)]));
const antlers = () => join([-1, 1].flatMap((s) => [
  stick([s * 0.03, 0.27, 0.1], [s * 0.15, 0.46, 0.02], 0.016, 0.013, BONE, 6), stick([s * 0.15, 0.46, 0.02], [s * 0.19, 0.72, 0.06], 0.013, 0.006, BONE, 6),
  stick([s * 0.045, 0.3, 0.09], [s * 0.08, 0.36, 0.24], 0.01, 0.003, BONE, 5), stick([s * 0.12, 0.42, 0.04], [s * 0.18, 0.47, 0.17], 0.009, 0.003, BONE, 5), stick([s * 0.17, 0.58, 0.04], [s * 0.26, 0.68, 0.12], 0.009, 0.003, BONE, 5), stick([s * 0.18, 0.64, 0.05], [s * 0.13, 0.76, 0.0], 0.008, 0.003, BONE, 5),
]));
const thinLeg = () => join([stick([0, 0.06, 0], [0, -0.2, 0.01], 0.055, 0.026), stick([0, -0.2, 0.01], [0, -0.47, 0], 0.02, 0.015), stick([0, -0.47, 0], [0, -0.52, 0.01], 0.018, 0.022, 0x2a221c, 6)]);
const boarBody = () => join([
  blob(0.21, 0.27, 0.42, [0, 0.56, 0.02], 0xffffff, 10), blob(0.19, 0.24, 0.26, [0, 0.52, -0.24], 0xffffff, 9), blob(0.2, 0.28, 0.24, [0, 0.6, 0.2], 0xffffff, 9),
  // Bristles along the back, and the tail
  leaf([[0, 0.8, 0.42], [0, 0.93, 0.25], [0, 0.89, -0.05], [0, 0.76, -0.4], [0, 0.72, 0]], 0x8a8078), stick([0, 0.6, -0.47], [0, 0.36, -0.52], 0.014, 0.01, 0xffffff, 5),
]);
const boarHead = () => join([
  blob(0.14, 0.17, 0.2, [0, 0.04, 0.05], 0xffffff, 9), stick([0, 0, 0.16], [0, -0.09, 0.42], 0.105, 0.05, 0xffffff, 9), stick([0, -0.09, 0.42], [0, -0.094, 0.435], 0.054, 0.05, 0x5b4640, 9), blob(0.013, 0.014, 0.013, [0.09, 0.07, 0.19], EYE, 5), blob(0.013, 0.014, 0.013, [-0.09, 0.07, 0.19], EYE, 5),
  leaf([[0.07, 0.16, 0.02], [0.15, 0.17, 0], [0.13, 0.31, 0.02]]), leaf([[-0.07, 0.16, 0.02], [-0.15, 0.17, 0], [-0.13, 0.31, 0.02]]), stick([0.05, -0.07, 0.34], [0.08, 0, 0.36], 0.011, 0.003, 0xece2cc, 4), stick([-0.05, -0.07, 0.34], [-0.08, 0, 0.36], 0.011, 0.003, 0xece2cc, 4),
]);
const boarLeg = () => join([stick([0, 0.08, 0], [0, -0.17, 0.01], 0.085, 0.045), stick([0, -0.17, 0.01], [0, -0.36, 0], 0.036, 0.034), blob(0.036, 0.025, 0.05, [0, -0.335, 0.015], 0x2a221c, 6)]);
const foxBody = () => join([
  blob(0.085, 0.095, 0.24, [0, 0.33, 0]), blob(0.08, 0.1, 0.1, [0, 0.32, 0.17]), blob(0.07, 0.05, 0.12, [0, 0.27, 0.17], 0xf4ede2, 7), stick([0, 0.35, 0.2], [0, 0.4, 0.28], 0.065, 0.05),
  stick([0, 0.34, -0.2], [0, 0.26, -0.42], 0.045, 0.075, 0xffffff, 8), stick([0, 0.26, -0.42], [0, 0.22, -0.56], 0.075, 0.045, 0xffffff, 8), blob(0.044, 0.044, 0.07, [0, 0.21, -0.59], 0xf8f3ea, 7),
]);
const foxHead = () => join([
  blob(0.066, 0.06, 0.07, [0, 0.07, 0.1]), stick([0, 0.055, 0.14], [0, 0.03, 0.27], 0.042, 0.015, 0xffffff, 7), blob(0.012, 0.011, 0.012, [0, 0.032, 0.273], EYE, 5), blob(0.045, 0.025, 0.07, [0, 0.03, 0.15], 0xf4ede2, 6), blob(0.01, 0.011, 0.01, [0.035, 0.085, 0.155], EYE, 5), blob(0.01, 0.011, 0.01, [-0.035, 0.085, 0.155], EYE, 5),
  ...[-1, 1].map((s) => leaf([[s * 0.015, 0.11, 0.09], [s * 0.065, 0.1, 0.08], [s * 0.05, 0.2, 0.085]], 0xffffff)), ...[-1, 1].map((s) => leaf([[s * 0.036, 0.155, 0.092], [s * 0.057, 0.155, 0.09], [s * 0.05, 0.202, 0.09]], 0x3a2418)),
]);
const foxLeg = () => join([stick([0, 0.03, 0], [0, -0.1, 0.005], 0.034, 0.02), stick([0, -0.1, 0.005], [0, -0.235, 0], 0.017, 0.014, 0x4a2a1c), blob(0.02, 0.014, 0.03, [0, -0.236, 0.012], 0x33201a, 6)]);
/** Nose ahead, 24 cm long: yellow-brown above, black belly, white patches at cheek and shoulder. */
const hamsterBody = () => join([
  blob(0.055, 0.052, 0.09, [0, 0.062, 0], 0xb0783c, 9), blob(0.046, 0.035, 0.08, [0, 0.035, 0.005], 0x1d1714, 8), blob(0.042, 0.04, 0.046, [0, 0.075, 0.088], 0xb0783c, 8), blob(0.018, 0.016, 0.014, [0, 0.066, 0.13], 0xe9d6ba, 6),
  ...[-1, 1].flatMap((s) => [blob(0.014, 0.018, 0.022, [s * 0.036, 0.062, 0.095], 0xf4ead8, 6), blob(0.012, 0.016, 0.022, [s * 0.05, 0.062, 0.04], 0xf4ead8, 6), blob(0.013, 0.015, 0.006, [s * 0.027, 0.116, 0.078], 0x9a6a40, 6), blob(0.006, 0.006, 0.006, [s * 0.026, 0.085, 0.122], EYE, 5), blob(0.012, 0.01, 0.02, [s * 0.032, 0.012, 0.05], 0xe8cdb0, 5), blob(0.013, 0.01, 0.026, [s * 0.036, 0.012, -0.05], 0xe8cdb0, 5)]),
]);

const M = new THREE.Matrix4(), BASE = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();

/** Woods of the whole map: those of the village, along the Morava, and in the east by the shooting range. */
export function woods(world: GajaryWorld): { pts: Pt[]; box: [number, number, number, number] }[] {
  const { areas, morava, range } = world.mapData;
  const all = [...areas.filter((a: AreaData) => a.kind === 'forest').map((a) => a.pts), ...(morava?.woods ?? []), ...(range?.woods ?? [])] as Pt[][];
  return all.filter((p) => p.length > 2).map((pts) => {
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    return { pts, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  });
}

/**
 * Deer, wild boar and foxes in the woods, and hamsters on the banks of the ponds. They come into being out of sight around the player, so the woods seem full with a dozen
 * animals. Which kinds live there is the user's wish and fits the lowland; numbers and places are invented. Hamsters really live in dry fields and not in water: here they
 * have their burrows in the banks.
 */
export class Wildlife {
  public readonly group = new THREE.Group();
  public readonly beasts: Beast[] = [];
  public readonly hamsters: Hamster[] = [];
  private readonly woods: ReturnType<typeof woods>;
  private readonly parts: Record<'deer' | 'deerHead' | 'horns' | 'antlers' | 'deerLeg' | 'boar' | 'boarHead' | 'boarLeg' | 'fox' | 'foxHead' | 'foxLeg' | 'hamster', Copies>;
  private readonly trees = new Map<string, number>();
  private wait = 0;
  private bands = 0;
  private time = 0;

  constructor(private readonly world: GajaryWorld, private readonly sound: (what: WildSound, distance: number) => void, private readonly gored: (from: { x: number; z: number }) => void) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.parts = {
      deer: new Copies(deerBody(), m, 9, true), deerHead: new Copies(onNeck(deerHead()), m, 9, true), horns: new Copies(onNeck(roeHorns()), m, 3), antlers: new Copies(onNeck(antlers()), m, 3), deerLeg: new Copies(thinLeg(), m, 36, true),
      boar: new Copies(boarBody(), m, 15, true), boarHead: new Copies(boarHead(), m, 15), boarLeg: new Copies(boarLeg(), m, 60), fox: new Copies(foxBody(), m, 3, true), foxHead: new Copies(foxHead(), m, 3), foxLeg: new Copies(foxLeg(), m, 12),
      hamster: new Copies(hamsterBody(), m, 16),
    };
    for (const p of Object.values(this.parts)) this.group.add(p.mesh);
    this.woods = woods(world);
    for (const [x, z] of world.mapData.trees ?? []) {
      const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      this.trees.set(k, (this.trees.get(k) ?? 0) + 1);
    }
    this.burrows();
  }

  /** Trees around here: the outlines of the woods also hold clearings and strips of field, where nothing would hide the animals. */
  private cover(x: number, z: number): number {
    let n = 0;
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) n += this.trees.get(`${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + k}`) ?? 0;
    return n;
  }

  public inWood(x: number, z: number): boolean {
    return this.woods.some(({ pts, box: b }) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && pointInPolygon(x, z, pts));
  }

  private free(x: number, z: number, r = 0.5): boolean {
    const { world } = this;
    return !world.resolveCircleCollision(x, z, r).hit && !world.roomAt(x, z) && !world.lakes.under(x, z) && world.lakes.depth(x, z) < 0.1;
  }

  /** Two or three at each named pond, on dry ground just above the water. */
  private burrows(): void {
    const { lakes } = this.world;
    for (const w of lakes.waters.filter((p) => ['Habán', 'Špek', 'Požiarna nádrž'].includes(p.name))) {
      let n = 0;
      for (let i = 0; i < w.pts.length && n < 3; i += Math.max(1, Math.floor(w.pts.length / 5))) {
        const b = lakes.bank(...w.pts[i]);
        if (!b) continue;
        const x = b.x - b.nx * 2.4, z = b.z - b.nz * 2.4;
        if (!this.free(x, z, 0.3) || this.world.index.nearestRoad(x, z, 1.5, () => true, 0.5)) continue;
        this.hamsters.push({ home: [x, z], x, z, yaw: n * 2, run: 0, up: n, hidden: 0, phase: n });
        n++;
      }
    }
  }

  /** Away with those far behind, and others ahead between the trees. */
  private populate(a: Around): void {
    const away = (b: { x: number; z: number }): number => Math.hypot(b.x - a.x, b.z - a.z);
    for (let i = this.beasts.length - 1; i >= 0; i--) if (away(this.beasts[i]) > GONE) this.beasts.splice(i, 1);
    if (new Set(this.beasts.map((b) => b.band)).size >= MOST) return;
    const box = this.woods.some(({ box: b }) => a.x > b[0] - FAR && a.x < b[2] + FAR && a.z > b[1] - FAR && a.z < b[3] + FAR);
    if (!box) return;
    for (let k = 0; k < 12; k++) {
      const w = Math.random() * 6.28, d = NEAR + Math.random() * (FAR - NEAR), x = a.x + Math.sin(w) * d, z = a.z + Math.cos(w) * d;
      if (!this.inWood(x, z) || this.cover(x, z) < 8 || !this.free(x, z, 1) || this.beasts.some((b) => Math.hypot(b.x - x, b.z - z) < 28)) continue;
      let dice = Math.random();
      const band = BANDS.find((b) => (dice -= b.share) < 0) ?? BANDS[0];
      this.settle(band.who, x, z);
      return;
    }
  }

  /** A group appears here. */
  public settle(who: Kind[], x: number, z: number): void {
    const band = ++this.bands, yaw = Math.random() * 6.28;
    who.forEach((kind, i) => {
      const a = yaw + i * 1.9, r = i ? 1.6 + (i % 3) * 0.8 : 0, off: Pt = [Math.sin(a) * r, Math.cos(a) * r];
      const at = this.free(x + off[0], z + off[1]) ? { x: x + off[0], z: z + off[1] } : { x, z };
      this.beasts.push({ kind, ...at, y: this.world.floorHeight(at.x, at.z), yaw: yaw + i, gait: 0, phase: i * 1.3, mood: 'graze', left: 2 + i, band, off });
    });
  }

  /** A shot, a crash, a blow: everything runs. */
  public startle(x: number, z: number, r: number): void {
    for (const b of this.beasts) if (Math.hypot(b.x - x, b.z - z) < r) this.scare(b, { x, z });
    for (const h of this.hamsters) if (Math.hypot(h.x - x, h.z - z) < r) h.hidden = 12;
  }

  private scare(b: Beast, from: { x: number; z: number }): void {
    b.mood = 'flee';
    b.left = 4 + (b.phase % 1);
    b.yaw = Math.atan2(b.x - from.x, b.z - from.z) + Math.sin(b.phase) * 0.3;
  }

  public update(dt: number, a: Around): void {
    this.time += dt;
    if ((this.wait -= dt) <= 0) {
      this.wait = 1.2;
      this.populate(a);
    }
    for (const p of Object.values(this.parts)) p.begin();
    for (const b of this.beasts) this.beast(b, dt, a);
    const up = !this.world.lakes.frozen && a.hour > 5 && a.hour < 21.5;
    if (up) for (const h of this.hamsters) if (Math.hypot(h.x - a.x, h.z - a.z) < 40) this.hamster(h, dt, a);
    for (const p of Object.values(this.parts)) p.end();
  }

  private beast(b: Beast, dt: number, a: Around): void {
    const spec = WILD[b.kind], away = Math.hypot(b.x - a.x, b.z - a.z), loud = a.onFoot ? (a.speed > 7 ? 1.7 : a.speed < 0.4 ? 0.6 : 1) : 2;
    b.left -= dt;
    const car = a.cars.find((c) => Math.abs(c.speed) > 3 && Math.hypot(c.x - b.x, c.z - b.z) < spec.shy * 1.5);
    if (b.mood !== 'flee' && b.mood !== 'charge') {
      // A sow with young ones does not run from somebody who comes too near on foot
      const lead = b.kind === 'boar' && this.beasts.some((o) => o.band === b.band && o.kind === 'piglet');
      if (lead && a.onFoot && !car && away < 8) {
        [b.mood, b.left] = ['charge', 3.4];
        this.sound('grunt', away);
        for (const o of this.beasts) if (o.band === b.band && o !== b) this.scare(o, a);
      } else if (car || (away < spec.shy * loud && !(lead && a.onFoot))) {
        this.sound(b.kind === 'fox' ? 'yap' : 'rustle', away);
        // One starts and all of them run
        for (const o of this.beasts) if (o.band === b.band && o.mood !== 'charge') this.scare(o, car ?? a);
      } else if (away < spec.shy * loud * 1.5 && b.mood !== 'watch') [b.mood, b.left] = ['watch', 2 + Math.random()];
      else if (b.left <= 0) {
        if (Math.random() < 0.5) [b.mood, b.left] = ['graze', 3 + Math.random() * 6];
        else {
          [b.mood, b.left] = ['amble', 2 + Math.random() * 4];
          const lead2 = this.beasts.find((o) => o.band === b.band)!, tx = lead2.x + b.off[0] - b.x, tz = lead2.z + b.off[1] - b.z;
          // The others stay with the first of them
          b.yaw = lead2 !== b && Math.hypot(tx, tz) > 2 ? Math.atan2(tx, tz) : b.yaw + (Math.random() - 0.5) * 2.4;
        }
      }
    } else if (b.left <= 0) [b.mood, b.left] = b.mood === 'charge' ? ['flee', 4] : ['watch', 2];

    let pace = 0;
    if (b.mood === 'amble') pace = spec.walk;
    else if (b.mood === 'flee') pace = spec.run * (0.75 + 0.25 * Math.min(1, b.left / 3));
    else if (b.mood === 'charge') {
      b.yaw += turnTo(b.yaw, Math.atan2(a.x - b.x, a.z - b.z)) * Math.min(1, dt * 3.2);
      pace = 7.6;
      if (away < 1.15 && a.onFoot) {
        this.gored(b);
        this.scare(b, a);
      }
    } else if (b.mood === 'watch') b.yaw += turnTo(b.yaw, Math.atan2(a.x - b.x, a.z - b.z)) * Math.min(1, dt * 1.6);
    if (pace) {
      const s = Math.sin(b.yaw) * pace * dt, c = Math.cos(b.yaw) * pace * dt, r = b.kind === 'stag' ? 0.5 : 0.35;
      const at = this.world.resolveCircleCollision(b.x + s, b.z + c, r);
      const wet = this.world.lakes.under(at.x, at.z) !== null, out = b.mood === 'amble' && !this.inWood(at.x + s * 40, at.z + c * 40);
      if (wet || at.hit || out) b.yaw += out ? 2.2 * dt * 3 : 1.1;
      if (!wet) [b.x, b.z] = [at.x, at.z];
      b.phase += (dt * (3.4 + pace * 1.25)) / Math.sqrt(spec.scale);
    }
    b.gait += (Math.min(1, pace / 1) * (0.32 + Math.min(0.55, pace * 0.06)) - b.gait) * Math.min(1, dt * 7);
    b.y += (this.world.floorHeight(b.x, b.z) - b.y) * Math.min(1, dt * 8);
    if (away < GONE) this.pose(b, spec, pace);
  }

  private pose(b: Beast, spec: Spec, pace: number): void {
    const deer = b.kind === 'buck' || b.kind === 'doe' || b.kind === 'stag', pig = b.kind === 'boar' || b.kind === 'piglet';
    C.setHex(spec.coat);
    // Deer leap when they run
    const leap = Math.max(0, Math.sin(b.phase)) * (deer && pace > 5 ? 0.34 : 0.03) * (pace ? 1 : 0), k = spec.scale;
    BASE.compose(P.set(b.x, b.y + leap * k, b.z), Q.setFromEuler(E.set(pace > 5 ? -Math.cos(b.phase) * 0.12 : 0, b.yaw, 0, 'YXZ')), S.setScalar(k));
    const [body, head, leg] = deer ? [this.parts.deer, this.parts.deerHead, this.parts.deerLeg] : pig ? [this.parts.boar, this.parts.boarHead, this.parts.boarLeg] : [this.parts.fox, this.parts.foxHead, this.parts.foxLeg];
    body.put(BASE, C);
    const eats = b.mood === 'graze' ? 1 : 0, nod = Math.sin(this.time * 3 + b.phase) * 0.06;
    const [h, z] = spec.neck;
    const down = eats * (deer ? 1.5 : pig ? 0.45 : 0.7) + nod, look = b.mood === 'graze' ? Math.sin(this.time * 0.5 + b.phase) * 0.3 : 0;
    this.limb(head, 0, h, z, down, look);
    if (b.kind === 'buck') this.limb(this.parts.horns, 0, h, z, down, look);
    if (b.kind === 'stag') this.limb(this.parts.antlers, 0, h, z, down, look);
    const [hip, along, aside] = spec.leg, run = pace > 5;
    for (const [x, zz, ph] of run ? [[1, 1, 0], [-1, 1, 0.5], [1, -1, Math.PI], [-1, -1, Math.PI + 0.5]] : [[1, 1, 0], [-1, 1, Math.PI], [1, -1, Math.PI], [-1, -1, 0]]) this.limb(leg, x * aside, hip, zz * along, Math.sin(b.phase + ph) * b.gait, 0);
  }

  private limb(part: Copies, x: number, y: number, z: number, rx: number, ry: number): void {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0, 'YXZ')), S.set(1, 1, 1)).premultiply(BASE);
    part.put(M, C);
  }

  private hamster(h: Hamster, dt: number, a: Around): void {
    const away = Math.hypot(h.x - a.x, h.z - a.z);
    if (h.hidden > 0) {
      h.hidden -= dt;
      if (h.hidden <= 0 && away < 8) h.hidden = 3;
      return;
    }
    if (away < 4.5 && a.speed > 0.6) {
      // Home, and down into the burrow
      h.run = 0.4;
      h.yaw = Math.atan2(h.home[0] - h.x, h.home[1] - h.z);
      if (Math.hypot(h.home[0] - h.x, h.home[1] - h.z) < 0.25) {
        h.hidden = 9;
        [h.x, h.z] = h.home;
        this.sound('squeak', away);
        return;
      }
    }
    h.run -= dt;
    h.up -= dt;
    const pace = h.run > 0 ? (away < 4.5 ? 3 : 0.9) : 0;
    if (h.run <= 0 && h.up <= 0) {
      if (Math.random() < 0.5) h.up = 2 + Math.random() * 3;
      else {
        h.run = 0.5 + Math.random();
        const back = Math.hypot(h.home[0] - h.x, h.home[1] - h.z) > 1.6;
        h.yaw = back ? Math.atan2(h.home[0] - h.x, h.home[1] - h.z) : h.yaw + (Math.random() - 0.5) * 3;
      }
    }
    if (pace) {
      const x = h.x + Math.sin(h.yaw) * pace * dt, z = h.z + Math.cos(h.yaw) * pace * dt;
      if (this.world.lakes.under(x, z)) h.yaw += 2;
      else [h.x, h.z] = [x, z];
      h.phase += dt * 22;
    }
    // On its hind legs to look around
    const stands = pace ? 0 : -0.85;
    C.setRGB(1, 1, 1);
    this.parts.hamster.put(M.compose(P.set(h.x, this.world.floorHeight(h.x, h.z) + (pace ? Math.abs(Math.sin(h.phase)) * 0.02 : 0.045), h.z), Q.setFromEuler(E.set(stands, h.yaw, 0, 'YXZ')), S.setScalar(1.25)), C);
  }
}
