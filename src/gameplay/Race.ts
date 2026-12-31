import * as THREE from 'three';
import { tr } from '../i18n';
import type { Vehicle, VehicleKind, VehicleSystem } from '../entities/VehicleSystem';
import { settings } from '../settings';
import type { PanelState } from '../ui/GamePanel';
import { LAP, LAP_LENGTH, OFFICE } from '../world/Autocross';
import type { GajaryWorld } from '../world/GajaryWorld';
import { COUNTDOWN, Course, OFF_COURSE, PRIZES, TURBOS, TURBO_TIME, VIA, ranking, rivalSpeed, routeAlong, type P2, type Racer } from './RaceRules';

interface Driver extends Racer {
  v: Vehicle;
  name: string;
  me: boolean;
  skill: number;
  /** Line they keep to, metres left of the middle. */
  lane: number;
  stuck: number;
}

export type RaceEvent = { kind: 'beep' | 'go' | 'turbo' | 'back' } | { kind: 'end'; place: number; prize: number; time: number; record: boolean } | null;

/** What tells one race from another. */
export interface RaceSetup {
  title: string;
  course: (world: GajaryWorld) => P2[];
  /** Metres of one lap, where there are several, and how many metres before the line the course begins. */
  lap?: { count: number; length: number; lead: number };
  /** Where one signs up; without it beside the start, with a board. */
  signUp?: P2;
  /** Nicknames that fit anybody; no real drivers. */
  rivals: [name: string, colour: number, skill: number, kind: VehicleKind, sign: string][];
  mine: [kind: VehicleKind, colour: number, sign: string];
  /** Fastest a rival goes, m/s; how sharp they turn, how wide they are. */
  top: number;
  turn: number;
  radius: number;
  /** Metres between two columns on the grid, and how far from the middle they drive. */
  spread: number;
  /** Further from the middle than this nothing counts, and how far ahead one may be found: a track that winds back past itself is not to be cut. */
  off: number;
  ahead: number;
  turbos: number;
  /** Through the streets: traffic has to go, and an arch is put up. */
  streets: boolean;
  best: 'bestRace' | 'bestAutocross';
}

export const TRACTORS: RaceSetup = {
  title: 'Need for Tractor', course: (world) => (world.town.home ? routeAlong(world.mapData.roads, VIA) : [{ x: 0, z: 0 }, { x: 10, z: 0 }]),
  rivals: [['Traktorista Turbo', 0x2563eb, 0.98, 'tractor', 'NFT-001'], ['Kombajn Express', 0x16a34a, 0.93, 'tractor', 'NFT-002'], ['Strýko Diesel', 0xd97706, 0.89, 'tractor', 'NFT-003'], ['Pluh Racing', 0x7c3aed, 0.85, 'tractor', 'NFT-004']],
  mine: ['tractor', 0xdc2626, 'GAJARY 1'], top: 17.5, turn: 2.1, radius: 1.4, spread: 1.7, off: OFF_COURSE, ahead: 90, turbos: TURBOS, streets: true, best: 'bestRace',
};

const LAPS = 3, LEAD = 8;
/** Three laps on clay against buggies and stripped-down small cars. */
export const AUTOCROSS: RaceSetup = {
  title: 'Autokros Gajary', course: () => [...LAP.slice(-1 - LEAD, -1), ...Array.from({ length: LAPS }, (_, i) => (i < LAPS - 1 ? LAP.slice(0, -1) : LAP)).flat()],
  lap: { count: LAPS, length: LAP_LENGTH, lead: LEAD * (LAP_LENGTH / (LAP.length - 1)) }, signUp: OFFICE,
  rivals: [['Blato Racing', 0x1d4ed8, 0.99, 'buggy', '3'], ['Hlinený Expres', 0x16a34a, 0.95, 'autocross', '58'], ['Šmyk Team', 0xeab308, 0.91, 'buggy', '17'], ['Lietajúci Výfuk', 0x7c3aed, 0.86, 'autocross', '44']],
  mine: ['buggy', 0xf97316, '1'], top: 23.5, turn: 2.6, radius: 1, spread: 2.4, off: 13, ahead: 36, turbos: 0, streets: false, best: 'bestAutocross',
};
/** Arrows on the road: how many are shown ahead of the player, and metres between them. */
const ARROWS = 7, GAP = 16;
export const clock = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

function board(lines: string[], w: number, h: number, back: string): THREE.Mesh {
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, Math.round((512 * h) / w)];
  const g = c.getContext('2d')!;
  g.fillStyle = back;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff7d6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((t, i) => {
    g.font = `900 ${Math.round((c.height / (lines.length + 0.6)) * (i ? 0.62 : 0.8))}px sans-serif`;
    g.fillText(t, 256, ((i + 0.8) * c.height) / (lines.length + 0.6), 490);
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  // Readable from both sides
  const face = new THREE.MeshLambertMaterial({ map }), edge = new THREE.MeshLambertMaterial({ color: back });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [edge, edge, edge, edge, face, face]);
}

/** Five at the start, by default "Need for Tractor": one lap of about two kilometres through the real streets. Rules and course are in RaceRules.ts. */
export class Race {
  public readonly group = new THREE.Group();
  public readonly course: Course;
  /** Ring beside the start where one signs up. */
  public readonly signUp: { x: number; z: number };
  private readonly show = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly arrows: THREE.InstancedMesh;
  private readonly spot = new THREE.Object3D();
  private drivers: Driver[] = [];
  /** Tractor lent to the player last time. */
  private lent: Vehicle | null = null;
  private count = 0;
  public time = 0;
  private turbo = 0;
  private charges = 0;
  private held = false;
  private lost = 0;

  constructor(private readonly world: GajaryWorld, private readonly vehicles: VehicleSystem, public readonly setup: RaceSetup = TRACTORS) {
    this.course = new Course(setup.course(world));
    const start = this.course.point(2), left = { x: Math.cos(start.yaw), z: -Math.sin(start.yaw) };
    // On whichever side of the street there is room
    const side = [7, -7, 5.5, -5.5, 9, -9].find((d) => !world.resolveCircleCollision(start.x + left.x * d, start.z + left.z * d, 1).hit) ?? 0;
    this.signUp = setup.signUp ?? { x: start.x + left.x * side, z: start.z + left.z * side };

    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 8, 30), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.set(this.signUp.x, 0.4, this.signUp.z);
    this.group.add(this.ring, this.show);
    this.arrows = this.dress();
    this.show.visible = false;
    if (setup.signUp) return;
    const sign = board(['NEED FOR TRACTOR', 'Preteky traktorov'], 2.4, 1, '#7c2d12');
    sign.position.set(this.signUp.x + left.x * Math.sign(side) * 1.4, 2, this.signUp.z + left.z * Math.sign(side) * 1.4);
    sign.rotation.y = Math.atan2(-left.x * Math.sign(side), -left.z * Math.sign(side));
    const posts = [-1, 1].map((s) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2c }));
      p.position.set(sign.position.x + Math.cos(sign.rotation.y) * s * 1.1, 1.25, sign.position.z - Math.sin(sign.rotation.y) * s * 1.1);
      return p;
    });
    this.group.add(sign, ...posts);
  }

  /** The arch over the start, and arrows on the road; only there while the race is on. */
  private dress(): THREE.InstancedMesh {
    const arrow = new THREE.BufferGeometry();
    arrow.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1.1, 1.2, 0, -0.1, 1.2, 0, -0.9, 0, 0, 1.1, 1.2, 0, -0.9, 0, 0, 0.3, 0, 0, 1.1, 0, 0, 0.3, -1.2, 0, -0.9, 0, 0, 1.1, -1.2, 0, -0.9, -1.2, 0, -0.1], 3));
    const arrows = new THREE.InstancedMesh(arrow, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }), ARROWS);
    arrows.frustumCulled = false;
    this.show.add(arrows);
    if (!this.setup.streets) return arrows;
    const start = this.course.point(26), arch = new THREE.Group();
    const steel = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 0.3), steel);
      p.position.set(s * 4.4, 2.7, 0);
      arch.add(p);
    }
    const banner = board(['ŠTART · CIEĽ'], 8.8, 1.1, '#111827');
    banner.position.y = 4.9;
    arch.add(banner);
    arch.position.set(start.x, 0, start.z);
    arch.rotation.y = start.yaw + Math.PI;
    this.show.add(arch);
    return arrows;
  }

  /** Only the next few arrows: the lap uses some streets twice, and arrows of both directions would lie on top of each other. */
  private point(s: number): void {
    const first = Math.floor(s / GAP) * GAP + GAP / 2;
    for (let i = 0; i < ARROWS; i++) {
      const p = this.course.point(Math.min(first + i * GAP, this.course.length));
      this.spot.position.set(p.x, 0.24 + this.world.hill(p.x, p.z), p.z);
      this.spot.rotation.y = p.yaw;
      this.spot.updateMatrix();
      this.arrows.setMatrixAt(i, this.spot.matrix);
    }
    this.arrows.instanceMatrix.needsUpdate = true;
  }

  /** Is there a turbo in this race? */
  public get boosts(): boolean {
    return this.setup.turbos > 0;
  }

  public get running(): boolean {
    return this.drivers.length > 0;
  }

  /** Before the flag nobody can drive off. */
  public get locked(): boolean {
    return this.running && this.count > 0;
  }

  public near(x: number, z: number): boolean {
    return !this.running && Math.hypot(this.signUp.x - x, this.signUp.z - z) < 2.6;
  }

  /** Line up. Returns the tractor the player gets into. */
  public start(name: string): Vehicle {
    if (this.lent && !this.lent.isPlayer && this.vehicles.vehicles.includes(this.lent)) this.vehicles.remove(this.lent);
    const { rivals, mine, spread, streets, turbos } = this.setup;
    if (streets) this.vehicles.closeStreets(true);
    this.time = this.turbo = this.lost = 0;
    this.count = COUNTDOWN;
    this.charges = turbos;
    const grid = (i: number) => this.course.point(21 - Math.floor(i / 2) * 6.5, i % 2 ? -spread : spread);
    this.drivers = rivals.map(([who, colour, skill, kind, sign], i): Driver => {
      const p = grid(i), v = this.vehicles.spawnVehicle(kind, p.x, p.z, p.yaw, colour, sign);
      Object.assign(v, { puppet: true, parked: false, crewed: !v.pilot });
      if (v.pilot) v.pilot.visible = true;
      return { v, name: who, me: false, skill, lane: (i % 2 ? -0.76 : 0.76) * spread, stuck: 0, s: 21 - Math.floor(i / 2) * 6.5, finished: null };
    });
    const p = grid(4), v = this.vehicles.spawnVehicle(mine[0], p.x, p.z, p.yaw, mine[1], mine[2]);
    v.parked = false;
    this.lent = v;
    this.drivers.push({ v, name, me: true, skill: 1, lane: 0, stuck: 0, s: 8, finished: null });
    this.show.visible = true;
    this.point(8);
    return v;
  }

  public stop(): void {
    if (!this.running) return;
    const me = this.drivers.find((d) => d.me)!;
    this.setTurbo(me.v, false);
    for (const d of this.drivers) if (!d.me) this.vehicles.remove(d.v);
    this.drivers = [];
    this.show.visible = false;
    if (this.setup.streets) this.vehicles.closeStreets(false);
  }

  private plain: Vehicle['spec'] | null = null;

  private setTurbo(v: Vehicle, on: boolean): void {
    this.plain ??= v.spec;
    v.spec = on ? { ...this.plain, maxSpeed: this.plain.maxSpeed * 1.42, accel: this.plain.accel * 2 } : this.plain;
  }

  /** `boost`: the button for the turbo is held. */
  public update(dt: number, elapsed: number, boost: boolean): RaceEvent {
    this.ring.visible = !this.running;
    this.ring.position.y = 0.4 + Math.sin(elapsed * 3) * 0.1;
    if (!this.running) return null;
    const me = this.drivers.find((d) => d.me)!;
    if (this.count > 0) {
      const before = Math.ceil(this.count);
      this.count -= dt;
      for (const d of this.drivers) d.v.speed = 0;
      if (this.count <= 0) return { kind: 'go' };
      return Math.ceil(this.count) < before ? { kind: 'beep' } : null;
    }
    this.time += dt;
    let event: RaceEvent = null;
    // A tractor does not break; a race car with many dents only gets slow
    me.v.hp = Math.max(me.v.hp, 25);
    const was = this.turbo;
    this.turbo = Math.max(0, this.turbo - dt);
    if (boost && !this.held && this.turbo <= 0 && this.charges > 0) {
      this.charges--;
      this.turbo = TURBO_TIME;
      this.setTurbo(me.v, true);
      event = { kind: 'turbo' };
    } else if (was > 0 && this.turbo <= 0) this.setTurbo(me.v, false);
    this.held = boost;

    for (const d of this.drivers) {
      const p = this.course.progress(d.v, d.s, this.setup.ahead);
      if (d.me) {
        this.lost = p.off > this.setup.off ? this.lost + dt : 0;
        if (this.lost > 9) {
          // Lost in the fields: back onto the course
          const at = this.course.point(d.s);
          Object.assign(d.v, { x: at.x, z: at.z, yaw: at.yaw, speed: 0, y: this.world.groundUnder(at.x, at.z), vy: 0 });
          this.lost = 0;
          event = { kind: 'back' };
        }
      } else this.drive(d, dt, me.s);
      if (p.off <= this.setup.off) d.s = Math.max(d.s, p.s);
      if (d.finished === null && d.s > this.course.length - 4) d.finished = this.time;
    }
    this.point(me.s);
    if (me.finished === null) return event;
    const place = ranking(this.drivers).indexOf(me) + 1, best = settings[this.setup.best], record = !best || this.time < best;
    const time = this.time;
    this.stop();
    return { kind: 'end', place, prize: PRIZES[place - 1] ?? 0, time, record };
  }

  private drive(d: Driver, dt: number, player: number): void {
    const { v } = d;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    let lane = d.lane + Math.sin(this.time * 0.4 + d.skill * 40) * 0.4, limit = Infinity;
    for (const o of this.drivers) {
      if (o === d) continue;
      const on = (o.v.x - v.x) * s + (o.v.z - v.z) * c, left = (o.v.x - v.x) * c - (o.v.z - v.z) * s;
      if (on < 1 || on > 11 || Math.abs(left) > 2.3) continue;
      // Pass on the side with more room, or stay behind
      lane = left > 0 ? -1.9 : 1.9;
      if (on < 5.4 && Math.abs(left) < 1.8) limit = Math.max(2, o.v.speed - 0.5);
    }
    const speed = Math.min(limit, d.finished === null ? rivalSpeed(this.course, d, d.skill, player, this.setup.top) : 0);
    v.speed += THREE.MathUtils.clamp(speed - v.speed, -16 * dt, 6.5 * dt);
    const aim = this.course.point(Math.min(d.s + 7 + v.speed * 0.45, this.course.length), lane);
    const diff = Math.atan2(Math.sin(Math.atan2(aim.x - v.x, aim.z - v.z) - v.yaw), Math.cos(Math.atan2(aim.x - v.x, aim.z - v.z) - v.yaw));
    v.yaw += THREE.MathUtils.clamp(diff, -this.setup.turn * dt, this.setup.turn * dt);
    v.steerAngle += (THREE.MathUtils.clamp(diff * 1.8, -1, 1) - v.steerAngle) * Math.min(1, dt * 8);
    const at = this.world.resolveCircleCollision(v.x + Math.sin(v.yaw) * v.speed * dt, v.z + Math.cos(v.yaw) * v.speed * dt, this.setup.radius), from = { x: v.x, z: v.z };
    [v.x, v.z] = [at.x, at.z];
    this.vehicles.hop(v, from, dt);
    const moved = Math.abs(v.speed) < 1.5 || at.hit;
    d.stuck = moved && d.finished === null ? d.stuck + dt : 0;
    if (d.stuck > 2.5) {
      const back = this.course.point(d.s + 5, d.lane * 0.4);
      Object.assign(v, { x: back.x, z: back.z, yaw: back.yaw, speed: 3, y: this.world.groundUnder(back.x, back.z), vy: 0 });
      d.stuck = 0;
    }
  }

  /** Where to go next, for the radar. */
  public get next(): { x: number; z: number } | null {
    const me = this.drivers.find((d) => d.me);
    return me ? this.course.point(me.s + 70) : null;
  }

  public panel(touch: boolean): PanelState | null {
    const me = this.drivers.find((d) => d.me);
    if (!me) return null;
    const order = ranking(this.drivers), place = order.indexOf(me) + 1, left = Math.max(0, this.course.length - me.s);
    const ahead = order[place - 2], { lap, title } = this.setup;
    const far = lap ? `${tr('kolo', 'lap')} ${Math.max(1, Math.min(lap.count, Math.floor((me.s - lap.lead) / lap.length) + 1))} / ${lap.count}` : `${(left / 1000).toFixed(2)} km`;
    return {
      title,
      line: this.count > 0 ? `${Math.min(3, Math.ceil(this.count)) || ''}` : `${place}. / ${order.length} · ${clock(this.time)} · ${far}${this.boosts ? ` · {turbo} ${this.charges}` : ''}`,
      note: this.lost > 0.5 ? tr('Späť na trať — drž sa žltých šípok!', 'Back to the course — follow the yellow arrows!')
        : this.turbo > 0 ? tr('TURBO!', 'TURBO!')
        : this.time < 6 ? `${tr('Žlté šípky ukazujú cestu', 'Yellow arrows show the way')}${this.boosts ? ` · ${touch ? '{turbo}' : '[Shift]'} turbo` : ''} · ${touch ? '' : '[X] '}${touch ? '' : tr('vzdať', 'give up')}`
        : ahead ? `${tr('Pred tebou', 'Ahead')}: ${ahead.name}${ahead.finished === null ? ` (${Math.max(0, Math.round(ahead.s - me.s))} m)` : ` — ${tr('v cieli', 'finished')}`}` : tr('Vedieš!', 'You are in the lead!'),
    };
  }
}
