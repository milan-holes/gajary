import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from '../entities/Humanoid';
import { stance } from '../entities/Moves';
import type { Speech } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import { GRASS, PITCH, benchSeat } from '../world/Stadium';
import { turnTo } from './Fight';
import { fromPitch, onPitch } from './Football';
import { GUEST_KIT, HOME_KIT } from './FootballMatch';
import type { Side, Spot } from './MatchRules';

/** A round referee, as the user wished: black shirt, yellow trim, and not much wind. */
const REFEREE: Partial<Look> = { build: 'm', height: 1.72, girth: 1.5, hairStyle: 'bald', beard: true, top: 0x17181c, accent: 0xe7d62e, trim: 0xe7d62e, sleeves: 'short', bottoms: 0x17181c, lower: 'shorts', socks: 0x17181c, shoes: 0x0f0f11 };
const COACH: Partial<Look>[] = [
  { build: 'm', height: 1.76, girth: 1.18, hairStyle: 'cap', hair: 0x6b6660, beard: true, top: 0x1c45b4, accent: 0xd0242b, sleeves: 'long', bottoms: 0x1b2440, lower: 'trousers', shoes: 0xf0f0ee },
  { build: 'm', height: 1.8, girth: 1.02, hairStyle: 'short', beard: false, top: 0x4a4d52, accent: 0xe07a2c, sleeves: 'long', bottoms: 0x2a2c30, lower: 'trousers', shoes: 0xf0f0ee },
];
/** Where the trainers stand, by the touchline in front of their benches. */
const touchline = (i: number): Spot => ({ along: i ? -16 : 17, across: -PITCH.halfWidth - 1.6 });
export const coachAt = (): { x: number; z: number } => fromPitch(touchline(0).along, touchline(0).across);

/** How fast he runs, how long he can, and how long he has to stand bent over afterwards, s. */
const PACE = 5.1, WIND = 7, REST = 3.2;
/** He keeps this far from the ball, m. */
const CLEAR = 6;

interface Body { body: Humanoid; along: number; across: number; yaw: number; phase: number; speed: number }

/** Those at a match who do not play: referee, two trainers, substitutes on both benches. They follow the match and never touch it. All of them are invented. */
export class MatchStaff {
  public readonly group = new THREE.Group();
  private referee: Body | null = null;
  private coaches: Body[] = [];
  private subs: { body: Humanoid; at: { x: number; z: number; yaw: number }; side: Side; phase: number }[] = [];
  private time = 0;
  private wind = WIND;
  private rest = 0;
  private whistling = 0;
  private card = 0;
  private readonly paper: THREE.Mesh;
  private said: { who: 'coach' | 'ref' | 'sub'; text: string; left: number } | null = null;
  private quiet = 4;
  /** A seat on the home bench that belongs to the player. */
  public seatTaken = false;

  constructor() {
    this.group.visible = false;
    this.paper = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.105, 0.006).translate(0, -0.36, 0.02), new THREE.MeshBasicMaterial({ color: 0xf5d90a }));
  }

  private build(): void {
    const put = (look: Partial<Look>, seed: number): Humanoid => {
      const b = new Humanoid({ ...villagerLook(seed), ...look });
      this.group.add(b.root);
      return b;
    };
    this.referee = { body: put(REFEREE, 610), along: -3, across: -6, yaw: PITCH.yaw, phase: 0, speed: 0 };
    this.referee.body.attach('foreR', this.paper);
    this.coaches = COACH.map((look, i) => ({ body: put(look, 620 + i), ...touchline(i), yaw: PITCH.yaw + Math.PI / 2, phase: i * 2, speed: 0 }));
    for (const side of [0, 1] as Side[]) for (let i = 0; i < 4; i++) {
      this.subs.push({ body: put({ ...(side ? GUEST_KIT : HOME_KIT), hairStyle: i === 2 ? 'bald' : 'short', hair: [0x2b1d14, 0x6a4a2c, 0x1c1a19, 0xa87f4e][i], build: 'm', ...(i === 1 && side === 0 ? { girth: 1.25 } : {}) }, 640 + side * 20 + i * 3), at: benchSeat(side, i), side, phase: i * 1.9 + side });
    }
  }

  public whistle(what: 'whistle' | 'foul'): void {
    this.whistling = 1.3;
    this.rest = 0;
    if (what === 'foul') {
      this.card = 2.6;
      this.speak('ref', tr('Aby si vedel! Žltá!', 'Just so you know! Yellow!'));
    }
  }

  public speak(who: 'coach' | 'ref' | 'sub', text: string, left = 3.2): void {
    this.said = { who, text, left };
  }

  /** `game`: `null` while nobody plays, then only the home trainer is there with his substitutes (`squad`). */
  public update(dt: number, game: { ball: Spot; resting: boolean; score: readonly [number, number] } | null, squad: boolean, me: { x: number; z: number }): void {
    const near = Math.hypot(PITCH.x - me.x, PITCH.z - me.z) < 130;
    this.group.visible = near && (game !== null || squad);
    if (!this.group.visible) return;
    if (!this.referee) this.build();
    this.time += dt;
    const spot = onPitch(me.x, me.z), away = (a: number, c: number) => Math.hypot(a - spot.along, c - spot.across);
    this.referee!.body.root.visible = game !== null;
    if (game) this.judge(dt, game.ball, game.resting, away);
    this.coaches.forEach((c, i) => {
      c.body.root.visible = game !== null || i === 0;
      if (c.body.root.visible) this.direct(c, i, dt, game?.ball ?? null, spot, away(c.along, c.across));
    });
    this.subs.forEach((s, i) => {
      s.body.root.visible = (game !== null || s.side === 0) && !(this.seatTaken && i === 3);
      if (!s.body.root.visible) return;
      const at = onPitch(s.at.x, s.at.z);
      s.body.setDetail(away(at.along, at.across) < 13);
      s.body.root.position.set(s.at.x, 0.03, s.at.z);
      const look = game ? Math.atan2(game.ball.along - at.along, game.ball.across - at.across) : Math.sin(this.time * 0.3 + s.phase) * 0.5;
      s.body.root.rotation.y = s.at.yaw;
      s.body.sit(this.time + s.phase, 0.47, Math.max(0, Math.sin(this.time * 0.5 + s.phase)) * 0.6, Math.max(-0.9, Math.min(0.9, look)));
      // The second one of ours has brought something to eat
      if (i === 1) s.body.drink(Math.max(0, Math.sin(this.time * 0.8) - 0.5) * 2);
    });
    this.talk(dt, game);
  }

  private place(b: Body, dt: number): void {
    const p = fromPitch(b.along, b.across);
    b.body.root.position.set(p.x, GRASS, p.z);
    b.body.root.rotation.y = b.yaw;
    b.phase += dt * (b.speed > 3 ? 10.8 : 1.6 + b.speed * 3.4);
    b.body.walk(b.phase, b.speed, dt);
  }

  /** The referee trots after the ball, beside it and behind it, until he runs out of breath. */
  private judge(dt: number, ball: Spot, resting: boolean, away: (a: number, c: number) => number): void {
    const r = this.referee!, side = ball.across > 4 ? -1 : 1;
    const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v)), to = { along: clamp(ball.along * 0.86 - 5, PITCH.halfLength - 5), across: clamp(ball.across + side * 9, PITCH.halfWidth - 3) };
    let da = to.along - r.along, dc = to.across - r.across;
    const d = Math.hypot(da, dc), ba = r.along - ball.along, bc = r.across - ball.across, b = Math.hypot(ba, bc);
    // Out of the way of the ball first
    if (b < CLEAR && b > 0.01) [da, dc] = [ba, bc];
    this.whistling = Math.max(0, this.whistling - dt);
    this.card = Math.max(0, this.card - dt);
    this.rest = Math.max(0, this.rest - dt);
    const still = this.rest > 0 || this.whistling > 0 || this.card > 0 || resting, want = still || (d < 2 && b >= CLEAR) ? 0 : Math.min(PACE, Math.max(d, CLEAR - b + 1) * 0.9), l = Math.hypot(da, dc) || 1;
    r.speed += (want - r.speed) * Math.min(1, dt * 3);
    r.along += (da / l) * r.speed * dt;
    r.across += (dc / l) * r.speed * dt;
    this.wind = Math.min(WIND, this.wind + dt * (r.speed > 3 ? -1 : 0.9));
    if (this.wind <= 0 && b > CLEAR) {
      this.rest = REST;
      this.wind = WIND;
      if (Math.random() < 0.6) this.speak('ref', [tr('Uf… počkajte…', 'Phew… wait…'), tr('To… kto… vymyslel… také veľké ihrisko…', 'Who… made… this pitch… so big…'), tr('Chlapi, pomalšie!', 'Slow down, lads!')][Math.floor(Math.random() * 3)]);
    }
    const face = r.speed > 1 ? Math.atan2(dc, da) : Math.atan2(-bc, -ba);
    r.yaw += turnTo(r.yaw, PITCH.yaw + face) * Math.min(1, dt * 6);
    r.body.setDetail(away(r.along, r.across) < 14);
    this.place(r, dt);
    this.paper.visible = this.card > 0;
    if (this.card > 0) {
      const p = stance(0.02, 0.1);
      p.turn.armR = [-2.75, 0, -0.12];
      p.turn.foreR = [-0.1, 0, 0];
      p.turn.armL = [0.25, 0, 0.72];
      p.turn.foreL = [-0.45, 0, -1.5];
      r.body.take(p);
    } else if (this.whistling > 0) {
      const p = stance(0.02, 0.08);
      p.turn.armR = [-1.15, 0, -0.1];
      p.turn.foreR = [-2.05, 0, 0.42];
      p.turn.armL = [-1.5, 0, 0.5];
      p.turn.foreL = [-0.05, 0, 0];
      r.body.take(p);
    } else if (this.rest > 0) {
      // Hands on the knees, shoulders heaving
      const p = stance(0.34, 0.16), puff = Math.sin(this.time * 7) * 0.05;
      p.turn.spine = [0.82 + puff, 0, 0];
      p.turn.head = [-0.45 - puff, 0, 0];
      p.turn.armL = [-0.95, 0, 0.12];
      p.turn.armR = [-0.95, 0, -0.12];
      p.turn.foreL = p.turn.foreR = [-0.2, 0, 0];
      r.body.take(p);
    }
  }

  /** A trainer walks up and down his line, waves and shouts. */
  private direct(c: Body, i: number, dt: number, ball: Spot | null, me: Spot, near: number): void {
    const base = touchline(i), to = ball ? base.along + Math.sin(this.time * 0.23 + i * 2) * 5 : base.along, d = to - c.along, talks = i === 0 && near < 3;
    const want = talks || Math.abs(d) < 0.4 ? 0 : 1.3;
    c.speed += (want - c.speed) * Math.min(1, dt * 5);
    c.along += Math.sign(d) * c.speed * dt;
    const look = talks ? me : ball ?? { along: base.along, across: 0 }, face = c.speed > 0.6 ? (d > 0 ? 0 : Math.PI) : Math.atan2(look.across - c.across, look.along - c.along);
    c.yaw += turnTo(c.yaw, PITCH.yaw + face) * Math.min(1, dt * 6);
    c.body.setDetail(near < 14);
    this.place(c, dt);
    if (c.speed > 0.6) return;
    const mood = Math.floor(this.time / 3.5 + i * 2) % 4;
    if (talks || mood === 0) c.body.chat(this.time, 0.8);
    else if (mood === 1 && ball) c.body.clap(this.time);
    else if (mood === 2 && ball) {
      const p = stance(0.05, 0.12), wave = Math.sin(this.time * 7) * 0.25;
      p.turn.armR = [-1.9 + wave, 0, -0.35];
      p.turn.foreR = [-0.5 - wave, 0, 0];
      p.turn.armL = [0.25, 0, 0.72];
      p.turn.foreL = [-0.45, 0, -1.5];
      c.body.take(p);
    }
  }

  private talk(dt: number, game: { score: readonly [number, number] } | null): void {
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    if (this.said || !game || (this.quiet -= dt) > 0) return;
    this.quiet = 3 + Math.random() * 5;
    const behind = game.score[1] > game.score[0], one = (l: string[]) => l[Math.floor(Math.random() * l.length)], n = Math.random();
    if (n < 0.55) this.speak('coach', one(behind ? [tr('Kde je obrana?! Na káve?!', 'Where is the defence?! Having coffee?!'), tr('Behajte, nie ste na dovolenke!', 'Run, you are not on holiday!')] : [tr('Po zemi! Hrajte po zemi!', 'On the ground! Play it on the ground!'), tr('Krídlo! Kde mám krídlo?', 'The wing! Where is my winger?'), tr('Dobre, chlapi! Guláš bude!', 'Good, lads! There will be goulash!')]));
    else if (n < 0.8) this.speak('ref', one([tr('Ja som to videl! Asi.', 'I saw that! I think.'), tr('Hrá sa ďalej!', 'Play on!'), tr('Nekričte na mňa, som z vedľajšej dediny!', 'Do not shout at me, I am from the next village!')]));
    else this.speak('sub', one([tr('Tréner, ja už som rozcvičený!', 'Coach, I am warmed up!'), tr('Kto mi zjedol klobásu?', 'Who ate my sausage?'), tr('Aspoň sedím v tieni.', 'At least I sit in the shade.')]));
  }

  /** Where the home trainer stands at the moment. */
  public get coach(): { x: number; z: number } {
    const c = this.coaches[0];
    return c ? fromPitch(c.along, c.across) : coachAt();
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    if (!this.said || !this.group.visible) return [];
    const { who, text } = this.said, r = this.referee!, at = who === 'coach' ? this.coach : who === 'ref' ? fromPitch(r.along, r.across) : this.subs[1].at;
    return Math.hypot(at.x - me.x, at.z - me.z) < (who === 'ref' ? 26 : 34) ? [{ x: at.x, y: who === 'sub' ? 1.65 : 2.1, z: at.z, text }] : [];
  }

  /** For the tests and the map: where the referee is on the pitch. */
  public get judgeAt(): Spot | null {
    return this.referee && { along: this.referee.along, across: this.referee.across };
  }
}
