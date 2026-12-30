import { turnTo } from '../gameplay/Fight';
import { CHURCH } from '../world/Church';
import { LASTS, gesture, type Gesture } from './Gestures';
import { CALLS, CHARACTERS, CHATS, MANNERS, one, say, type Line } from './Personality';
import type { Pedestrian } from './PlayerAndPeds';

/** Two people who have stopped to talk. */
export interface Chat {
  a: Pedestrian;
  b: Pedestrian;
  lines: (typeof CHATS)[number];
  /** The line being said, -1 while they are still walking up to each other. */
  at: number;
  left: number;
}

/** What somebody's character needs from one frame to the next. */
export interface Manner {
  doing: { what: Gesture; t: number; lasts: number } | null;
  /** Seconds until the next habit, the next chat, and until they may be cross again. */
  next: number;
  rest: number;
  cool: number;
  /** Where the head is turned, 0 straight ahead. */
  gaze: number;
  /** The player has hit them: they do not forget it. */
  grudge: boolean;
  /** The second half of a story, still to come. */
  punch: { line: Line; gesture: Gesture; left: number } | null;
  /** Seconds the player has their ear: one may still ask something else of them. */
  ear: number;
  /** Has had to jump out of the way of a car. */
  fright: boolean;
  chat: Chat | null;
  /** On the telephone: what one hears of it, how far they have got, and how it is held. */
  phone: { what: 'call' | 'text' | 'facetime'; lines: readonly Line[]; at: number; left: number; t: number; walks: boolean } | null;
  /** Seconds until it rings again. */
  ring: number;
  /** How far the arms have gone over to the way they are held when strolling. */
  held: number;
}
export const manner = (): Manner => ({ doing: null, next: Math.random() * 5, rest: 4 + Math.random() * 14, cool: 0, gaze: 0, grudge: false, punch: null, ear: 0, fright: false, chat: null, phone: null, ring: 3 + Math.random() * 55, held: 0 });

/** Metres between two who talk, from how far they see each other, and how many chats go on at once. */
export const CHAT = { stand: 1.15, meet: 6, most: 4 };
/** So long somebody walks towards a chat before they give it up. */
const PATIENCE = 7;
const LINE = 3.3;
/** Furthest the head turns, radians. */
const NECK = 1.15;

interface Me { x: number; z: number; speed: number; onFoot: boolean }
type Speak = (p: Pedestrian, text: string, seconds?: number) => void;

const at = (p: Pedestrian, q: { x: number; z: number }): number => Math.atan2(q.x - p.x, q.z - p.z);
const apart = (p: { x: number; z: number }, q: { x: number; z: number }): number => Math.hypot(p.x - q.x, p.z - q.z);

/** Turns a crowd of walkers into people: habits, looks, greetings, chats, grudges. Decides only; `PlayerAndPeds` moves them. */
export class Manners {
  public readonly chats: Chat[] = [];
  /** It rains on them. */
  public rain = false;
  private look = 0;

  constructor(private readonly speak: Speak) {}

  /** Somebody has nothing on their mind but the street. */
  public free(p: Pedestrian): boolean {
    return p.soul !== null && p.mood === 'calm' && p.knockedDown <= 0 && p.fleeing <= 0 && !p.robbed && !p.child && !p.gone && !p.jog && !p.guest && p.stagger <= 0;
  }

  public do(p: Pedestrian, what: Gesture): void {
    p.manner.doing = { what, t: 0, lasts: LASTS[what] };
  }

  /** Has the player their ear, with the whole story told? Then something else may come up. */
  public told(p: Pedestrian): boolean {
    return p.soul === null || p.jog !== null || p.guest || (p.manner.ear > 0 && !p.manner.punch);
  }

  /** Once per frame, before the people themselves: ends chats and begins new ones. */
  public update(dt: number, people: readonly Pedestrian[]): void {
    for (let i = this.chats.length - 1; i >= 0; i--) if (!this.goOn(this.chats[i], dt)) this.end(i);
    if ((this.look -= dt) > 0) return;
    this.look = 0.7;
    if (this.chats.length >= CHAT.most || this.rain) return;
    const open = people.filter((p) => p.mesh.visible && this.free(p) && !p.manner.chat && !p.manner.phone && p.manner.rest <= 0 && p.manner.ear <= 0 && !p.passer);
    for (const a of open) for (const b of open) {
      if (a === b || apart(a, b) > CHAT.meet || Math.random() > CHARACTERS[a.soul!.kind].social * CHARACTERS[b.soul!.kind].social) continue;
      const chat: Chat = { a, b, lines: one(CHATS), at: -1, left: PATIENCE };
      a.manner.chat = b.manner.chat = chat;
      this.chats.push(chat);
      this.do(a, 'wave');
      return;
    }
  }

  private goOn(c: Chat, dt: number): boolean {
    if (!this.free(c.a) || !this.free(c.b) || !c.a.mesh.visible || !c.b.mesh.visible || this.rain) return false;
    c.left -= dt;
    if (c.at < 0) {
      if (apart(c.a, c.b) > CHAT.stand + 0.35) return c.left > 0;
      c.left = 0;
    }
    if (c.left > 0) return true;
    c.at++;
    if (c.at > c.lines.length) return false;
    const [who, other] = c.at % 2 ? [c.b, c.a] : [c.a, c.b];
    if (c.at === c.lines.length) {
      this.speak(who, say(MANNERS.bye()));
      this.do(who, 'wave');
      this.do(other, CHARACTERS[other.soul!.kind].hello);
      c.left = 1.8;
      return true;
    }
    const [line, how] = c.lines[c.at];
    this.speak(who, say(line), LINE - 0.3);
    this.do(who, how);
    // The other one listens, each in their way
    this.do(other, how === 'laugh' ? 'laugh' : other.soul!.kind === 'grump' ? 'crossed' : Math.random() < 0.6 ? 'nod' : 'akimbo');
    c.left = LINE;
    return true;
  }

  private end(i: number): void {
    const [c] = this.chats.splice(i, 1);
    for (const p of [c.a, c.b]) {
      p.manner.chat = null;
      p.manner.rest = 25 + Math.random() * 45;
      p.idle = 0;
      p.turnTimer = 3;
    }
    // Off they go, each their own way
    c.a.yaw = at(c.a, c.b) + Math.PI + (Math.random() - 0.5);
    c.b.yaw = at(c.b, c.a) + Math.PI + (Math.random() - 0.5);
  }

  /** The player says hello and stays: a story, or a cold shoulder. */
  public talk(p: Pedestrian, me: { x: number; z: number }): void {
    const m = p.manner, soul = p.soul!;
    p.yaw = at(p, me);
    p.idle = Math.max(p.idle, 8);
    m.phone = null;
    m.ear = 8;
    m.rest = Math.max(m.rest, 12);
    const i = this.chats.findIndex((c) => c === m.chat);
    if (i >= 0) this.end(i);
    p.yaw = at(p, me);
    p.idle = 8;
    if (m.grudge) {
      this.speak(p, say(MANNERS.grudge()), 3);
      return this.do(p, soul.kind === 'shy' ? 'aside' : 'finger');
    }
    const { talks } = CHARACTERS[soul.kind], [first, then, how, last] = talks[soul.story++ % talks.length];
    this.speak(p, say(first), 3.4);
    this.do(p, how);
    m.punch = { line: then, gesture: last, left: 3.5 };
  }

  /** They greet the player in passing, with the words given or in their own. */
  public greet(p: Pedestrian, words: string | null): void {
    const c = CHARACTERS[p.soul!.kind];
    this.speak(p, p.manner.grudge ? say(MANNERS.grudge()) : words ?? say(one(c.greets)), 3);
    this.do(p, p.manner.grudge ? 'finger' : c.hello);
    p.idle = Math.max(p.idle, c.pace > 1.2 ? 0.6 : 2);
  }

  /** One calm person for one frame: which way and how fast they want to go, or `null` for wherever they were going. */
  public steer(p: Pedestrian, dt: number, me: Me): { yaw: number | null; speed: number } | null {
    const m = p.manner;
    if (!p.soul) return null;
    const { kind } = p.soul, c = CHARACTERS[kind], away = apart(p, me);
    m.next -= dt;
    m.rest -= dt;
    m.cool = Math.max(0, m.cool - dt);
    if (!m.phone) m.ring -= dt;
    m.ear = away < 4 ? Math.max(0, m.ear - dt) : 0;
    if (m.fright) {
      m.fright = false;
      m.phone = null;
      this.speak(p, say(MANNERS.car()), 3);
      this.do(p, kind === 'shy' ? 'palm' : 'fist');
      p.idle = 2.4;
      return { yaw: at(p, me), speed: 0 };
    }
    if (m.punch && (m.punch.left -= dt) <= 0) {
      if (away < 9) {
        this.speak(p, say(m.punch.line), 3.6);
        this.do(p, m.punch.gesture);
      }
      m.punch = null;
    }
    if (m.chat) {
      const other = m.chat.a === p ? m.chat.b : m.chat.a, d = apart(p, other);
      return { yaw: at(p, other), speed: d > CHAT.stand + 0.2 ? p.speed * 0.85 : 0 };
    }
    // Walked into: everybody takes it in their own way
    if (me.onFoot && away < 0.7 && me.speed > 1.5 && m.cool <= 0) {
      m.cool = 6;
      m.phone = null;
      this.speak(p, say(one(c.bumped)), 2.8);
      this.do(p, c.cross);
      p.idle = 1.8;
      return { yaw: at(p, me), speed: 0 };
    }
    if (m.ear > 0) return { yaw: at(p, me), speed: 0 };
    if (this.rain) {
      if (p.idle > 0) p.idle = 0;
      if (m.next <= 0) {
        m.next = 6 + Math.random() * 10;
        if (p.saying <= 0 && Math.random() < 0.3) this.speak(p, say(MANNERS.rain()));
      }
      return { yaw: null, speed: p.speed * (p.body.dry ? 1.15 : 1.7) };
    }
    if (!m.phone && m.ring <= 0) this.ring(p);
    if (m.phone) return this.onThePhone(p, dt, away);
    if (p.idle > 0.5 && m.next <= 0 && !m.doing) {
      m.next = 1.5 + Math.random() * 5;
      this.do(p, p.soul.old && apart(p, { x: CHURCH.gate[0], z: CHURCH.gate[1] }) < 32 && Math.random() < 0.25 ? 'bless' : p.soul.old && Math.random() < 0.3 ? 'back' : one(c.habits));
    }
    return null;
  }

  /** Somebody rings, writes, or wants to be seen. The old ones have a telephone too, but rarely the kind with a camera. */
  private ring(p: Pedestrian): void {
    const m = p.manner, { kind, old } = p.soul!, seen = old ? 0.12 : kind === 'dandy' || kind === 'chatty' ? 0.6 : 0.35;
    m.ring = (old ? 90 : kind === 'busy' ? 25 : 45) + Math.random() * 70;
    const what = Math.random() < seen ? 'facetime' : Math.random() < (kind === 'shy' ? 0.8 : 0.35) ? 'text' : 'call';
    m.phone = { what, lines: one(CALLS[what]), at: -1, left: 1.2, t: 0, walks: Math.random() < 0.55 };
    m.doing = null;
  }

  private onThePhone(p: Pedestrian, dt: number, away: number): { yaw: null; speed: number } {
    const m = p.manner, f = m.phone!;
    f.t += dt;
    if ((f.left -= dt) <= 0) {
      f.at++;
      f.left = 4.4;
      if (f.at >= f.lines.length) m.phone = null;
      else if (away < 24) this.speak(p, say(f.lines[f.at]), 3.4);
    }
    return { yaw: null, speed: f.walks ? p.speed * (f.what === 'call' ? 0.8 : 0.55) : 0 };
  }

  /** The picture: arms and head, laid over walking. `speed` as they walk now. */
  public pose(p: Pedestrian, dt: number, speed: number, me: Me): void {
    const m = p.manner, { body } = p, { soul } = p;
    if (!soul) return;
    const c = CHARACTERS[soul.kind], calm = this.free(p);
    // The way they hold themselves while they stroll; whoever runs swings the arms
    const habit = calm && !m.doing && !m.phone && speed > 0.2 && speed < 2.4 ? (this.rain && !p.body.dry && p.body.style.hairStyle !== 'cap' ? 'cover' : c.stroll) : null;
    m.held += ((habit ? 1 : 0) - m.held) * Math.min(1, dt * 4);
    if (soul.old) body.gesture({ spine: [0.13, 0, 0] }, 0.8);
    if (habit && m.held > 0.02) body.gesture(gesture(habit, p.phase * 0.3), m.held * 0.92);
    if (m.doing) {
      const d = m.doing;
      d.t += dt;
      // Settled poses end when they set off
      if (!calm || (speed > 1.6 && d.lasts > 3)) d.lasts = Math.min(d.lasts, d.t + 0.25);
      const k = Math.min(1, d.t / 0.28, (d.lasts - d.t) / 0.3);
      if (k > 0) body.gesture(gesture(d.what, d.t), k * k * (3 - 2 * k));
      if (d.t >= d.lasts) m.doing = null;
    }
    if (m.phone && !calm) m.phone = null;
    if (m.phone) body.gesture(gesture(m.phone.what, m.phone.t), Math.min(1, m.phone.t / 0.5));
    const showing = m.phone?.what ?? m.doing?.what ?? (m.held > 0.5 ? habit : null);
    body.phone(showing === 'call' || showing === 'text' || showing === 'facetime');
    const other = m.chat && (m.chat.a === p ? m.chat.b : m.chat.a), away = apart(p, me);
    let to = 0;
    if (calm && m.doing?.what !== 'text' && !m.phone) {
      if (other) to = turnTo(p.yaw, at(p, other));
      else if (away < c.notices || m.grudge && away < 12) {
        to = turnTo(p.yaw, at(p, me));
        // Behind their back they notice nobody
        if (Math.abs(to) > 2) to = 0;
        // The shy ones look, and look away
        if (soul.kind === 'shy' && m.ear <= 0) to *= Math.sin(p.phase * 0.4 + away * 1.3) > 0.2 ? 1 : -0.4;
      }
    }
    m.gaze += (Math.max(-NECK, Math.min(NECK, to)) - m.gaze) * Math.min(1, dt * 5);
    if (Math.abs(m.gaze) > 0.01) body.lookAt(m.gaze);
  }
}
