import { inviteBox, type Friends } from '../friends/Friends';
import { tr } from '../i18n';
import { button, choice, el } from '../ui/Dom';
import type { Table, TableWindow } from '../ui/TableWindow';
import type { Football } from './Football';
import type { FootballMatch, FriendIn, MatchEvents, Report, Snapshot } from './FootballMatch';
import type { Side } from './MatchRules';

/** Reports a second, both ways. */
const RATE = 15;

/** What the host tells: the beginning, the state, something that happened, the end. */
type Said =
  | { t: 'start'; men: [seat: number, man: number][]; sides: Side[]; first: Snapshot }
  | { t: 'state'; s: Snapshot }
  | { t: 'kick' } | { t: 'whistle' } | { t: 'goal'; end: 1 | -1 }
  | { t: 'note'; kind: 'throw' | 'corner' | 'goalkick' | 'foul'; side: Side }
  | { t: 'end'; home: number; guests: number; reward: number };

export interface PitchHost extends MatchEvents {
  /** Line the player up, in the shirt of this side. */
  enter(at: { x: number; z: number; yaw: number }, side: Side): void;
  goal(end: 1 | -1): void;
  /** The host has gone. */
  lost(): void;
}

const finite = (...v: unknown[]): boolean => v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** What a friend reports, if it makes sense. */
export function readReport(d: unknown): Report | null {
  const r = d as Report;
  if (typeof d !== 'object' || d === null || !finite(r.x, r.z, r.yaw, r.speed)) return null;
  return { x: r.x, z: r.z, yaw: r.yaw, speed: Math.max(0, r.speed), slide: r.slide === true };
}

/** Which side each friend plays on: all together, or taking turns so that the sides are even. */
export const sidesFor = (friends: number, together: boolean): Side[] => Array.from({ length: friends }, (_, i) => (together || i % 2 ? 0 : 1));

/** The match with friends: the host's browser plays it, the others see it and steer their own man. Also the window by the touchline. */
export class FootballFriends implements Table {
  private together = false;
  private wait = 0;
  private playing: 'host' | 'guest' | null = null;

  constructor(private readonly window: TableWindow, private readonly friends: Friends, private readonly match: FootballMatch, private readonly ball: Football, private readonly host: PitchHost) {}

  public get title(): string {
    return `⚽ ${tr('Zápas ŠK Gajary – Hostia', 'Match ŠK Gajary – Guests')}`;
  }

  /** Pass on to the friends what happens on the pitch. */
  public say(what: Exclude<Said, { t: 'start' | 'state' }>): void {
    if (this.playing === 'host') this.friends.hosting?.all(what);
  }

  public left(): void {
    if (!this.playing) this.friends.leave();
  }

  public draw(body: HTMLElement): void {
    const room = this.friends.hosting, others = (room?.people.length ?? 1) - 1;
    body.append(el('p', 'table-rules', tr('Tri minúty na skutočnom ihrisku. Zvyšok oboch mužstiev hrá počítač.', 'Three minutes on the real pitch. The computer plays the rest of both teams.')));
    if (!room) body.append(button('btn-match', 'mini-btn wide go', `⚽ ${tr('Hrať za ŠK Gajary', 'Play for ŠK Gajary')}`, () => this.begin()));
    body.append(inviteBox(this.friends, 'futbal'));
    if (!room) return;
    body.append(
      choice('match-side', tr('Hráte', 'You play'), [{ value: 'against', text: `⚔️ ${tr('proti sebe', 'against each other')}` }, { value: 'together', text: `🤝 ${tr('spolu za Gajary', 'together for Gajary')}` }], this.together ? 'together' : 'against', (v) => { this.together = v === 'together'; this.window.draw(); }),
      button('btn-match', 'mini-btn wide go', `⚽ ${tr('Začať zápas', 'Kick off')}`, () => this.begin(), !others),
    );
  }

  private begin(): void {
    const room = this.friends.hosting;
    if (!room) this.friends.leave();
    this.playing = room ? 'host' : null;
    this.friends.busy = room !== null;
    this.window.close();
    const sides = sidesFor(room ? room.people.length - 1 : 0, this.together);
    const at = this.match.start(room ? sides.map((side, i): FriendIn => ({ seat: i + 1, side, hero: room.people[i + 1].hero, name: room.people[i + 1].name })) : []);
    this.host.enter(at, 0);
    if (!room) return;
    room.locked = true;
    room.onLeave = (seat) => this.match.gone(seat);
    room.onGame = (seat, d) => {
      const report = readReport((d as { me?: unknown })?.me), kick = (d as { kick?: unknown })?.kick;
      if (report) this.match.report(seat, report);
      if (Array.isArray(kick) && kick.length === 3 && finite(...(kick as unknown[]))) this.match.kickBy(seat, ...(kick as [number, number, number]));
    };
    room.all({ t: 'start', men: this.match.places, sides, first: this.match.snapshot(at.yaw, 0) } satisfies Said);
  }

  /** A friend has invited the player: wait for the kick-off. */
  public visit(): void {
    const room = this.friends.joining!;
    room.onGame = (_, d) => this.hear(d as Said);
  }

  private hear(d: Said): void {
    const room = this.friends.joining;
    if (!room || typeof d !== 'object' || d === null) return;
    if (d.t === 'start') {
      const mine = d.men.find(([seat]) => seat === room.me);
      if (!mine) return;
      this.playing = 'guest';
      this.friends.busy = true;
      this.window.close();
      const who = (seat: number, side: Side) => ({ seat, side, hero: room.people[seat]?.hero ?? '', name: room.people[seat]?.name ?? '' });
      const at = this.match.join(mine[1], d.first, who(0, 0), d.men.map(([seat, man]) => ({ ...who(seat, d.sides[seat - 1] === 1 ? 1 : 0), man })));
      this.ball.ask = (vx, vy, vz) => room.send({ kick: [vx, vy, vz] });
      return this.host.enter(at, this.match.side);
    }
    if (this.playing !== 'guest') return;
    if (d.t === 'state') this.match.show(d.s);
    else if (d.t === 'kick') this.host.kick();
    else if (d.t === 'whistle') this.host.whistle();
    else if (d.t === 'note') this.host.note(d.kind, d.side);
    else if (d.t === 'goal') this.host.goal(d.end === 1 ? 1 : -1);
    else if (d.t === 'end') {
      this.stop();
      this.match.stop();
      this.host.end(Number(d.home), Number(d.guests), 0);
    }
  }

  /** Every frame while a match is on. */
  public update(dt: number, me: Report): void {
    if (!this.playing || !this.match.running) return;
    if ((this.wait -= dt) > 0) return;
    this.wait = 1 / RATE;
    if (this.playing === 'host') this.friends.hosting?.all({ t: 'state', s: this.match.snapshot(me.yaw, me.speed, me.slide ? 4 : 0) } satisfies Said);
    else this.friends.joining?.send({ me: { ...me, x: Math.round(me.x * 100) / 100, z: Math.round(me.z * 100) / 100 } });
  }

  public get withFriends(): boolean {
    return this.playing !== null;
  }

  /** The match is over, or the player has left it. */
  public stop(): void {
    if (!this.playing) return;
    this.playing = null;
    // The last word has to get out first
    this.friends.leave();
  }

  /** The connection is gone. */
  public dropped(): void {
    if (this.playing !== 'guest') return;
    this.playing = null;
    if (!this.match.running) return;
    this.match.stop();
    this.host.lost();
  }
}
