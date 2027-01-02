import * as THREE from 'three';
import { Humanoid, type Seat } from '../entities/Humanoid';
import { tipped, type Pedestrian, type PlayerState } from '../entities/PlayerAndPeds';
import { carModel } from '../entities/VehicleModels';
import { driverLook, seatOf, type DriverSeat } from '../entities/Drivers';
import { CAR_BODY, type Vehicle } from '../entities/VehicleSystem';
import type { GajaryWorld } from '../world/GajaryWorld';

type Pt = { x: number; z: number };

/** What it needs from the game around it. */
export interface CarjackHost {
  readonly world: Pick<GajaryWorld, 'resolveCircleCollision' | 'floorHeight'>;
  readonly peds: {
    readonly state: PlayerState;
    readonly group: THREE.Group;
    readonly lying: boolean;
    readonly arrested: number | null;
    scene: ((dt: number, body: Humanoid) => boolean) | null;
    throwOut(body: Humanoid, x: number, z: number, nx: number, nz: number, robbed: boolean, power: number, from: number): Pedestrian;
    throwOfficer(i: number, x: number, y: number, z: number, nx: number, nz: number, power: number, from: number): Pedestrian;
  };
  /** The rider of a two-wheeler lets go of it. */
  rider(v: Vehicle): Humanoid | null;
  seat(v: Vehicle): Seat | null;
  sound(what: 'door' | 'heave' | 'shout' | 'shut', female?: boolean): void;
  /** One of the crew of a patrol car lies on the street now. */
  officer(v: Vehicle, p: Pedestrian): void;
  /** The seat is free and the player sits on it. */
  done(v: Vehicle): void;
  /** It has come to nothing. `empty`: the driver is out already. */
  off(v: Vehicle, empty: boolean): void;
}

/** Metres a second to the door, and seconds from the hand on the handle: door open, collar gripped, thrown, on the way in, inside. All a guess, made to be seen. */
const RUN = 6.8;
export const CAR = { open: 0.32, grip: 0.62, away: 1.2, in: 1.5, end: 2.05 };
export const BIKE = { open: 0, grip: 0.22, away: 0.72, in: 0.86, end: 0.95 };

/** Way on foot from `p` to a place beside the vehicle, round its corners. Numbers in the frame of the vehicle: `a` to the left, `b` ahead. */
export function wayRound(p: [number, number], to: [number, number], half: [number, number]): [number, number][] {
  const side = Math.sign(to[0]), [w, l] = [half[0] + 0.5, half[1] + 0.5];
  if (p[0] * side > half[0]) return [p, to];
  const end = p[1] - to[1] >= 0 && l - p[1] < l + p[1] + 1.5 ? l : -l, way: [number, number][] = [p];
  // From the other side round the nearer end; whoever stands before the bonnet only has one corner to go
  if (Math.abs(p[1]) < half[1]) way.push([-side * w, end]);
  way.push([side * w, end], to);
  return way;
}

/** The player opens the door of a car with somebody in it, pulls the driver out by the collar, throws them on the street and gets in. Riders come off their saddle the same way. */
export class Carjack {
  /** Vehicle, driver and what is drawn for it. */
  private now: {
    v: Vehicle; way: Pt[]; far: number; gone: number; t: number; side: 1 | -1; place: Pt; yaw: number; at: typeof CAR; driver: Humanoid | null; index: number;
    seat: THREE.Vector3; wheel: DriverSeat | null; out: Pt; door: THREE.Group | null; last: Pt; thrown: boolean; heard: Set<string>;
  } | null = null;

  constructor(private readonly host: CarjackHost) {}

  public get on(): boolean {
    return this.now !== null;
  }

  /** The vehicle whose driver is drawn here at the moment. */
  public get empties(): Vehicle | null {
    return this.now && (this.now.driver || this.now.thrown) ? this.now.v : null;
  }

  /** Where the camera should look while it goes on: over the player's shoulder along the car, so that car and driver are both in the picture. */
  public get view(): number | null {
    if (!this.now) return null;
    const { v, side } = this.now;
    return Math.atan2(-Math.cos(v.yaw) * side * 0.8 - Math.sin(v.yaw) * 0.6, Math.sin(v.yaw) * side * 0.8 - Math.cos(v.yaw) * 0.6);
  }

  public start(v: Vehicle): void {
    const { peds, world } = this.host, { state } = peds, s = Math.sin(v.yaw), c = Math.cos(v.yaw), bike = Boolean(v.spec.bike), shape = CAR_BODY[v.spec.kind] ? carModel(CAR_BODY[v.spec.kind]!).shape : null, wheel = seatOf(v);
    const local = (p: Pt): [number, number] => [(p.x - v.x) * c - (p.z - v.z) * s, (p.x - v.x) * s + (p.z - v.z) * c];
    const world2 = ([a, b]: [number, number]): Pt => ({ x: v.x + a * c + b * s, z: v.z - a * s + b * c });
    const me = local(state), bus = v.spec.kind === 'bus';
    // The driver sits on the left, in the bus the door is on the right. A rider is caught from where one stands
    let side: 1 | -1 = bus ? -1 : bike && me[0] < 0 ? -1 : 1;
    const ahead = bus ? 4.75 : bike ? 0 : shape ? shape.cab[0] - 0.75 : v.spec.kind === 'tractor' ? -0.05 : v.spec.length * 0.12, half = v.spec.width / 2;
    const beside = (k: 1 | -1): Pt => world2([k * (half + (bike ? 0.5 : 0.62)), ahead]);
    // A wall there: then through the other door
    const free = (k: 1 | -1) => !world.resolveCircleCollision(beside(k).x, beside(k).z, 0.34).hit;
    if (!free(side) && !bus && free(-side as 1 | -1)) side = -side as 1 | -1;
    const place = beside(side), way = wayRound(me, local(place), [half, v.spec.length / 2]).map(world2);
    let far = 0;
    for (let i = 1; i < way.length; i++) far += Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
    // Backwards and out into the street, away from the wheels
    const ox = c * side * 0.6 - s * 0.8, oz = -s * side * 0.6 - c * 0.8;
    v.held = true;
    v.speed = 0;
    this.now = {
      v, way, far, gone: 0, t: -1, side, place, yaw: Math.atan2(-c * side, s * side), at: bike ? BIKE : CAR, driver: null, index: v.id % 3,
      wheel, seat: wheel ? new THREE.Vector3(wheel.x, wheel.y, wheel.z) : new THREE.Vector3(side * (bike ? 0 : Math.min(0.38, half - 0.4)), bike ? 0 : v.spec.height > 2.2 ? v.spec.height * 0.32 : -0.08, ahead - (bike ? 0 : 0.28)),
      out: { x: ox, z: oz }, door: null, last: { x: state.x, z: state.z }, thrown: false, heard: new Set(),
    };
    if (shape) this.hang(v, side, shape);
    peds.scene = (dt, body) => this.play(dt, body);
  }

  /** A door of its own on hinges: the model has none that open. Behind it one looks into the dark. */
  private hang(v: Vehicle, side: 1 | -1, shape: { wid: number; ground: number; belt: number; roof: number; cab: number[] }): void {
    const n = this.now!, front = shape.cab[0] - 0.28, long = 0.94, low = shape.ground + 0.12, high = shape.belt - low, half = shape.wid / 2;
    n.door = new THREE.Group();
    const hinge = new THREE.Group();
    hinge.name = 'hinge';
    hinge.position.set(side * half * 0.99, 0, front);
    const metal = new THREE.Mesh(new THREE.BoxGeometry(0.06, high, long).translate(0, low + high / 2, -long / 2), v.bodyMat);
    const lining = new THREE.Mesh(new THREE.BoxGeometry(0.03, high - 0.1, long - 0.08).translate(-side * 0.04, low + high / 2, -long / 2), DARK);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.02, shape.roof - shape.belt - 0.1, long - 0.22).translate(-side * 0.05, (shape.roof + shape.belt) / 2 - 0.03, -long / 2 - 0.06), GLASS);
    hinge.add(metal, lining, pane);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.02, shape.roof - low - 0.12, long - 0.06).translate(side * (half * 0.985), (shape.roof + low) / 2 - 0.02, front - long / 2), DARK);
    n.door.add(hinge, hole);
    n.door.visible = false;
    v.mesh.add(n.door);
  }

  private play(dt: number, body: Humanoid): boolean {
    const n = this.now;
    if (!n) return false;
    const { host } = this, { state } = host.peds, { v } = n;
    // Carried off, arrested, travelled somewhere else, or the car is no longer what it was
    if (host.peds.lying || host.peds.arrested !== null || state.inVehicle || v.wreck !== undefined || v.puppet || v.sunk !== undefined || Math.hypot(state.x - n.last.x, state.z - n.last.z) > 1.5) {
      this.stop();
      return false;
    }
    const put = (x: number, z: number, y = host.world.floorHeight(x, z, Math.max(state.y, v.y))): void => {
      Object.assign(state, { x, z, y, vy: 0 });
      n.last = { x, z };
    };
    if (n.t < 0) {
      n.gone += dt * RUN;
      const at = along(n.way, n.gone);
      put(at.x, at.z);
      state.yaw += near(at.yaw - state.yaw) * Math.min(1, dt * 14);
      state.animTime += dt * 11;
      body.walk(state.animTime, RUN * 0.8, dt);
      if (n.gone < n.far) return true;
      n.t = 0;
      return true;
    }
    n.t += dt;
    const { t, at } = n, bike = at === BIKE, ease = THREE.MathUtils.smoothstep;
    state.yaw += near(n.yaw - state.yaw) * Math.min(1, dt * 16);
    const once = (what: 'door' | 'heave' | 'shout' | 'shut', when: number): void => {
      if (t < when || n.heard.has(what)) return;
      n.heard.add(what);
      host.sound(what, n.driver?.style.build === 'f');
    };
    if (!bike) once('door', 0.05);
    once('heave', at.grip);
    if (n.door) {
      n.door.visible = true;
      const open = ease(t, 0.05, at.open + 0.05) * (1 - ease(t, at.end - 0.22, at.end - 0.02));
      n.door.getObjectByName('hinge')!.rotation.y = -n.side * 1.15 * open;
    }
    if (!n.driver && !n.thrown && t >= Math.max(0.02, at.open * 0.5)) this.appear(n);
    if (n.driver && !n.thrown) this.drag(n);
    if (n.driver && !n.thrown && t >= at.away) this.release(n);
    if (t < at.in) {
      put(n.place.x, n.place.z);
      body.walk(state.animTime, 0, dt);
      // They fly to the back of the car: seen from the door that is to the left on the driver's side
      body.wrench(THREE.MathUtils.clamp(((t - at.grip + 0.24) / (at.away - at.grip + 0.24)) * 0.78 + Math.max(0, t - at.away) * 0.6, 0, 1), n.side > 0 ? 1 : -1);
    } else if (!bike) {
      const k = ease(t, at.in, at.end - 0.2), to = this.inside(n);
      put(n.place.x + (to.x - n.place.x) * k, n.place.z + (to.z - n.place.z) * k);
      state.yaw = n.yaw + near(v.yaw - n.yaw) * k;
      // Down into the seat, or the head would stick out of the roof
      state.y += (Math.min(to.y, v.y + 0.6) - 0.3 - state.y) * k;
      body.walk(state.animTime, 0, dt);
      body.crouch(k * 0.9);
    }
    if (t < at.end) {
      once('shut', at.end - 0.1);
      return true;
    }
    this.clear();
    v.held = false;
    host.done(v);
    return false;
  }

  /** The seat of the driver in the world. */
  private inside(n: NonNullable<typeof this.now>): THREE.Vector3 {
    n.v.mesh.updateWorldMatrix(true, false);
    return n.v.mesh.localToWorld(SPOT.copy(n.seat));
  }

  private appear(n: NonNullable<typeof this.now>): void {
    const { host } = this, { v } = n;
    n.driver = v.ridden ? host.rider(v) : new Humanoid(driverLook(v));
    if (!n.driver) return;
    n.driver.outside = true;
    host.peds.group.add(n.driver.root);
    n.driver.setDetail(true);
  }

  /** In the seat, then out of it and into the player's hands. */
  private drag(n: NonNullable<typeof this.now>): void {
    const { v, at, t } = n, d = n.driver!, k = THREE.MathUtils.smoothstep(t, at.grip, at.away), seat = this.host.seat(v);
    if (k <= 0) {
      if (seat) d.mount(seat);
      else {
        const s = this.inside(n);
        d.root.position.copy(s);
        d.root.rotation.set(0, v.yaw + 0.5 * n.side * THREE.MathUtils.smoothstep(t, at.open, at.grip), 0);
        if (n.wheel) d.drive(t, v.steerAngle);
        else d.sit(t, 0.47);
        d.setDetail(true);
      }
      return;
    }
    const s = this.inside(n), hands = this.hands(n), back = Math.atan2(-n.out.x, -n.out.z);
    const x = s.x + (hands.x - s.x) * k, z = s.z + (hands.z - s.z) * k, floor = this.host.world.floorHeight(hands.x, hands.z, n.v.y);
    d.flail(t * 0.8);
    tipped(d.root, x, s.y * (1 - k) + floor * k + Math.sin(k * Math.PI) * 0.12 + k * 0.1, z, v.yaw + near(back - v.yaw) * k, TIPPED * k);
  }

  /** Where the driver is when the player lets go: beside the player, towards the tail. */
  private hands(n: NonNullable<typeof this.now>): Pt {
    return { x: n.place.x + n.out.x * 0.75, z: n.place.z + n.out.z * 0.75 };
  }

  private release(n: NonNullable<typeof this.now>): void {
    const { host } = this, d = n.driver!, { x, z } = this.hands(n), { y } = d.root.position;
    n.thrown = true;
    n.driver = null;
    host.sound('shout', d.style.build === 'f');
    if (!n.v.isPolice) return void host.peds.throwOut(d, x, z, n.out.x, n.out.z, true, POWER, TIPPED);
    d.root.removeFromParent();
    d.dispose();
    host.officer(n.v, host.peds.throwOfficer(n.index, x, y, z, n.out.x, n.out.z, POWER, TIPPED));
  }

  /** Broken off: whoever still sits in it drives on, otherwise it is left there. */
  private stop(): void {
    const n = this.now!;
    n.v.held = false;
    // A rider without a machine cannot go back on it
    if (n.driver && !n.v.isPolice && n.v.spec.bike) this.release(n);
    n.driver?.root.removeFromParent();
    n.driver?.dispose();
    this.clear();
    this.host.off(n.v, n.thrown);
  }

  private clear(): void {
    const { door } = this.now!;
    door?.removeFromParent();
    door?.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.now = null;
  }
}

const POWER = 0.34, TIPPED = -0.55;
const SPOT = new THREE.Vector3();
const DARK = new THREE.MeshLambertMaterial({ color: 0x0c0d0f });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.7 });
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

function along(way: Pt[], s: number): Pt & { yaw: number } {
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (s > d && i < way.length - 1) { s -= d; continue; }
    const k = d ? Math.min(1, s / d) : 1;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  return { ...way[0], yaw: 0 };
}
