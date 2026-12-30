import type { Pedestrian, PlayerAndPeds } from '../entities/PlayerAndPeds';
import type { Vehicle, VehicleSystem } from '../entities/VehicleSystem';

/** Within this distance the officers leave their car and run. */
const GET_OUT = 15;
/** Behind houses and fences the car may be stuck; from there they go on foot as well. */
const GIVE_UP_DRIVING = 60;
/** Further away than this they run back to the car. */
const LOST = 50;
/** They seize the player at arm's length. */
const GRASP = 1.05;
/** Faster than jogging (5.6), slower than sprinting (10.5). */
const RUN = 7;
/** Seconds of tearing at the door of a car that stands still. */
const DOOR = 1.1;
/** Metres from the player at which colleagues fetch a patrol car whose crew is in hospital. */
const FETCHED = 90;
/** Officers at a roadblock mind their own few metres. */
const POST = 22;

export interface Suspect {
  x: number;
  z: number;
  /** The car they sit in. */
  vehicle: Vehicle | null;
  /** On foot, on the ground, and not already lying there. */
  free: boolean;
  /** Can an officer get there at all? Not on the bus and not in deep water. */
  within: boolean;
}

export type PoliceEvent = 'out' | 'pulled' | 'seized' | null;

/**
 * The arrest itself. The patrol car only brings the officers: two get out, run after the player over fences and round houses, pull them out of a car
 * that stands still, and seize them. Whoever sprints, drives off or knocks them down gets away: an officer knocked down is out of it and leaves in the ambulance.
 */
export class Police {
  private readonly crews = new Map<Vehicle, Pedestrian[]>();
  /** Patrol cars without a crew: they stand where they are, with the lights on. */
  private readonly stranded = new Set<Vehicle>();
  private atDoor = 0;

  constructor(private readonly vehicles: VehicleSystem, private readonly people: PlayerAndPeds) {}

  /** The player has thrown one of them out of the car: from now on they are after the player on foot. */
  public thrown(v: Vehicle, p: Pedestrian): void {
    v.crewOut = true;
    this.crews.set(v, [...(this.crews.get(v) ?? []), p]);
  }

  /** Is anybody close enough to keep the search going? */
  public hot(x: number, z: number): boolean {
    return [...this.crews.values()].flat().some((p) => !p.lost && Math.hypot(p.x - x, p.z - z) < LOST);
  }

  public update(dt: number, wanted: number, suspect: Suspect): PoliceEvent {
    if (this.people.arrested !== null) return null;
    let event: PoliceEvent = null;
    const speed = suspect.vehicle ? Math.abs(suspect.vehicle.speed) : 0;
    for (const v of this.stranded) {
      const here = this.vehicles.vehicles.includes(v) && !v.isPlayer && v.wreck === undefined;
      if (here && Math.hypot(v.x - suspect.x, v.z - suspect.z) < FETCHED) continue;
      this.stranded.delete(v);
      v.crewOut = false;
    }
    for (const v of this.vehicles.vehicles) {
      if (!v.isPolice || v.guard || v.isPlayer || v.puppet || v.sunk !== undefined || v.held || v.wreck !== undefined || this.crews.has(v) || this.stranded.has(v)) continue;
      const d = Math.hypot(v.x - suspect.x, v.z - suspect.z);
      if (wanted <= 0 || !suspect.within || speed > 5 || (d > GET_OUT && !(d < GIVE_UP_DRIVING && v.stuck > 2))) continue;
      v.crewOut = true;
      v.stuck = 0;
      this.crews.set(v, []);
    }
    for (const [v, crew] of this.crews) if (this.lead(v, crew, wanted, suspect)) event ??= 'out';

    // Those at the roadblocks join in when somebody wanted comes near
    for (const p of this.people.officers) {
      if (!p.post) continue;
      const near = wanted > 0 && suspect.within && Math.hypot(p.post.x - suspect.x, p.post.z - suspect.z) < POST;
      p.chase = near ? this.after(suspect) : null;
    }

    if (wanted <= 0 || !suspect.within) return event;
    let door = false;
    for (const p of this.people.officers) {
      if (!p.chase || p.knockedDown > 0 || p.stagger > 0 || p.hop > 0) continue;
      const d = Math.hypot(p.x - suspect.x, p.z - suspect.z);
      if (suspect.vehicle) {
        const { length, width } = suspect.vehicle.spec;
        if (speed < 2 && d < Math.max(1.4, Math.hypot(length, width) / 2 + 0.6)) door = true;
      } else if (suspect.free && d < GRASP) {
        const car = [...this.crews].find(([, crew]) => crew.includes(p))?.[0] ?? null;
        for (const o of this.people.officers) if (o !== p && o.chase) o.chase = { x: suspect.x, z: suspect.z, stop: 2.2, pace: 3 };
        this.people.arrest(p, car);
        return 'seized';
      }
    }
    this.atDoor = door ? this.atDoor + dt : 0;
    if (this.atDoor < DOOR) return event;
    this.atDoor = 0;
    return 'pulled';
  }

  private after(suspect: Suspect): Pedestrian['chase'] {
    return { x: suspect.x, z: suspect.z, stop: suspect.vehicle ? 1.2 : 0.6, pace: RUN };
  }

  /** What one crew does: get out, run, come back, drive on. True when they have just got out. */
  private lead(v: Vehicle, crew: Pedestrian[], wanted: number, suspect: Suspect): boolean {
    const door = (side: number) => ({ x: v.x + Math.cos(v.yaw) * side * (v.spec.width / 2 + 0.55) + Math.sin(v.yaw) * 0.3, z: v.z - Math.sin(v.yaw) * side * (v.spec.width / 2 + 0.55) + Math.cos(v.yaw) * 0.3 });
    // Somebody has driven off with their car, or it is gone
    const car = !v.isPlayer && !v.held && this.vehicles.vehicles.includes(v);
    let out = false;
    if (car && !crew.length && v.crewOut) {
      if (wanted <= 0) {
        // Called off while the car was still braking: nobody gets out and shouts
        this.crews.delete(v);
        v.crewOut = false;
        return false;
      }
      if (Math.abs(v.speed) > 1.5) return false;
      for (const side of [1, -1]) {
        const at = door(side);
        crew.push(this.people.patrol(crew.length + (v.id % 3), at.x, at.z, v.yaw + side * (Math.PI / 2)));
      }
      out = true;
    }
    const hurt = crew.some((p) => p.lost);
    for (const p of crew.filter((q) => q.lost)) crew.splice(crew.indexOf(p), 1);
    if (hurt && !crew.length) {
      // Nobody is left to drive it
      this.crews.delete(v);
      if (car) this.stranded.add(v);
      else v.crewOut = false;
      return false;
    }
    for (const p of [...crew]) {
      const d = Math.hypot(p.x - suspect.x, p.z - suspect.z);
      const hunt = wanted > 0 && suspect.within && d < LOST && (!suspect.vehicle || Math.abs(suspect.vehicle.speed) < 9);
      if (hunt) {
        p.chase = this.after(suspect);
        continue;
      }
      const [left, right] = [door(1), door(-1)], home = Math.hypot(p.x - left.x, p.z - left.z) < Math.hypot(p.x - right.x, p.z - right.z) ? left : right;
      const back = Math.hypot(p.x - home.x, p.z - home.z);
      p.chase = { ...home, stop: 0.3, pace: wanted > 0 ? RUN : 2.4 };
      if (car && back > 1.4 && d < 120) continue;
      if (!car && d < 90) continue;
      this.people.dismiss(p);
      crew.splice(crew.indexOf(p), 1);
    }
    if (crew.length || out) return out;
    this.crews.delete(v);
    v.crewOut = false;
    return false;
  }

  /** After an arrest, or when the player is carried off: everybody back at once. */
  public clear(): void {
    this.people.release();
    for (const [v, crew] of this.crews) {
      for (const p of crew) this.people.dismiss(p);
      v.crewOut = false;
    }
    this.crews.clear();
    for (const v of this.stranded) v.crewOut = false;
    this.stranded.clear();
    for (const p of this.people.officers) p.chase = null;
    this.atDoor = 0;
  }
}
