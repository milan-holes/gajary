import * as THREE from 'three';
import { lookOf } from '../entities/Characters';
import { DANCING, danceAt } from '../entities/Dances';
import { Humanoid } from '../entities/Humanoid';
import type { Rival, Speech } from '../entities/PlayerAndPeds';
import { isVehicleKind, type Vehicle, type VehicleSystem } from '../entities/VehicleSystem';
import { MOVES, turnTo, type Move } from '../gameplay/Fight';
import { seatOf, takeSeat } from '../entities/Drivers';
import { settings } from '../settings';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Mode, type Person, type Place } from './protocol';

/** Others are shown this many seconds late, so that there is always a next place to walk to. */
const LATE = 0.16;

const EULER = new THREE.Euler(), UPRIGHT = new THREE.Quaternion(), LYING = new THREE.Quaternion();

interface Other {
  who: Person;
  body: Humanoid;
  /** Reports still to be shown, oldest first, with the time they came. */
  seen: { at: Place; time: number }[];
  now: Place;
  vehicle: Vehicle | null;
  phase: number;
  blow: { move: Move; t: number } | null;
  hurt: { move: Move; left: number } | null;
  guard: number;
  down: number;
  says: string;
  saying: number;
  dance: { n: number; t: number } | null;
  mark: Mark;
}

/** A ring at the feet, and from afar a beam over the roofs: this is a real person. */
interface Mark { group: THREE.Group; ring: THREE.Mesh; beam: THREE.Mesh; paint: THREE.MeshBasicMaterial; light: THREE.MeshBasicMaterial }
/** Colours of players, also on the maps: those in a group with this one, and all others. */
export const MATE = '#f5b82e', PLAYER = '#4fb3ff';
const RING = new THREE.RingGeometry(0.46, 0.62, 32).rotateX(-Math.PI / 2), BEAM = new THREE.CylinderGeometry(0.22, 0.22, 24, 10, 1, true).translate(0, 12, 0);

function marking(): Mark {
  const paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }), light = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const group = new THREE.Group(), ring = new THREE.Mesh(RING, paint), beam = new THREE.Mesh(BEAM, light);
  group.add(ring, beam);
  group.visible = false;
  return { group, ring, beam, paint, light };
}

/** The other players in the village: their figures and vehicles, moved smoothly between the reports of the server. */
export class Others {
  public readonly group = new THREE.Group();
  private readonly list = new Map<number, Other>();
  private time = 0;
  /** Numbers of those who share a group with the player. */
  public mates = new Set<number>();

  constructor(private readonly world: GajaryWorld, private readonly vehicles: VehicleSystem) {}

  public join(who: Person): void {
    this.leave(who.id);
    const body = new Humanoid(lookOf(who.hero, who.look)), mark = marking();
    body.root.visible = false;
    this.group.add(body.root, mark.group);
    this.list.set(who.id, { who, body, seen: [], now: { x: 0, y: 0, z: 0, yaw: 0, speed: 0, mode: Mode.foot, car: '', colour: 0 }, vehicle: null, phase: 0, blow: null, hurt: null, guard: 0, down: 0, says: '', saying: 0, dance: null, mark });
  }

  public change(who: Person): void {
    const o = this.list.get(who.id);
    if (o) o.who = who;
  }

  public leave(id: number): void {
    const o = this.list.get(id);
    if (!o) return;
    this.list.delete(id);
    if (o.vehicle) this.vehicles.remove(o.vehicle);
    o.mark.group.removeFromParent();
    o.mark.paint.dispose();
    o.mark.light.dispose();
    o.body.root.removeFromParent();
    o.body.dispose();
  }

  public at(id: number, place: Place): void {
    const o = this.list.get(id);
    if (!o) return;
    const last = o.seen.at(-1)?.at ?? o.now;
    // First report, or far away in one go: be there at once instead of flying across the village
    if (!o.seen.length || Math.hypot(place.x - last.x, place.z - last.z) > 12) {
      o.seen = [];
      o.now = { ...place };
    }
    o.seen.push({ at: place, time: this.time });
    if (o.seen.length > 20) o.seen.shift();
  }

  public act(id: number, move: Move): void {
    const o = this.list.get(id);
    if (o) o.blow = { move, t: 0 };
  }

  public struck(id: number, move: Move): void {
    const o = this.list.get(id);
    if (o) [o.hurt, o.guard] = [{ move, left: 0.4 }, 3];
  }

  public say(id: number, text: string): void {
    const o = this.list.get(id);
    // Long ones take longer to read
    if (o) [o.says, o.saying] = [text, 3.5 + text.length * 0.05];
  }

  public dance(id: number, n: number): void {
    const o = this.list.get(id);
    if (o) o.dance = n < 0 ? null : { n, t: 0 };
  }

  public place(id: number): Place | null {
    const o = this.list.get(id);
    return o?.seen.length ? o.now : null;
  }

  /** Everybody whose place is known, for the maps and the list. */
  public everybody(): { id: number; name: string; x: number; z: number; car: string; colour: string }[] {
    return [...this.list.values()].filter((o) => o.seen.length).map((o) => ({ id: o.who.id, name: o.who.name, x: o.now.x, z: o.now.z, car: o.now.car, colour: this.colour(o.who.id) }));
  }

  public colour(id: number): string {
    return this.mates.has(id) ? MATE : PLAYER;
  }

  /** Those who can be hit from here. */
  public rivals(x: number, z: number): Rival[] {
    if (!settings.pvp) return [];
    return [...this.list.values()].filter((o) => o.who.pvp && o.seen.length && o.now.mode === Mode.foot && Math.hypot(o.now.x - x, o.now.z - z) < 6).map((o) => ({ id: o.who.id, x: o.now.x, z: o.now.z }));
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.time += dt;
    const reach = Math.min(220, settings.view * 0.4);
    for (const o of this.list.values()) {
      if (!o.seen.length) continue;
      this.follow(o);
      const { now } = o, away = Math.hypot(now.x - me.x, now.z - me.z);
      o.saying = Math.max(0, o.saying - dt);
      this.highlight(o, away);
      this.drive(o, dt);
      const inside = now.mode === Mode.bus || (o.vehicle !== null && !o.vehicle.spec.bike && !o.vehicle.spec.open && !seatOf(o.vehicle));
      const shown = !inside && away < reach;
      o.body.root.visible = shown;
      if (!shown) continue;
      o.body.setDetail(away < 13);
      this.pose(o, dt);
    }
  }

  private highlight(o: Other, away: number): void {
    const { group, ring, beam, paint, light } = o.mark, { now } = o;
    group.visible = away < 450;
    if (!group.visible) return;
    group.position.set(now.x, now.y + 0.05, now.z);
    paint.color.set(this.colour(o.who.id));
    light.color.copy(paint.color);
    ring.visible = away < 90;
    ring.scale.setScalar((o.vehicle ? 2.6 : 1) * (1 + Math.sin(this.time * 3) * 0.06));
    // Near by it would only be in the way
    beam.visible = away > 25;
    light.opacity = 0.55 * Math.min(1, (away - 25) / 25);
    beam.scale.set(1 + away / 90, 1, 1 + away / 90);
  }

  /** The place between two reports, a moment ago. */
  private follow(o: Other): void {
    const then = this.time - LATE;
    while (o.seen.length > 1 && o.seen[1].time <= then) o.seen.shift();
    const [a, b] = o.seen;
    if (!b) return void (o.now = { ...a.at });
    const k = Math.max(0, Math.min(1, (then - a.time) / Math.max(0.02, b.time - a.time))), mix = (p: number, q: number) => p + (q - p) * k;
    o.now = { ...b.at, x: mix(a.at.x, b.at.x), y: mix(a.at.y, b.at.y), z: mix(a.at.z, b.at.z), yaw: a.at.yaw + turnTo(a.at.yaw, b.at.yaw) * k, speed: mix(a.at.speed, b.at.speed) };
  }

  /** Give them the vehicle they report, or take it away. */
  private drive(o: Other, dt: number): void {
    const { now } = o, kind = now.mode === Mode.vehicle && isVehicleKind(now.car) && now.car !== 'bus' ? now.car : null;
    if (o.vehicle && o.vehicle.spec.kind !== kind) {
      this.vehicles.remove(o.vehicle);
      o.vehicle = null;
    }
    if (!kind) return;
    if (!o.vehicle) {
      o.vehicle = this.vehicles.spawnVehicle(kind, now.x, now.z, now.yaw, now.colour, 'ONLINE');
      Object.assign(o.vehicle, { puppet: true, parked: false, ridden: Boolean(o.vehicle.spec.bike) });
    }
    const v = o.vehicle;
    v.steerAngle += (Math.max(-1, Math.min(1, (turnTo(v.yaw, now.yaw) / Math.max(dt, 0.01)) * 0.5)) - v.steerAngle) * Math.min(1, dt * 6);
    Object.assign(v, { x: now.x, y: now.y, z: now.z, yaw: now.yaw, speed: now.speed });
  }

  private pose(o: Other, dt: number): void {
    const { now, body } = o;
    if (o.vehicle) {
      const seat = this.vehicles.riderSeat(o.vehicle);
      if (seat) return body.mount(seat);
      const wheel = seatOf(o.vehicle);
      if (wheel) takeSeat(body, o.vehicle, wheel, this.time);
      return;
    }
    o.down = now.mode === Mode.lying ? Math.min(1, o.down + dt * 1.9) : 0;
    o.phase += dt * (now.speed > 7 ? 13 : 4.5 + Math.min(5.6, now.speed));
    if (o.down > 0) {
      body.fall(o.down);
      body.root.quaternion.slerpQuaternions(UPRIGHT.setFromEuler(EULER.set(0, now.yaw, 0)), LYING.setFromEuler(EULER.set(-Math.PI / 2, 0, now.yaw)), o.down);
      body.root.position.set(now.x, now.y + 0.16 * o.down, now.z);
      return;
    }
    if (now.mode === Mode.seated) body.sit(this.time, 0.47);
    else if (now.mode === Mode.water) body.swim(o.phase, 0);
    else {
      body.walk(o.phase, now.speed, dt);
      if (now.y > this.world.floorHeight(now.x, now.z) + 0.35) body.airborne();
      o.guard = Math.max(0, o.guard - dt);
      if (o.blow) {
        o.blow.t += dt;
        const { time } = MOVES[o.blow.move];
        o.guard = 3;
        if (o.blow.t < time) body.blow(o.blow.t / time, o.blow.move);
        else o.blow = null;
      } else if (o.hurt && (o.hurt.left -= dt) > 0) body.hurt(o.hurt.left / 0.4, o.hurt.move);
      else if (o.guard > 0 && now.speed < 0.3) body.guard(this.time);
      else if (o.dance) {
        o.dance.t += dt;
        if (now.speed > 0.4 || o.dance.t > DANCING) o.dance = null;
        else body.take(danceAt(o.dance.n, o.dance.t, DANCING - o.dance.t));
      }
    }
    body.root.position.set(now.x, now.y, now.z);
    body.root.rotation.set(0, now.yaw, 0);
  }

  /** Names over their heads, and what they say. */
  public speeches(me: { x: number; z: number }): Speech[] {
    const out: Speech[] = [];
    for (const o of this.list.values()) {
      if (!o.seen.length) continue;
      const { now } = o, away = Math.hypot(now.x - me.x, now.z - me.z);
      if (away > 220) continue;
      const y = now.y + (now.mode === Mode.lying ? 0.9 : now.mode === Mode.water ? 0.7 : o.vehicle ? o.vehicle.spec.height + (o.vehicle.spec.bike ? 1 : 0.4) : 2.05);
      out.push({ x: now.x, y, z: now.z, text: away > 30 ? `${o.who.name} · ${Math.round(away)} m` : o.who.name, tag: true, mate: this.mates.has(o.who.id) });
      if (o.saying > 0 && away < 60) out.push({ x: now.x, y: y + 0.42, z: now.z, text: o.says });
    }
    return out;
  }
}
