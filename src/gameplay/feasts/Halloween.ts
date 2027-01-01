import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { CLOTH, GLOW, MASKS, lantern, masked, pumpkin } from '../../entities/Masks';
import { tr } from '../../i18n';
import type { RoadData } from '../../types';
import type { Hint } from '../../ui/Icons';
import { FEASTS } from '../Calendar';
import { Scene, type Actor, type FeastHost } from './Scene';

/** Metres from the player at which a group of children appears and is gone again, and how many groups are there at once. */
const SEEN = 95, GONE = 125, MOST = 5;
/** Doors with a pumpkin: metres between them, how many of them fill the bag, and what the full bag is worth. */
const APART = 34, FULL = 10, PRIZE = 50, PUMPKINS = 400;
const SWEET = 1;

/** A street the children go up and down. */
export interface Walk { pts: [number, number][]; at: number[]; length: number; side: number }

/** One walk for each longer piece of a named street, at the edge of it. */
export function walks(roads: RoadData[], least = 70): Walk[] {
  return roads.filter((r) => r.name && r.drivable && r.pts.length > 1).flatMap((r) => {
    const at = [0];
    for (let i = 1; i < r.pts.length; i++) at.push(at[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    const length = at[at.length - 1];
    return length < least ? [] : [{ pts: r.pts, at, length, side: r.width / 2 + 0.9 }];
  });
}

/** Place on the walk `s` metres from its beginning, `off` metres to the right, and the direction of the street there. */
export function onWalk(w: Walk, s: number, off: number): { x: number; z: number; yaw: number } {
  const k = Math.max(0, Math.min(w.length, s));
  let i = 1;
  while (i < w.at.length - 1 && w.at[i] < k) i++;
  const [a, b] = [w.pts[i - 1], w.pts[i]], l = w.at[i] - w.at[i - 1] || 1, t = (k - w.at[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  return { x: a[0] + (b[0] - a[0]) * t - dz * off, z: a[1] + (b[1] - a[1]) * t + dx * off, yaw: Math.atan2(dx, dz) };
}

interface Group { walk: Walk; s: number; way: 1 | -1; pause: number; next: number; kids: Actor[]; adult: Actor | null; joy: number; given: boolean }
export interface Door { x: number; z: number; yaw: number; away: 1 | -1; done: boolean }

/** 31 October: children in masks go through the whole village, each group with a grown-up, and pumpkins glow by the doors. */
export class Halloween extends Scene {
  public readonly doors: Door[] = [];
  private readonly pumpkins: THREE.InstancedMesh[];
  /** How many doorbells of the world were looked at. */
  private seen = 0;
  private readonly groups: Group[];

  constructor(host: FeastHost) {
    // The middle goes along with the player: this feast is everywhere
    super(host, FEASTS.find((f) => f.id === 'halloween')!, { x: 60, z: -44 }, 1e6);
    const { world } = host;
    this.groups = walks(world.mapData.roads).map((walk, i) => ({ walk, s: walk.length * (0.2 + ((i * 0.37) % 0.6)), way: i % 2 ? 1 : -1, pause: 0, next: 8 + (i % 4) * 5, kids: [], adult: null, joy: 0, given: false }));
    const [flesh, light] = pumpkin(0.24);
    this.pumpkins = ([[flesh, CLOTH], [light, GLOW]] as const).map(([geo, mat]) => new THREE.InstancedMesh(geo, mat, PUMPKINS));
    for (const all of this.pumpkins) {
      all.count = 0;
      this.group.add(all);
    }
    this.lightUp();
  }

  /** Houses are loaded around the player, and their doorbells with them: each new one may get its pumpkin. */
  private lightUp(): void {
    const { world } = this.host, before = this.doors.length, m = new THREE.Matrix4();
    for (; this.seen < world.bells.length && this.doors.length < PUMPKINS; this.seen++) {
      const d = world.bells[this.seen];
      if (d.gate || this.doors.some((o) => Math.hypot(o.x - d.x, o.z - d.z) < APART)) continue;
      const road = world.index.nearestRoad(d.x, d.z, 40, (r) => Boolean(r.name));
      if (!road) continue;
      const yaw = Math.atan2(road.x - d.x, road.z - d.z), at = { x: d.x + Math.sin(yaw) * 1.5, z: d.z + Math.cos(yaw) * 1.5 };
      if (!world.resolveCircleCollision(at.x, at.z, 0.45).hit) this.doors.push({ ...at, yaw, away: d.away ?? 1, done: false });
    }
    if (this.doors.length === before) return;
    for (const all of this.pumpkins) {
      for (let i = before; i < this.doors.length; i++) {
        // Beside the way to the door, not in it
        const d = this.doors[i], x = d.x - Math.sin(d.yaw) * 0.75 - Math.cos(d.yaw) * 0.85 * d.away, z = d.z - Math.cos(d.yaw) * 0.75 + Math.sin(d.yaw) * 0.85 * d.away;
        all.setMatrixAt(i, m.makeRotationY(d.yaw).setPosition(x, world.floorHeight(x, z), z));
      }
      all.count = this.doors.length;
      all.instanceMatrix.needsUpdate = true;
      all.computeBoundingSphere();
    }
  }

  protected people(): void {}

  /** In front of each group. */
  public get lights(): { x: number; y: number; z: number }[] {
    return this.groups.filter((g) => g.kids.length).map((g) => {
      const p = onWalk(g.walk, g.s + g.way * 0.8, g.walk.side - 0.9);
      return { x: p.x, y: 1.1, z: p.z };
    });
  }

  private get sweets(): number {
    return this.doors.filter((d) => d.done).length;
  }

  public update(dt: number, hour: number, me: { x: number; z: number }): void {
    Object.assign(this.middle, { x: me.x, z: me.z });
    super.update(dt, hour, me);
    if (this.seen < this.host.world.bells.length) this.lightUp();
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    const far = (g: Group) => {
      const p = onWalk(g.walk, g.s, 0);
      return Math.hypot(p.x - me.x, p.z - me.z);
    };
    for (const g of this.groups) {
      if (g.adult && !this.cast.includes(g.adult)) Object.assign(g, { kids: [], adult: null });
      if (g.adult && far(g) > GONE && ![g.adult, ...g.kids].some((a) => a.away)) this.goHome(g);
      if (g.adult) this.walk(g, dt);
      else g.s += g.way * dt;
      if (g.s > g.walk.length - 4) g.way = -1;
      if (g.s < 4) g.way = 1;
    }
    let out = this.groups.filter((g) => g.adult).length;
    if (out >= MOST) return;
    for (const g of [...this.groups].filter((q) => !q.adult && far(q) < SEEN).sort((a, b) => far(a) - far(b))) if (out++ < MOST) this.comeOut(g);
  }

  private comeOut(g: Group): void {
    const n = this.groups.indexOf(g), p = onWalk(g.walk, g.s, g.walk.side);
    g.kids = Array.from({ length: 3 + (n % 3) }, (_, i) => {
      const body = masked(MASKS[(n * 3 + i) % MASKS.length], n * 5 + i);
      if (i % 2 === 0) body.attach('foreR', lantern());
      return this.actor(body, p.x, p.z, p.yaw, 'walk');
    });
    g.adult = this.actor(new Humanoid({ ...villagerLook(610 + n), sleeves: 'long' }), p.x, p.z, p.yaw, 'walk');
    g.given = false;
    // Some parents would step in, whichever place in the cast they got
    g.adult.brave = n % 2 === 0;
    this.walk(g, 0);
  }

  private goHome(g: Group): void {
    for (const a of [g.adult!, ...g.kids]) this.dismiss(a);
    Object.assign(g, { kids: [], adult: null });
  }

  private walk(g: Group, dt: number): void {
    const all = [...g.kids, g.adult!], { world } = this.host;
    g.joy = Math.max(0, g.joy - dt);
    g.pause = Math.max(0, g.pause - dt);
    // Nobody goes on without the others
    const stands = g.pause > 0 || g.joy > 0 || all.some((a) => a.away);
    if (!stands) {
      g.s += g.way * 1.15 * dt;
      if ((g.next -= 1.15 * dt) <= 0) {
        g.next = 22 + (g.kids.length % 3) * 6;
        g.pause = 5;
        if (Math.hypot(g.kids[0].x - this.middle.x, g.kids[0].z - this.middle.z) < 26) this.say(g.kids[0], tr('Sladkosť, alebo psota!', 'Trick or treat!'));
      }
    }
    all.forEach((a, i) => {
      const last = i === g.kids.length, p = onWalk(g.walk, g.s - g.way * (last ? 2.9 + (g.kids.length >> 1) * 0.95 : (i >> 1) * 1.15 + (i % 2) * 0.35), g.walk.side + (last ? 0.3 : (i % 2) * 0.85));
      const free = world.resolveCircleCollision(p.x, p.z, 0.3), x = free.x, z = free.z, yaw = g.way > 0 ? p.yaw : p.yaw + Math.PI;
      // Round the corners in a line, not in a jump
      const gap = Math.hypot(x - a.x, z - a.z), k = dt === 0 || gap > 6 ? 1 : Math.min(1, (dt * 2.6) / Math.max(0.01, gap));
      a.x += (x - a.x) * k;
      a.z += (z - a.z) * k;
      a.y = world.floorHeight(a.x, a.z);
      a.pace = 1.15;
      a.act = g.joy > 0 && !last ? 'cheer' : stands && gap < 0.3 ? (last ? 'stand' : i % 2 ? 'cheer' : 'chat') : 'walk';
      // Towards the houses while they call
      this.face(a, a.x + Math.sin(yaw + (stands ? (g.way > 0 ? -1.2 : 1.2) : 0)), a.z + Math.cos(yaw + (stands ? (g.way > 0 ? -1.2 : 1.2) : 0)), dt);
    });
  }

  private door(x: number, z: number): Door | null {
    return this.doors.find((d) => Math.hypot(d.x - x, d.z - z) < 1.9) ?? null;
  }

  private kidsAt(x: number, z: number): Group | null {
    return this.groups.find((g) => !g.given && g.kids.some((k) => !k.away && Math.hypot(k.x - x, k.z - z) < 2.6)) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.kidsAt(x, z)) return { use: 'sweet', text: tr(`Dať deťom cukríky (€${SWEET})`, `Give the children sweets (€${SWEET})`) };
    const d = this.door(x, z);
    return d ? { use: 'pumpkin', text: d.done ? tr('Tu si už zvonil • sladkosti: ', 'You have rung here • sweets: ') + String(this.sweets) : tr('Zazvoniť: „Sladkosť, alebo psota!“', 'Ring: “Trick or treat!”') } : null;
  }

  public use(x: number, z: number): boolean {
    const g = this.kidsAt(x, z);
    if (g) {
      Object.assign(g, { given: true, joy: 4 });
      this.host.earn(-SWEET);
      this.host.sound('squeal');
      this.say(g.kids[0], tr('Jéj, cukríky! Ďakujeme!', 'Yay, sweets! Thank you!'));
      return true;
    }
    const d = this.door(x, z);
    if (!d) return false;
    if (d.done) return true;
    d.done = true;
    const n = this.sweets;
    this.host.sound('doorbell');
    // Every fifth door has a joker behind it
    if (this.doors.indexOf(d) % 5 === 4) {
      window.setTimeout(() => this.host.sound('scream'), 350);
      this.host.banner(tr('BÚÚÚ!', 'BOO!'), tr(`Sused v plachte ťa poriadne vystrašil • sladkosti: ${n}`, `A neighbour in a bed sheet gave you a proper fright • sweets: ${n}`), 2600);
    } else {
      this.host.heal(10);
      this.host.banner(tr('SLADKOSŤ!', 'A TREAT!'), n < FULL ? `${n}/${FULL}` : `${tr('Spolu', 'In all')}: ${n}`, 2000);
    }
    if (n === FULL) {
      this.host.earn(PRIZE);
      this.host.sound('done');
      this.host.banner(tr('PLNÉ VRECKO SLADKOSTÍ!', 'A BAG FULL OF SWEETS!'), `+ €${PRIZE}`, 3600);
    }
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const { x, z } = this.host.peds.state;
    const words = [
      tr('Sladkosť, alebo psota!', 'Trick or treat!'), tr('Húúú! Ja som strašidlo!', 'Whooo! I am a ghost!'), tr('Koľko máš cukríkov?', 'How many sweets have you got?'), tr('Neutekajte dopredu, deti!', 'Do not run ahead, children!'),
    ];
    // Only those one can hear
    return this.groups.filter((g) => g.adult && Math.hypot(g.adult.x - x, g.adult.z - z) < 24).flatMap((g) => [...g.kids.slice(0, 3), g.adult!].map((who, i) => ({ who, text: i === Math.min(3, g.kids.length) ? words[3] : words[i] })));
  }

  public close(): void {
    super.close();
    for (const g of this.groups) Object.assign(g, { kids: [], adult: null, given: false, joy: 0, pause: 0 });
    for (const d of this.doors) d.done = false;
  }
}
