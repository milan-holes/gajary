import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { RoadData } from '../types';
import { settings } from '../settings';
import { LINES } from './Drunks';
import { Humanoid, villagerLook, type Look } from './Humanoid';
import { BIKE_COLOURS, SCOOTER_COLOURS } from './ParkedFleet';
import type { Speech } from './PlayerAndPeds';
import type { Vehicle, VehicleSystem } from './VehicleSystem';

interface Rider {
  v: Vehicle;
  body: Humanoid;
  says: string;
  saying: number;
}

/** Nearer than this nobody appears out of nothing: bicycles are drawn up to 90 m. */
const UNSEEN = 95;
const LOST = 190;
const MOST = 12;

/** How many ride about; follows the number of villagers. */
export const ridersFor = (people: number): number => (people ? Math.min(MOST, Math.round(people / 4) + 1) : 0);

/**
 * Villagers on bicycles and electric scooters. The traffic code of `VehicleSystem` steers them along the edge of the street; this class puts
 * people on the saddles and keeps them around the player: whoever is left far behind turns up in another street. Who they are and where they
 * go is invented.
 */
export class Riders {
  public readonly group = new THREE.Group();
  public readonly list: Rider[] = [];
  private made = 0;
  private last: { x: number; z: number } | null = null;

  constructor(
    private readonly world: GajaryWorld,
    private readonly fleet: VehicleSystem,
    /** Takes over a person who has lost their machine. */
    private readonly onFoot: (body: Humanoid, x: number, z: number, yaw: number, robbed: boolean) => void
  ) {}

  /** `car` is what the player drives. Runs after the vehicles have moved. */
  public update(dt: number, player: { x: number; z: number }, car: Vehicle | null, onHit: () => void): void {
    // After a jump across the village some may be in sight at once
    const jumped = !this.last || Math.hypot(player.x - this.last.x, player.z - this.last.z) > 150;
    this.last = { x: player.x, z: player.z };
    const wanted = ridersFor(settings.people);
    if (this.list.length > wanted) this.remove(this.list[this.list.length - 1]);
    for (let n = jumped ? wanted : 1; n > 0 && this.list.length < wanted; n--) {
      const at = this.street(player, jumped ? 25 : UNSEEN);
      if (at) this.add(at);
    }

    const reach = Math.min(90, settings.view * 0.3);
    for (const r of [...this.list]) {
      const { v } = r;
      let away = Math.hypot(v.x - player.x, v.z - player.z);
      if (away > LOST) {
        const at = this.street(player, jumped ? 25 : UNSEEN);
        if (at) this.put(v, at);
        away = Math.hypot(v.x - player.x, v.z - player.z);
      }
      if (car && this.runOver(v, car)) {
        this.fleet.park(v, true);
        this.dismount(r, false);
        onHit();
        continue;
      }
      r.saying = Math.max(0, r.saying - dt);
      // Standing in someone's way
      if (away < 6 && v.speed < 1 && r.saying <= 0 && Math.random() < dt * 0.7) this.say(r, LINES.way());
      r.body.root.visible = away < reach;
      if (!r.body.root.visible) continue;
      r.body.setDetail(away < 13);
      r.body.mount(this.fleet.riderSeat(v)!);
    }
  }

  /** Those on two wheels within the blast of a shell get off, the hard way. */
  public scare(x: number, z: number, r: number): number {
    const hit = this.list.map((q) => q.v).filter((v) => v.ridden && Math.hypot(v.x - x, v.z - z) < r);
    for (const v of hit) {
      const body = this.take(v), at = this.world.resolveCircleCollision(v.x - Math.cos(v.yaw) * 1.3, v.z + Math.sin(v.yaw) * 1.3, 0.5);
      if (body) this.onFoot(body, at.x, at.z, v.yaw, false);
    }
    return hit.length;
  }

  /** The machine belongs to somebody else now; its rider goes to whoever pulls them off. */
  public take(v: Vehicle): Humanoid | null {
    const r = this.list.find((q) => q.v === v);
    v.ridden = false;
    v.speed = Math.min(v.speed, 1.5);
    if (!r) return null;
    this.list.splice(this.list.indexOf(r), 1);
    return r.body;
  }

  public speeches(player: { x: number; z: number }): Speech[] {
    return this.list
      .filter((r) => r.saying > 0 && Math.hypot(r.v.x - player.x, r.v.z - player.z) < 26)
      .map((r) => ({ x: r.v.x, y: 2.1, z: r.v.z, text: r.says }));
  }

  private say(r: Rider, text: string): void {
    r.says = text;
    r.saying = 2.4;
  }

  /** Lands beside the machine, on the side away from the middle of the street. */
  private dismount(r: Rider, robbed: boolean): void {
    this.list.splice(this.list.indexOf(r), 1);
    const { v } = r, at = this.world.resolveCircleCollision(v.x - Math.cos(v.yaw) * 1.3, v.z + Math.sin(v.yaw) * 1.3, 0.5);
    this.onFoot(r.body, at.x, at.z, v.yaw, robbed);
  }

  private runOver(v: Vehicle, car: Vehicle): boolean {
    if (Math.abs(car.speed) < 5 || Math.abs(car.speed - v.speed * Math.cos(car.yaw - v.yaw)) < 3.5) return false;
    const dx = v.x - car.x, dz = v.z - car.z, s = Math.sin(car.yaw), c = Math.cos(car.yaw);
    return Math.abs(dx * s + dz * c) < car.spec.length / 2 + 0.7 && Math.abs(dx * c - dz * s) < car.spec.width / 2 + 0.45;
  }

  private add(at: Place): void {
    const i = this.made++, scooter = i % 5 === 1 || i % 5 === 3;
    const colours = scooter ? SCOOTER_COLOURS : BIKE_COLOURS;
    const v = this.fleet.spawnVehicle(scooter ? 'scooter' : 'bicycle', at.x, at.z, 0, colours[i % colours.length], '');
    v.ridden = true;
    v.roll = 0;
    const body = new Humanoid(riderLook(i, scooter));
    body.outside = true;
    this.group.add(body.root);
    this.list.push({ v, body, says: '', saying: 0 });
    this.put(v, at);
  }

  private remove(r: Rider): void {
    this.list.splice(this.list.indexOf(r), 1);
    this.group.remove(r.body.root);
    r.body.dispose();
    this.fleet.remove(r.v);
  }

  private put(v: Vehicle, at: Place): void {
    const pts = at.road.pts, dir = Math.random() < 0.5 ? 1 : -1;
    const from = dir > 0 ? at.seg : at.seg + 1;
    const [ax, az] = pts[from], [bx, bz] = pts[from + dir], len = Math.hypot(bx - ax, bz - az) || 1;
    const ux = (bx - ax) / len, uz = (bz - az) / len, lane = Math.max(0.5, at.road.width / 2 - 0.7);
    Object.assign(v, {
      x: at.x - uz * lane, z: at.z + ux * lane, yaw: Math.atan2(ux, uz), aiRoad: at.road, aiSegIdx: from, aiDir: dir, speed: v.spec.cruise, stuck: 0, shy: 0, steerAngle: 0,
    });
  }

  /** A free spot on a named street, at least `min` metres from the player. */
  private street(player: { x: number; z: number }, min: number): Place | null {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = min + 5 + Math.random() * 65;
      const on = this.world.index.nearestRoad(player.x + Math.sin(a) * r, player.z + Math.cos(a) * r, 40, (q) => q.drivable && q.name !== '' && q.pts.length > 1);
      if (!on) continue;
      const { x, z, road } = on, d = Math.hypot(x - player.x, z - player.z);
      if (d < min || d > LOST - 10) continue;
      if (this.world.roadBlocks.some((b) => Math.hypot(b.x - x, b.z - z) < 30) || this.world.resolveCircleCollision(x, z, 1).hit) continue;
      if (this.fleet.vehicles.some((v) => !v.parked && Math.hypot(v.x - x, v.z - z) < 9)) continue;
      let seg = 0, best = Infinity;
      for (let k = 0; k + 1 < road.pts.length; k++) {
        const [ax, az] = road.pts[k], [bx, bz] = road.pts[k + 1];
        const off = Math.hypot(ax - x, az - z) + Math.hypot(bx - x, bz - z) - Math.hypot(bx - ax, bz - az);
        if (off < best) [seg, best] = [k, off];
      }
      return { x, z, road, seg };
    }
    return null;
  }
}

interface Place {
  x: number;
  z: number;
  road: RoadData;
  /** Number of the road's segment the spot lies on. */
  seg: number;
}

/** A villager dressed for riding: no long skirts, and the young ones take the scooters. */
function riderLook(i: number, scooter: boolean): Look {
  const look = villagerLook(i * 5 + 2 + (i % 2));
  if (look.lower === 'skirt') look.lower = 'trousers';
  if (!scooter) return look;
  const young = [0x2b1d14, 0x6b4a2c, 0x1c1614, 0xa57c48][i % 4];
  return { ...look, hair: young, hairStyle: look.build === 'f' ? 'long' : i % 2 ? 'cap' : 'short', beard: false };
}
