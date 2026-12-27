import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from '../entities/Humanoid';
import { GRASS, PITCH } from '../world/Stadium';
import { type Football, fromPitch, onPitch } from './Football';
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
}

export interface MatchEvents {
  kick: () => void;
  whistle: () => void;
  note: (kind: 'throw' | 'corner' | 'goalkick' | 'foul', side: Side) => void;
  end: (home: number, guests: number, reward: number) => void;
}

/** Chance to win the ball at one attempt. */
const TACKLE = 0.3;
/** Seconds a tackled player needs to be up again, and seconds the ball rests after a goal, for the celebration. */
const TUMBLE = 1.7, PARTY_TIME = 5.5;

/** Where the player signs up: by the touchline on the side of the stand. */
export const SIGN_UP = fromPitch(8, -28.4);

/** Six against six on the real pitch: by day the teams play for themselves, and the player can join for a match of three minutes. The opponents are invented and simply called guests. */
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

  constructor(private readonly ball: Football, private readonly on: MatchEvents) {
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.07, 6, 36), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.85 }));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.set(SIGN_UP.x, 0.14, SIGN_UP.z);
    this.group.add(this.ring);
  }

  public nearSignUp(x: number, z: number): boolean {
    return !this.running && Math.hypot(x - SIGN_UP.x, z - SIGN_UP.z) < 3;
  }

  /** Begin; returns where the player lines up. */
  public start(): { x: number; z: number; yaw: number } {
    if (!this.men.length) this.recruit();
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

  public stop(): void {
    this.running = false;
    this.ring.visible = true;
    for (const m of this.men) m.body.root.visible = false;
    this.ball.kickOff();
  }

  /** By day the teams play whenever somebody is near enough to see them; at night the pitch is empty. Called every frame. */
  public watch(on: boolean): void {
    if (this.running || on === this.friendly) return;
    this.friendly = on;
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
    return this.friendly ? this.men : this.men.filter((m) => !m.extra);
  }

  private recruit(): void {
    for (const side of [0, 1] as Side[]) FORMATION.forEach((_, index) => {
      const kit = side === 0 ? HOME_KIT : GUEST_KIT;
      const look = villagerLook(200 + side * 40 + index * 2);
      const body = new Humanoid({ ...look, height: 1.72 + ((index * 5 + side * 3) % 7) * 0.025, girth: 0.97, hairStyle: look.hairStyle === 'cap' ? 'short' : look.hairStyle, ...kit, ...(index === 0 ? KEEPERS[side] : {}) });
      this.group.add(body.root);
      this.men.push({ side, index, body, along: 0, across: 0, yaw: 0, phase: index, speed: 0, wait: 0, kicking: 0, tumble: 0, extra: side === 0 && index === FORMATION.length - 1 });
    });
  }

  private lineUp(): void {
    for (const m of this.men) {
      const f = FORMATION[m.index], d = dir(m.side);
      m.along = f.along * d;
      m.across = f.across * d;
      m.yaw = PITCH.yaw + (m.side ? Math.PI : 0);
      m.wait = m.kicking = m.speed = m.tumble = 0;
      m.body.root.visible = this.friendly || !m.extra;
    }
    this.party = null;
    this.ball.place(PITCH.x, PITCH.z);
    this.free = { side: this.kickOffFor, time: 4 };
    this.lastTouch = this.kickOffFor;
    this.out = 0;
  }

  /** The player touched the ball. */
  public touched(): void {
    this.lastTouch = 0;
    this.lastMan = null;
    this.free = null;
  }

  /** `end`: +1 is the goal the home team attacks. */
  public goal(end: 1 | -1): void {
    const by: Side = end > 0 ? 0 : 1;
    this.score[by]++;
    this.kickOffFor = by === 0 ? 1 : 0;
    this.party = { side: by, hero: this.lastMan?.side === by ? this.lastMan : null };
    // An own goal is nobody's glory: they gather round the first in the attack
    if (!this.party.hero && (by === 1 || this.friendly || this.lastMan)) this.party.hero = this.men.find((m) => m.side === by && m.index === 4)!;
    this.ball.linger(PARTY_TIME);
    this.on.whistle();
  }

  /** The guests have the ball: Q goes in for it instead of passing. */
  public get theirs(): boolean {
    return this.lastTouch === 1 && !this.ball.held;
  }

  /** A slide begins; it counts once. */
  public slide(): void {
    this.slid = false;
  }

  /** Every frame of a slide: does the foot meet the ball, or the legs of an opponent? */
  public sliding(x: number, z: number, yaw: number): 'ball' | 'foul' | null {
    if (!this.running || this.slid || this.ball.celebrating || this.out > 0 || this.free?.side === 1) return null;
    const at = onPitch(x + Math.sin(yaw) * 0.75, z + Math.cos(yaw) * 0.75), foes = this.men.filter((m) => m.side === 1 && !m.tumble);
    const { what, foe } = slideMeets(at, onPitch(this.ball.pos.x, this.ball.pos.z), this.ball.pos.y, foes);
    if (!what) return null;
    this.slid = true;
    const man = foes[foe] as Footballer | undefined;
    if (man) man.tumble = 0.001;
    if (what === 'ball') {
      // It stays near, so that one can pick it up after getting to one's feet
      this.ball.kick(Math.sin(yaw) * 5, 0.6, Math.cos(yaw) * 5);
      this.touched();
      this.on.kick();
      // Beaten, all of them near
      for (const m of foes) if (Math.hypot(m.along - at.along, m.across - at.across) < 3) m.wait = Math.max(m.wait, 1.3);
      return what;
    }
    const inside = (v: number, most: number) => Math.max(-most, Math.min(most, v));
    const spot = fromPitch(inside(man!.along, PITCH.halfLength - 1), inside(man!.across, PITCH.halfWidth - 1));
    this.ball.place(spot.x, spot.z);
    this.ball.shy(2.5);
    this.free = { side: 1, time: 5 };
    this.lastTouch = 1;
    this.lastMan = man!;
    this.on.whistle();
    this.on.note('foul', 1);
    return what;
  }

  /** Long pass through the air to the mate the player looks at, else thirty metres ahead. */
  public passLong(x: number, z: number, yaw: number): void {
    const from = onPitch(x, z), rel = yaw - PITCH.yaw, aim = { along: Math.cos(rel), across: Math.sin(rel) };
    const mates = this.men.filter((m) => m.side === 0 && !m.extra), to = bestPass(from, aim, mates, this.men.filter((m) => m.side === 1), 0, LONG);
    const at = to >= 0 ? { along: mates[to].along + 2, across: mates[to].across } : { along: from.along + aim.along * 30, across: from.across + aim.across * 30 };
    const ball = onPitch(this.ball.pos.x, this.ball.pos.z), a = at.along - ball.along, c = at.across - ball.across, d = Math.hypot(a, c) || 1, { power, lift } = highBall(d);
    this.shoot(a / d, c / d, power, lift);
    this.touched();
    this.on.kick();
  }

  /** Short pass by the player along the ground: to the mate they look at, else straight ahead. */
  public pass(x: number, z: number, yaw: number): void {
    const from = onPitch(x, z), rel = yaw - PITCH.yaw;
    const mates = this.men.filter((m) => m.side === 0 && !m.extra);
    const to = bestPass(from, { along: Math.cos(rel), across: Math.sin(rel) }, mates, this.men.filter((m) => m.side === 1), 0, SHORT);
    if (to >= 0) this.send(mates[to].along + 1.5, mates[to].across, from);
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

  public update(dt: number, player: { x: number; z: number }): void {
    this.ring.scale.setScalar(1 + Math.sin(performance.now() * 0.004) * 0.05);
    if (!this.running && !this.friendly) return;
    this.player = onPitch(player.x, player.z);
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
    const playerOnBall = this.running && Math.hypot(this.player.along - ball.along, this.player.across - ball.across) < 2.6;
    const dead = this.ball.celebrating || this.out > 0;
    const chasers = [0, 1].map((side) => {
      if (dead || (this.free && this.free.side !== side) || (side === 0 && playerOnBall)) return null;
      return men.filter((m) => m.side === side && m.index > 0 && !m.tumble).reduce((p, q) => (Math.hypot(p.along - ahead.along, p.across - ahead.across) < Math.hypot(q.along - ahead.along, q.across - ahead.across) ? p : q));
    });

    for (const m of men) {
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
        pace = m.wait > 0.95 ? 2.4 : m.side === 0 ? 7.4 : 7.1;
      } else if (this.free && this.free.side !== m.side && toBall < 7) {
        goal = { along: m.along + (m.along - ball.along), across: m.across + (m.across - ball.across) };
      }
      this.run(m, goal, pace, dt);

      const reach = m.index === 0 ? 1.1 : 0.95;
      if (dead || m.wait > 0 || toBall > reach || flying > (m.index === 0 ? 2.2 : 1.3) || (this.free && this.free.side !== m.side)) continue;
      // Nobody takes the ball from the feet of a team mate
      const { held } = this.ball;
      if (held && this.running && m.side === 0) continue;
      // Taking the ball from an opponent works only now and then; who fails is left behind for a moment
      if ((held || this.lastTouch !== m.side) && !this.free && m.index > 0 && Math.random() > TACKLE) {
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
    for (const m of men) {
      const p = fromPitch(m.along, m.across);
      m.body.setDetail(Math.hypot(m.along - this.player.along, m.across - this.player.across) < 13);
      m.body.root.position.set(p.x, GRASS, p.z);
      m.body.root.rotation.set(0, m.yaw, 0, 'YXZ');
      if (m.tumble) {
        const k = Math.min(1, m.tumble / 0.35, (TUMBLE - m.tumble) / 0.5);
        m.body.fall(k);
        // Forward over the leg that is in the way
        m.body.root.position.y += 0.16 * k;
        m.body.root.rotation.x = (Math.PI / 2) * k;
        continue;
      }
      m.body.walk(m.phase, m.speed, dt);
      if (this.ball.celebrating && this.party?.side === m.side && m.speed < 1.2) m.body.dance(m.phase * 0.3 + m.index, true);
      if (m.kicking > 0) m.body.kick(1 - m.kicking / 0.32);
    }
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
    if (this.running) (m.side === 0 ? mates : foes).push(this.player);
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
