import * as THREE from 'three';
import { tr } from '../i18n';
import { settings } from '../settings';
import type { GajaryWorld } from '../world/GajaryWorld';
import { TRACTOR } from './FarmTractor';
import { gesture, type Gesture } from './Gestures';
import { PILOT } from './Helicopter';
import { Humanoid, villagerLook, type Look } from './Humanoid';
import { officerLook, type Pedestrian, type PlayerAndPeds, type Speech } from './PlayerAndPeds';
import { BUS, carModel } from './VehicleModels';
import { CAR_BODY, manned, type Vehicle, type VehicleSystem } from './VehicleSystem';

/** Seat of the driver in the vehicle's own space: `y` is where the ground would be for somebody on a chair of 47 cm; and the steering wheel, unless the model has one. */
export interface DriverSeat { x: number; y: number; z: number; wheel: [number, number, number] | null }

/** `null`: nobody can be seen in there, or they sit on it like on a bicycle. */
export function seatOf(v: Pick<Vehicle, 'spec'>): DriverSeat | null {
  const { kind } = v.spec, body = CAR_BODY[kind];
  if (body) {
    const s = carModel(body).shape, front = s.cab[0];
    // Low enough for the roof, high enough to look over the wheel
    return { x: 0.36, y: Math.min(s.roof - 1.5, s.belt - 0.9), z: front - 1.02, wheel: [0.36, s.belt + 0.06, front - 0.52] };
  }
  if (kind === 'tractor') return { x: 0, y: TRACTOR.seat.y, z: TRACTOR.seat.z, wheel: null };
  if (kind === 'helicopter') return { ...PILOT, wheel: null };
  if (kind === 'bus') return { x: 0.6, y: 0.6, z: BUS.len / 2 - 1.05, wheel: [0.6, 1.5, BUS.len / 2 - 0.55] };
  return null;
}

const UP = new THREE.Vector3();
/** Puts somebody behind the wheel, for one frame. */
export function takeSeat(body: Humanoid, v: Vehicle, seat: DriverSeat, time: number): void {
  body.drive(time, v.steerAngle);
  v.mesh.updateWorldMatrix(true, false);
  body.root.position.copy(v.mesh.localToWorld(UP.set(seat.x, seat.y, seat.z)));
  body.root.quaternion.copy(v.mesh.quaternion);
}

/** Who drives it. The same person whether they are seen through the window, pulled out by the player or get out by themselves. */
export const driverLook = (v: Vehicle): Look => (v.isPolice ? officerLook(v.id % 3) : { ...villagerLook(3100 + v.id), ...(v.spec.kind === 'tractor' ? { build: 'm' as const, hairStyle: 'cap' as const, lower: 'trousers' as const } : null) });

/** Seconds somebody lets the player stand in the way: until the horn, until they shout, until they get out. All a guess. */
export const TEMPER = { horn: 0.8, shout: 3.6, out: 9.5 };
/** Seconds without a fight after which a driver goes back to the car, and after which the car is simply left there. */
const COOL = 2.5, LEFT = 75;

const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const SAYS = {
  shout: () => one([
    tr('Uhni z cesty!', 'Get off the road!'), tr('Čo tu stojíš ako stĺp?!', 'Why are you standing there like a post?!'), tr('Haló! Toto je cesta, nie korzo!', 'Hello! This is a road, not a promenade!'),
    tr('Ja sa ponáhľam na obed!', 'My lunch is getting cold!'), tr('Chodník je tamto!', 'The pavement is over there!'), tr('Si hluchý, alebo čo?!', 'Are you deaf or what?!'), tr('Choď sa pásť inde!', 'Go and graze somewhere else!'),
  ]),
  last: () => one([tr('Ešte raz zatrúbim a vystúpim!', 'One more honk and I am getting out!'), tr('Nehnevaj ma! Už mám ruku na kľučke!', 'Do not make me angry! My hand is on the door handle!'), tr('Rátam do troch! Dva a pol…', 'I am counting to three! Two and a half…')]),
  out: () => one([tr('Tak a dosť! Poď sem!', 'That does it! Come here!'), tr('Ja ti ukážem, kde je chodník!', 'I will show you where the pavement is!'), tr('Podrž mi volant, idem si to vybaviť!', 'Hold my wheel, I am going to settle this!')]),
  back: () => one([tr('No. A teraz idem domov.', 'Right. And now I am going home.'), tr('Pre teba mi vystydla polievka!', 'My soup has gone cold because of you!'), tr('Nabudúce rovno trúbim!', 'Next time I honk straight away!')]),
  police: () => one([tr('Opustite vozovku!', 'Leave the roadway!'), tr('Občan, choďte z cesty!', 'Citizen, get off the road!')]),
  fine: () => tr('Tak a máte priestupok!', 'And that is an offence!'),
};

interface Driver { v: Vehicle; body: Humanoid; wheel: THREE.Mesh | null; doing: { what: Gesture; t: number; lasts: number } | null }
/** Somebody who has got out, and since when the player has been left in peace. */
interface Angry { v: Vehicle; p: Pedestrian; look: Look; calm: number; time: number }

interface Host {
  readonly world: Pick<GajaryWorld, 'resolveCircleCollision'>;
  readonly fleet: VehicleSystem;
  readonly peds: PlayerAndPeds;
  horn(distance: number): void;
  door(distance: number): void;
  /** An officer has had enough. */
  fined(): void;
}

const RIM = new THREE.TorusGeometry(0.18, 0.015, 7, 22), GRIP = new THREE.MeshLambertMaterial({ color: 0x141518 });

/** People at the wheel of everything that drives about near the player, and what they do when the player stands in their way. */
export class Drivers {
  public readonly group = new THREE.Group();
  public readonly list: Driver[] = [];
  public readonly angry: Angry[] = [];
  private time = 0;
  private said: { v: Vehicle; text: string; left: number } | null = null;
  /** Until the next honk and the next shout. */
  private honk = 0;
  private shout = 0;

  constructor(private readonly host: Host) {}

  /** Runs after the vehicles have moved. `carjacked`: the vehicle whose driver is being pulled out, and drawn, by somebody else. */
  public update(dt: number, me: { x: number; z: number }, carjacked: Vehicle | null): void {
    this.time += dt;
    const reach = Math.min(70, settings.view * 0.25);
    for (const v of this.host.fleet.near) {
      if (!this.driven(v) || this.list.some((d) => d.v === v) || Math.hypot(v.x - me.x, v.z - me.z) > reach) continue;
      this.add(v);
      // One a frame: making a person takes time
      break;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i], { v, body } = d, away = Math.hypot(v.x - me.x, v.z - me.z);
      if (away > reach + 25 || !this.driven(v) || !this.host.fleet.vehicles.includes(v)) {
        this.drop(d);
        continue;
      }
      const shown = v !== carjacked && v.mesh.parent !== null && away < reach + 5;
      body.root.visible = shown;
      if (d.wheel) d.wheel.visible = shown;
      if (!shown) continue;
      const seat = seatOf(v)!;
      body.setDetail(away < 9);
      body.talking = this.said?.v === v;
      takeSeat(body, v, seat, this.time + v.id);
      if (d.doing) {
        d.doing.t += dt;
        const k = Math.min(1, d.doing.t / 0.25, (d.doing.lasts - d.doing.t) / 0.25);
        if (k > 0) {
          const { armR, foreR, head } = gesture(d.doing.what, d.doing.t);
          body.gesture({ ...(armR && { armR }), ...(foreR && { foreR }), ...(head && { head }) }, k);
        }
        if (d.doing.t >= d.doing.lasts) d.doing = null;
      }
      // They keep an eye on whoever is in front of them
      if (v.halted > TEMPER.horn && v.haltedBy) body.lookAt(turn(Math.atan2(v.haltedBy.x - v.x, v.haltedBy.z - v.z) - v.yaw));
      if (d.wheel) {
        d.wheel.position.copy(v.mesh.localToWorld(UP.set(...seat.wheel!)));
        d.wheel.quaternion.copy(v.mesh.quaternion);
        d.wheel.rotateX(0.42);
        d.wheel.rotateZ(-v.steerAngle * 1.7);
      }
    }
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    this.lose(dt, me);
    for (const a of [...this.angry]) this.settle(a, dt, me);
  }

  private driven(v: Vehicle): boolean {
    return seatOf(v) !== null && !v.crewOut && ((manned(v) && !v.ridden) || (v.puppet === true && v.crewed === true && !v.working));
  }

  private add(v: Vehicle): void {
    const body = new Humanoid(driverLook(v)), wheel = seatOf(v)!.wheel ? new THREE.Mesh(RIM, GRIP) : null;
    this.group.add(body.root);
    if (wheel) this.group.add(wheel);
    body.root.rotation.order = 'YXZ';
    this.list.push({ v, body, wheel, doing: null });
  }

  private drop(d: Driver): void {
    this.list.splice(this.list.indexOf(d), 1);
    this.group.remove(d.body.root);
    if (d.wheel) this.group.remove(d.wheel);
    d.body.dispose();
  }

  /** Horn, words, and finally the door: whoever has waited longest behind the player loses their temper. */
  private lose(dt: number, me: { x: number; z: number }): void {
    this.honk -= dt;
    this.shout -= dt;
    let v: Vehicle | null = null;
    for (const q of this.host.fleet.near) if (q.haltedBy === this.host.peds.state && q.halted > (v?.halted ?? TEMPER.horn) && !q.isPlayer && !q.spec.bike && !q.onLine && !q.held && Math.hypot(q.x - me.x, q.z - me.z) < 16) v = q;
    if (!v) return;
    const away = Math.hypot(v.x - me.x, v.z - me.z), d = this.list.find((q) => q.v === v);
    if (this.honk <= 0) {
      this.honk = v.halted > TEMPER.shout ? 1.4 + Math.random() * 1.4 : 1.9 + Math.random();
      this.host.horn(away);
    }
    // In a car the player is safe from words and fists
    if (this.host.peds.state.inVehicle || v.halted < TEMPER.shout) return;
    if (this.shout <= 0) {
      this.shout = 2.9;
      this.said = { v, text: v.isPolice ? SAYS.police() : v.halted > TEMPER.out - 3 ? SAYS.last() : SAYS.shout(), left: 2.6 };
      if (d) d.doing = { what: Math.random() < 0.65 ? 'point' : 'fist', t: 0, lasts: 2.4 };
    }
    if (v.halted < TEMPER.out) return;
    v.halted = 0;
    if (v.isPolice) {
      this.said = { v, text: SAYS.fine(), left: 3 };
      this.host.fined();
    } else if (!this.host.peds.lying && !this.angry.length) this.getOut(v);
  }

  /** Beside the driver's door, or the other one if there is no room. */
  private door(v: Vehicle): { x: number; z: number } {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), ahead = seatOf(v)?.z ?? 0, out = v.spec.width / 2 + 0.55;
    const at = (k: number) => ({ x: v.x + c * k * out + s * ahead, z: v.z - s * k * out + c * ahead });
    return this.host.world.resolveCircleCollision(at(1).x, at(1).z, 0.35).hit && !this.host.world.resolveCircleCollision(at(-1).x, at(-1).z, 0.35).hit ? at(-1) : at(1);
  }

  /** Enough: they leave the car where it stands and come for the player. */
  public getOut(v: Vehicle): Pedestrian {
    const d = this.list.find((q) => q.v === v), look = driverLook(v), at = this.door(v), { peds } = this.host;
    if (d) this.drop(d);
    Object.assign(v, { held: true, crewOut: true, speed: 0, halted: 0 });
    const p = peds.confront(look, at.x, at.z, Math.atan2(peds.state.x - at.x, peds.state.z - at.z), 22);
    peds.speak(p, SAYS.out());
    this.said = null;
    this.host.door(Math.hypot(at.x - peds.state.x, at.z - peds.state.z));
    this.angry.push({ v, p, look, calm: 0, time: 0 });
    return p;
  }

  private settle(a: Angry, dt: number, me: { x: number; z: number }): void {
    const { v, p } = a, { peds, fleet } = this.host;
    a.time += dt;
    const free = (): void => {
      this.angry.splice(this.angry.indexOf(a), 1);
      Object.assign(v, { held: false, crewOut: false });
      p.post = null;
    };
    // The player drives off in it: now that is another matter
    if (v.isPlayer) {
      free();
      if (!p.lost && !p.tended && p.knockedDown <= 0) Object.assign(p, { robbed: 14, mood: 'calm', brave: true });
      return;
    }
    if (v.wreck !== undefined || !fleet.vehicles.includes(v)) return free();
    if (p.lost || p.tended || !peds.knows(p) || a.time > LEFT) {
      free();
      fleet.park(v);
      return;
    }
    a.calm = p.mood === 'calm' && p.fleeing <= 0 && p.knockedDown <= 0 ? a.calm + dt : 0;
    if (a.calm < COOL) {
      p.post = null;
      return;
    }
    const at = this.door(v);
    if (!p.post) peds.speak(p, SAYS.back());
    p.post = { ...at, yaw: v.yaw };
    if (Math.hypot(p.x - at.x, p.z - at.z) > 1.35 && Math.hypot(p.x - me.x, p.z - me.z) < 80) return;
    free();
    peds.leave(p);
    this.host.door(Math.hypot(at.x - me.x, at.z - me.z));
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    const s = this.said;
    return s && Math.hypot(s.v.x - me.x, s.v.z - me.z) < 26 ? [{ x: s.v.x, y: s.v.y + s.v.spec.height + 0.5, z: s.v.z, text: s.text }] : [];
  }
}

const turn = (a: number): number => Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a))));
