import { settings } from '../settings';
import type { RoadData } from '../types';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Look } from './Humanoid';
import { villagerLook } from './Humanoid';
import type { Pedestrian, PlayerAndPeds } from './PlayerAndPeds';

/** The way of somebody who runs: along a street, on the left so that they see who comes, beside the carriageway. */
export interface Jog {
  road: RoadData;
  /** Point of the street behind them and which way they go through its points. */
  seg: number;
  dir: 1 | -1;
  pace: number;
  /** Seconds left of giving way to something at the edge by running on the street. */
  dodge: number;
  /** Seconds they have hardly got ahead. */
  held: number;
}

/** Metres beside the carriageway. */
const BESIDE = 0.75;
const LOST = 210;

/** How many are out: none in the dark, more in the morning and before supper than at noon. A guess. */
export function runnersFor(people: number, hour: number): number {
  if (!people || hour < 5.8 || hour > 20.8) return 0;
  const most = Math.min(5, Math.round(people / 9) + 1);
  return hour < 9.5 || hour > 16 ? most : Math.ceil(most / 2);
}

/** Which way to look next. Goes on into the next street at the end of one, or turns round. */
export function jogOn(j: Jog, x: number, z: number, roads: RoadData[], dt: number): number {
  j.dodge = Math.max(0, j.dodge - dt);
  let a = j.road.pts[j.seg], b = j.road.pts[j.seg + j.dir];
  for (let n = 0; n < 8; n++) {
    const len = b ? Math.hypot(b[0] - a[0], b[1] - a[1]) || 1 : 1;
    if (b && ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / len < len - 1) break;
    if (b) j.seg += j.dir;
    a = j.road.pts[j.seg];
    if (!j.road.pts[j.seg + j.dir]) onwards(j, a, roads);
    [a, b] = [j.road.pts[j.seg], j.road.pts[j.seg + j.dir]];
  }
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  const on = Math.min(len, Math.max(0, (x - a[0]) * ux + (z - a[1]) * uz) + 3.5), side = j.dodge > 0 ? j.road.width / 2 - 0.6 : j.road.width / 2 + BESIDE;
  // To the left of where they run
  return Math.atan2(a[0] + ux * on + uz * side - x, a[1] + uz * on - ux * side - z);
}

function onwards(j: Jog, at: [number, number], roads: RoadData[]): void {
  const near = (p: [number, number]) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 2.5;
  const next = roads.filter((r) => r !== j.road && r.drivable && r.name && r.pts.length > 1 && (near(r.pts[0]) || near(r.pts[r.pts.length - 1])));
  const road = next[Math.floor(Math.random() * next.length)];
  if (!road) {
    j.dir = -j.dir as 1 | -1;
    return;
  }
  const start = near(road.pts[0]);
  Object.assign(j, { road, seg: start ? 0 : road.pts.length - 1, dir: start ? 1 : -1 });
}

/** Keeps a few villagers running through the streets around the player. Who they are is invented. */
export class Runners {
  public readonly list: Pedestrian[] = [];
  private wait = 0;
  private made = 0;
  private last: { x: number; z: number } | null = null;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds) {}

  public update(dt: number, hour: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.5;
    const me = this.peds.state, wanted = runnersFor(settings.people, hour);
    const jumped = !this.last || Math.hypot(me.x - this.last.x, me.z - this.last.z) > 120;
    this.last = { x: me.x, z: me.z };
    // Beyond this nobody sees them appear, except right after a jump across the village
    const unseen = jumped ? 25 : Math.min(150, settings.view * 0.3 + 5);
    for (const p of [...this.list]) {
      const away = Math.hypot(p.x - me.x, p.z - me.z), calm = p.mood === 'calm' && p.knockedDown <= 0;
      if (away > LOST || (this.list.length > wanted && away > unseen && calm) || !settings.people) {
        this.list.splice(this.list.indexOf(p), 1);
        this.peds.leave(p);
      }
    }
    for (let n = jumped ? wanted : 1; n > 0 && this.list.length < wanted; n--) {
      const at = this.place(me, unseen);
      if (at) this.list.push(this.peds.addRunner(runnerLook(this.made), at.x, at.z, { road: at.road, seg: at.seg, dir: at.dir, pace: 2.7 + ((this.made++ * 0.37) % 1.6), dodge: 0, held: 0 }));
    }
  }

  private place(me: { x: number; z: number }, min: number): { x: number; z: number; road: RoadData; seg: number; dir: 1 | -1 } | null {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, r = min + 5 + Math.random() * 45;
      const on = this.world.index.nearestRoad(me.x + Math.sin(a) * r, me.z + Math.cos(a) * r, 40, (q) => q.drivable && q.name !== '' && q.pts.length > 1);
      if (!on) continue;
      const away = Math.hypot(on.x - me.x, on.z - me.z), dir = Math.random() < 0.5 ? 1 : -1, { pts } = on.road;
      if (away < min || away > LOST - 15) continue;
      let seg = 0, best = Infinity;
      for (let k = 0; k + 1 < pts.length; k++) {
        const off = Math.hypot(pts[k][0] - on.x, pts[k][1] - on.z) + Math.hypot(pts[k + 1][0] - on.x, pts[k + 1][1] - on.z) - Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
        if (off < best) [seg, best] = [k, off];
      }
      const p = pts[seg], q = pts[seg + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, side = (on.road.width / 2 + BESIDE) * dir;
      const at = this.world.resolveCircleCollision(on.x + ((q[1] - p[1]) / len) * side, on.z - ((q[0] - p[0]) / len) * side, 0.5);
      // Pushed out of a wall on its far side, or still in it: they would never get out
      if (this.world.roomAt(at.x, at.z) || Math.hypot(at.x - on.x, at.z - on.z) > on.road.width / 2 + BESIDE + 0.3 || this.world.resolveCircleCollision(at.x, at.z, 0.35).hit) continue;
      return { x: at.x, z: at.z, road: on.road, seg: dir > 0 ? seg : seg + 1, dir };
    }
    return null;
  }
}

/** Bright shirt, shorts or tights, white shoes. */
function runnerLook(i: number): Look {
  const look = villagerLook(i * 3 + 1 + (i % 2)), old = ['scarf', 'bald'].includes(look.hairStyle);
  return {
    ...look, girth: Math.min(1, look.girth), hairStyle: old ? 'short' : look.hairStyle, sleeves: 'short', top: [0xf4511e, 0xd4e157, 0x29b6f6, 0xec407a, 0xffffff][i % 5], accent: 0x20242b,
    lower: i % 3 === 2 ? 'trousers' : 'shorts', bottoms: [0x1a1d23, 0x23314d, 0x2b2b30][i % 3], shoes: 0xf2f2f0,
  };
}
