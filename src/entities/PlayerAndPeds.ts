import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import { settings } from '../settings';
import { hero } from './Characters';
import { Humanoid, villagerLook, type Look, type Seat } from './Humanoid';
import { LINES, lateHour, roamer, type Bed } from './Drunks';
import { stick } from './Shapes';
import { SWIM_DEPTH, WATER_LEVEL } from '../world/Lakes';
import { anger, FIST, pursue, takeHit, target, turnTo, type Fighter } from '../gameplay/Fight';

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

const EULER = new THREE.Euler();
const EYES = new THREE.Vector3();
const LYING = new THREE.Quaternion();
const UPRIGHT = new THREE.Quaternion();

/** Drunks around the player after midnight. */
const ROAMERS = 16;

type Role = 'villager' | 'drunk' | 'officer';

export interface Pedestrian extends Fighter {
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
  /** Seconds left of the punch being thrown. */
  swing: number;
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
  /** Seconds spent next to the player. */
  company: number;
  /** Seconds left of running after the player who took their bicycle or scooter. */
  robbed: number;
  /** Used to ride by; leaves the village for good once out of sight. */
  passer: boolean;
}

/** What a punch of the player did. */
export interface Punch {
  who: Pedestrian;
  down: boolean;
  /** The person had done nothing to deserve it. */
  unprovoked: boolean;
}

/** Someone's words, above their head. */
export interface Speech {
  x: number;
  y: number;
  z: number;
  text: string;
}

export class PlayerAndPeds {
  public readonly group = new THREE.Group();
  public readonly state: PlayerState;

  private body = new Humanoid(hero().look);
  private peds: Pedestrian[] = [];
  /** Drunks and officers: always there, whatever the number of villagers is set to. */
  private others: Pedestrian[] = [];
  /** Ground that villagers leave free, such as the pitch during a match. */
  public keepOut: ((x: number, z: number) => { x: number; z: number } | null) | null = null;
  private swing = 0;
  private swingAgain = 0;
  private rightHand = false;
  private kicking = 0;
  private staggered = 0;
  /** Depth of the water the player stands or swims in; 0 on land and on bridges. */
  public depth = 0;
  /** 0 upright in the water, 1 stretched out for the crawl. */
  private flat = 0;
  /** The player goes into the water, or makes a stroke. */
  public onWater: ((what: 'in' | 'stroke', x: number, z: number) => void) | null = null;
  /** Holds a fishing rod; 0 … 1 is how hard it pulls. */
  public rod: number | null = null;
  private fists = 0;
  /** First-person view: the body looks where the camera looks. */
  public faceCamera = false;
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

    this.body.setDetail(true);
    this.playerMesh.position.set(this.state.x, 0, this.state.z);
    this.group.add(this.playerMesh);

    this.spawnVillagers();
  }

  public get playerMesh(): THREE.Group {
    return this.body.root;
  }

  /** The player picked another character: same place, new body. */
  public changePlayer(kit?: Partial<Look>): void {
    const old = this.body;
    this.body = new Humanoid({ ...hero().look, ...kit });
    this.body.setDetail(true);
    this.body.root.position.copy(old.root.position);
    this.body.root.rotation.copy(old.root.rotation);
    this.body.root.visible = old.root.visible;
    this.group.remove(old.root);
    old.dispose();
    this.group.add(this.body.root);
  }

  /** Bring the number of villagers up to the setting; the surplus just stays hidden. */
  public spawnVillagers(): void {
    // Spawn lively Gajary locals around real landmarks: Kostol, Pizzeria Kino, COOP Jednota, Spoločenský dom, ŠK Gajary, pubs!
    const hubs = [
      { x: -16, z: 32 },   // Kostol / Hlavná
      { x: -64, z: -16 },  // Pizzeria Kino
      { x: 96, z: 72 },    // COOP Jednota
      { x: 76, z: 112 },   // Pošta / Obecný úrad
      { x: 86, z: -20 },   // Spoločenský dom / Fontána
      { x: 16, z: -42 },   // DHZO Gajary
      { x: -102, z: -555 },// ŠK Gajary
      { x: 376, z: 180 },  // Pohostinstvo Čermák
      { x: -390, z: -380 },// Pohostinstvo Fabiš
      { x: 188, z: -220 }, // RAJA PNEU / Levárska
    ];

    for (let i = this.peds.length; i < settings.people; i++) {
      const hub = hubs[i % hubs.length];
      const px = hub.x + (Math.random() - 0.5) * 32;
      const pz = hub.z + (Math.random() - 0.5) * 32;
      const col = this.world.resolveCircleCollision(px, pz, 1.2);
      const p = this.person('villager', villagerLook(i), col.x, col.z, Math.random() * Math.PI * 2);
      p.homeX = hub.x;
      p.homeZ = hub.z;
      p.brave = i % 5 < 2;
      this.peds.push(p);
    }
  }

  /** Someone who has just come off a bicycle or scooter, with the body they rode it with. */
  public addRider(body: Humanoid, x: number, z: number, yaw: number, robbed: boolean): void {
    const p = this.person('villager', body, x, z, yaw);
    Object.assign(p, { passer: true, knockedDown: robbed ? 1.2 : 5.5, robbed: robbed ? 14 : 0, brave: Math.random() < 0.6, idle: 0 });
    this.others.push(p);
    this.say(p, robbed ? LINES.robbed() : LINES.hurt());
  }

  private person(role: Role, look: Look | Humanoid, x: number, z: number, yaw: number): Pedestrian {
    const h = look instanceof Humanoid ? look : new Humanoid(look);
    h.root.position.set(x, 0, z);
    h.root.rotation.y = yaw;
    this.group.add(h.root);
    return {
      role, mesh: h.root, body: h, x, z, yaw, homeX: x, homeZ: z,
      phase: Math.random() * 6, idle: Math.random() < 0.4 ? Math.random() * 8 : 0, speed: 1.1 + Math.random() * 0.5, turnTimer: 1 + Math.random() * 4,
      fleeing: 0, knockedDown: 0, hp: 100, mood: 'calm', temper: 0, cooldown: 0, stagger: 0, brave: role !== 'villager', swing: 0, rising: 0,
      bed: null, post: null, says: '', saying: 0, roamer: false, gone: false, company: 0, robbed: 0, passer: false,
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

  public addOfficers(posts: { x: number; z: number; yaw: number }[]): void {
    posts.forEach((post, i) => {
      const p = this.person('officer', {
        build: i % 3 === 2 ? 'f' : 'm', height: i % 3 === 2 ? 1.72 : 1.84, girth: 1.06, skin: 0xe0b08e, hair: [0x2b1d14, 0x4b3322, 0x6b4a2c][i % 3], hairStyle: 'cap',
        top: 0x1f2f3a, accent: 0x16222b, sleeves: 'long', bottoms: 0x1b2730, lower: 'trousers', shoes: 0x101214,
      }, post.x, post.z, post.yaw);
      p.post = post;
      this.others.push(p);
    });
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
      Object.assign(p, { x: at.x, z: at.z, homeX: at.x, homeZ: at.z, gone: false, mood: 'calm', hp: 100, knockedDown: 0, company: 0, yaw: Math.random() * 6.28 });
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

  private say(p: Pedestrian, text: string, seconds = 2.6): void {
    p.says = text;
    p.saying = seconds;
  }

  /** Words to show on the screen, nearest people only. */
  public speeches(): Speech[] {
    const out: Speech[] = [];
    for (const p of [...this.others, ...this.peds]) {
      if (p.saying <= 0 || !p.mesh.visible || Math.hypot(p.x - this.state.x, p.z - this.state.z) > 26) continue;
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

  /** The player kicks a ball; only the picture. */
  public kick(): void {
    this.kicking = 0.32;
  }

  /** Throw a punch in the direction the camera looks. `null` while the arm is still busy. */
  public punch(yaw: number): { hit: Punch | null } | null {
    if (this.swingAgain > 0 || this.staggered > 0.2 || this.depth > 0.6 || this.rod !== null) return null;
    this.swing = FIST.swing;
    this.swingAgain = FIST.every;
    this.fists = 3;
    this.rightHand = !this.rightHand;
    this.state.yaw = yaw;
    const people = [...this.others, ...this.peds.slice(0, settings.people)].filter((p) => p.mesh.visible);
    const p = target(this.state, people);
    if (!p) return { hit: null };
    // Turn to the one who is hit
    this.state.yaw = Math.atan2(p.x - this.state.x, p.z - this.state.z);
    const unprovoked = p.mood !== 'angry';
    if (p.mood === 'asleep') this.wake(p);
    const down = takeHit(p, FIST.damage) === 'down';
    p.idle = 0;
    if (down) this.say(p, p.role === 'drunk' ? LINES.beaten() : LINES.hurt());
    else if (p.role === 'officer') {
      anger(p, 40);
      this.say(p, LINES.officer());
    } else if (p.brave) {
      anger(p, 18);
      this.say(p, p.role === 'drunk' ? LINES.fight() : LINES.brave());
    } else {
      p.fleeing = 7;
      p.yaw = Math.atan2(p.x - this.state.x, p.z - this.state.z);
      this.say(p, LINES.hurt());
    }
    const back = this.world.resolveCircleCollision(p.x + Math.sin(this.state.yaw) * 0.35, p.z + Math.cos(this.state.yaw) * 0.35, 0.45);
    [p.x, p.z] = [back.x, back.z];
    return { hit: { who: p, down, unprovoked } };
  }

  /** The player takes a punch. */
  public stagger(): void {
    this.staggered = 0.3;
  }

  /** Seat the player on a motorbike or bicycle; `null` hides them inside a closed vehicle. */
  public updatePlayerRiding(
    bike: Seat | null
  ): void {
    this.playerMesh.visible = bike !== null;
    if (bike) this.body.mount(bike);
  }

  public hideHead(on: boolean): void {
    this.body.hideHead(on);
  }

  /** Where the player's eyes are; steadier than the head, which bobs with every step. */
  public eyes(out: THREE.Vector3): THREE.Vector3 {
    const { x, z } = this.state, size = this.playerMesh.scale.y;
    this.body.eyes(out);
    if (this.state.inVehicle) return out;
    if (this.swimming) return out.setY(Math.max(out.y, WATER_LEVEL + 0.2));
    return out.lerp(EYES.set(x, this.playerMesh.position.y + 1.66 * size, z), 0.65);
  }

  public updatePlayerOnFoot(
    dt: number,
    moveX: number,
    moveZ: number,
    sprint: boolean,
    jump: boolean,
    cameraYaw: number
  ): void {
    if (this.state.inVehicle) return;
    this.playerMesh.visible = true;

    const len = Math.hypot(moveX, moveZ);
    const { state } = this;
    const swimming = this.swimming;
    // A touch stick pushed half way means a stroll
    const speed = (swimming ? (sprint ? 2.9 : 1.7) : this.depth > 0.3 ? (sprint ? 4 : 2.6) : sprint ? 10.5 : 5.6) * Math.min(1, len);

    if (len > 0.05) {
      // Camera-relative world movement
      const inputAngle = Math.atan2(moveX, moveZ);
      const targetYaw = cameraYaw + inputAngle;
      state.yaw += turnTo(state.yaw, targetYaw) * Math.min(1, dt * (swimming ? 4 : 12));

      const nx = state.x + Math.sin(targetYaw) * speed * dt;
      const nz = state.z + Math.cos(targetYaw) * speed * dt;
      const col = this.world.resolveCircleCollision(nx, nz, 0.4, Math.max(0, state.y), this.depth > 0 ? 'in' : 'enter');
      // Too high to step onto: the side of a stage or of a ramp
      if (this.depth > 0 || this.world.floorHeight(col.x, col.z) <= state.y + 0.5) {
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

    // Whoever is in the water stays in it below a bridge; whoever walks on the bridge stays dry
    const before = this.depth;
    this.depth = state.y < 1 && (before > 0 || !this.world.onDeck(state.x, state.z)) ? this.world.lakes.depth(state.x, state.z) : 0;
    if (before < 0.5 && this.depth >= 0.5) this.onWater?.('in', state.x, state.z);

    // Jump & gravity
    const groundY = this.depth > 0 ? -Math.min(this.depth, SWIM_DEPTH) : this.world.floorHeight(state.x, state.z);
    if (jump && state.y <= groundY + 0.06 && this.depth < 0.6) {
      state.vy = 7.4;
    }
    const was = state.y;
    state.vy -= 21 * dt;
    // Water carries
    if (this.depth > 0) state.vy = Math.max(state.vy, -1.6);
    state.y += state.vy * dt;
    if (state.y <= groundY) {
      // Kerbs and the bank are taken in one soft step
      state.y = Math.min(groundY, Math.max(was, groundY - 0.6) + dt * (1.5 + speed * 0.4));
      state.vy = 0;
    }

    this.swing = Math.max(0, this.swing - dt);
    this.swingAgain = Math.max(0, this.swingAgain - dt);
    this.staggered = Math.max(0, this.staggered - dt);
    this.kicking = Math.max(0, this.kicking - dt);
    this.fists = Math.max(0, this.fists - dt);
    if (this.swimming) return this.float(dt, len > 0.05);
    this.flat = 0;
    if (state.y > groundY + 0.2) this.body.airborne();
    if (this.rod !== null) this.body.angle(this.rod);
    else if (this.swing > 0) this.body.punch(1 - this.swing / FIST.swing, this.rightHand);
    else if (this.staggered > 0) this.body.hurt(this.staggered / 0.3);
    else if (this.kicking > 0) this.body.kick(1 - this.kicking / 0.32);
    else if (this.fists > 0 && len < 0.05) this.body.guard();

    this.playerMesh.position.set(state.x, state.y, state.z);
    this.playerMesh.rotation.set(0, state.yaw, 0);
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
    onPedestrianHit: () => void,
    onPlayerHurt: (damage: number, by: Pedestrian) => void
  ): void {
    this.tick++;
    this.clock += step;
    const reach = Math.min(170, settings.view * 0.3);
    const onFoot = !this.state.inVehicle;
    const left = this.others.findIndex((p) => p.passer && Math.hypot(p.x - this.state.x, p.z - this.state.z) > 130);
    if (left >= 0) {
      const [p] = this.others.splice(left, 1);
      this.group.remove(p.mesh);
      p.body.dispose();
    }
    this.others.forEach((p, i) => this.updatePerson(p, i, true, reach, step, playerCar, onFoot, onPedestrianHit, onPlayerHurt));
    this.peds.forEach((p, i) => this.updatePerson(p, i, i < settings.people, reach, step, playerCar, onFoot, onPedestrianHit, onPlayerHurt));
  }

  private updatePerson(
    p: Pedestrian, i: number, present: boolean, reach: number, step: number, playerCar: { x: number; z: number; speed: number } | null, onFoot: boolean,
    onPedestrianHit: () => void, onPlayerHurt: (damage: number, by: Pedestrian) => void
  ): void {
    const away = Math.hypot(p.x - this.state.x, p.z - this.state.z);
    const shown = present && !p.gone && away < reach;
    if (p.mesh.visible !== shown) p.mesh.visible = shown;
    // Out of sight they only take a step now and then
    if (!present || p.gone || (!shown && (this.tick + i) % 6)) return;
    if (shown) p.body.setDetail(away < 13);
    const dt = shown ? step : step * 6;
    if (p.saying > 0) p.saying -= dt;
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
        onPedestrianHit();
      }
      return;
    }
    if (p.knockedDown > 0) {
      p.knockedDown -= dt;
      p.mesh.rotation.set(-Math.PI / 2, 0, p.yaw);
      p.mesh.position.set(p.x, 0.16 + this.world.floorHeight(p.x, p.z), p.z);
      if (p.knockedDown <= 0) {
        p.mesh.rotation.set(0, p.yaw, 0);
        if (p.role === 'villager' && !p.robbed) p.fleeing = 4;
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
        const free = this.world.resolveCircleCollision(p.x, p.z, 0.5);
        [p.x, p.z] = [free.x, free.z];
      }
      return;
    }

    // Check car danger / collision
    if (playerCar) {
      const dx = p.x - playerCar.x;
      const dz = p.z - playerCar.z;
      const dist = Math.hypot(dx, dz);
      // Whoever runs after the thief from behind does not get run over by them
      const behind = p.robbed > 0 && dx * Math.sin(this.state.yaw) + dz * Math.cos(this.state.yaw) < 0.8;
      if (dist < 2.2 && Math.abs(playerCar.speed) > 4.5 && !behind) {
        p.knockedDown = 5.5;
        p.x += (dx / (dist || 1)) * 2.5;
        p.z += (dz / (dist || 1)) * 2.5;
        onPedestrianHit();
        return;
      } else if (dist < 11 && Math.abs(playerCar.speed) > 8 && p.role === 'villager' && !p.robbed) {
        p.fleeing = 3.0;
        p.yaw = Math.atan2(dx, dz);
      }
    }

    let spd = 0;
    const drunk = p.role === 'drunk';
    if (p.mood === 'angry') {
      const next = pursue(p, this.state, dt, onFoot ? (drunk ? 3.7 : p.role === 'officer' ? 5.8 : 4.9) : 0);
      spd = next.speed;
      // Not a straight line after that many beers
      if (drunk && spd) p.yaw += Math.sin(this.clock * 2.6 + i) * 0.045;
      if (next.gaveUp) this.say(p, LINES.gaveUp());
      else if (p.saying <= 0 && Math.random() < dt * 0.35) this.say(p, p.role === 'officer' ? LINES.officer() : LINES.fight());
      if (next.strike && onFoot && this.state.y < 1.2) {
        p.swing = FIST.swing;
        onPlayerHurt(p.role === 'officer' ? 15 : drunk ? 7 : 9, p);
      }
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
      const out = this.keepOut?.(p.x, p.z);
      if (out) {
        p.yaw = Math.atan2(out.x - p.x, out.z - p.z);
        spd = 3.2;
      }
    }

    if (spd > 0) {
      const nx = p.x + Math.sin(p.yaw) * spd * dt;
      const nz = p.z + Math.cos(p.yaw) * spd * dt;
      const col = this.world.resolveCircleCollision(nx, nz, 0.5);
      p.x = col.x;
      p.z = col.z;
      if (col.hit && p.mood !== 'angry') p.yaw += p.bed || p.post ? 0.9 : Math.PI * 0.7;
      p.phase += dt * (spd > 3 ? 10.5 : 1.6 + spd * 3.4);
    }
    p.swing = Math.max(0, p.swing - dt);
    if (p.mesh.visible) {
      p.body.walk(p.phase, spd, dt);
      if (p.swing > 0) p.body.punch(1 - p.swing / FIST.swing, i % 2 === 0);
      else if (p.stagger > 0) p.body.hurt(p.stagger / 0.35);
      else if (p.mood === 'angry' && away < 4) p.body.guard();
    }
    if (p.roamer && spd > 0 && p.mood !== 'angry') p.yaw += Math.sin(this.clock * 1.1 + i * 2.3) * 0.6 * dt;
    const sway = !drunk ? 0 : p.roamer ? Math.sin(this.clock * 1.9 + i * 1.7) * 0.13 : spd > 0 ? Math.sin(p.phase * 0.5) * 0.09 : 0;
    // Kerbs in one soft step
    const floor = this.world.floorHeight(p.x, p.z), now = p.mesh.position.y;
    p.mesh.position.set(p.x, Math.abs(floor - now) > 0.3 ? floor : now + (floor - now) * Math.min(1, dt * 9), p.z);
    p.mesh.rotation.set(0, p.yaw, sway);
  }
}
