import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from '../entities/Humanoid';
import { lookOf } from '../entities/Characters';
import { GRASS, PITCH } from '../world/Stadium';
import { type Football, type Mover, fromPitch, onPitch } from './Football';
import { turnTo } from './Fight';
import { FORMATION, LONG, MATCH_SECONDS, SHORT, bestPass, dir, highBall, restart, reward, slideMeets, station, type Side, type Spot } from './MatchRules';

/**
 * Our kit in the colours of the club, blue and red: the royal blue shirt with red trim and the blue socks are read from photographs of 2019. The shorts
 * were black there; blue with a red hem is the wish of the user. The guests wear the grey and orange of the team in the same photographs.
 */
export const HOME_KIT: Partial<Look> = { top: 0x1c45b4, accent: 0xd0242b, trim: 0xd0242b, sleeves: 'short', bottoms: 0x1c45b4, lower: 'shorts', socks: 0x1f55c4, shoes: 0x1b1b1d };
export const GUEST_KIT: Partial<Look> = { top: 0x858a91, accent: 0xe07a2c, trim: 0xe07a2c, sleeves: 'short', bottoms: 0x74797f, lower: 'shorts', socks: 0x1d1e22, shoes: 0xc9482c };
const KEEPERS: Partial<Look>[] = [{ top: 0xe0b31f, bottoms: 0x1b1b1d }, { top: 0x3f9a4d, bottoms: 0x1b1b1d }];

interface Footballer extends Spot {
  side: Side;
  index: number;
  body: Humanoid;
  yaw: number;
  phase: number;
  speed: number;
  /** Seconds until they may touch the ball again. */
  wait: number;
  kicking: number;
  /** Seconds since a sliding tackle took the legs away; 0 on their feet. */
  tumble: number;
  /** Takes the place of the player while the player only watches. */
  extra: boolean;
  /** Place of a friend in the room, for whom this one plays; 0 for everybody else. */
  seat: number;
  /** Where the friend's browser says they are. */
  to: Report | null;
  slid: boolean;
}

/** What a friend reports of themselves: place in the world, direction, speed, and whether they slide. */
export interface Report { x: number; z: number; yaw: number; speed: number; slide: boolean }

/** A friend who plays along, and on which side. */
export interface FriendIn { seat: number; side: Side; hero: string; name: string }

/** What the others are doing: running, kicking, on the ground after a tackle, celebrating, sliding. */
type Pose = 0 | 1 | 2 | 3 | 4;

/** The whole match at one moment, for the browsers of the friends. Men as in `men`, all numbers rounded. */
export interface Snapshot {
  left: number;
  score: [number, number];
  ball: [number, number, number, number, number, number];
  holder: number | null;
  last: Side;
  party: boolean;
  men: [along: number, across: number, yaw: number, speed: number, pose: Pose][];
}

const short = (v: number): number => Math.round(v * 100) / 100;

export interface MatchEvents {
  kick: () => void;
  whistle: () => void;
  note: (kind: 'throw' | 'corner' | 'goalkick' | 'foul', side: Side) => void;
  end: (home: number, guests: number, reward: number) => void;
  /** Same as above, for the friends' browsers. */
  goal?: (end: 1 | -1) => void;
}

/** Chance to win the ball at one attempt. */
const TACKLE = 0.3;
/** Seconds a tackled player needs to be up again, and seconds the ball rests after a goal, for the celebration. */
const TUMBLE = 1.7, PARTY_TIME = 5.5;

/** Where the player signs up: by the touchline on the side of the stand. */
export const signUp = (): { x: number; z: number } => fromPitch(8, 2.6 - PITCH.halfWidth);

/** A real opponent from the league, in colours of its own. */
export interface Rival { name: string; kit: Partial<Look>; strength: number }

/** Six against six on the real pitch: by day the teams play for themselves, and the player can join for a match of three minutes. Outside the league the opponents are invented and simply called guests. */
export class FootballMatch {
  public readonly group = new THREE.Group();
  public running = false;
  /** The two teams play among themselves: what one meets at the ground during the day. */
  public friendly = false;
  public left = 0;
  public readonly score: [number, number] = [0, 0];
  private readonly men: Footballer[] = [];
  private readonly ring: THREE.Mesh;
  private lastTouch: Side = 0;
  /** After the whistle: the side that has the ball, for how long nobody else may go near. */
  private free: { side: Side; time: number } | null = null;
  private out = 0;
  private kickOffFor: Side = 0;
  private wasCelebrating = false;
  private player: Spot = { along: 0, across: 0 };
  /** Who touched the ball last, `null` for the player, and around whom the team gathers after a goal. */
  private lastMan: Footballer | null = null;
  private party: { side: Side; hero: Footballer | null } | null = null;
  private slid = false;
  /** Side the player is on: the guests only as a friend in somebody else's match. */
  public side: Side = 0;
  /** The match runs in a friend's browser; here it is only shown. `mine` is the man the player stands for. */
  private shown: { now: Snapshot; mine: Footballer; age: number } | null = null;
  private names = new Map<number, string>();

  constructor(private readonly ball: Football, private readonly on: MatchEvents) {
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.07, 6, 36), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.85 }));
    this.ring.rotation.x = Math.PI / 2;
    const { x, z } = signUp();
    this.ring.position.set(x, 0.14, z);
    this.group.add(this.ring);
  }

  public nearSignUp(x: number, z: number): boolean {
    return !this.running && Math.hypot(x - this.ring.position.x, z - this.ring.position.z) < 3;
  }

  /** Club that plays against us in the league; `null` for the nameless guests. */
  public rival: Rival | null = null;
  /** The player sits on the bench and somebody else plays in their place. */
  public benched = false;
  /** The player has shot the last goal themselves. */
  public own = false;

  /** Begin; returns where the player lines up. */
  public start(friends: FriendIn[] = [], rival: Rival | null = null, bench = false): { x: number; z: number; yaw: number } {
    if (!this.men.length) this.recruit();
    this.invite(rival);
    this.benched = bench;
    this.side = 0;
    this.shown = null;
    this.names.clear();
    for (const m of this.men) if (m.seat) this.release(m);
    for (const f of friends) this.engage(f);
    this.running = true;
    this.friendly = false;
    this.ring.visible = false;
    this.left = MATCH_SECONDS;
    this.score[0] = this.score[1] = 0;
    this.kickOffFor = 0;
    this.lineUp();
    this.on.whistle();
    const p = fromPitch(-2, 0);
    return { ...p, yaw: PITCH.yaw };
  }

  /** Put the other side into the shirts of this club. */
  private invite(rival: Rival | null): void {
    if (rival === this.rival) return;
    this.rival = rival;
    for (const m of this.men) if (m.side === 1 && !m.seat) this.dress(m, this.lookFor(1, m.index));
  }

  /** The trainer has called: off goes the one who has played instead. Returns where the player comes on. */
  public sendOn(): { x: number; z: number; yaw: number } {
    this.benched = false;
    const sub = this.men.find((m) => m.extra)!;
    if (this.ball.holder === null && this.lastMan === sub) this.lastMan = null;
    sub.body.root.visible = false;
    this.on.whistle();
    return { ...fromPitch(10, -29), yaw: PITCH.yaw + Math.PI / 2 };
  }

  /** The man a friend plays gets their looks and listens to them. */
  private engage(f: FriendIn): Footballer | null {
    const m = this.men.filter((o) => o.side === f.side && !o.extra && !o.seat && o.index > 0).at(-1);
    if (!m) return null;
    m.seat = f.seat;
    this.names.set(f.seat, f.name);
    this.dress(m, { ...lookOf(f.hero), ...(m.side ? GUEST_KIT : HOME_KIT) });
    return m;
  }

  private dress(m: Footballer, look: Look): void {
    const old = m.body;
    m.body = new Humanoid(look);
    m.body.root.visible = old.root.visible;
    this.group.remove(old.root);
    old.dispose();
    this.group.add(m.body.root);
  }

  /** Nobody plays this one any more: the computer takes over again. */
  private release(m: Footballer): void {
    if (this.ball.holder === m.seat) this.ball.holder = null;
    m.seat = 0;
    m.to = null;
    this.dress(m, this.lookFor(m.side, m.index));
  }

  /** A friend has left the match. */
  public gone(seat: number): void {
    const m = this.manOf(seat);
    if (m) this.release(m);
    this.names.delete(seat);
  }

  private manOf(seat: number): Footballer | null {
    return seat ? this.men.find((m) => m.seat === seat) ?? null : null;
  }

  /** Where in `men` each friend plays, for their browsers. */
  public get places(): [seat: number, man: number][] {
    return this.men.flatMap((m, i) => (m.seat ? [[m.seat, i] as [number, number]] : []));
  }

  /** A friend says where they are. Nobody runs faster than a slide, whatever they say. */
  public report(seat: number, r: Report): void {
    const m = this.manOf(seat);
    if (!m) return;
    if (r.slide && !m.to?.slide) m.slid = false;
    m.to = r;
  }

  /** A friend kicks the ball: allowed only when it is at their feet or right beside them. */
  public kickBy(seat: number, vx: number, vy: number, vz: number): boolean {
    const m = this.manOf(seat);
    if (!m || this.ball.celebrating || this.out > 0) return false;
    const at = fromPitch(m.along, m.across), close = this.ball.holder === seat || (this.lastTouch === m.side && this.ball.near(at.x, at.z, 3));
    if (!close || Math.hypot(vx, vy, vz) > 40) return false;
    this.ball.kick(vx, vy, vz);
    this.touched(seat);
    m.kicking = 0.32;
    this.on.kick();
    return true;
  }

  /** The match as it stands. The player's own place goes where their man would be. */
  public snapshot(yaw: number, speed: number, pose: Pose = 0): Snapshot {
    const { pos, vel } = this.ball;
    return {
      left: short(this.left), score: [...this.score], ball: [short(pos.x), short(pos.y), short(pos.z), short(vel.x), short(vel.y), short(vel.z)], holder: this.ball.holder, last: this.lastTouch, party: this.ball.celebrating,
      men: this.men.map((m) => m.extra ? [short(this.player.along), short(this.player.across), short(yaw), short(speed), pose]
        : [short(m.along), short(m.across), short(m.yaw), short(m.speed), m.tumble ? 2 : m.to?.slide ? 4 : m.kicking > 0 ? 1 : this.ball.celebrating && this.party?.side === m.side && !m.seat ? 3 : 0]),
    };
  }

  /** Play in the match of a friend: `mine` is the place in `men`. Returns where the player lines up. */
  public join(mine: number, first: Snapshot, host: FriendIn, others: (FriendIn & { man: number })[]): { x: number; z: number; yaw: number } {
    this.start();
    const me = this.men[mine];
    this.side = me.side;
    this.shown = { now: first, mine: me, age: 0 };
    const as = (m: Footballer, f: FriendIn) => {
      m.seat = f.seat;
      this.names.set(f.seat, f.name);
      this.dress(m, { ...lookOf(f.hero), ...(m.side ? GUEST_KIT : HOME_KIT) });
    };
    as(this.men.find((m) => m.extra)!, { ...host, seat: 99 });
    for (const o of others) as(this.men[o.man], o);
    for (const m of this.men) m.body.root.visible = m !== me;
    return { ...fromPitch(me.along, me.across), yaw: me.yaw };
  }

  /** News from the friend's browser. */
  public show(s: Snapshot): void {
    if (this.shown) Object.assign(this.shown, { now: s, age: 0 });
  }

  /** The names of the friends, for above their heads. */
  public *labels(): Iterable<{ x: number; z: number; name: string }> {
    if (this.running) for (const m of this.men) if (m.seat && m !== this.shown?.mine) yield { ...fromPitch(m.along, m.across), name: this.names.get(m.seat) ?? '' };
  }

  public stop(): void {
    for (const m of this.men) if (m.seat) this.release(m);
    this.shown = null;
    this.ball.ask = null;
    this.side = 0;
    this.ball.friends = [];
    this.running = this.benched = false;
    this.ring.visible = true;
    for (const m of this.men) m.body.root.visible = false;
    this.ball.kickOff();
  }

  /** By day the teams play whenever somebody is near enough to see them; at night the pitch is empty. Called every frame. */
  public watch(on: boolean): void {
    if (this.running || on === this.friendly) return;
    this.friendly = on;
    if (on) this.invite(null);
    if (!on) {
      for (const m of this.men) m.body.root.visible = false;
      return;
    }
    if (!this.men.length) this.recruit();
    this.left = MATCH_SECONDS * 3;
    this.score[0] = this.score[1] = 0;
    this.lineUp();
    // Not every visit begins with the kick-off
    this.ball.kick(5 - Math.random() * 10, 0.3, 5 - Math.random() * 10);
    this.free = null;
  }

  /** Those who are on the pitch now. */
  private get squad(): Footballer[] {
    return this.friendly || this.benched ? this.men : this.men.filter((m) => !m.extra);
  }

  private recruit(): void {
    for (const side of [0, 1] as Side[]) FORMATION.forEach((_, index) => {
      const body = new Humanoid(this.lookFor(side, index));
      this.group.add(body.root);
      this.men.push({ side, index, body, along: 0, across: 0, yaw: 0, phase: index, speed: 0, wait: 0, kicking: 0, tumble: 0, extra: side === 0 && index === FORMATION.length - 1, seat: 0, to: null, slid: false });
    });
  }

  private lookFor(side: Side, index: number): Look {
    const look = villagerLook(200 + side * 40 + index * 2);
    return { ...look, height: 1.72 + ((index * 5 + side * 3) % 7) * 0.025, girth: 0.97, hairStyle: look.hairStyle === 'cap' ? 'short' : look.hairStyle, ...(side === 0 ? HOME_KIT : this.rival?.kit ?? GUEST_KIT), ...(index === 0 ? KEEPERS[side] : {}) };
  }

  private lineUp(): void {
    for (const m of this.men) {
      const f = FORMATION[m.index], d = dir(m.side);
      m.along = f.along * d;
      m.across = f.across * d;
      m.yaw = PITCH.yaw + (m.side ? Math.PI : 0);
      m.wait = m.kicking = m.speed = m.tumble = 0;
      m.body.root.visible = this.friendly || this.benched || !m.extra;
    }
    this.party = null;
    this.ball.place(PITCH.x, PITCH.z);
    this.free = { side: this.kickOffFor, time: 4 };
    this.lastTouch = this.kickOffFor;
    this.out = 0;
  }

  /** The player, or the friend in this seat, touched the ball. */
  public touched(seat = 0): void {
    this.lastMan = this.manOf(seat);
    this.lastTouch = this.shown ? this.side : this.lastMan?.side ?? 0;
    this.free = null;
  }

  /** `end`: +1 is the goal the home team attacks. */
  public goal(end: 1 | -1): void {
    const by: Side = end > 0 ? 0 : 1;
    this.score[by]++;
    this.own = by === this.side && !this.benched && this.lastMan === null;
    this.kickOffFor = by === 0 ? 1 : 0;
    this.party = { side: by, hero: this.lastMan?.side === by ? this.lastMan : null };
    // An own goal is nobody's glory: they gather round the first in the attack
    if (!this.party.hero && (by === 1 || this.friendly || this.lastMan)) this.party.hero = this.men.find((m) => m.side === by && m.index === 4)!;
    this.ball.linger(PARTY_TIME);
    this.on.whistle();
    if (this.running) this.on.goal?.(end);
  }

  /** The others have the ball: Q goes in for it instead of passing. */
  public get theirs(): boolean {
    return this.lastTouch !== this.side && !this.ball.held;
  }

  /** A slide begins; it counts once. */
  public slide(): void {
    this.slid = false;
  }

  /** Every frame of a slide: does the foot meet the ball, or the legs of an opponent? */
  public sliding(x: number, z: number, yaw: number, by: Footballer | null = null): 'ball' | 'foul' | null {
    if (!this.running || this.shown || (by ? by.slid : this.slid) || this.ball.celebrating || this.out > 0) return null;
    const side: Side = by?.side ?? 0, other: Side = side === 0 ? 1 : 0;
    if (this.free?.side === other) return null;
    const at = onPitch(x + Math.sin(yaw) * 0.75, z + Math.cos(yaw) * 0.75), men = this.men.filter((m) => m.side === other && !m.tumble && !m.extra);
    // The player at this machine can be tackled by a friend as well
    const foes: Spot[] = other === 0 ? [...men, this.player] : men;
    const { what, foe } = slideMeets(at, onPitch(this.ball.pos.x, this.ball.pos.z), this.ball.pos.y, foes);
    if (!what) return null;
    if (by) by.slid = true;
    else this.slid = true;
    const man = men[foe] as Footballer | undefined, hit = foes[foe];
    if (man && !man.seat) man.tumble = 0.001;
    if (what === 'ball') {
      // It stays near, so that one can pick it up after getting to one's feet
      this.ball.kick(Math.sin(yaw) * 5, 0.6, Math.cos(yaw) * 5);
      this.touched(by?.seat);
      this.on.kick();
      // Beaten, all of them near
      for (const m of men) if (Math.hypot(m.along - at.along, m.across - at.across) < 3) m.wait = Math.max(m.wait, 1.3);
      return what;
    }
    const inside = (v: number, most: number) => Math.max(-most, Math.min(most, v));
    const spot = fromPitch(inside(hit.along, PITCH.halfLength - 1), inside(hit.across, PITCH.halfWidth - 1));
    this.ball.place(spot.x, spot.z);
    this.ball.shy(2.5);
    this.free = { side: other, time: 5 };
    this.lastTouch = other;
    this.lastMan = man ?? null;
    this.on.whistle();
    this.on.note('foul', other);
    return what;
  }

  /** Everybody the player could pass to, and everybody in the way. */
  private around(): { mates: Footballer[]; foes: Footballer[] } {
    const men = this.men.filter((m) => (this.shown ? m !== this.shown.mine : !m.extra));
    return { mates: men.filter((m) => m.side === this.side), foes: men.filter((m) => m.side !== this.side) };
  }

  /** Long pass through the air to the mate the player looks at, else thirty metres ahead. */
  public passLong(x: number, z: number, yaw: number): void {
    const from = onPitch(x, z), rel = yaw - PITCH.yaw, aim = { along: Math.cos(rel), across: Math.sin(rel) };
    const { mates, foes } = this.around(), to = bestPass(from, aim, mates, foes, this.side, LONG);
    const at = to >= 0 ? { along: mates[to].along + 2 * dir(this.side), across: mates[to].across } : { along: from.along + aim.along * 30, across: from.across + aim.across * 30 };
    const ball = onPitch(this.ball.pos.x, this.ball.pos.z), a = at.along - ball.along, c = at.across - ball.across, d = Math.hypot(a, c) || 1, { power, lift } = highBall(d);
    this.shoot(a / d, c / d, power, lift);
    this.touched();
    this.on.kick();
  }

  /** Short pass by the player along the ground: to the mate they look at, else straight ahead. */
  public pass(x: number, z: number, yaw: number): void {
    const from = onPitch(x, z), rel = yaw - PITCH.yaw;
    const { mates, foes } = this.around(), to = bestPass(from, { along: Math.cos(rel), across: Math.sin(rel) }, mates, foes, this.side, SHORT);
    if (to >= 0) this.send(mates[to].along + 1.5 * dir(this.side), mates[to].across, from);
    else this.ball.kick(Math.sin(yaw) * 11, 0.4, Math.cos(yaw) * 11);
    this.touched();
    this.on.kick();
  }

  /** Roll the ball so that it arrives at a point. */
  private send(along: number, across: number, from: Spot, lift = 0.5): void {
    const d = Math.hypot(along - from.along, across - from.across) || 1;
    this.shoot((along - from.along) / d, (across - from.across) / d, Math.min(20, 5.5 + d * 0.78), lift);
  }

  private shoot(a: number, c: number, power: number, lift: number): void {
    const s = Math.sin(PITCH.yaw), k = Math.cos(PITCH.yaw);
    this.ball.kick((a * s + c * k) * power, lift, (a * k - c * s) * power);
  }

  public update(dt: number, player: { x: number; z: number; mover?: Mover }): void {
    this.ring.scale.setScalar(1 + Math.sin(performance.now() * 0.004) * 0.05);
    if (!this.running && !this.friendly) return;
    this.player = this.benched ? { along: 999, across: 999 } : onPitch(player.x, player.z);
    if (this.shown) return this.mirror(dt, player);
    const ball = onPitch(this.ball.pos.x, this.ball.pos.z);
    if (this.ball.celebrating) {
      this.wasCelebrating = true;
    } else {
      if (this.wasCelebrating) {
        this.wasCelebrating = false;
        this.lineUp();
        this.on.whistle();
        return;
      }
      this.left -= dt;
      if (this.left <= 0) return this.finish();
      if (this.free && (this.free.time -= dt) <= 0) this.free = null;
      this.bringBack(dt, ball);
    }
    this.play(dt, ball);
  }

  /** Show what the friend's browser reports, smoothly from one report to the next. */
  private mirror(dt: number, player: { x: number; z: number; mover?: Mover }): void {
    const shown = this.shown!, { now, mine } = shown, seat = mine.seat || -1, k = Math.min(1, dt * 11);
    shown.age += dt;
    this.left = Math.max(0, now.left - shown.age);
    [this.score[0], this.score[1]] = now.score;
    this.lastTouch = now.last;
    this.ball.linger(now.party ? 0.2 : 0);
    // Between two reports everybody goes on as they were
    const t = Math.min(0.25, shown.age), [x, y, z, vx, vy, vz] = now.ball;
    this.ball.show(dt, { x: x + vx * t, y: Math.max(0.15, y + vy * t), z: z + vz * t }, { x: vx, y: vy, z: vz }, now.holder === seat ? 0 : now.holder === 0 ? 99 : now.holder,
      player.mover ?? { x: player.x, z: player.z, vx: 0, vz: 0, r: 0.38, y: 0, yaw: 0, feet: true });
    this.men.forEach((m, i) => {
      if (m === mine || !now.men[i]) return;
      const [along, across, yaw, speed, pose] = now.men[i], s = yaw - PITCH.yaw, to = { along: along + Math.cos(s) * speed * t, across: across + Math.sin(s) * speed * t };
      const jump = Math.hypot(to.along - m.along, to.across - m.across) > 8 ? 1 : k;
      m.along += (to.along - m.along) * jump;
      m.across += (to.across - m.across) * jump;
      m.yaw += turnTo(m.yaw, yaw) * k;
      m.speed = speed;
      m.phase += dt * (speed > 3 ? 10.5 : 1.6 + speed * 3.4);
      m.tumble = pose === 2 ? Math.min(TUMBLE - 0.6, m.tumble + dt) || 0.001 : 0;
      m.kicking = pose === 1 ? 0.16 : 0;
      this.draw(m, dt, pose === 3, pose === 4);
    });
  }

  private finish(): void {
    if (this.friendly) {
      this.on.whistle();
      this.friendly = false;
      return this.watch(true);
    }
    const [h, g] = this.score;
    this.stop();
    this.on.whistle();
    this.on.end(h, g, reward(h, g));
  }

  private bringBack(dt: number, ball: Spot): void {
    const back = restart(ball, this.lastTouch);
    if (!back) {
      this.out = 0;
      return;
    }
    if (this.out === 0 && this.running) this.on.note(back.kind, back.side);
    this.out += dt;
    if (this.out < 0.8) return;
    this.out = 0;
    const p = fromPitch(back.at.along, back.at.across);
    this.ball.place(p.x, p.z);
    this.free = { side: back.side, time: 5 };
    this.lastTouch = back.side;
  }

  private play(dt: number, ball: Spot): void {
    const flying = this.ball.pos.y, men = this.squad;
    const s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw), v = this.ball.vel;
    const move = { along: v.x * s + v.z * c, across: v.x * c - v.z * s };
    const ahead = { along: ball.along + move.along * 0.45, across: ball.across + move.across * 0.45 };
    // Whoever plays with a friend leaves the ball to them when they are at it
    const onBall = (side: number) => this.running && [...(side === 0 ? [this.player] : []), ...men.filter((m) => m.seat && m.side === side)].some((p) => Math.hypot(p.along - ball.along, p.across - ball.across) < 2.6);
    const { holder } = this.ball, holds = holder === null ? null : this.manOf(holder)?.side ?? 0;
    const dead = this.ball.celebrating || this.out > 0;
    const chasers = [0, 1].map((side) => {
      if (dead || (this.free && this.free.side !== side) || onBall(side)) return null;
      return men.filter((m) => m.side === side && m.index > 0 && !m.tumble && !m.seat).reduce((p, q) => (Math.hypot(p.along - ahead.along, p.across - ahead.across) < Math.hypot(q.along - ahead.along, q.across - ahead.across) ? p : q));
    });

    for (const m of men) {
      if (m.seat) {
        this.follow(m, dt);
        continue;
      }
      if (m.tumble) {
        m.tumble += dt;
        m.speed = 0;
        if (m.tumble > TUMBLE) m.tumble = 0;
        continue;
      }
      if (this.ball.celebrating && this.party?.side === m.side && this.cheer(m, dt)) continue;
      const d = dir(m.side);
      m.wait = Math.max(0, m.wait - dt);
      m.kicking = Math.max(0, m.kicking - dt);
      const toBall = Math.hypot(ball.along - m.along, ball.across - m.across);
      let goal = station(m.index, m.side, ball), pace = m.index === 0 ? 4.6 : 4.4;
      if (m.index === 0) {
        const own = -d * PITCH.halfLength;
        // The keeper comes out for a slow ball near the goal
        if (!dead && Math.abs(ball.along - own) < 12 && Math.abs(ball.across) < 13 && Math.hypot(move.along, move.across) < 9 && !(this.free && this.free.side !== m.side)) {
          goal = ball;
          pace = 6;
        } else if (Math.abs(move.along) > 6 && Math.sign(move.along) === -d && Math.abs(ball.along - own) < 26) {
          // Step into the way of a shot
          const t = Math.abs((m.along - ball.along) / move.along);
          goal = { along: m.along, across: Math.max(-3.4, Math.min(3.4, ball.across + move.across * t)) };
          pace = 2.4;
        }
      } else if (chasers[m.side] === m) {
        goal = toBall < 3 ? ball : ahead;
        // Beaten in a tackle: a few slow steps before the chase goes on
        pace = m.wait > 0.95 ? 2.4 : m.side === 0 ? 7.4 : 6.75 + (this.rival?.strength ?? 0.6) * 0.6;
      } else if (this.free && this.free.side !== m.side && toBall < 7) {
        goal = { along: m.along + (m.along - ball.along), across: m.across + (m.across - ball.across) };
      }
      this.run(m, goal, pace, dt);

      const reach = m.index === 0 ? 1.1 : 0.95;
      if (dead || m.wait > 0 || toBall > reach || flying > (m.index === 0 ? 2.2 : 1.3) || (this.free && this.free.side !== m.side)) continue;
      // Nobody takes the ball from the feet of a team mate
      if (holds === m.side && this.running) continue;
      // Taking the ball from an opponent works only now and then; who fails is left behind for a moment
      if ((holds !== null || this.lastTouch !== m.side) && !this.free && m.index > 0 && Math.random() > TACKLE) {
        m.wait = 1.6;
        continue;
      }
      this.touch(m, ball);
    }

    // Elbow room
    for (const [i, a] of men.entries()) for (const b of [...men.slice(i + 1), null]) {
      const q = b ?? this.player, dx = a.along - q.along, dz = a.across - q.across, gap = Math.hypot(dx, dz);
      if (gap > 0.75 || gap < 0.001) continue;
      const push = (0.75 - gap) / 2;
      a.along += (dx / gap) * push * (b ? 1 : 2);
      a.across += (dz / gap) * push * (b ? 1 : 2);
      if (b) [b.along, b.across] = [b.along - (dx / gap) * push, b.across - (dz / gap) * push];
    }
    for (const m of men) this.draw(m, dt, this.ball.celebrating && this.party?.side === m.side && m.speed < 1.2 && !m.seat, m.to?.slide ?? false);
    this.ball.friends = men.filter((m) => m.seat).map((m) => ({ id: m.seat, ...fromPitch(m.along, m.across), vx: Math.sin(m.yaw) * m.speed, vz: Math.cos(m.yaw) * m.speed, r: 0.38, y: 0, yaw: m.yaw, grounded: m.to?.slide, feet: true }));
  }

  private draw(m: Footballer, dt: number, joy: boolean, slides: boolean): void {
    const p = fromPitch(m.along, m.across);
    m.body.setDetail(!this.benched && Math.hypot(m.along - this.player.along, m.across - this.player.across) < 13);
    m.body.root.position.set(p.x, GRASS, p.z);
    m.body.root.rotation.set(0, m.yaw, 0, 'YXZ');
    if (m.tumble) {
      const k = Math.min(1, m.tumble / 0.35, (TUMBLE - m.tumble) / 0.5);
      m.body.fall(k);
      // Forward over the leg that is in the way
      m.body.root.position.y += 0.16 * k;
      m.body.root.rotation.x = (Math.PI / 2) * k;
      return;
    }
    if (slides) return m.body.slideTackle(1);
    m.body.walk(m.phase, m.speed, dt);
    if (joy) m.body.dance(m.phase * 0.3 + m.index, true);
    if (m.kicking > 0) m.body.kick(1 - m.kicking / 0.32);
  }

  /** The man of a friend goes where their browser says. */
  private follow(m: Footballer, dt: number): void {
    m.kicking = Math.max(0, m.kicking - dt);
    if (!m.to) return;
    const to = onPitch(m.to.x, m.to.z), da = to.along - m.along, dc = to.across - m.across, d = Math.hypot(da, dc);
    // Catch up quickly, but nobody flies across the pitch
    const step = Math.min(d, Math.max(d * Math.min(1, dt * 12), Math.min(12, m.to.speed) * dt), 16 * dt);
    if (d > 0.001) {
      m.along += (da / d) * step;
      m.across += (dc / d) * step;
    }
    m.yaw += turnTo(m.yaw, m.to.yaw) * Math.min(1, dt * 14);
    m.speed = Math.min(12, m.to.speed);
    m.phase += dt * (m.speed > 3 ? 10.5 : 1.6 + m.speed * 3.4);
    if (m.to.slide) this.sliding(...(({ x, z }) => [x, z] as const)(fromPitch(m.along, m.across)), m.yaw, m);
  }

  /** After a goal: the scorer runs towards the corner flag, the others after them, and there they jump for joy. The keeper stays. */
  private cheer(m: Footballer, dt: number): boolean {
    if (m.index === 0) return false;
    const { hero, side } = this.party!, d = dir(side);
    if (m === hero) this.run(m, { along: d * (PITCH.halfLength - 7), across: Math.sign(m.across || 1) * (PITCH.halfWidth - 6) }, 6, dt);
    else {
      const to: Spot = hero ?? this.player, turn = m.index * 1.25;
      this.run(m, { along: to.along + Math.cos(turn) * 1.7, across: to.across + Math.sin(turn) * 1.7 }, 7.6, dt);
    }
    return true;
  }

  private run(m: Footballer, to: Spot, pace: number, dt: number): void {
    const da = to.along - m.along, dc = to.across - m.across, d = Math.hypot(da, dc);
    const want = d < 0.4 ? 0 : Math.min(pace, d * 2.2);
    m.speed += (want - m.speed) * Math.min(1, dt * 6);
    if (d > 0.05) {
      m.along += (da / d) * m.speed * dt;
      m.across += (dc / d) * m.speed * dt;
    }
    m.along = Math.max(-PITCH.halfLength - 1, Math.min(PITCH.halfLength + 1, m.along));
    m.across = Math.max(-PITCH.halfWidth - 1.5, Math.min(PITCH.halfWidth + 1.5, m.across));
    // Look where you run, or at the ball when standing
    const ball = onPitch(this.ball.pos.x, this.ball.pos.z);
    const face = m.speed > 1 ? Math.atan2(dc, da) : Math.atan2(ball.across - m.across, ball.along - m.along);
    m.yaw += turnTo(m.yaw, PITCH.yaw + face) * Math.min(1, dt * 9);
    m.phase += dt * (m.speed > 3 ? 10.5 : 1.6 + m.speed * 3.4);
  }

  /** Someone other than the player is on the ball: shoot, pass or run with it. */
  private touch(m: Footballer, ball: Spot): void {
    const d = dir(m.side);
    this.lastTouch = m.side;
    this.lastMan = m;
    this.free = null;
    m.wait = 0.45;
    const foes = this.squad.filter((o) => o.side !== m.side).map((o): Spot => o);
    const mates = this.squad.filter((o) => o.side === m.side && o !== m).map((o): Spot => o);
    if (this.running && !this.benched) (m.side === 0 ? mates : foes).push(this.player);
    const toGoal = Math.hypot(d * PITCH.halfLength - ball.along, ball.across);
    const pressed = foes.some((f) => Math.hypot(f.along - m.along, f.across - m.across) < 3.2);
    if (m.index === 0) {
      // Keepers get rid of it, now and then badly
      m.wait = 1.2;
      const to = bestPass(ball, null, mates, foes, m.side);
      if (to >= 0 && Math.random() < 0.75) this.send(mates[to].along, mates[to].across, ball, 3.5);
      else this.shoot(d, (Math.random() - 0.5) * 0.9, 18, 6);
    } else if (toGoal < 30 && Math.random() < (toGoal < 21 ? 0.95 : 0.55)) {
      const aim = (Math.random() - 0.5) * (PITCH.goalWidth + 1), a = d * PITCH.halfLength - ball.along, c = aim - ball.across, l = Math.hypot(a, c);
      this.shoot(a / l, c / l, 17 + Math.random() * 6, 1 + Math.random() * 3.4);
      m.wait = 0.9;
    } else {
      const to = Math.random() < (pressed ? 0.75 : 0.15) ? bestPass(ball, null, mates, foes, m.side) : -1;
      // Only passes that gain ground; back and forth in midfield no goal would ever be scored
      if (to >= 0 && (mates[to].along - ball.along) * d > 3) {
        this.send(mates[to].along + d * 2, mates[to].across, ball);
        m.wait = 0.8;
      } else {
        // Dribble towards the goal, away from the touchline
        const a = d * PITCH.halfLength - ball.along, c = -ball.across * 0.8 + (Math.random() - 0.5) * 12, l = Math.hypot(a, c) || 1;
        this.shoot(a / l, c / l, 7, 0.15);
        m.wait = 0.25;
        return;
      }
    }
    m.kicking = 0.32;
    this.on.kick();
  }
}
