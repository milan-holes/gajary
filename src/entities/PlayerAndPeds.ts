import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import { onGround } from '../world/Stadium';
import { settings } from '../settings';
import { hero } from './Characters';
import { FLEX, Humanoid, villagerLook, type Look, type RodPose, type Seat } from './Humanoid';
import { LINES, lateHour, roamer, type Bed } from './Drunks';
import { stick } from './Shapes';
import { SKATE, glide } from '../gameplay/HockeyRules';
import { BLADE } from './Skaters';
import { DANCING, danceAt, nextDance } from './Dances';
import { LASTS, gesture } from './Gestures';
import { jogOn, type Jog } from './Runners';
import { Manners, manner, type Manner } from './Manners';
import { CHARACTERS, personOf, type Person } from './Personality';
import { SWIM_DEPTH, WATER_LEVEL } from '../world/Lakes';
import { VAULT_TOP, climbAt, wallAhead, type Climb } from './Climbing';
import { Arms, BLOCKED, MOVES, anger, pursue, reel, stepIn, takeHit, target, turnTo, type Fighter, type Move } from '../gameplay/Fight';
import { lowness, over, slideSpeed, type Stunt } from './Stunts';
import type { Contact } from './VehicleSystem';

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  inVehicle: boolean;
  animTime: number;
}

/** How far somebody has tipped over, `t` seconds after they lost their footing: slowly at first, then with a thud and a small bounce. */
const fallen = (t: number): number => (t < 0.55 ? (t / 0.55) ** 2 : t < 0.75 ? 1 - Math.sin(((t - 0.55) / 0.2) * Math.PI) * 0.05 : 1);

const EULER = new THREE.Euler();
const EYES = new THREE.Vector3();
const SCALE = new THREE.Vector3();
const LYING = new THREE.Quaternion();
const UPRIGHT = new THREE.Quaternion();

/** Metres from the hit of a shell within which nobody gets up again. The police have better vests (invented). */
const DEADLY = 2.8;
/** Metres a second at which one no longer bumps into people but knocks them over: a sprint is 10, a jog 5.6. */
const TOPPLE = 7;

/** Puts a body whose waist is over `x, z` there, feet at `y` if it stood upright, tipped by `tip` (0 upright, -π/2 on its back) and looking along `yaw`. */
export function tipped(root: THREE.Object3D, x: number, y: number, z: number, yaw: number, tip: number): void {
  root.rotation.set(0, 0, 0);
  root.quaternion.setFromEuler(EULER.set(tip, yaw, 0, 'YXZ'));
  EULER.order = 'XYZ';
  const up = Math.cos(tip) * WAIST, on = Math.sin(tip) * WAIST;
  // Lying down the waist is just above the ground, not half a man high
  const waist = y + 0.16 + (WAIST - 0.16) * Math.max(0, Math.cos(tip)) + (WAIST - 0.16) * 0.5 * Math.max(0, -Math.cos(tip));
  root.position.set(x - Math.sin(yaw) * on, waist - up, z - Math.cos(yaw) * on);
}

export const officerLook = (i: number): Look => ({
  build: i % 3 === 2 ? 'f' : 'm', height: i % 3 === 2 ? 1.72 : 1.84, girth: 1.06, skin: 0xe0b08e, hair: [0x2b1d14, 0x4b3322, 0x6b4a2c][i % 3], hairStyle: 'cap',
  top: 0x1f2f3a, accent: 0x16222b, sleeves: 'long', bottoms: 0x1b2730, lower: 'trousers', shoes: 0x101214,
});

/** Drunks around the player after midnight. */
const ROAMERS = 16;
/** Upward speed of a jump, m/s: with the gravity below 0.86 m high and over in 0.57 s. */
const TAKE_OFF = 6;

type Role = 'villager' | 'drunk' | 'officer';

export interface Pedestrian extends Fighter {
  /** Height of the feet, kept for those who have to know which level of the street they are on. */
  y?: number;
  role: Role;
  mesh: THREE.Group;
  body: Humanoid;
  phase: number;
  /** Seconds left standing still (chatting, looking around). */
  idle: number;
  speed: number;
  homeX: number;
  homeZ: number;
  turnTimer: number;
  fleeing: number;
  /** Fights back instead of running away. */
  brave: boolean;
  /** Seconds since the last blow began, for the picture. */
  swing: number;
  /** The blow in the picture, and the last one they took. */
  striking: Move;
  hitBy: Move;
  /** Speed they are pushed back with. */
  px: number;
  pz: number;
  /** Seconds since they were knocked down. */
  fallen: number;
  /** Seconds left until they stand upright after being woken. */
  rising: number;
  bed: Bed | null;
  /** Officers keep to their post and look this way. */
  post: { x: number; z: number; yaw: number } | null;
  says: string;
  saying: number;
  /** Walks the village after midnight, see `updateNight`. */
  roamer: boolean;
  /** Not in the village at the moment. */
  gone: boolean;
  /** Has been run into by the player, and will say so once up again. */
  tripped: boolean;
  /** Lies there until the ambulance has come, see gameplay/Ambulance.ts; `carried`: on its stretcher, height above the ground and all. */
  tended: boolean;
  carried: { x: number; y: number; z: number; yaw: number } | null;
  /** In the ambulance: nobody sees them. */
  aboard: boolean;
  /** Seconds spent next to the player. */
  company: number;
  /** Seconds left of running after the player who took their bicycle or scooter. */
  robbed: number;
  /** Used to ride by; leaves the village for good once out of sight. */
  passer: boolean;
  /** Officers on duty: where they run to and how close they want to get. See gameplay/Police.ts. */
  chase: { x: number; z: number; stop: number; pace: number } | null;
  /** Out for a run, see entities/Runners.ts. */
  jog: Jog | null;
  /** Came from a feast: panics more loudly, and the feast decides where they go afterwards. */
  guest: boolean;
  /** Nobody can hit a child; it only runs away. */
  child: boolean;
  /** Seconds they have not got ahead, seconds left of going round something, and of the jump over a fence. */
  held: number;
  trail: [number, number];
  detour: number;
  hop: number;
  /** Thrown through the air by a shell or by the player. */
  air: Flight | null;
  /** Hit by a shell too well, or an officer knocked down by the player: does not get up again. The ambulance takes them away, and once nobody looks somebody else is there in their place. */
  lost: boolean;
  /** Their character; drunks and officers have none, they have a part to play. */
  soul: Person | null;
  manner: Manner;
}

export interface Flight {
  vx: number;
  vy: number;
  vz: number;
  y: number;
  t: number;
  /** Seconds until they are down again, and by how much they are tipped over at the beginning and at the end. */
  time: number;
  from: number;
  to: number;
}

/** Gravity for flying people, a little more than real, or it would look like on the moon. */
const DROP = 11;
/** Height of the point round which a flying body turns. */
const WAIST = 0.95;

/** Seconds of an arrest: seized, handcuffs on, led away. */
export const ARREST = { cuffs: 1.35, lead: 2, end: 5 };

/** Highest fence an officer gets over. */
const HOP = 2.3;
const HOP_TIME = 0.75;

/** Another person playing at the same time, as far as fists are concerned. */
export interface Rival {
  id: number;
  x: number;
  z: number;
  knockedDown?: number;
}

/** Somebody at a feast, see gameplay/feasts/Scene.ts. Stands where the scene wants, until the player starts a fight. */
export interface Guest {
  body: Humanoid;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Hits back, or comes to help. */
  brave: boolean;
  child: boolean;
}

/** What a blow of the player did. */
export interface Blow {
  move: Move;
  who: Pedestrian | null;
  rival: Rival | null;
  result: 'miss' | 'hit' | 'blocked' | 'down';
  damage: number;
  /** The person had done nothing to deserve it. */
  unprovoked: boolean;
}

/** Someone's words, above their head. */
export interface Speech {
  x: number;
  y: number;
  z: number;
  text: string;
  /** The name of another player instead of something said. */
  tag?: boolean;
  /** That player is in a group with this one. */
  mate?: boolean;
}

export class PlayerAndPeds {
  public readonly group = new THREE.Group();
  public readonly state: PlayerState;

  private body = new Humanoid(hero().look);
  private peds: Pedestrian[] = [];
  /** Drunks and officers: always there, whatever the number of villagers is set to. */
  private others: Pedestrian[] = [];
  private arms = new Arms();
  /** Jumped and not yet back; then how much the knees still give, 1 to 0. */
  private inAir = false;
  private landed = 0;
  /** The key has been held since the last jump: nobody hops on like a ball. */
  private jumped = false;
  /** The one the current blow is meant for: the player steps towards them. */
  private aim: { x: number; z: number } | null = null;
  /** Keeps people out of cars, see VehicleSystem.keepOff. */
  /** A short scene that moves and poses the player by itself (gameplay/Carjack.ts); ends when it returns false. */
  public scene: ((dt: number, body: Humanoid) => boolean) | null = null;
  public solid: ((x: number, z: number, r: number, y?: number) => Contact | null) | null = null;
  /** The same for a train, which is no vehicle one could take. */
  public barred: ((x: number, z: number, r: number, y?: number) => { x: number; z: number; nx: number; nz: number } | null) | null = null;
  /** Seized by an officer: nothing can be done any more but walk along. */
  private captive: { by: Pedestrian; t: number; yaw: number; car: { x: number; z: number } | null; at: [number, number]; told: boolean } | null = null;
  /** Fist or foot has arrived; also told when it hit nobody. */
  public onBlow: ((blow: Blow) => void) | null = null;
  /** People at a feast who have not been drawn into a fight. */
  public guests: () => Iterable<Guest> = () => [];
  /** The player strikes one of them: they become a pedestrian like all others. */
  public onStir: ((who: Guest) => Pedestrian) | null = null;
  /** Other players within sight. */
  public rivals: Rival[] = [];
  private hitBy: Move = 'cross';
  private px = 0;
  private pz = 0;
  /** Seconds since the player was knocked out; 0 on their feet. */
  private down = 0;
  /** Seconds the player has stood still. */
  private still = 0;
  /** Sits here and cannot walk off: at the table in the pub. `sip` 0 … 1 lifts the glass. */
  public chair: { x: number; z: number; y: number; yaw: number; sip: number } | null = null;
  /** Rides in something that moves, for instance a swan of the carousel: the feet are at the origin of this object. */
  public perch: THREE.Object3D | null = null;
  /** Asleep on the back in a bed or on a table: where the feet are, how high it is, and which way they point. */
  public bed: { x: number; y: number; z: number; yaw: number } | null = null;
  /** How they hold themselves there; sitting if nothing is said. */
  /** What the player has in both hands. Nobody runs fast with a bin. */
  public carrying: 'box' | 'bin' | 'cutter' | null = null;
  /** -1 … 1: to which side the brush cutter swings. */
  public sweep = 0;
  public perched: ((body: Humanoid, time: number) => void) | null = null;
  /** Dances, pushes or weeps for so many seconds; the first step ends it. */
  public act: { pose: (body: Humanoid, time: number) => void; left: number; walking?: boolean; dance?: boolean } | null = null;
  /** Slide tackle or celebration on the pitch. */
  private stunt: { what: Stunt; t: number; yaw: number } | null = null;
  /** Sways and walks in curves, 0 … 1. */
  public drunk = 0;
  private kicking = 0;
  private staggered = 0;
  private reeling = 0.3;
  /** Depth of the water the player stands or swims in; 0 on land and on bridges. */
  public depth = 0;
  /** 0 upright in the water, 1 stretched out for the crawl. */
  private flat = 0;
  /** The player goes into the water, or makes a stroke. */
  public onWater: ((what: 'in' | 'stroke', x: number, z: number) => void) | null = null;
  /** Wears skates: on the ice of a pond nobody walks any more. `armed`: with a hockey stick. */
  public skates: { armed: boolean } | null = null;
  private drift = { x: 0, z: 0 };
  /** Has a ball at the feet: nobody runs as fast with it as without. */
  public dribbling = false;
  /** Holds a fishing rod, or the fish. */
  public rod: RodPose | null = null;
  private fists = 0;
  /** Are the player's fists up? */
  public get fighting(): boolean {
    return this.fists > 0;
  }
  /** First-person view: the body looks where the camera looks. */
  public faceCamera = false;
  /** Habits, greetings, chats: what makes the villagers people. */
  public readonly manners = new Manners((p, text, seconds) => this.say(p, text, seconds));
  private souls = 0;
  /** How fast the player goes, for whoever they walk into. */
  private gait = { x: 0, z: 0, speed: 0 };
  private roamers: Pedestrian[] = [];
  private nightCheck = 0;
  private bottle: THREE.Mesh | null = null;
  private clock = 0;
  private tick = 0;
  private world: GajaryWorld;

  constructor(world: GajaryWorld) {
    this.world = world;
    this.state = {
      x: -30,
      y: 0,
      z: 36,
      vy: 0,
      yaw: 0.4,
      hp: 100,
      inVehicle: false,
      animTime: 0,
    };

    this.body.setDetail(true, true);
    this.playerMesh.position.set(this.state.x, 0, this.state.z);
    this.group.add(this.playerMesh);

    this.spawnVillagers();
  }

  public get playerMesh(): THREE.Group {
    return this.body.root;
  }

  /** Whatever the player has been turned into; laid over their own look until it is taken away again. */
  public guise: Partial<Look> | null = null;

  /** In the colours of the club or turned into something else: no winter clothes over that. */
  private costume = false;

  /** The player picked another character: same place, new body. */
  public changePlayer(kit?: Partial<Look>): void {
    const old = this.body;
    this.body = new Humanoid({ ...hero().look, ...kit, ...this.guise });
    this.costume = Boolean(kit ?? this.guise);
    this.body.setDetail(true, true);
    this.body.root.position.copy(old.root.position);
    this.body.root.rotation.copy(old.root.rotation);
    this.body.root.visible = old.root.visible;
    this.group.remove(old.root);
    old.dispose();
    this.group.add(this.body.root);
  }

  /** Bring the number of villagers up to the setting; the surplus just stays hidden. */
  public spawnVillagers(): void {
    const { hubs } = this.world.town;

    for (let i = this.peds.length; i < settings.people; i++) {
      const hub = hubs[i % hubs.length];
      const px = hub.x + (Math.random() - 0.5) * 32;
      const pz = hub.z + (Math.random() - 0.5) * 32;
      const col = this.world.resolveCircleCollision(px, pz, 1.2);
      const p = this.person('villager', villagerLook(i), col.x, col.z, Math.random() * Math.PI * 2);
      p.homeX = hub.x;
      p.homeZ = hub.z;
      p.soul = personOf(i, p.body.style);
      p.speed *= CHARACTERS[p.soul.kind].pace;
      p.brave = Math.random() < CHARACTERS[p.soul.kind].brave;
      this.peds.push(p);
    }
  }

  /** The player has run into somebody, who falls over. */
  public onTopple: ((p: Pedestrian) => void) | null = null;

  /** Whoever is run into at full speed goes down. No harm done, but they have something to say about it. */
  private topple(p: Pedestrian, yaw: number): void {
    // They fall the way they are pushed, onto their back
    p.yaw = this.roomToFall(p.x, p.z, yaw + Math.PI);
    Object.assign(p, { knockedDown: 2.1, fallen: 0, px: Math.sin(yaw) * 2.6, pz: Math.cos(yaw) * 2.6, tripped: true, move: null, wind: 0, hop: 0 });
    Object.assign(p.manner, { doing: null, phone: null, punch: null, ear: 0, cool: 7 });
    this.say(p, LINES.toppled(), 1.8);
    this.onTopple?.(p);
  }

  /** Whoever got out of a car because of the player: comes straight for them. `seconds`: how long they stay angry. */
  public confront(look: Look, x: number, z: number, yaw: number, seconds: number): Pedestrian {
    const p = this.person('villager', look, x, z, yaw);
    Object.assign(p, { passer: true, brave: true, idle: 0, cooldown: 0.9 });
    p.mesh.position.y = this.world.floorHeight(x, z);
    this.others.push(p);
    anger(p, seconds);
    return p;
  }

  /** Still about, and not cleared away. */
  public knows(p: Pedestrian): boolean {
    return this.others.includes(p);
  }

  /** The player has knocked somebody down, with fists, a car or a gun. */
  public onDown: ((p: Pedestrian) => void) | null = null;

  /** Up again, wherever they were set down. */
  public mend(p: Pedestrian, at?: { x: number; z: number; yaw: number }): void {
    if (p.lost) return void Object.assign(p, { tended: false, carried: null });
    if (at) Object.assign(p, { x: at.x, z: at.z, yaw: at.yaw, homeX: at.x, homeZ: at.z, knockedDown: 0, fallen: 9, idle: 6 });
    Object.assign(p, { tended: false, carried: null, aboard: false, hp: 100 });
    if (!at) return;
    p.mesh.rotation.set(0, at.yaw, 0);
    p.mesh.position.set(at.x, this.world.floorHeight(at.x, at.z, p.mesh.position.y), at.z);
    this.say(p, LINES.mended(), 4);
  }

  /** Someone who has just come off a bicycle or scooter, with the body they rode it with. */
  public addRider(body: Humanoid, x: number, z: number, yaw: number, robbed: boolean): void {
    const p = this.person('villager', body, x, z, yaw);
    Object.assign(p, { passer: true, knockedDown: robbed ? 1.2 : 5.5, robbed: robbed ? 14 : 0, brave: Math.random() < 0.6, idle: 0 });
    this.others.push(p);
    this.say(p, robbed ? LINES.robbed() : LINES.hurt());
    if (!robbed) this.onDown?.(p);
  }

  public addRunner(look: Look, x: number, z: number, jog: Jog): Pedestrian {
    const p = this.person('villager', look, x, z, 0);
    Object.assign(p, { jog, idle: 0, brave: Math.random() < 0.3 });
    p.yaw = jogOn(jog, x, z, this.world.mapData.roads, 0);
    this.others.push(p);
    return p;
  }

  /** Somebody goes out of the village, out of sight. */
  public leave(p: Pedestrian): void {
    this.discharge(p);
    p.body.dispose();
  }

  /** A grown-up villager within reach who has nothing against the player. */
  public grownUpAt(x: number, z: number, reach = 1.7): Pedestrian | null {
    const near = (p: Pedestrian) => p.role === 'villager' && !p.child && !p.gone && p.mood === 'calm' && p.knockedDown <= 0 && p.fleeing <= 0 && !p.robbed && Math.hypot(p.x - x, p.z - z) < reach;
    for (const p of this.everybody()) if (near(p)) return p;
    return null;
  }

  /** A guest of a feast leaves the scene: same body, same place, but from now on with a will of their own. */
  public enlist(g: Guest): Pedestrian {
    const p = this.person('villager', g.body, g.x, g.z, g.yaw);
    p.mesh.position.y = g.y;
    Object.assign(p, { guest: true, child: g.child, brave: g.brave && !g.child, idle: 0 });
    this.others.push(p);
    return p;
  }

  /** The scene takes them back; the body stays in one piece. */
  public discharge(p: Pedestrian): void {
    const i = this.others.indexOf(p);
    if (i >= 0) this.others.splice(i, 1);
    this.group.remove(p.mesh);
  }

  /** Whoever a shell has killed is gone once nobody looks; a villager with the same face comes out of their house later. */
  private replaceLost(): void {
    for (const p of [...this.others, ...this.peds]) {
      if (!p.lost || p.tended || p.carried) continue;
      if (!p.aboard) p.aboard = Math.hypot(p.x - this.state.x, p.z - this.state.z) > 70;
      // Out of a patrol car: the next one who gets out is a colleague
      else if (p.role === 'officer' && !p.post) {
        if (!p.gone) this.dismiss(p);
      }
      else if (!p.guest && !p.passer && Math.hypot(p.homeX - this.state.x, p.homeZ - this.state.z) > 90) {
        Object.assign(p, { lost: false, aboard: false, knockedDown: 0, fallen: 9, hp: 100, x: p.homeX, z: p.homeZ, mood: p.bed ? 'asleep' : 'calm' });
        p.mesh.rotation.set(0, p.yaw, 0);
      }
    }
  }

  /** Off their feet and through the air, `nx, nz` ahead; `power` 0 … 1 decides how far, how high and whether they turn over. `from`: how far they are tipped already. */
  public fling(p: Pedestrian, nx: number, nz: number, power: number, from = 0): void {
    const vy = 2.4 + power * 5.2, fast = 2.6 + power * 5.4;
    // They look back at what has hit them and fly backwards
    p.yaw = Math.atan2(-nx, -nz);
    p.air = { vx: nx * fast, vy, vz: nz * fast, y: Math.max(p.mesh.position.y, this.world.floorHeight(p.x, p.z)), t: 0, time: (2 * vy) / DROP, from, to: -Math.PI / 2 - (power > 0.45 ? Math.PI * 2 : 0) };
    Object.assign(p, { fallen: 0, px: 0, pz: 0, move: null, wind: 0, hop: 0, stagger: 0 });
  }

  /** The driver of a vehicle, thrown out of it. `robbed`: by the player, whom they run after; otherwise by a shell. */
  public throwOut(body: Humanoid | Look, x: number, z: number, nx: number, nz: number, robbed: boolean, power: number, from = 0): Pedestrian {
    const b = body instanceof Humanoid ? body : new Humanoid(body), y = b.root.position.y;
    this.addRider(b, x, z, 0, robbed);
    const p = this.others[this.others.length - 1];
    if (robbed) p.mesh.position.y = y;
    // Longer on the ground than somebody who only fell off a bicycle
    p.knockedDown = robbed ? 1.9 : 6.5;
    this.fling(p, nx, nz, power, from);
    return p;
  }

  /** The same for an officer out of a patrol car. */
  public throwOfficer(i: number, x: number, y: number, z: number, nx: number, nz: number, power: number, from: number): Pedestrian {
    const p = this.patrol(i, x, z, 0);
    p.mesh.position.y = y;
    p.knockedDown = 2.2;
    this.fling(p, nx, nz, power, from);
    return p;
  }

  private flyOn(p: Pedestrian, a: Flight, dt: number, shown: boolean): void {
    a.t += dt;
    a.vy -= DROP * dt;
    a.y += a.vy * dt;
    const to = this.world.resolveCircleCollision(p.x + a.vx * dt, p.z + a.vz * dt, 0.4, Math.max(0, a.y));
    if (to.hit) a.vx = a.vz = 0;
    [p.x, p.z] = [to.x, to.z];
    const floor = this.world.floorHeight(p.x, p.z, a.y), k = Math.min(1, a.t / a.time);
    if (a.vy < 0 && a.y <= floor) {
      // Down flat on the back, sliding on a little; from now on the feet are where they are, not the waist
      p.air = null;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw), at = this.world.resolveCircleCollision(p.x + s * WAIST, p.z + c * WAIST, 0.3);
      Object.assign(p, { x: at.x, z: at.z, fallen: 0.56, px: a.vx * 0.7, pz: a.vz * 0.7 });
      LYING.setFromEuler(EULER.set(-Math.PI / 2, 0, p.yaw));
      p.mesh.quaternion.copy(LYING);
      p.mesh.position.set(p.x, floor + 0.16, p.z);
      if (shown) p.body.fall(1);
      this.onThud?.(p);
      return;
    }
    tipped(p.body.root, p.x, a.y, p.z, p.yaw, a.from + (a.to - a.from) * k);
    if (shown) p.body.flail(a.t);
  }

  /** Somebody has come down hard. */
  public onThud: ((p: Pedestrian) => void) | null = null;

  /** A fight has broken out next to them: into it, or away from it. `from`: what they run away from; everyone their own way. */
  public alarm(p: Pedestrian, join: boolean, from: { x: number; z: number } = this.state, wide = 0.9): void {
    if (p.mood !== 'calm' || p.knockedDown > 0) return;
    if (join && p.brave) {
      p.cooldown = 0.8 + Math.random();
      anger(p, 16);
      this.say(p, LINES.help());
      return;
    }
    p.fleeing = Math.max(p.fleeing, 6 + Math.random() * 3);
    p.yaw = Math.atan2(p.x - from.x, p.z - from.z) + (Math.random() - 0.5) * wide;
    this.say(p, LINES.panic(), 1.8);
  }

  private person(role: Role, look: Look | Humanoid, x: number, z: number, yaw: number): Pedestrian {
    const h = look instanceof Humanoid ? look : new Humanoid(look);
    h.root.position.set(x, 0, z);
    h.root.rotation.y = yaw;
    this.group.add(h.root);
    return {
      soul: role === 'villager' ? personOf(this.souls++, h.style) : null, manner: manner(), role, mesh: h.root, body: h, x, z, yaw, homeX: x, homeZ: z,
      phase: Math.random() * 6, idle: Math.random() < 0.4 ? Math.random() * 8 : 0, speed: 1.1 + Math.random() * 0.5, turnTimer: 1 + Math.random() * 4,
      fleeing: 0, knockedDown: 0, hp: 100, mood: 'calm', temper: 0, cooldown: 0, stagger: 0, guard: 0, move: null, wind: 0, retreat: 0, side: Math.random() < 0.5 ? -1 : 1,
      brave: role !== 'villager', swing: 9, striking: 'jab', hitBy: 'jab', px: 0, pz: 0, fallen: 9, rising: 0,
      bed: null, post: null, says: '', saying: 0, roamer: false, gone: false, tripped: false, tended: false, carried: null, aboard: false, company: 0, robbed: 0, passer: false, guest: false, child: false,
      chase: null, jog: null, held: 0, trail: [x, z], detour: 0, hop: 0, air: null, lost: false,
    };
  }

  /** Put the sleepers into the park. */
  public addDrunks(list: Bed[]): void {
    for (const bed of list) {
      const p = this.person('drunk', bed.look, bed.x, bed.z, bed.yaw);
      p.bed = bed;
      p.mood = 'asleep';
      this.others.push(p);
    }
  }

  public addOfficers(posts: { x: number; z: number; yaw: number; y?: number }[]): void {
    posts.forEach((post, i) => {
      const p = this.officer(i, post.x, post.z, post.yaw);
      p.post = post;
      if (post.y) p.mesh.position.y = this.world.decks.at(post.x, post.z, post.y + 0.6);
    });
  }

  private officer(i: number, x: number, z: number, yaw: number): Pedestrian {
    const p = this.person('officer', officerLook(i), x, z, yaw);
    this.others.push(p);
    return p;
  }

  private spare: Pedestrian[] = [];

  /** Somebody gets out of a patrol car. */
  public patrol(i: number, x: number, z: number, yaw: number): Pedestrian {
    const same = this.spare.findIndex((q) => q.body.style.build === officerLook(i).build);
    const p = (same >= 0 ? this.spare.splice(same, 1)[0] : null) ?? this.officer(i, x, z, yaw);
    Object.assign(p, { x, z, yaw, gone: false, lost: false, aboard: false, tended: false, carried: null, hp: 100, mood: 'calm', knockedDown: 0, fallen: 9, air: null, stagger: 0, saying: 0, held: 0, detour: 0, hop: 0, idle: 0, px: 0, pz: 0 });
    p.mesh.position.set(x, this.world.floorHeight(x, z), z);
    this.say(p, LINES.stop());
    return p;
  }

  /** Back in the car. */
  public dismiss(p: Pedestrian): void {
    p.gone = true;
    p.mesh.visible = false;
    p.chase = null;
    this.spare.push(p);
  }

  /** Those on their feet, or about to be: whoever the player has put out of action is not one of them. */
  public get officers(): Pedestrian[] {
    return this.others.filter((p) => p.role === 'officer' && !p.gone && !p.lost);
  }

  /** The officer has hold of the player. `car`: where they walk to afterwards. */
  public arrest(by: Pedestrian, car: { x: number; z: number } | null): void {
    const { state } = this;
    this.arms.stop();
    this.climbing = null;
    this.rod = null;
    this.captive = { by, t: 0, yaw: Math.atan2(state.x - by.x, state.z - by.z), car: car && Math.hypot(car.x - state.x, car.z - state.z) < 30 ? { x: car.x, z: car.z } : null, at: [state.x, state.z], told: false };
    this.say(by, LINES.cuffs());
  }

  /** Seconds since the officer took hold, or `null`. */
  public get arrested(): number | null {
    return this.captive?.t ?? null;
  }

  public release(): void {
    if (this.captive) this.captive.by.chase = null;
    this.captive = null;
    this.body.handcuffs(false);
  }

  /** One frame of being arrested: turned round, hands behind the back, handcuffs, and off to the car. */
  private led(dt: number): boolean {
    const { state } = this, c = this.captive!;
    if (Math.hypot(state.x - c.at[0], state.z - c.at[1]) > 0.3) {
      this.release();
      return false;
    }
    c.t += dt;
    let speed = 0;
    if (c.t > ARREST.lead && c.car) {
      const dx = c.car.x - state.x, dz = c.car.z - state.z;
      if (Math.hypot(dx, dz) > 1.9) {
        c.yaw += turnTo(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 3);
        speed = 1.3;
        const to = this.world.resolveCircleCollision(state.x + Math.sin(c.yaw) * speed * dt, state.z + Math.cos(c.yaw) * speed * dt, 0.4, Math.max(0, state.y)), off = this.solid?.(to.x, to.z, 0.4, state.y);
        [state.x, state.z] = off ? [off.x, off.z] : [to.x, to.z];
      }
    }
    c.at = [state.x, state.z];
    state.yaw += turnTo(state.yaw, c.yaw) * Math.min(1, dt * 8);
    state.y = this.world.floorHeight(state.x, state.z, state.y);
    state.vy = 0;
    state.animTime += dt * 6.2;
    this.body.walk(state.animTime, speed, dt);
    this.body.cuffed(Math.min(1, Math.max(0, (c.t - 0.35) / 0.75)));
    this.body.handcuffs(c.t > ARREST.cuffs);
    this.playerMesh.position.set(state.x, state.y, state.z);
    this.playerMesh.rotation.set(0, state.yaw, 0);
    // The officer stands right behind, and beside the shoulder when they walk
    const { by } = this.captive!, lead = c.t > ARREST.lead, side = lead ? -0.3 : 0, back = lead ? 0.5 : 0.56, k = Math.min(1, dt * 9);
    by.x += (state.x - Math.sin(state.yaw) * back + Math.cos(state.yaw) * side - by.x) * k;
    by.z += (state.z - Math.cos(state.yaw) * back - Math.sin(state.yaw) * side - by.z) * k;
    by.yaw += turnTo(by.yaw, state.yaw) * k;
    by.phase += dt * 6.2;
    by.body.walk(by.phase + 0.6, speed, dt);
    by.body.seize(Math.min(1, c.t / 0.35), lead);
    by.mesh.position.set(by.x, this.world.floorHeight(by.x, by.z, by.mesh.position.y), by.z);
    by.mesh.rotation.set(0, by.yaw, 0);
    return true;
  }

  /** Hit by a car: thrown the way it drives. */
  public thrown(nx: number, nz: number, speed: number): void {
    [this.px, this.pz] = [nx * speed, nz * speed];
  }

  /** Everybody on foot who could stand in the street, for the traffic. */
  public *inStreet(player: boolean): Iterable<{ x: number; z: number; y?: number }> {
    if (player) yield this.state;
    for (const p of this.everybody()) if (p.mood !== 'asleep') {
      p.y = p.mesh.position.y;
      yield p;
    }
  }

  /** Height of the bridge somebody is on, 0 on the ground. */
  private aloft(p: Pedestrian): number {
    return this.world.decks.at(p.x, p.z, p.mesh.position.y);
  }

  /**
   * After midnight, if the player wants it: villagers go home and drunks stagger along the streets instead, always some of them near the
   * player. Whoever is close enough to be seen does not appear or vanish.
   */
  public updateNight(dt: number, hour: number): void {
    this.nightCheck -= dt;
    if (this.nightCheck > 0) return;
    this.nightCheck = 0.5;
    const late = settings.nightDrunks && lateHour(hour);
    // A few at a time, or the game would stutter at midnight
    if (late && this.roamers.length < ROAMERS) {
      this.bottle ??= new THREE.Mesh(stick([0, -0.36, 0.05], [0, -0.3, 0.2], 0.035, 0.03, 0x3f6b3a), new THREE.MeshLambertMaterial({ vertexColors: true }));
      for (let k = 0; k < 2; k++) {
        const i = this.roamers.length;
        const p = this.person('drunk', roamer(i), 0, 0, 0);
        Object.assign(p, { roamer: true, gone: true, brave: i % 4 === 1, speed: 0.7 + (i % 5) * 0.12 });
        if (i % 2 === 0) p.body.hold(this.bottle.clone());
        this.roamers.push(p);
        this.others.push(p);
      }
    }
    const away = (p: Pedestrian) => Math.hypot(p.x - this.state.x, p.z - this.state.z);
    for (const p of this.roamers) {
      if (!late) {
        if (p.gone) continue;
        // Switched off: at once. At dawn they stagger off and are gone once nobody looks
        if (!settings.nightDrunks || away(p) > 28) p.gone = true;
        else if (p.mood === 'calm' && p.saying <= 0 && Math.random() < 0.12) this.say(p, LINES.home());
        continue;
      }
      // Something draws them to whoever is still up
      if (p.speed > 0.8) [p.homeX, p.homeZ] = [this.state.x, this.state.z];
      if (!p.gone && away(p) < 80) continue;
      const at = this.streetNear(24, 55);
      if (!at) continue;
      Object.assign(p, { x: at.x, z: at.z, homeX: at.x, homeZ: at.z, gone: false, mood: 'calm', hp: 100, knockedDown: 0, lost: false, aboard: false, air: null, company: 0, yaw: Math.random() * 6.28 });
    }
    for (const p of this.peds) if (!late) p.gone = false;
    else if (!p.gone && p.mood === 'calm' && (away(p) > 32 || !p.mesh.visible)) p.gone = true;
  }

  /** A free spot at the side of a street, between these distances from the player. */
  private streetNear(min: number, max: number): { x: number; z: number } | null {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.28, r = min + 8 + Math.random() * (max - min - 8);
      const road = this.world.index.nearestRoad(this.state.x + Math.sin(a) * r, this.state.z + Math.cos(a) * r, 30, (q) => q.drivable);
      if (!road) continue;
      const at = this.world.resolveCircleCollision(road.x + (Math.random() - 0.5) * 5, road.z + (Math.random() - 0.5) * 5, 0.5);
      const d = Math.hypot(at.x - this.state.x, at.z - this.state.z);
      if (d > min && d < max && !this.world.roomAt(at.x, at.z)) return { x: at.x, z: at.z };
    }
    return null;
  }

  /** Somebody says something to the player and looks at them. */
  public speak(p: Pedestrian, text: string): void {
    this.say(p, text, 3.4);
    p.idle = Math.max(p.idle, 2);
  }

  private say(p: Pedestrian, text: string, seconds = 2.6): void {
    p.says = text;
    p.saying = seconds;
  }

  /** Stop and talk to somebody: they tell the player something, as they are. */
  public talkTo(p: Pedestrian): void {
    this.state.yaw = Math.atan2(p.x - this.state.x, p.z - this.state.z);
    this.manners.talk(p, this.state);
  }

  /** Greeted in passing; `words` say what the village thinks of the player, without them they use their own. */
  public greet(p: Pedestrian, words: string | null): void {
    if (!p.soul) return this.speak(p, words ?? '');
    this.manners.greet(p, words);
  }

  /** Words to show on the screen, nearest people only. */
  public speeches(): Speech[] {
    const out: Speech[] = [];
    if (this.words && this.words.until > this.clock && this.playerMesh.visible) out.push({ x: this.state.x, y: this.state.y + 1.95, z: this.state.z, text: this.words.text });
    for (const p of [...this.others, ...this.peds]) {
      if (p.saying <= 0 || !p.mesh.visible || Math.hypot(p.x - (this.watch ?? this.state).x, p.z - (this.watch ?? this.state).z) > 26) continue;
      const lying = p.mood === 'asleep' || p.knockedDown > 0;
      const head = lying ? 1.5 : 0;
      out.push({ x: p.x - Math.sin(p.yaw) * head, y: lying ? (p.bed?.y ?? 0.2) + 0.55 : 2.1, z: p.z - Math.cos(p.yaw) * head, text: p.says });
    }
    return out;
  }

  /** The sleeper within reach, if any. */
  public sleeper(x: number, z: number): Pedestrian | null {
    return this.others.find((p) => p.mood === 'asleep' && Math.hypot(p.x - Math.sin(p.yaw) * 0.9 - x, p.z - Math.cos(p.yaw) * 0.9 - z) < 2.1) ?? null;
  }

  /** Shake a sleeper awake. They do not take it well. */
  public wake(p: Pedestrian): void {
    if (p.mood !== 'asleep') return;
    p.rising = 1;
    p.cooldown = 1.4;
    anger(p, 26);
    this.say(p, LINES.woken(), 3);
  }

  /** Is someone after the player? */
  public get underAttack(): boolean {
    return [...this.others, ...this.peds].some((p) => p.mood === 'angry' && p.mesh.visible && Math.hypot(p.x - this.state.x, p.z - this.state.z) < 14);
  }

  /** Everybody calms down, for instance when the player has been carried away. */
  public calmDown(): void {
    for (const p of [...this.others, ...this.peds]) if (p.mood === 'angry') { p.mood = 'calm'; p.temper = 0; }
  }

  /** Nobody bears the player a grudge any longer. */
  public forgive(): void {
    this.calmDown();
    for (const p of [...this.others, ...this.peds]) p.manner.grudge = false;
  }

  /** Put something into the player's hand, or take it away again. */
  public hold(thing: THREE.Object3D | null): void {
    this.held?.removeFromParent();
    this.held = thing;
    if (thing) this.body.hold(thing);
  }

  private held: THREE.Object3D | null = null;

  /** The player kicks a ball; only the picture. */
  public kick(): void {
    this.kicking = 0.32;
  }

  /** Throw oneself into a tackle, or celebrate. False while that is not possible. */
  public perform(what: Stunt, yaw = this.state.yaw): boolean {
    const busy = this.stunt && (this.stunt.what === 'tackle' || what === 'tackle');
    if (busy || this.captive || this.staggered > 0.05 || this.down > 0 || this.depth > 0.3 || this.inAir || this.climbing || this.perch || this.chair || this.bed || this.skates || this.state.inVehicle) return false;
    this.stunt = { what, t: 0, yaw };
    if (what !== 'plane') this.state.yaw = yaw;
    return true;
  }

  /** Down on the grass with the legs ahead: now a tackle can win the ball. */
  public get tackling(): boolean {
    return this.stunt?.what === 'tackle' && slideSpeed('tackle', this.stunt.t) > 0;
  }

  /** Lies, kneels or gets up, and cannot play the ball. */
  public get grounded(): boolean {
    return this.stunt !== null && this.stunt.what !== 'plane';
  }

  /** One frame of a slide or a celebration on the spot; false where the player goes on running. */
  private performing(dt: number, moving: boolean): boolean {
    const s = this.stunt;
    if (!s) return false;
    s.t += dt;
    // Jumping for joy ends as soon as one wants to go on
    if (over(s.what, s.t) || (s.what === 'hop' && moving && s.t > 0.5) || this.staggered > 0.05) {
      this.stunt = null;
      return false;
    }
    if (s.what === 'plane') return false;
    const { state } = this, v = slideSpeed(s.what, s.t);
    if (v > 0) {
      const to = this.world.resolveCircleCollision(state.x + Math.sin(s.yaw) * v * dt, state.z + Math.cos(s.yaw) * v * dt, 0.4, Math.max(0, state.y));
      if (this.world.floorHeight(to.x, to.z, state.y) <= state.y + 0.5) [state.x, state.z] = [to.x, to.z];
    }
    Object.assign(state, { y: this.world.floorHeight(state.x, state.z, state.y), vy: 0, yaw: s.yaw });
    if (s.what === 'hop') {
      this.body.walk(state.animTime, 0, dt);
      this.body.dance(s.t * 1.3, true);
    } else if (s.what === 'knees') this.body.kneel(lowness(s.what, s.t));
    else this.body.slideTackle(lowness(s.what, s.t));
    this.playerMesh.position.set(state.x, state.y, state.z);
    this.playerMesh.rotation.set(0, state.yaw, 0);
    return true;
  }

  /** Begin a punch or a kick in the direction the camera looks. It lands a moment later, see `onBlow`. False while the arms are still busy. */
  public strike(what: 'punch' | 'kick', yaw: number): boolean {
    if (this.captive || this.staggered > 0.2 || this.down > 0 || this.depth > 0.6 || this.rod !== null || this.climbing) return false;
    if (!this.arms.strike(what)) return false;
    this.fists = 3;
    this.state.yaw = yaw;
    // Turn to the one it is meant for
    const foe = this.aim = this.foe(2.6);
    if (foe) this.state.yaw = Math.atan2(foe.x - this.state.x, foe.z - this.state.z);
    return true;
  }

  /** Someone in front of the player's fists: a villager, somebody at a feast, or another player. Never a child. */
  private foe(reach: number): Pedestrian | Guest | Rival | null {
    const guests = [...this.guests()].filter((g) => !g.child && Math.abs(g.y - this.state.y) < 0.6);
    return target<Pedestrian | Guest | Rival>(this.state, [...[...this.everybody()].filter((p) => !p.child), ...guests, ...this.rivals], reach);
  }

  public *everybody(): Iterable<Pedestrian> {
    for (const p of this.others) if (p.mesh.visible) yield p;
    for (let i = 0; i < Math.min(this.peds.length, settings.people); i++) if (this.peds[i].mesh.visible) yield this.peds[i];
  }

  /** The fist or the foot is out: whom does it meet? */
  private arrive(): Blow {
    const { arms, state } = this, move = arms.move!, spec = MOVES[move];
    const met = this.foe(spec.reach);
    // Somebody at a feast steps out of the scene in this moment
    const p = met && 'body' in met && !('role' in met) ? this.onStir?.(met) ?? null : met;
    if (!p) {
      arms.missed();
      return { move, who: null, rival: null, result: 'miss', unprovoked: false, damage: 0 };
    }
    const yaw = state.yaw = Math.atan2(p.x - state.x, p.z - state.z), { damage } = arms;
    if (!('role' in p)) return { move, who: null, rival: p, result: 'hit', unprovoked: false, damage };
    const unprovoked = p.mood !== 'angry';
    if (p.mood === 'asleep') this.wake(p);
    // From behind nobody can raise their arms
    if (Math.abs(turnTo(p.yaw, yaw + Math.PI)) > 1.5) p.guard = 0;
    const result = takeHit(p, damage, move);
    p.idle = 0;
    p.manner.grudge = true;
    p.hitBy = move;
    const push = spec.push * (result === 'down' ? 1.3 : result === 'blocked' ? 0.4 : 1);
    [p.px, p.pz] = [Math.sin(yaw) * push, Math.cos(yaw) * push];
    if (result === 'down') {
      // They fall away from the fist
      p.yaw = this.roomToFall(p.x, p.z, yaw + Math.PI);
      this.say(p, p.role === 'drunk' ? LINES.beaten() : LINES.hurt());
      if (p.role === 'officer') p.lost = true;
      this.onDown?.(p);
    } else if (p.role === 'officer') {
      // On an arrest they do not box, they come again
      if (!p.chase) anger(p, 40);
      this.say(p, LINES.officer());
    } else if (p.brave) {
      anger(p, 18);
      this.say(p, p.role === 'drunk' ? LINES.fight() : LINES.brave());
    } else {
      p.fleeing = 7;
      p.yaw = yaw;
      this.say(p, p.guest ? LINES.panic() : LINES.hurt());
    }
    return { move, who: p, rival: null, result, unprovoked, damage };
  }

  /** The player is hit. Whoever stands with the fists up and looks at it takes less; the share that got through is returned. */
  public takeBlow(from: { x: number; z: number }, move: Move): number {
    const { state } = this, yaw = Math.atan2(state.x - from.x, state.z - from.z);
    const facing = Math.abs(turnTo(state.yaw, yaw + Math.PI)) < 1.1;
    const blocked = move !== 'kick' && facing && this.still > 0.25 && this.fists > 0 && !this.arms.busy && this.staggered <= 0;
    const push = MOVES[move].push * (blocked ? 0.4 : 1);
    [this.px, this.pz] = [Math.sin(yaw) * push, Math.cos(yaw) * push];
    this.fists = 3;
    this.hitBy = move;
    if (blocked) return BLOCKED;
    this.staggered = this.reeling = reel(move);
    this.arms.stop();
    return 1;
  }

  /** One falls on one's back: turned as little as needed for the head not to end up inside a wall. */
  private roomToFall(x: number, z: number, yaw: number): number {
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7]) {
      const s = Math.sin(yaw + turn), c = Math.cos(yaw + turn);
      if ([0.8, 1.4, 2].every((d) => !this.world.resolveCircleCollision(x - s * d, z - c * d, 0.25).hit)) return yaw + turn;
    }
    return yaw;
  }

  /** The player goes down and stays there until `getUp`. */
  public knockOut(): void {
    this.state.yaw = this.roomToFall(this.state.x, this.state.z, this.state.yaw);
    this.down = 0.001;
    this.arms.stop();
  }

  public getUp(): void {
    // The last blow must not go on hurting after waking up
    this.down = this.staggered = 0;
    this.px = this.pz = 0;
  }

  public get lying(): boolean {
    return this.down > 0 || this.bed !== null;
  }

  /** 0 … 100, shown while it is not full. */
  public get breath(): number {
    return this.arms.breath;
  }

  /** Seat the player on a motorbike or bicycle, or behind the wheel by `drive`; without either they are hidden inside a closed vehicle. */
  public updatePlayerRiding(bike: Seat | null, drive: ((body: Humanoid) => void) | null = null): void {
    this.playerMesh.visible = bike !== null || drive !== null;
    if (bike) this.body.mount(bike);
    else drive?.(this.body);
  }

  public hand(side: 'L' | 'R', out: THREE.Vector3): THREE.Vector3 {
    return this.body.hand(side, out);
  }

  public hideHead(on: boolean): void {
    this.body.hideHead(on);
  }

  /** Where the player's eyes are; steadier than the head, which bobs with every step. */
  public eyes(out: THREE.Vector3): THREE.Vector3 {
    const { x, z } = this.state, size = this.playerMesh.scale.y;
    this.body.eyes(out);
    if (this.state.inVehicle || this.perch) return out;
    if (this.swimming) return out.setY(Math.max(out.y, WATER_LEVEL + 0.2));
    return out.lerp(EYES.set(x, this.playerMesh.position.y + (this.guise?.ape ? 1.22 : 1.66) * size, z), 0.65);
  }

  private climbing: { wall: Climb; k: number; from: { x: number; y: number; z: number }; at: [number, number] } | null = null;
  private facingWall = false;
  private lookAgain = 0;

  /** Where the picture is taken from if not from the player: the drone. */
  public watch: { x: number; z: number } | null = null;

  /** Somebody within `r` of a place who has nothing better to do says something. False if there is nobody. */
  public call(x: number, z: number, r: number, text: string, seconds: number): boolean {
    for (const p of this.everybody()) {
      if (p.mood !== 'calm' || p.saying > 0 || p.knockedDown > 0 || p.child || Math.hypot(p.x - x, p.z - z) > r) continue;
      this.say(p, text, seconds);
      return true;
    }
    return false;
  }

  /** On wheels something else moves the player: a skateboard, roller skates. True if it has. `turn` is positive to the left. */
  public glide: ((dt: number, turn: number, push: number, fast: boolean, crouch: boolean) => boolean) | null = null;

  public updatePlayerOnFoot(
    dt: number,
    moveX: number,
    moveZ: number,
    sprint: boolean,
    jump: boolean,
    cameraYaw: number
  ): void {
    if (this.state.inVehicle) {
      this.climbing = this.stunt = null;
      return;
    }
    this.playerMesh.visible = true;

    const { state } = this;
    this.body.outside = !this.costume && this.world.roomAt(state.x, state.z) === null;
    if (this.held) this.held.visible = !this.carrying && !this.act;
    this.body.handsFull = this.fists > 0 || this.arms.busy || Boolean(this.held ?? this.rod ?? this.carrying ?? this.skates ?? this.act ?? this.glide) || this.faceCamera || this.inAir || this.depth > 0.3 || this.dribbling;
    this.body.setDetail(true);
    if (this.down > 0 || this.captive || this.perch || this.bed || this.chair) this.stunt = null;
    if (this.down > 0) return this.lie(dt);
    if (this.captive && this.led(dt)) return;
    if (this.perch) {
      const { position: at, quaternion: turn } = this.playerMesh;
      this.perch.updateWorldMatrix(true, false);
      this.perch.matrixWorld.decompose(at, turn, SCALE);
      const ahead = EYES.set(0, 0, 1).applyQuaternion(turn);
      Object.assign(state, { x: at.x, y: at.y, z: at.z, vy: 0, yaw: Math.atan2(ahead.x, ahead.z) });
      if (this.perched) this.perched(this.body, this.clock);
      else this.body.sit(this.clock, 0.47);
      return;
    }
    if (this.bed) {
      const b = this.bed;
      Object.assign(state, { x: b.x, y: Math.max(0, b.y - 0.6), z: b.z, vy: 0 });
      this.body.sleep(this.clock);
      // The feet are the origin of the body; the middle of the sleeper lies over the place
      this.playerMesh.position.set(b.x, b.y, b.z);
      this.playerMesh.rotation.set(-Math.PI / 2, b.yaw, 0, 'YXZ');
      return;
    }
    if (this.playerMesh.rotation.order !== 'XYZ') this.playerMesh.rotation.set(0, state.yaw, 0, 'XYZ');
    if (this.chair) {
      const c = this.chair;
      Object.assign(state, { x: c.x, y: c.y, z: c.z, vy: 0 });
      if (!this.faceCamera) state.yaw = c.yaw;
      this.body.sit(this.clock, 0.47);
      this.body.drink(c.sip);
      this.playerMesh.position.set(c.x, c.y, c.z);
      this.playerMesh.rotation.set(0, c.yaw, this.drunk * Math.sin(this.clock * 1.7) * 0.06);
      return;
    }
    if (this.scene) {
      this.climbing = this.stunt = this.act = null;
      this.arms.stop();
      if (this.scene(dt, this.body)) {
        this.playerMesh.position.set(state.x, state.y, state.z);
        this.playerMesh.rotation.set(0, state.yaw, 0);
        return;
      }
      this.scene = null;
    }
    if (this.glide && this.staggered <= 0 && this.glide(dt, moveX, moveZ, sprint, jump)) {
      this.arms.update(dt);
      this.fists = this.still = this.depth = 0;
      this.climbing = this.stunt = this.act = null;
      this.inAir = false;
      return;
    }
    if (this.performing(dt, Math.hypot(moveX, moveZ) > 0.05)) return;
    // The step into the blow, so that the fist gets there
    const { move, left } = this.arms;
    if (move && left > 0 && this.aim && this.depth < 0.3) {
      const dx = this.aim.x - state.x, dz = this.aim.z - state.z, d = Math.hypot(dx, dz), v = d < 2.7 ? stepIn(move, d, left) : 0;
      const to = this.world.resolveCircleCollision(state.x + ((dx * v) / (d || 1)) * dt, state.z + ((dz * v) / (d || 1)) * dt, 0.4, Math.max(0, state.y));
      if (this.world.floorHeight(to.x, to.z, state.y) <= state.y + 0.5) [state.x, state.z] = [to.x, to.z];
      if (d > 0.3) state.yaw += turnTo(state.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 14);
    }
    // Whoever has just been hit, or is hitting, does not run
    const hold = this.arms.busy ? 0.35 : this.staggered > 0.05 ? 0.3 : 1;
    [moveX, moveZ] = [moveX * hold, moveZ * hold];
    const len = Math.hypot(moveX, moveZ);
    this.still = len > 0.05 ? 0 : this.still + dt;
    this.slide(dt);
    if (this.climbing) {
      if (this.goOnClimbing(dt)) return;
    } else if (jump && this.rod === null && this.depth < 0.3) {
      // Also out of a jump: whoever runs at a wall catches hold of it
      const yaw = this.faceCamera ? cameraYaw : len > 0.05 ? cameraYaw + Math.atan2(moveX, moveZ) : state.yaw;
      const wall = wallAhead(this.world, state.x, state.z, yaw);
      if (wall && state.y < wall.top) {
        this.climbing = { wall, k: 0, from: { x: state.x, y: state.y, z: state.z }, at: [state.x, state.z] };
        this.goOnClimbing(dt);
        return;
      }
    }
    const swimming = this.swimming;
    // A touch stick pushed half way means a stroll
    const speed = this.carrying === 'cutter' ? (sprint ? 3.6 : 2.2) * Math.min(1, len) : (swimming ? (sprint ? 2.9 : 1.7) : this.depth > 0.3 ? (sprint ? 4 : 2.6) : sprint ? (this.dribbling ? 8.6 : 10.5) : 5.6) * Math.min(1, len);

    const onIce = this.skates !== null && state.y < 0.6 && this.world.icy(state.x, state.z);
    if (!onIce) this.drift = { x: 0, z: 0 };
    if (onIce) this.skate(dt, len > 0.05 ? cameraYaw + Math.atan2(moveX, moveZ) : null, (sprint ? SKATE.fast : SKATE.easy) * Math.min(1, len) * (this.dribbling ? 0.88 : 1));
    else if (len > 0.05) {
      // Camera-relative world movement
      const inputAngle = Math.atan2(moveX, moveZ);
      const targetYaw = cameraYaw + inputAngle + this.drunk * (Math.sin(this.clock * 1.3) * 0.55 + Math.sin(this.clock * 0.47 + 1) * 0.4);
      state.yaw += turnTo(state.yaw, targetYaw) * Math.min(1, dt * (swimming ? 4 : 12));

      const nx = state.x + Math.sin(targetYaw) * speed * dt;
      const nz = state.z + Math.cos(targetYaw) * speed * dt;
      const col = this.world.resolveCircleCollision(nx, nz, 0.4, Math.max(0, state.y), this.depth > 0 ? 'in' : 'enter');
      // Too high to step onto: the side of a stage or of a ramp
      if (this.depth > 0 || this.world.floorHeight(col.x, col.z, state.y) <= state.y + 0.5) {
        state.x = col.x;
        state.z = col.z;
      }

      // Stride length grows with speed so the feet do not skate.
      state.animTime += dt * (swimming ? (sprint ? 6.4 : 4) : sprint ? 13 : 4.5 + 5.5 * Math.min(1, len));
      this.body.walk(state.animTime, speed, dt);
    } else {
      this.body.walk(state.animTime, 0, dt);
    }

    if (this.faceCamera) state.yaw = cameraYaw;

    // Cars are solid
    const off = (this.solid?.(state.x, state.z, 0.36, state.y) ?? this.barred?.(state.x, state.z, 0.36, state.y));
    if (off) {
      const to = this.world.resolveCircleCollision(off.x, off.z, 0.36, Math.max(0, state.y), this.depth > 0 ? 'in' : 'enter');
      [state.x, state.z] = [to.x, to.z];
    }

    // Whoever is in the water stays in it below a bridge; whoever walks on the bridge stays dry
    const before = this.depth;
    this.depth = state.y < 1 && (before > 0 || !this.world.onDeck(state.x, state.z, state.y)) ? this.world.lakes.depth(state.x, state.z) : 0;
    if (before < 0.5 && this.depth >= 0.5) this.onWater?.('in', state.x, state.z);

    // Jump & gravity
    const groundY = this.depth > 0 ? -Math.min(this.depth, SWIM_DEPTH) : this.world.floorHeight(state.x, state.z, state.y);
    if (!jump) this.jumped = false;
    else if (!this.jumped && state.y <= groundY + 0.06 && this.depth < 0.6) {
      state.vy = TAKE_OFF;
      this.inAir = this.jumped = true;
    }
    const was = state.y;
    state.vy -= 21 * dt;
    // Water carries
    if (this.depth > 0) state.vy = Math.max(state.vy, -1.6);
    state.y += state.vy * dt;
    if (state.y <= groundY) {
      // Kerbs and the bank are taken in one soft step
      state.y = Math.min(groundY, Math.max(was, groundY - 0.6) + dt * (1.5 + speed * 0.4));
      if (this.inAir) [this.inAir, this.landed] = [false, Math.min(1, -state.vy / TAKE_OFF)];
      state.vy = 0;
    }
    this.landed = Math.max(0, this.landed - dt * 4.5);

    if (this.arms.update(dt) && !this.swimming) this.onBlow?.(this.arrive());
    this.staggered = Math.max(0, this.staggered - dt);
    this.kicking = Math.max(0, this.kicking - dt);
    this.fists = Math.max(0, this.fists - dt);
    if (this.swimming) return this.float(dt, len > 0.05);
    this.flat = 0;
    // Down a step or a kerb nobody jumps
    if (state.y > groundY + (this.inAir ? 0.02 : 0.35)) this.body.airborne(THREE.MathUtils.clamp(state.vy / TAKE_OFF, -1, 1));
    else if (this.landed > 0) this.body.crouch(Math.sin(Math.min(1, this.landed) * Math.PI * 0.75) * (len > 0.05 ? 0.45 : 1));
    if (this.stunt) this.body.plane(this.clock);
    else if (this.rod?.present) this.body.present();
    else if (this.rod) this.body.angle(this.rod);
    else if (this.arms.move) this.body.blow(this.arms.t / this.arms.time, this.arms.move);
    else if (this.staggered > 0) this.body.hurt(this.staggered / this.reeling, this.hitBy);
    else if (this.kicking > 0) this.body.kick(1 - this.kicking / 0.32);
    else if (this.carrying) this.body.carry(this.carrying, this.sweep);
    else if (this.act && (len < 0.05 || this.act.walking) && !this.inAir) this.act.pose(this.body, this.clock);
    else if (this.fists > 0 && len < 0.05) this.body.guard(this.clock);
    else if (this.lit !== null) this.body.shine(this.lit);
    else this.boast();
    if (this.act && ((this.act.left -= dt) <= 0 || (len > 0.05 && !this.act.walking))) this.act = null;

    this.playerMesh.position.set(state.x, state.y + (this.skates ? BLADE : 0), state.z);
    this.playerMesh.rotation.set(0, state.yaw, this.drunk * Math.sin(this.clock * 1.7) * 0.12);
  }

  /** One frame on skates: the speed follows the legs slowly, and the body looks where it glides. */
  private skate(dt: number, yaw: number | null, speed: number): void {
    const { state } = this, to = yaw === null ? { x: 0, z: 0 } : { x: Math.sin(yaw) * speed, z: Math.cos(yaw) * speed };
    this.drift = glide(this.drift, to, dt);
    const { x, z } = this.drift, v = Math.hypot(x, z), at = this.world.resolveCircleCollision(state.x + x * dt, state.z + z * dt, 0.4, 0, 'enter');
    if (at.hit) {
      const into = x * at.nx + z * at.nz;
      if (into < 0) this.drift = { x: x - into * at.nx, z: z - into * at.nz };
    }
    [state.x, state.z] = [at.x, at.z];
    if (yaw !== null || v > 0.8) state.yaw += turnTo(state.yaw, yaw !== null && v < 1.5 ? yaw : Math.atan2(x, z)) * Math.min(1, dt * 7);
    state.animTime += dt * (3.2 + speed * 0.22);
    this.body.skate(state.animTime, yaw === null ? 0 : 1, dt, this.skates!.armed);
  }

  /** Holds the player inside some border: `to` gives the place on it for whoever is outside, and there the speed is gone. */
  public keepWithin(to: (x: number, z: number) => { x: number; z: number } | null): void {
    const p = to(this.state.x, this.state.z);
    if (!p) return;
    if (Math.abs(p.x - this.state.x) > 0.001) this.drift.x = 0;
    if (Math.abs(p.z - this.state.z) > 0.001) this.drift.z = 0;
    Object.assign(this.state, { x: p.x, z: p.z });
  }

  /** Holds a torch, so many radians below the horizon. */
  public lit: number | null = null;
  private boasted = 0;

  /** Whoever has such arms cannot stand about for long without showing them. */
  private boast(): void {
    if (this.body.style.tank && this.still > 4 && this.clock > this.boasted) this.flex();
    else if (this.old && this.still > 3.5 && this.clock > this.boasted) this.groan();
  }

  /** The player is an old lady. */
  private get old(): boolean {
    return !this.guise && hero().id === 'granny';
  }

  private words: { text: string; until: number } | null = null;

  /** Bent, a hand on the small of the back, then slowly upright again, and what one says to that. */
  public groan(): boolean {
    if (!this.old || this.act || this.inAir || this.depth > 0.3 || this.state.inVehicle) return false;
    let t = 0, last = this.clock;
    const lasts = LASTS.back;
    this.boasted = this.clock + lasts + 9 + Math.random() * 9;
    this.words = { text: LINES.back(), until: this.clock + 3.6 };
    this.act = { left: lasts, pose: (body, time) => { t += time - last; last = time; body.gesture(gesture('back', t), Math.min(1, t / 0.5, (lasts - t) / 0.5)); } };
    return true;
  }

  /** Dance on the spot until the music ends or the player walks off. Another one each time; `null` where nobody can dance. */
  public dance(): number | null {
    if (this.inAir || this.depth > 0.3 || this.state.inVehicle || this.down > 0 || this.chair || this.arrested !== null || this.guise?.ape) return null;
    // With a korbáč or a beer in the hand it goes even better
    if (this.rod ?? this.carrying ?? this.skates ?? this.glide) return null;
    const n = (this.danced = nextDance(this.danced)), from = this.clock;
    this.boasted = this.clock + DANCING + 6;
    this.act = { left: DANCING, dance: true, pose: (body, time) => body.take(danceAt(n, time - from, DANCING - (time - from))) };
    // The street has an opinion: some clap, somebody says something
    const { x, z } = this.state, near = [...this.everybody()].filter((p) => p.role === 'villager' && p.mood === 'calm' && p.saying <= 0 && p.knockedDown <= 0 && Math.hypot(p.x - x, p.z - z) < 9);
    near.slice(0, 1).forEach((p) => this.say(p, LINES.dance(), 3));
    near.slice(0, 5).forEach((p, i) => {
      if (p.child || p.guest) return;
      p.idle = Math.max(p.idle, 4);
      p.yaw = Math.atan2(x - p.x, z - p.z);
      this.manners.do(p, i % 2 ? 'laugh' : 'wave');
    });
    return n;
  }

  private danced = -1;
  /** Is the player dancing in the street? */
  public get dancing(): boolean {
    return this.act?.dance === true;
  }

  /** Both biceps. False for whoever has none, or is busy. */
  public flex(): boolean {
    if (!this.body.style.tank || this.act || this.inAir || this.depth > 0.3 || this.state.inVehicle) return false;
    let t = 0, last = this.clock;
    this.boasted = this.clock + FLEX + 7 + Math.random() * 6;
    this.act = { left: FLEX, pose: (body, time) => { t += time - last; last = time; body.flex(t); } };
    // Somebody always has an opinion about it
    const { x, z } = this.state, near = [...this.everybody()].filter((p) => p.mood === 'calm' && p.saying <= 0 && Math.hypot(p.x - x, p.z - z) < 9)[0];
    if (near) this.say(near, near.child ? LINES.muscleKid() : LINES.muscles(), 3);
    return true;
  }

  /** Skates, a stick or something else the player wears; it goes with the body, so it has to be put on again after a change of clothes. */
  public get figure(): Humanoid {
    return this.body;
  }

  /** Pushed back by a blow, and slowed down by the ground. */
  private slide(dt: number): void {
    if (Math.hypot(this.px, this.pz) < 0.1) return;
    const { state } = this, to = this.world.resolveCircleCollision(state.x + this.px * dt, state.z + this.pz * dt, 0.4, Math.max(0, state.y));
    if (this.world.floorHeight(to.x, to.z, state.y) <= state.y + 0.5) [state.x, state.z] = [to.x, to.z];
    const k = Math.exp(-dt * 7);
    this.px *= k;
    this.pz *= k;
  }

  /** Knocked out: backwards to the ground. */
  private lie(dt: number): void {
    this.down += dt;
    this.slide(dt);
    const { state } = this, k = fallen(this.down);
    state.y = this.world.floorHeight(state.x, state.z, state.y);
    this.body.fall(k);
    this.playerMesh.position.set(state.x, state.y + 0.16 * k, state.z);
    this.playerMesh.quaternion.slerpQuaternions(UPRIGHT.setFromEuler(EULER.set(0, state.yaw, 0)), LYING.setFromEuler(EULER.set(-Math.PI / 2, 0, state.yaw)), k);
  }

  /** The wall in front of the player, for the hint on the screen. Asked for a few times a second only. */
  public wallToClimb(dt: number): boolean {
    this.lookAgain -= dt;
    if (this.lookAgain <= 0) {
      this.lookAgain = 0.15;
      const { x, y, z, yaw } = this.state;
      this.facingWall = !this.climbing && this.depth < 0.3 && y < this.world.floorHeight(x, z, y) + 0.2 && wallAhead(this.world, x, z, yaw) !== null;
    }
    return this.facingWall;
  }

  public get isClimbing(): boolean {
    return this.climbing !== null;
  }

  /** One frame of the way over a wall. False when it has ended or something else has moved the player. */
  private goOnClimbing(dt: number): boolean {
    const { state } = this, c = this.climbing!;
    if (Math.hypot(state.x - c.at[0], state.z - c.at[1]) > 0.05) {
      this.climbing = null;
      return false;
    }
    c.k = Math.min(1, c.k + dt / c.wall.time);
    const p = climbAt(c.wall, c.from, c.k);
    [state.x, state.y, state.z, state.vy] = [p.x, p.y, p.z, 0];
    c.at = [p.x, p.z];
    state.yaw += turnTo(state.yaw, c.wall.yaw) * Math.min(1, dt * 14);
    this.body.walk(state.animTime, 0, dt);
    this.body.climb(c.k, c.wall.top <= VAULT_TOP);
    this.playerMesh.position.set(state.x, state.y, state.z);
    this.playerMesh.rotation.set(0, state.yaw, 0);
    this.kicking = this.staggered = 0;
    this.arms.stop();
    if (c.k >= 1) this.climbing = null;
    return true;
  }

  public get swimming(): boolean {
    return this.depth >= SWIM_DEPTH;
  }

  /** Head above the water whether upright or stretched out. */
  private float(dt: number, moving: boolean): void {
    const { state } = this;
    if (!moving) state.animTime += dt * 1.8;
    const stroke = Math.floor(state.animTime / Math.PI);
    if (moving && stroke !== Math.floor((state.animTime - dt * 4) / Math.PI)) this.onWater?.('stroke', state.x + Math.sin(state.yaw) * 0.7, state.z + Math.cos(state.yaw) * 0.7);
    this.flat += ((moving ? 1 : 0) - this.flat) * Math.min(1, dt * 3.2);
    this.body.swim(state.animTime, this.flat);
    const tip = this.flat * 1.36, size = this.playerMesh.scale.y;
    const back = Math.sin(tip) * 1.1 * size;
    const y = WATER_LEVEL + 0.02 - Math.cos(tip) * 1.44 * size + Math.sin(state.animTime * 1.3) * 0.025, now = this.playerMesh.position.y;
    this.playerMesh.position.set(state.x - Math.sin(state.yaw) * back, now + (y - now) * Math.min(1, dt * 7), state.z - Math.cos(state.yaw) * back);
    this.playerMesh.quaternion.setFromEuler(EULER.set(tip, state.yaw, 0, 'YXZ'));
    EULER.order = 'XYZ';
  }

  public updatePedestrians(
    step: number,
    playerCar: { x: number; z: number; speed: number } | null,
    onPedestrianHit: (p: Pedestrian) => void,
    onPlayerHurt: (damage: number, by: Pedestrian, move: Move) => void
  ): void {
    this.tick++;
    this.clock += step;
    const reach = Math.min(170, settings.view * 0.3);
    const onFoot = !this.state.inVehicle;
    // Two at a time; the others wait around them for their turn
    this.turns = [...this.everybody()].filter((p) => p.mood === 'angry' && p.knockedDown <= 0).sort((a, b) => Math.hypot(a.x - this.state.x, a.z - this.state.z) - Math.hypot(b.x - this.state.x, b.z - this.state.z)).slice(0, 2);
    if (this.turns.length && Math.hypot(this.turns[0].x - this.state.x, this.turns[0].z - this.state.z) < 4) this.fists = Math.max(this.fists, 0.5);
    const left = this.others.findIndex((p) => p.passer && Math.hypot(p.x - this.state.x, p.z - this.state.z) > 130);
    if (left >= 0) {
      const [p] = this.others.splice(left, 1);
      this.group.remove(p.mesh);
      p.body.dispose();
    }
    const moved = Math.hypot(this.state.x - this.gait.x, this.state.z - this.gait.z);
    this.gait = { x: this.state.x, z: this.state.z, speed: step > 0 && moved < 2 ? moved / step : 0 };
    if (this.tick % 30 === 0) this.replaceLost();
    this.manners.update(step, [...this.everybody()]);
    this.others.forEach((p, i) => this.updatePerson(p, i, true, reach, step, playerCar, onFoot, onPedestrianHit, onPlayerHurt));
    this.peds.forEach((p, i) => this.updatePerson(p, i, i < settings.people, reach, step, playerCar, onFoot, onPedestrianHit, onPlayerHurt));
  }

  private turns: Pedestrian[] = [];

  /** Pushed back by a blow. */
  private shove(p: Pedestrian, dt: number): void {
    if (Math.hypot(p.px, p.pz) < 0.1) return;
    const to = this.world.resolveCircleCollision(p.x + p.px * dt, p.z + p.pz * dt, 0.45, this.aloft(p)), k = Math.exp(-dt * 6);
    [p.x, p.z, p.px, p.pz] = [to.x, to.z, p.px * k, p.pz * k];
  }

  private updatePerson(
    p: Pedestrian, i: number, present: boolean, reach: number, step: number, playerCar: { x: number; z: number; speed: number } | null, onFoot: boolean,
    onPedestrianHit: (p: Pedestrian) => void, onPlayerHurt: (damage: number, by: Pedestrian, move: Move) => void
  ): void {
    const away = Math.hypot(p.x - this.state.x, p.z - this.state.z);
    const seen = this.watch ? Math.hypot(p.x - this.watch.x, p.z - this.watch.z) : away, shown = present && !p.gone && !p.aboard && seen < reach;
    if (p.mesh.visible !== shown) p.mesh.visible = shown;
    // Out of sight they only take a step now and then
    if (!present || p.gone || p.aboard || (!shown && (this.tick + i) % 6)) return;
    if (!p.guest) p.body.outside = p.role !== 'officer' && !p.bed;
    p.body.handsFull = p.mood !== 'calm' || p.fleeing > 0 || p.jog !== null || p.child;
    if (shown) p.body.setDetail(seen < 13);
    const dt = shown ? step : step * 6;
    if (p.saying > 0) p.saying -= dt;
    p.body.talking = p.saying > 0;
    p.stagger = Math.max(0, p.stagger - dt);

    if (p.mood === 'asleep' && p.bed) {
      const b = p.bed;
      Object.assign(p, { x: b.x, z: b.z, yaw: b.yaw });
      p.mesh.rotation.set(-Math.PI / 2, 0, b.yaw);
      p.mesh.position.set(b.x, b.y, b.z);
      if (shown) p.body.sleep(this.clock + i * 2);
      if (p.saying <= 0 && away < 14 && Math.floor(this.clock * 0.5 + i * 1.7) % 3 === 0) this.say(p, LINES.snore(), 1.6);
      if (playerCar && away < 2 && Math.abs(playerCar.speed) > 4.5) {
        this.wake(p);
        onPedestrianHit(p);
      }
      return;
    }
    if (this.captive?.by === p) return;
    if (p.knockedDown > 0) {
      if (p.fallen === 9) p.fallen = 0;
      if (p.carried) {
        const { x, y, z, yaw } = p.carried;
        Object.assign(p, { x, z, yaw });
        p.mesh.quaternion.setFromEuler(EULER.set(-Math.PI / 2, 0, yaw));
        p.mesh.position.set(x + Math.sin(yaw) * 0.88, y, z + Math.cos(yaw) * 0.88);
        if (shown) p.body.stretched();
        return;
      }
      if (p.air) return this.flyOn(p, p.air, dt, shown);
      p.knockedDown = Math.max(p.tended || p.lost ? 1 : -1, p.knockedDown - dt);
      p.fallen += dt;
      this.shove(p, dt);
      // Down with a thud, up again slowly
      const k = Math.min(fallen(p.fallen), Math.max(0, Math.min(1, p.knockedDown / 0.9)));
      p.mesh.quaternion.slerpQuaternions(UPRIGHT.setFromEuler(EULER.set(0, p.yaw, 0)), LYING.setFromEuler(EULER.set(-Math.PI / 2, 0, p.yaw)), k);
      p.mesh.position.set(p.x, 0.16 * k + this.world.floorHeight(p.x, p.z, p.mesh.position.y), p.z);
      if (shown) p.body.fall(k);
      if (p.knockedDown <= 0) {
        p.fallen = 9;
        p.mesh.rotation.set(0, p.yaw, 0);
        if (p.tripped) {
          p.tripped = false;
          p.idle = 3;
          p.yaw = Math.atan2(this.state.x - p.x, this.state.z - p.z);
          this.say(p, LINES.dusted(), 3.2);
          if (p.soul) this.manners.do(p, CHARACTERS[p.soul.kind].cross);
          if (p.brave && away < 9 && Math.random() < 0.35) anger(p, 9);
        } else if (p.role === 'villager' && !p.robbed) p.fleeing = p.guest ? 7 : 4;
      }
      return;
    }
    if (p.rising > 0) {
      // Up from the bench, swaying
      p.rising -= dt;
      const k = Math.max(0, p.rising);
      LYING.setFromEuler(EULER.set(-Math.PI / 2, 0, p.yaw));
      UPRIGHT.setFromEuler(EULER.set(0, p.yaw, 0));
      p.mesh.quaternion.slerpQuaternions(UPRIGHT, LYING, k);
      p.mesh.position.set(p.x, (p.bed?.y ?? 0.2) * k, p.z);
      if (p.rising <= 0) {
        const free = this.world.resolveCircleCollision(p.x, p.z, 0.5, this.aloft(p));
        [p.x, p.z] = [free.x, free.z];
      }
      return;
    }

    // Cars are solid for them as well, and hurt when they are fast
    const car = shown ? this.solid?.(p.x, p.z, 0.42, p.mesh.position.y) ?? null : null;
    if (car) {
      [p.x, p.z] = [car.x, car.z];
      if (!car.v.isPlayer && Math.abs(car.v.speed) > 6 && (Math.sin(car.v.yaw) * car.nx + Math.cos(car.v.yaw) * car.nz) * car.v.speed > 5) return this.runOver(p, car);
    }

    // Somebody running does not stop for them
    if (onFoot && away < 0.8 && this.gait.speed > TOPPLE && this.gait.speed < 16 && this.down <= 0 && this.state.y < 1 && !p.child && p.role !== 'officer' && !p.bed && p.hop <= 0 && Math.cos(turnTo(this.state.yaw, Math.atan2(p.x - this.state.x, p.z - this.state.z))) > 0.2)
      return this.topple(p, this.state.yaw);

    // Check car danger / collision
    if (playerCar) {
      const dx = p.x - playerCar.x;
      const dz = p.z - playerCar.z;
      const dist = Math.hypot(dx, dz);
      // Whoever runs after the thief from behind does not get run over by them
      const behind = p.robbed > 0 && dx * Math.sin(this.state.yaw) + dz * Math.cos(this.state.yaw) < 0.8;
      if (car?.v.isPlayer && Math.abs(playerCar.speed) > 4.5 && !behind && !p.child) {
        onPedestrianHit(p);
        return this.runOver(p, car);
      } else if (dist < 11 && Math.abs(playerCar.speed) > 8 && p.role === 'villager' && !p.robbed) {
        p.fleeing = 3.0;
        p.yaw = Math.atan2(dx, dz);
        if (p.manner.cool <= 0) [p.manner.fright, p.manner.cool] = [true, 20];
      }
    }

    let spd = 0, aside = 0, manners: { yaw: number | null; speed: number } | null;
    const drunk = p.role === 'drunk';
    // An ape in the village street
    if (this.guise?.ape && away < 9 && p.saying <= 0 && p.knockedDown <= 0 && p.mood !== 'asleep' && Math.random() < dt * 0.22) this.say(p, p.child ? LINES.apeKid() : LINES.ape(), 3);
    this.shove(p, dt);
    p.hop = Math.max(0, p.hop - dt);
    if (p.chase && p.mood !== 'angry') {
      // After the player, or back to the car: straight there, round corners, over fences
      const g = p.chase;
      p.detour = Math.max(0, p.detour - dt);
      p.yaw += turnTo(p.yaw, Math.atan2(g.x - p.x, g.z - p.z) + (p.detour > 0 ? p.side * 1.35 : 0)) * Math.min(1, dt * 10);
      spd = p.stagger > 0 || Math.hypot(g.x - p.x, g.z - p.z) < g.stop ? 0 : g.pace;
      if (p.saying <= 0 && away < 40 && spd > 5 && Math.random() < dt * 0.4) this.say(p, LINES.stop());
    } else if (p.mood === 'angry') {
      const was = p.move;
      const next = pursue(p, { x: this.state.x, z: this.state.z, striking: this.arms.busy }, dt, onFoot && this.down <= 0 ? (drunk ? 3.7 : p.role === 'officer' ? 5.8 : 4.9) : 0, this.turns.includes(p));
      spd = next.speed;
      aside = next.aside;
      if (p.move && !was) [p.swing, p.striking] = [0, p.move];
      // Not a straight line after that many beers
      if (drunk && spd > 0) p.yaw += Math.sin(this.clock * 2.6 + i) * 0.045;
      if (next.gaveUp) this.say(p, LINES.gaveUp());
      else if (p.saying <= 0 && Math.random() < dt * 0.35) this.say(p, p.role === 'officer' ? LINES.officer() : LINES.fight());
      if (next.strike && onFoot && this.down <= 0 && this.state.y < 1.2) onPlayerHurt((p.role === 'officer' ? 15 : drunk ? 7 : 9) * (MOVES[next.strike].damage / 20), p, next.strike);
    } else if (p.robbed > 0) {
      // After the thief, shouting; whoever has the nerve lays into them once they stop
      p.robbed = Math.max(0, p.robbed - dt);
      p.yaw += turnTo(p.yaw, Math.atan2(this.state.x - p.x, this.state.z - p.z)) * Math.min(1, dt * 7);
      spd = away > 1.8 ? 5.4 : 0;
      if (p.saying <= 0 && away < 40 && Math.random() < dt * 0.7) this.say(p, LINES.chase());
      if (onFoot && away < 9 && p.brave) {
        p.robbed = 0;
        anger(p, 16);
        this.say(p, LINES.brave());
      } else if (p.robbed <= 0) this.say(p, LINES.lost());
      [p.homeX, p.homeZ] = [p.x, p.z];
    } else if (p.fleeing > 0) {
      p.fleeing -= dt;
      spd = 5.2;
      if (p.guest) {
        // Out of a crowd: always away from the player, even after a turn at a wall, and shouting
        if (away < 9 && p.detour <= 0) p.yaw += turnTo(p.yaw, Math.atan2(p.x - this.state.x, p.z - this.state.z)) * Math.min(1, dt * 2);
        p.detour = Math.max(0, p.detour - dt);
        if (p.saying <= 0 && away < 30 && Math.random() < dt * 0.5) this.say(p, LINES.panic(), 1.6);
      }
    } else if (p.bed || p.post) {
      // Back to the bench, or to the post
      const home = p.bed ?? p.post!;
      const d = Math.hypot(home.x - p.x, home.z - p.z);
      if (d < 1.3 || away > 90) {
        Object.assign(p, { x: home.x, z: home.z });
        if (p.bed) {
          p.mood = 'asleep';
          p.hp = 100;
          return;
        }
        // Officers look round now and then
        p.yaw += turnTo(p.yaw, p.post!.yaw + Math.sin(this.clock * 0.35 + i * 2) * 0.7) * Math.min(1, dt * 2);
      } else {
        spd = 1.3;
        p.yaw += turnTo(p.yaw, Math.atan2(home.x - p.x, home.z - p.z)) * Math.min(1, dt * 4);
      }
    } else if (p.roamer && onFoot && away < 13 && this.depth < 0.5) {
      // Like moths to a lamp: they come, stand too close and talk. One in four gets angry about it
      p.yaw += turnTo(p.yaw, Math.atan2(this.state.x - p.x, this.state.z - p.z)) * Math.min(1, dt * 2);
      spd = away > 1.5 ? p.speed * 1.25 : 0;
      if (p.saying <= 0 && Math.random() < dt * 0.22) this.say(p, LINES.buddy());
      p.company = away < 2.6 ? p.company + dt : Math.max(0, p.company - dt);
      if (p.brave && p.company > 5) {
        p.company = 0;
        p.cooldown = 1;
        anger(p, 16);
        this.say(p, LINES.shove());
      }
    } else if (p.jog) {
      const j = p.jog;
      p.idle = Math.max(0, p.idle - dt);
      p.yaw += turnTo(p.yaw, jogOn(j, p.x, p.z, this.world.mapData.roads, dt)) * Math.min(1, dt * 5);
      spd = p.idle > 0 ? 0 : j.pace;
      if (spd) {
        // A parked car, a pole or a hedge at the edge: past it on the street, and if that does not help, back
        const got = Math.hypot(p.x - p.trail[0], p.z - p.trail[1]);
        p.trail = [p.x, p.z];
        j.held = got < spd * dt * 0.5 ? j.held + dt : Math.max(0, j.held - dt);
        if (j.held > 0.35 && j.dodge <= 0) j.dodge = 3;
        else if (j.held > 1.8) {
          [j.seg, j.dir] = [j.seg + j.dir, -j.dir as 1 | -1];
          j.held = j.dodge = 0;
        }
      }
      if (away < 9 && p.saying <= 0 && Math.random() < dt * 0.06) this.say(p, LINES.jog());
    } else if ((manners = p.guest ? null : this.manners.steer(p, dt, { ...this.gait, onFoot }))) {
      if (manners.yaw !== null) p.yaw += turnTo(p.yaw, manners.yaw) * Math.min(1, dt * 6);
      spd = manners.speed;
      if (p.idle > 0) p.idle -= dt;
    } else {
      if (p.roamer && p.saying <= 0 && away < 24 && Math.random() < dt * 0.09) this.say(p, LINES.roam(), 3);
      p.turnTimer -= dt;
      if (p.turnTimer <= 0) {
        p.turnTimer = 2 + Math.random() * 4;
        if (Math.random() < 0.25) p.idle = 3 + Math.random() * 7;
        const distHome = Math.hypot(p.homeX - p.x, p.homeZ - p.z);
        if (distHome > (p.roamer ? 11 : 42)) {
          p.yaw = Math.atan2(p.homeX - p.x, p.homeZ - p.z) + (Math.random() - 0.5) * 0.6;
        } else {
          p.yaw += (Math.random() - 0.5) * 2.2;
        }
      }
      if (p.idle > 0) p.idle -= dt;
      spd = p.idle > 0 ? 0 : p.speed;
      // The football ground is for footballers: a stroller who gets there turns round
      if (!p.roamer && onGround(p.x, p.z)) {
        p.yaw += turnTo(p.yaw, Math.atan2(p.homeX - p.x, p.homeZ - p.z)) * Math.min(1, dt * 4);
        spd = p.speed;
      }
    }

    if (spd !== 0 || aside !== 0) {
      const nx = p.x + (Math.sin(p.yaw) * spd + Math.cos(p.yaw) * aside) * dt;
      const nz = p.z + (Math.cos(p.yaw) * spd - Math.sin(p.yaw) * aside) * dt;
      const col = this.world.resolveCircleCollision(nx, nz, p.chase ? 0.36 : 0.5, (p.hop > 0 ? HOP : 0) + this.aloft(p));
      if (p.chase && spd) {
        // Measured over a whole frame: a car pushes back only in the next one
        const got = Math.hypot(p.x - p.trail[0], p.z - p.trail[1]);
        p.trail = [p.x, p.z];
        p.held = got < spd * dt * 0.4 ? p.held + dt : Math.max(0, p.held - dt * 2);
        if (p.held > 0.3) {
          p.held = 0;
          // A house or a car in the way is walked round, first on one side, then on the other
          if (!car && p.hop <= 0 && p.detour <= 0 && !this.world.index.buildingAt(p.x + Math.sin(p.yaw) * 1.1, p.z + Math.cos(p.yaw) * 1.1, 0.3)) p.hop = HOP_TIME;
          else {
            p.side = -p.side;
            p.detour = 0.8 + Math.random() * 1.6;
          }
        }
      }
      p.x = col.x;
      p.z = col.z;
      if (col.hit && p.mood !== 'angry' && !p.chase && (!p.jog || p.fleeing > 0)) {
        p.yaw += p.bed || p.post ? 0.9 : Math.PI * 0.7;
        if (p.guest) p.detour = 0.7;
      }
      p.phase += dt * (spd > 3 ? 10.5 : (1.6 + Math.hypot(spd, aside) * 3.4) * (spd < 0 ? -1 : 1));
    }
    p.swing += dt;
    if (p.mesh.visible) {
      // A jogger is no faster than somebody in a hurry, but bends the arms and lifts the knees
      p.body.walk(p.phase, Math.hypot(spd, aside) + (p.jog && spd > 0 && p.mood === 'calm' ? 2 : 0), dt);
      // Same stretch of time as in `pursue`: slower at the start, so that it can be seen coming
      const { time, lands } = MOVES[p.striking], pace = p.swing < lands + 0.2 ? (p.swing * lands) / (lands + 0.2) : p.swing - 0.2;
      if (p.stagger > 0) p.body.hurt(p.stagger / reel(p.hitBy), p.hitBy);
      else if (p.hop > 0) p.body.airborne((p.hop / HOP_TIME) * 2 - 1);
      else if (pace < time) p.body.blow(pace / time, p.striking);
      else if (p.mood === 'angry' && away < 4) p.body.guard(this.clock + i, p.guard > 0);
      else if (seen < 45) this.manners.pose(p, dt, spd, { ...this.gait, onFoot });
    }
    if (p.roamer && spd > 0 && p.mood !== 'angry') p.yaw += Math.sin(this.clock * 1.1 + i * 2.3) * 0.6 * dt;
    const sway = !drunk ? 0 : p.roamer ? Math.sin(this.clock * 1.9 + i * 1.7) * 0.13 : spd > 0 ? Math.sin(p.phase * 0.5) * 0.09 : 0;
    // Kerbs in one soft step
    const floor = this.world.floorHeight(p.x, p.z, p.mesh.position.y), now = p.mesh.position.y;
    if (p.hop > 0) p.mesh.position.set(p.x, floor + Math.sin((1 - p.hop / HOP_TIME) * Math.PI) * 1.35, p.z);
    else p.mesh.position.set(p.x, Math.abs(floor - now) > 0.3 ? floor : now + (floor - now) * Math.min(1, dt * 9), p.z);
    p.mesh.rotation.set(0, p.yaw, sway);
  }

  /**
   * A shell has gone off near them. Grown-ups within `r` metres fly through the air, those next to it do not get up any more, and everybody within earshot scatters.
   * Children only run, whatever happens. Returns how many it threw down.
   */
  public blast(x: number, z: number, r: number, earshot: number): number {
    let down = 0;
    // People of a feast become villagers first, as after a blow
    const inScene = () => [...(this.guests?.() ?? [])].find((g) => Math.hypot(g.x - x, g.z - z) < r + 3);
    for (let g = inScene(); g && this.onStir; g = inScene()) this.onStir(g);
    for (const p of this.everybody()) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d < r && !p.child) {
        if (p.carried || p.air) continue;
        if (p.mood === 'asleep') this.wake(p);
        // Straight away from it, but no two the same way
        const a = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.7, power = Math.min(1, 0.25 + 0.85 * (1 - d / r));
        Object.assign(p, { knockedDown: 6.5, rising: 0, lost: p.lost || d < DEADLY || p.role === 'officer' });
        this.fling(p, Math.sin(a), Math.cos(a), power);
        this.onDown?.(p);
        down++;
      } else if (d < earshot && p.mood !== 'asleep' && p.role !== 'officer') this.alarm(p, false, { x, z }, 1.7);
    }
    return down;
  }

  /** Thrown aside by a car. */
  private runOver(p: Pedestrian, by: Contact): void {
    if (p.child) return;
    const push = Math.min(9, 2 + Math.abs(by.v.speed) * 0.45);
    Object.assign(p, { knockedDown: 5.5, px: by.nx * push, pz: by.nz * push, move: null, wind: 0 });
    if (!by.v.isPlayer) return;
    // An officer does not get up and go on as if nothing had happened
    if (p.role === 'officer') p.lost = true;
    this.onDown?.(p);
  }
}
