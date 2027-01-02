import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import { fate } from '../world/StreetBays';
import { CAR_COLOURS, CAR_KINDS, planLot, type ParkedSpot } from './ParkedFleet';
import { simpleCar } from './VehicleModels';
import { CAR_BODY, type Vehicle, type VehicleKind } from './VehicleSystem';

/** Side of a square that is planned in one go, m. */
const CELL = 64;
/** From here on a parked car is a real one, which can be hit and taken; and from here on it is only a picture again. */
const REAL = 76, GONE = 104;
/** Cars of one kind seen at a distance, at most. */
const MOST = 420;
/** How many of the spaces beside a street are taken by day: an estimate after Street View, where the kerbs are nearly full. */
const TAKEN = 0.8;

interface Standing extends ParkedSpot {
  /** The real car, while there is one. */
  car?: Vehicle;
  /** Somebody has driven it off or smashed it: the space stays empty. */
  left?: boolean;
}

/** What the fleet needs from the vehicles. */
interface Yard {
  spawnVehicle(kind: VehicleKind, x: number, z: number, yaw: number, colour: number, plate: string): Vehicle;
  remove(v: Vehicle): void;
  readonly vehicles: Vehicle[];
}

/**
 * The thousands of cars that stand along the streets and in the car parks of a town. Each is a few numbers; only those around the player become vehicles, those further off are drawn in one go. Where they
 * stand is worked out square by square when somebody comes near, always with the same result.
 */
export class StreetFleet {
  private readonly cells = new Map<number, Standing[] | null>();
  /** Where something may stand, by square. */
  private readonly bays = new Map<number, number[]>();
  private readonly lots = new Map<number, number[]>();
  private readonly extra = new Map<number, Standing[]>();
  private readonly meshes = new Map<VehicleKind, THREE.InstancedMesh>();
  private readonly real = new Set<Standing>();
  private seen = { x: NaN, z: NaN };
  private stale = true;
  private queue: Standing[] = [];

  constructor(private readonly world: GajaryWorld, private readonly yard: Yard, private readonly group: THREE.Group, private readonly look: THREE.Material, spots: readonly ParkedSpot[]) {
    const put = <T>(m: Map<number, T[]>, x: number, z: number, v: T) => {
      const k = this.key(x, z), l = m.get(k);
      if (l) l.push(v);
      else m.set(k, [v]);
    };
    world.bays.forEach((b, i) => put(this.bays, b.x, b.z, i));
    (world.mapData.parkings ?? []).forEach((l, i) => put(this.lots, l.cx, l.cz, i));
    for (const s of spots) put(this.extra, s.x, s.z, { ...s });
  }

  private key(x: number, z: number): number {
    return (Math.floor(x / CELL) + 32768) * 65536 + Math.floor(z / CELL) + 32768;
  }

  /** Cars in this square. */
  private plan(k: number): Standing[] {
    const out: Standing[] = [], { world } = this;
    const car = (x: number, z: number, yaw: number) => {
      const n = Math.floor(fate(x, z, 5) * 1e6), code = 'ABCDEFHJKLMNPRSTUVXYZ';
      out.push({
        kind: CAR_KINDS[n % CAR_KINDS.length], color: CAR_COLOURS[Math.floor(n / 11) % CAR_COLOURS.length], x, z, yaw: yaw + (fate(x, z, 6) - 0.5) * 0.05,
        plate: `BA${100 + (n % 900)}${code[n % 21]}${code[Math.floor(n / 21) % 21]}`,
      });
    };
    for (const i of this.bays.get(k) ?? []) {
      const b = world.bays[i];
      if (fate(b.x, b.z, 1) > TAKEN) continue;
      // Something may stand there that is on no map: a lamp, a sign, a tree
      if (![-1.5, 0, 1.5].every((a) => !world.resolveCircleCollision(b.x + Math.sin(b.yaw) * a, b.z + Math.cos(b.yaw) * a, 0.95).hit)) continue;
      car(b.x - b.nx * 0.05, b.z - b.nz * 0.05, b.yaw);
    }
    for (const i of this.lots.get(k) ?? []) for (const s of planLot(world, world.mapData.parkings![i])) car(s.x, s.z, s.yaw);
    for (const c of world.cellars) for (const s of c.stalls) if (this.key(s.x, s.z) === k && fate(s.x, s.z, 1) < 0.62) car(s.x, s.z, s.yaw);
    for (const s of this.extra.get(k) ?? []) if (!out.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 4)) out.push(s);
    return out;
  }

  /** Every frame. `reach`: how far cars are drawn. */
  public update(me: { x: number; z: number }, reach: number): void {
    const moved = Math.hypot(me.x - this.seen.x, me.z - this.seen.z), jumped = !(moved < 60);
    if (jumped || moved > 9) {
      this.seen = { x: me.x, z: me.z };
      this.stale = true;
    }
    if (this.stale) this.survey(me, reach, jumped);
    // A few at a time, the nearest first; all at once where somebody has just arrived
    for (let n = jumped ? 60 : 2; n > 0 && this.queue.length; ) {
      const s = this.queue.shift()!;
      if (s.car || s.left) continue;
      n--;
      this.raise(s);
    }
    for (const s of this.real) {
      const v = s.car!;
      if (v.isPlayer || !v.parked || v.hp < v.spec.maxHp || v.held || v.wreck !== undefined || v.tossed || Math.hypot(v.x - s.x, v.z - s.z) > 0.6 || !this.yard.vehicles.includes(v)) {
        // From now on it is a vehicle like any other
        s.left = true;
        s.car = undefined;
        this.real.delete(s);
      } else if (Math.hypot(s.x - me.x, s.z - me.z) > GONE) {
        this.yard.remove(v);
        s.car = undefined;
        this.real.delete(s);
        this.stale = true;
      }
    }
  }

  private raise(s: Standing): void {
    const near = this.yard.vehicles.some((v) => Math.abs(v.x - s.x) < 5 && Math.abs(v.z - s.z) < 5 && Math.hypot(v.x - s.x, v.z - s.z) < 2.3);
    if (near) return;
    const v = this.yard.spawnVehicle(s.kind, s.x, s.z, s.yaw, s.color, s.plate);
    v.parked = true;
    s.car = v;
    this.real.add(s);
  }

  /** Which are close enough to be real, and a picture of all the others. */
  private survey(me: { x: number; z: number }, reach: number, all: boolean): void {
    this.stale = false;
    const n = Math.ceil(reach / CELL), near: [number, Standing][] = [], counts = new Map<VehicleKind, number>();
    let work = all ? Infinity : 6;
    for (let r = 0; r <= n; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const k = this.key(me.x + i * CELL, me.z + j * CELL);
      let list = this.cells.get(k);
      if (list === undefined) {
        if (work <= 0) { this.stale = true; continue; }
        list = this.plan(k);
        if (list.length) work--;
        this.cells.set(k, list);
      }
      for (const s of list ?? []) {
        if (s.left) continue;
        const d = Math.hypot(s.x - me.x, s.z - me.z);
        if (d < REAL) near.push([d, s]);
        else if (d < reach) this.draw(s, counts);
      }
    }
    for (const [kind, m] of this.meshes) {
      m.count = counts.get(kind) ?? 0;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
    this.queue = near.filter(([, s]) => !s.car).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  }

  private draw(s: Standing, counts: Map<VehicleKind, number>): void {
    const body = CAR_BODY[s.kind], n = counts.get(s.kind) ?? 0;
    if (!body || n >= MOST) return;
    let m = this.meshes.get(s.kind);
    if (!m) {
      m = new THREE.InstancedMesh(simpleCar(body), this.look, MOST);
      m.setColorAt(0, COLOUR);
      m.frustumCulled = false;
      this.meshes.set(s.kind, m);
      this.group.add(m);
    }
    m.setMatrixAt(n, MATRIX.makeRotationY(s.yaw).setPosition(s.x, 0.1, s.z));
    m.setColorAt(n, COLOUR.setHex(s.color));
    counts.set(s.kind, n + 1);
  }

  /** Everything that stands within `r` metres, real or not. */
  public around(x: number, z: number, r: number): readonly Standing[] {
    const out: Standing[] = [];
    for (let i = -Math.ceil(r / CELL); i <= Math.ceil(r / CELL); i++) for (let j = -Math.ceil(r / CELL); j <= Math.ceil(r / CELL); j++) {
      const k = this.key(x + i * CELL, z + j * CELL), list = this.cells.get(k) ?? this.plan(k);
      this.cells.set(k, list);
      out.push(...list.filter((s) => !s.left && Math.hypot(s.x - x, s.z - z) < r));
    }
    return out;
  }
}

const MATRIX = new THREE.Matrix4(), COLOUR = new THREE.Color();
