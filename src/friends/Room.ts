import { tidyName } from '../names';

/**
 * A few friends in one game, browser to browser. One of them is the host: that browser runs the game and tells the others what they may know. This file
 * holds the rules of the room and knows nothing about the network; Peer.ts makes the wires.
 */
export type Together = 'faraon' | 'sach' | 'futbal' | 'hasici';

/** Seats at each game, the host's included. */
export const SEATS: Record<Together, number> = { faraon: 4, sach: 2, futbal: 4, hasici: 4 };

/** Raised whenever the messages change: different versions do not play together. */
const VERSION = 2;

/** One connection. Arrives open. */
export interface Wire {
  send(data: unknown): void;
  close(): void;
  onData: ((data: unknown) => void) | null;
  onClose: (() => void) | null;
}

export interface Person {
  name: string;
  /** Character, see `HEROES`; unknown ones fall back to the first. */
  hero: string;
  /** Has left while the game was on; the seat stays empty. */
  gone?: boolean;
}

export type Trouble = 'full' | 'version' | 'lost' | 'missing' | 'network';

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** Whatever the other side claims to be called, as harmless text. */
export function readPerson(v: unknown): Person {
  const p = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  return { name: tidyName(text(p.name, 80)) || 'Kamarát', hero: text(p.hero, 20).replace(/[^\w-]/g, ''), ...(p.gone === true ? { gone: true } : {}) };
}

/** Lets through `rate` messages a second, and a burst of three times as many. */
export class Sieve {
  private left: number;
  private last = 0;
  constructor(private readonly rate: number) {
    this.left = rate * 3;
  }

  public pass(now: number): boolean {
    this.left = Math.min(this.rate * 3, this.left + ((now - this.last) / 1000) * this.rate);
    this.last = now;
    return this.left >= 1 && this.left-- > 0;
  }
}

/** Seconds without a sign of life after which the other side counts as gone, and between two signs. */
const SILENCE = 14, BEAT = 3;
/** Longest message the host takes from a guest. */
const LONGEST = 2000;

abstract class Side {
  public people: Person[] = [];
  public me = 0;
  public onChange: () => void = () => undefined;
  /** What the game sends, from the seat it came from. */
  public onGame: (from: number, data: unknown) => void = () => undefined;
  protected readonly beat = setInterval(() => this.alive(), BEAT * 1000);
  protected abstract alive(): void;

  public get size(): number {
    return this.people.filter((p) => !p.gone).length;
  }

  public close(): void {
    clearInterval(this.beat);
  }
}

interface Seat { wire: Wire; seat: number; heard: number; sieve: Sieve }

export class Hosting extends Side {
  public readonly host = true;
  /** The game has begun: nobody new comes in, and seats no longer move up. */
  public locked = false;
  public onLeave: (seat: number) => void = () => undefined;
  private readonly guests: Seat[] = [];

  constructor(public readonly game: Together, me: Person, private readonly now: () => number = () => performance.now()) {
    super();
    this.people = [me];
  }

  /** Somebody has opened the invitation. They get a seat once they have said who they are. */
  public admit(wire: Wire): void {
    const g: Seat = { wire, seat: -1, heard: this.now(), sieve: new Sieve(40) };
    wire.onClose = () => this.drop(g);
    wire.onData = (data) => {
      g.heard = this.now();
      if (!g.sieve.pass(g.heard)) return;
      const m = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
      if (m.t === 'hello' && g.seat < 0) return this.seat(g, m);
      if (m.t !== 'game' || g.seat < 0) return;
      try {
        if (JSON.stringify(m.d).length > LONGEST) return;
      } catch {
        return;
      }
      this.onGame(g.seat, m.d);
    };
  }

  private seat(g: Seat, hello: Record<string, unknown>): void {
    const why = hello.v !== VERSION ? 'version' : this.locked || this.people.length >= SEATS[this.game] ? 'full' : null;
    if (why) {
      g.wire.send({ t: 'no', why });
      return;
    }
    g.seat = this.people.push(readPerson(hello)) - 1;
    this.guests.push(g);
    this.tell();
  }

  private drop(g: Seat): void {
    const at = this.guests.indexOf(g);
    if (at < 0) return;
    this.guests.splice(at, 1);
    const { seat } = g;
    if (this.locked) this.people[seat].gone = true;
    else {
      this.people.splice(seat, 1);
      for (const o of this.guests) if (o.seat > seat) o.seat--;
    }
    this.tell();
    this.onLeave(seat);
  }

  /** The game is over: empty seats go, and new friends may come. */
  public unlock(): void {
    this.locked = false;
    for (let i = this.people.length - 1; i > 0; i--) {
      if (!this.people[i].gone) continue;
      this.people.splice(i, 1);
      for (const g of this.guests) if (g.seat > i) g.seat--;
    }
    this.tell();
  }

  /** Who sits where, to everybody. */
  private tell(): void {
    for (const g of this.guests) g.wire.send({ t: 'room', game: this.game, me: g.seat, people: this.people });
    this.onChange();
  }

  public send(seat: number, d: unknown): void {
    this.guests.find((g) => g.seat === seat)?.wire.send({ t: 'game', d });
  }

  public all(d: unknown): void {
    for (const g of this.guests) g.wire.send({ t: 'game', d });
  }

  protected alive(): void {
    for (const g of [...this.guests]) {
      if (this.now() - g.heard > SILENCE * 1000) {
        this.drop(g);
        g.wire.close();
      } else g.wire.send({ t: 'beat' });
    }
  }

  public override close(): void {
    super.close();
    for (const g of this.guests.splice(0)) {
      g.wire.onClose = null;
      g.wire.send({ t: 'bye' });
      // The goodbye has to get out first
      setTimeout(() => g.wire.close(), 300);
    }
  }
}

export class Joining extends Side {
  public readonly host = false;
  public game: Together | null = null;
  /** The host has gone, or did not let us in. */
  public onEnd: (why: Trouble) => void = () => undefined;
  private heard: number;
  private over = false;

  constructor(private readonly wire: Wire, me: Person, private readonly now: () => number = () => performance.now()) {
    super();
    this.heard = now();
    wire.onClose = () => this.end('lost');
    wire.onData = (data) => {
      this.heard = this.now();
      const m = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
      if (m.t === 'game') this.onGame(0, m.d);
      // Whoever has a seat keeps it: a refusal after that is a stray one
      else if (m.t === 'no') {
        if (!this.game) this.end(m.why === 'version' ? 'version' : 'full');
      }
      else if (m.t === 'bye') this.end('lost');
      else if (m.t === 'room' && Array.isArray(m.people) && typeof m.me === 'number' && typeof m.game === 'string' && m.game in SEATS) {
        this.game = m.game as Together;
        this.people = m.people.slice(0, SEATS[this.game]).map(readPerson);
        this.me = Math.max(1, Math.min(this.people.length - 1, Math.floor(m.me)));
        this.onChange();
      }
    };
    wire.send({ t: 'hello', v: VERSION, name: me.name, hero: me.hero });
  }

  public send(d: unknown): void {
    this.wire.send({ t: 'game', d });
  }

  protected alive(): void {
    if (this.now() - this.heard > SILENCE * 1000) this.end('lost');
    else this.wire.send({ t: 'beat' });
  }

  private end(why: Trouble): void {
    if (this.over) return;
    this.close();
    this.onEnd(why);
  }

  public override close(): void {
    super.close();
    this.over = true;
    this.wire.onClose = null;
    this.wire.close();
  }
}

export type Room = Hosting | Joining;
