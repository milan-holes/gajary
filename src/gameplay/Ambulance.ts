import * as THREE from 'three';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import type { Pedestrian, PlayerAndPeds, Speech } from '../entities/PlayerAndPeds';
import { join, paint, stick } from '../entities/Shapes';
import type { Vehicle, VehicleSystem } from '../entities/VehicleSystem';
import { tr } from '../i18n';
import type { GajaryWorld } from '../world/GajaryWorld';
import { lanesApart } from '../world/Islands';
import { lineOf, pickUpWay, type Line } from './AmbulanceRules';
import { Routes } from './Routes';

type Pt = [number, number];

/** What it needs from the game around it. */
export interface RescueHost {
  readonly world: GajaryWorld;
  readonly vehicles: VehicleSystem;
  readonly peds: PlayerAndPeds;
  banner(title: string, text: string, ms: number): void;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

/** Where the patched-up are let out again: in front of the health centre. The rescue service has no station in the village; that its car comes by the road from Malacky is a guess. */
const HEALTH = { x: 74.85, z: -63.96, yaw: 0.6 };
/** Metres it has to go when it appears, how near the player it may appear or vanish, and how far from a road the crew walks. */
const AWAY = 230, UNSEEN = 95, REACH = 42;
/** Metres per second: with the siren, the crew running, the crew with somebody on the stretcher. */
const FAST = 15.5, RUN = 3.1, CARRY = 1.75;
const BEDS = 4, WAITING = 6;

type Phase = 'idle' | 'called' | 'coming' | 'fetch' | 'lift' | 'back' | 'load' | 'turn' | 'leaving' | 'stranded';

/** An ambulance for whoever the player has knocked down: it comes with the siren on, two paramedics fetch the patient on a stretcher, and it drives off again. */
export class Ambulance {
  public readonly group = new THREE.Group();
  private readonly waiting: Pedestrian[] = [];
  private readonly aboard: { p: Pedestrian; left: number }[] = [];
  private phase: Phase = 'idle';
  private time = 0;
  private car: Vehicle | null = null;
  private road: Line | null = null;
  private s = 0;
  private lane = 1.5;
  private crew: Humanoid[] = [];
  private stretcher: THREE.Group | null = null;
  private patient: Pedestrian | null = null;
  /** The crew with the stretcher between them, and the way they go. */
  private readonly walk = { x: 0, z: 0, yaw: 0, line: null as Line | null, s: 0 };
  private routes: Routes | null = null;
  private words: { text: string; left: number } | null = null;
  private clock = 0;

  constructor(private readonly host: RescueHost) {
    host.peds.onDown = (p) => this.call(p);
  }

  /** Somebody lies on the ground. */
  public call(p: Pedestrian): void {
    if (p.role === 'officer' || p.child || p.tended || p.robbed || this.waiting.length >= WAITING || this.phase === 'stranded') return;
    p.tended = true;
    this.waiting.push(p);
    if (this.phase === 'idle') this.to('called');
  }

  /** Metres to the siren; far away when it is off. */
  public siren(x: number, z: number): number {
    return this.car?.siren ? Math.hypot(this.car.x - x, this.car.z - z) : Infinity;
  }

  public get at(): { phase: Phase; car: Vehicle | null; patients: number } {
    return { phase: this.phase, car: this.car, patients: this.aboard.length };
  }

  private to(phase: Phase): void {
    this.phase = phase;
    this.time = 0;
  }

  private say(text: string): void {
    this.words = { text, left: 3.6 };
  }

  public speeches(): Speech[] {
    const c = this.crew[0];
    return this.words && c ? [{ x: c.root.position.x, y: c.root.position.y + 2.05, z: c.root.position.z, text: this.words.text }] : [];
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.time += dt;
    this.clock += dt;
    if (this.words && (this.words.left -= dt) <= 0) this.words = null;
    for (const a of [...this.aboard]) {
      if (this.car && this.phase !== 'leaving') continue;
      if ((a.left -= dt) > 0) continue;
      this.aboard.splice(this.aboard.indexOf(a), 1);
      const n = this.aboard.length;
      this.host.peds.mend(a.p, { x: HEALTH.x + n * 1.1, z: HEALTH.z + n * 0.5, yaw: HEALTH.yaw });
    }
    if (this.phase === 'idle') return;
    if (this.car?.isPlayer && this.phase !== 'stranded') return this.stolen();
    // Whoever touches it while the crew is out does not push it away
    if (this.car?.working) this.place();
    // Something in the way for good: nobody lies there for ever
    if (this.time > (this.phase === 'stranded' ? 40 : 75)) return this.giveUp();
    switch (this.phase) {
      case 'called': if (this.time > 2.6) this.dispatch(me); break;
      case 'coming': this.drive(dt, me); break;
      case 'fetch': case 'back': this.stroll(dt); break;
      case 'lift': this.lift(); break;
      case 'load': this.load(); break;
      case 'turn': this.turn(); break;
      case 'leaving': this.drive(dt, me); break;
      case 'stranded': if (this.crew.length && Math.hypot(this.walk.x - me.x, this.walk.z - me.z) > 70) this.giveUp(); break;
    }
    if (this.crew.length) this.pose(dt);
  }

  private dispatch(me: { x: number; z: number }): void {
    const { world, vehicles } = this.host, p = this.waiting[0];
    if (!p) return this.to('idle');
    this.routes ??= new Routes(world.mapData.roads);
    let best: Line | null = null;
    for (const [x, z] of world.mapData.cityLimits ?? []) {
      const r = this.routes.find({ x, z }, p, false);
      if (r && (!best || r.length < best.length)) best = lineOf(r.pts);
    }
    const end = best?.at(best.length);
    if (!best || !end || Math.hypot(end.x - p.x, end.z - p.z) > REACH) {
      // Out in the fields: they get up by themselves, as before
      p.tended = false;
      this.waiting.shift();
      return this.waiting.length ? undefined : this.to('idle');
    }
    this.road = best;
    this.s = Math.max(3, best.length - AWAY);
    for (; this.s > 3; this.s -= 12) { const a = best.at(this.s); if (Math.hypot(a.x - me.x, a.z - me.z) > UNSEEN) break; }
    const a = best.at(this.s);
    this.car = vehicles.spawnVehicle('ambulance', a.x, a.z, a.yaw, 0xf6e41e, 'MA-155ZZ');
    Object.assign(this.car, { puppet: true, crewed: true, parked: false, siren: true, speed: FAST * 0.7 });
    this.lane = 1.5;
    this.to('coming');
    this.host.banner(tr('ZÁCHRANKA JE NA CESTE', 'THE AMBULANCE IS ON ITS WAY'), tr('Niekto vytočil 155. Ty sa radšej tvár, že tu nie si.', 'Somebody has dialled 155. You had better look as if you were not here.'), 2600);
  }

  /** Along the road on the right-hand side, round whoever is in the way. */
  private drive(dt: number, me: { x: number; z: number }): void {
    const v = this.car!, road = this.road!, out = this.phase === 'leaving', end = out ? road.length : road.length - 5;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    let limit = FAST / (1 + 2.6 * Math.abs(road.bend(this.s + 3, this.s + 12))), lane = 1.5 + lanesApart(v.x, v.z);
    limit = Math.min(limit, Math.sqrt(2 * 5.5 * Math.max(0, end - this.s)) + 0.4);
    const ahead = (x: number, z: number, speed: number, person: boolean) => {
      const on = (x - v.x) * s + (z - v.z) * c, left = (x - v.x) * c - (z - v.z) * s;
      if (on < 1 || on > 26 || Math.abs(left) > 2.6) return;
      if (!person && speed < v.speed - 1) lane = -1.9;
      if (on < 6.5 && Math.abs(left) < 1.9) limit = Math.min(limit, person ? 0 : Math.max(1.5, speed));
    };
    for (const o of this.host.vehicles.vehicles) if (o !== v && o.sunk === undefined && Math.abs(o.x - v.x) < 30 && Math.abs(o.z - v.z) < 30) ahead(o.x, o.z, o.speed * Math.cos(o.yaw - v.yaw), false);
    if (!out || this.time > 2) ahead(me.x, me.z, 0, true);
    v.speed += THREE.MathUtils.clamp(limit - v.speed, -11 * dt, 5.5 * dt);
    v.speed = Math.max(0, v.speed);
    this.lane += THREE.MathUtils.clamp(lane - this.lane, -2.4 * dt, 2.4 * dt);
    this.s = Math.min(road.length, this.s + v.speed * dt);
    this.place();
    if (!out) {
      if (end - this.s > 0.4) return;
      v.speed = 0;
      return this.unload();
    }
    if (this.s < road.length - 1 && Math.hypot(v.x - me.x, v.z - me.z) < UNSEEN + 25) return;
    this.host.vehicles.remove(v);
    this.car = null;
    this.to(this.waiting.length ? 'called' : 'idle');
  }

  private place(): void {
    const v = this.car!, a = this.road!.at(this.s), yaw = a.yaw, turn = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
    Object.assign(v, { x: a.x - Math.cos(yaw) * this.lane, z: a.z + Math.sin(yaw) * this.lane, yaw, steerAngle: THREE.MathUtils.clamp(turn * 8, -0.6, 0.6) });
    v.y = this.host.world.groundUnder(v.x, v.z);
  }

  /** Point behind the car, `back` metres from its middle. */
  private rear(back = 4.6): Pt {
    const v = this.car!;
    return [v.x - Math.sin(v.yaw) * back, v.z - Math.cos(v.yaw) * back];
  }

  private unload(): void {
    const [x, z] = this.rear();
    // Standing with open doors it is there for anybody who dares
    Object.assign(this.car!, { puppet: false, parked: true, siren: false, working: true });
    for (const i of [0, 1]) {
      const b = new Humanoid({ ...villagerLook(1801 + i), build: i ? 'f' : 'm', height: i ? 1.72 : 1.83, girth: 1.05, hairStyle: i ? 'bun' : 'short', beard: false, top: 0xd3202c, accent: 0xf4e21a, sleeves: 'long', bottoms: 0xb51c26, lower: 'trousers', shoes: 0x1a1a1c });
      this.crew.push(b);
      this.group.add(b.root);
    }
    this.stretcher = stretcher();
    this.group.add(this.stretcher);
    Object.assign(this.walk, { x, z, yaw: this.car!.yaw + Math.PI });
    this.next();
  }

  /** On to the next one who lies near enough, or home. */
  private next(): void {
    const p = this.waiting.find((q) => Math.hypot(q.x - this.walk.x, q.z - this.walk.z) < REACH + 12);
    if (!p || this.aboard.length >= BEDS) {
      this.board();
      return this.to('turn');
    }
    this.waiting.splice(this.waiting.indexOf(p), 1);
    this.patient = p;
    const lying: Pt = [p.x - Math.sin(p.yaw) * 0.88, p.z - Math.cos(p.yaw) * 0.88], side: Pt = [lying[0] + Math.cos(p.yaw) * 0.75, lying[1] - Math.sin(p.yaw) * 0.75];
    this.walk.line = lineOf(pickUpWay([this.walk.x, this.walk.z], side, this.host.world.roomAt(...lying) !== null, this.host.world.doors, this.car));
    this.walk.s = 0;
    this.to('fetch');
    this.say(tr('Uhnite, ľudia, nič tu nie je na pozeranie!', 'Move along, people, nothing to see here!'));
  }

  private stroll(dt: number): void {
    const w = this.walk, line = w.line!, back = this.phase === 'back';
    w.s = Math.min(line.length, w.s + dt * (back ? CARRY : RUN));
    const a = line.at(w.s);
    Object.assign(w, { x: a.x, z: a.z, yaw: w.yaw + Math.atan2(Math.sin(a.yaw - w.yaw), Math.cos(a.yaw - w.yaw)) * Math.min(1, dt * 5) });
    if (w.s < line.length) return;
    this.to(back ? 'load' : 'lift');
    if (!back) this.say(tr('Koľko vidíte prstov? Tri? No dobre, ideme.', 'How many fingers? Three? Right, off we go.'));
  }

  private lift(): void {
    const { patient: p, walk: w } = this;
    if (this.time > 1.5 && p) this.carry(p);
    if (this.time < 2.9) return;
    w.line = lineOf([...w.line!.pts].reverse());
    w.s = 0;
    this.to('back');
  }

  private carry(p: Pedestrian): void {
    const { x, z, yaw } = this.walk;
    p.carried = { x, z, yaw, y: this.host.world.floorHeight(x, z) + this.height() + 0.17 };
  }

  /** Of the stretcher above the ground: down for the patient, up for the way. */
  private height(): number {
    if (this.phase !== 'lift') return 0.72;
    return 0.72 - 0.62 * THREE.MathUtils.smoothstep(this.time, 0, 0.6) + 0.62 * THREE.MathUtils.smoothstep(this.time, 2, 2.8);
  }

  private load(): void {
    if (this.time < 0.8) return;
    const p = this.patient;
    this.patient = null;
    if (p) {
      Object.assign(p, { aboard: true, knockedDown: 1 });
      this.aboard.push({ p, left: 14 });
    }
    this.next();
  }

  /** The crew gets in. */
  private board(): void {
    for (const b of this.crew) {
      b.root.removeFromParent();
      b.dispose();
    }
    this.crew = [];
    this.stretcher?.removeFromParent();
    this.stretcher = null;
    this.words = null;
    if (this.car && !this.car.isPlayer) Object.assign(this.car, { puppet: true, parked: false, siren: this.aboard.length > 0, working: false });
  }

  /** Round in the street to where it came from: a tight half circle onto the other lane. */
  private turn(): void {
    const k = THREE.MathUtils.smoothstep(this.time, 0.6, 4), a = this.road!.at(this.s), v = this.car!, r = this.lane * Math.cos(k * Math.PI), on = Math.sin(k * Math.PI) * 3.4;
    Object.assign(v, { x: a.x - Math.cos(a.yaw) * r + Math.sin(a.yaw) * on, z: a.z + Math.sin(a.yaw) * r + Math.cos(a.yaw) * on, yaw: a.yaw + k * Math.PI, speed: k > 0 && k < 1 ? 2.4 : 0, steerAngle: 0.5 });
    v.y = this.host.world.groundUnder(v.x, v.z);
    if (k < 1) return;
    this.road = lineOf([...this.road!.pts].reverse());
    this.s = this.road.length - this.s;
    this.to('leaving');
  }

  /** The player has driven off with it. */
  private stolen(): void {
    this.release();
    Object.assign(this.car!, { siren: false, working: false });
    this.car = null;
    this.to('stranded');
    this.say(tr('Hej! To je sanitka, nie Bolt!', 'Hey! That is an ambulance, not a Bolt!'));
    if (!this.crew.length) this.to('idle');
  }

  /** Whoever still lies there gets up without help, and nobody stays in a car that is gone. */
  private release(): void {
    for (const p of [...this.waiting, ...(this.patient ? [this.patient] : [])]) this.host.peds.mend(p);
    for (const a of this.aboard) a.left = Math.min(a.left, 1);
    this.waiting.length = 0;
    this.patient = null;
  }

  private giveUp(): void {
    this.release();
    const v = this.car;
    this.board();
    if (v && !v.isPlayer) this.host.vehicles.remove(v);
    this.car = null;
    this.to('idle');
  }

  private pose(dt: number): void {
    const { walk: w, crew, clock } = this, { world } = this.host, going = this.phase === 'fetch' || this.phase === 'back', pace = this.phase === 'fetch' ? RUN : CARRY, y = world.floorHeight(w.x, w.z), h = this.height();
    if (this.phase === 'back' && this.patient) this.carry(this.patient);
    crew.forEach((b, i) => {
      const off = i ? -1.32 : 1.32, x = w.x + Math.sin(w.yaw) * off, z = w.z + Math.cos(w.yaw) * off;
      b.root.position.set(x, world.floorHeight(x, z), z);
      // At the patient the one in front turns round
      b.root.rotation.set(0, w.yaw + (this.phase === 'lift' && !i ? Math.PI : 0), 0);
      b.setDetail(true);
      b.outside = true;
      b.handsFull = true;
      b.walk(clock * (going ? 5 + pace : 1), going ? pace : 0, dt);
      if (this.phase === 'lift' && this.time < 2.4) b.dig(clock);
      else if (this.phase !== 'stranded') b.porter();
      else b.chat(clock, 0.8);
    });
    if (!this.stretcher) return;
    this.stretcher.position.set(w.x, y + (this.phase === 'stranded' ? 0.1 : h), w.z);
    this.stretcher.rotation.y = w.yaw;
  }
}

function stretcher(): THREE.Group {
  const g = new THREE.Group(), pole = 0xc9ced2;
  g.add(new THREE.Mesh(join([
    box(0.52, 0.07, 1.86, 0, 0.03, 0, 0x2f5fa8), box(0.44, 0.06, 0.32, 0, 0.09, -0.74, 0xf1f3f4), ...[-0.45, 0.35].map((z) => box(0.54, 0.075, 0.07, 0, 0.032, z, 0xf4e21a)),
    ...[-1, 1].map((s) => stick([s * 0.27, 0, -1.25], [s * 0.27, 0, 1.25], 0.017, 0.017, pole)),
  ]), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return g;
}
