import { inviteBox, type Friends } from '../../friends/Friends';
import { tr } from '../../i18n';
import { button, choice, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { choose, ending, inCheck, keyOf, kingOf, LEVELS, moves, nameOf, play, start, type Ending, type Move, type Position } from './ChessRules';
import type { PubHost } from './FaraonTable';

/** What a win against the regular of this level brings. */
export const PRIZE = [5, 15, 40];

/** Chessmen on a 45 × 45 field, drawn for this game: a foot, a body, and what tells them apart. */
const FOOT = 'M11 39h23v-3.500l-3-2H14l-3 2z';
const MEN: Record<number, string> = {
  1: `${FOOT}M16 33c1-6 4-8 4-12h5c0 4 3 6 4 12zM22.500 9a5.500 5.500 0 1 0 .01 0zM17 19h11v3H17z`,
  2: `${FOOT}M14 33c0-8 7-10 7-15-3 2-5 4-8 5l-3-4 7-9 1-4 4 3c8 1 12 9 11 24z`,
  3: `${FOOT}M16 33c1-3 3-4 3-7-5-4-4-10 3.500-17 7.500 7 8.500 13 3.500 17 0 3 2 4 3 7zM22.500 4.500a2 2 0 1 0 .01 0z`,
  4: `${FOOT}M14.500 33l1.500-14h13l1.500 14zM12.500 8h4v3h4V8h4v3h4V8h4v8l-3 3H15.500l-3-3z`,
  5: `${FOOT}M14 33l-5-18 7 7 1-12 5.500 11L28 10l1 12 7-7-5 18zM8 12.500a2 2 0 1 0 .01 0zM17 7a2 2 0 1 0 .01 0zM28 7a2 2 0 1 0 .01 0zM37 12.500a2 2 0 1 0 .01 0z`,
  6: `${FOOT}M14 33c-9-7-6-15 1-15 4 0 6 3 7.500 6 1.500-3 3.500-6 7.500-6 7 0 10 8 1 15zM21 5h3v3h3v3h-3v6h-3v-6h-3V8h3z`,
};
const NAMES: [string, string][] = [['', ''], ['pešiak', 'pawn'], ['jazdec', 'knight'], ['strelec', 'bishop'], ['veža', 'rook'], ['dáma', 'queen'], ['kráľ', 'king']];
const man = (p: number): string => `<svg viewBox="0 0 45 45" aria-hidden="true"><path d="${MEN[Math.abs(p)]}" fill="${p > 0 ? '#fdf8ea' : '#2b2723'}" stroke="${p > 0 ? '#4a3a28' : '#e6d9bd'}" stroke-width="1.300" stroke-linejoin="round"/></svg>`;

/** Moves travel as one number each. */
const pack = (m: Move): number => m.from * 512 + m.to * 8 + m.becomes;
const unpack = (n: number): Move => ({ from: n >> 9, to: (n >> 3) & 63, becomes: n & 7 });
const same = (a: Move, b: Move): boolean => a.from === b.from && a.to === b.to && a.becomes === b.becomes;

/** How a game stands: all moves so far, which seat has white, and who has given up. */
interface Said { list: number[]; white: number; gaveUp: number | null }

/** The position after these moves, or `null` if one of them is against the rules. */
export function replay(list: number[]): { p: Position; keys: string[] } | null {
  let p = start();
  const keys = [keyOf(p)];
  for (const n of list) {
    const m = unpack(n);
    if (!moves(p).some((q) => same(q, m))) return null;
    p = play(p, m);
    keys.push(keyOf(p));
  }
  return { p, keys };
}

/** Chess at the table by the wall, against a regular or a friend. */
export class ChessTable implements Table {
  private level = 1;
  private colour: 'white' | 'black' = 'white';
  private said: Said | null = null;
  private p: Position = start();
  private keys: string[] = [];
  private end: Ending | 'gaveUp' | null = null;
  private picked: number | null = null;
  /** Pawn move waiting for what it becomes. */
  private becoming: Move | null = null;
  private timer = 0;
  private paid = false;

  constructor(private readonly window: TableWindow, private readonly friends: Friends, private readonly host: PubHost) {}

  public get title(): string {
    return `♟️ ${tr('Šach U Čermáka', 'Chess at U Čermáka')}`;
  }

  private get me(): number {
    return this.friends.joining ? 1 : 0;
  }

  /** Seat whose turn it is. */
  private get turn(): number {
    return this.p.turn === 1 ? this.said!.white : 1 - this.said!.white;
  }

  public visit(): void {
    this.reset();
    this.friends.joining!.onGame = (_, d) => {
      const s = d as Said;
      if (!Array.isArray(s?.list) || s.list.length > 1200) return;
      this.take({ list: s.list.map(Number), white: s.white === 1 ? 1 : 0, gaveUp: s.gaveUp === 0 || s.gaveUp === 1 ? s.gaveUp : null });
    };
    this.window.open(this);
  }

  public left(): void {
    this.friends.leave();
    this.reset();
  }

  private reset(): void {
    clearTimeout(this.timer);
    this.said = this.end = this.picked = this.becoming = null;
    this.paid = false;
  }

  private begin(): void {
    const room = this.friends.hosting;
    if (room) {
      room.locked = true;
      room.onGame = (_, d) => {
        const t = d as { move?: unknown; giveUp?: unknown };
        if (t?.giveUp === true) this.giveUp(1);
        else if (Number.isInteger(t?.move) && this.said && !this.end && this.turn === 1) this.move(unpack(t.move as number));
      };
      room.onLeave = () => this.said && !this.end && this.giveUp(1);
    }
    this.host.track('chess', { level: this.level, friends: room ? 1 : 0 });
    this.reset();
    this.take({ list: [], white: this.colour === 'white' ? 0 : 1, gaveUp: null });
    this.spread();
  }

  private giveUp(who: number): void {
    if (!this.said || this.end) return;
    this.take({ ...this.said, gaveUp: who });
    this.spread();
  }

  private move(m: Move): void {
    if (!moves(this.p).some((q) => same(q, m))) return;
    this.take({ ...this.said!, list: [...this.said!.list, pack(m)] });
    this.spread();
  }

  /** The host's browser: tell the friend, or let the regular think. */
  private spread(): void {
    const room = this.friends.hosting;
    clearTimeout(this.timer);
    room?.send(1, this.said);
    if (this.end || room || this.turn === 0) return;
    // First paint the player's own move, then think
    this.timer = window.setTimeout(() => {
      const m = choose(this.p, this.level, Math.random, undefined, this.keys);
      if (m) this.move(m);
    }, 450);
  }

  private take(s: Said): void {
    const now = replay(s.list);
    if (!now) return;
    const before = this.said?.list.length ?? 0, men = (p: Position) => p.board.filter(Boolean).length;
    if (s.list.length > before) this.host.sound(men(now.p) < men(this.p) ? 'taken' : 'piece');
    const was = this.end;
    this.said = s;
    Object.assign(this, now);
    this.picked = this.becoming = null;
    this.end = s.gaveUp !== null ? 'gaveUp' : ending(this.p, this.keys);
    if (this.end && !was) this.over();
    if (this.window.shows(this)) this.window.draw();
  }

  /** Seat of the winner, `null` for a draw. */
  private get winner(): number | null {
    return this.end === 'gaveUp' ? 1 - this.said!.gaveUp! : this.end === 'mate' ? 1 - this.turn : null;
  }

  private over(): void {
    const { winner } = this;
    this.host.sound(winner === this.me ? 'won' : winner === null ? 'clink' : 'lost');
    if (this.friends.room || winner !== 0 || this.paid) return;
    this.paid = true;
    this.host.cash += PRIZE[this.level];
    this.host.track('chess_won', { level: this.level });
  }

  private act(m: Move): void {
    if (this.friends.joining) this.friends.joining.send({ move: pack(m) });
    else this.move(m);
  }

  private press(sq: number): void {
    if (this.end || this.turn !== this.me) return;
    const mine = this.p.board[sq] * this.p.turn > 0;
    if (this.picked !== null && !mine) {
      const to = moves(this.p).filter((m) => m.from === this.picked && m.to === sq);
      if (to.length > 1) this.becoming = to[0];
      else if (to.length) return this.act(to[0]);
      else this.picked = null;
    } else this.picked = mine && this.picked !== sq ? sq : null;
    this.window.draw();
  }

  public draw(body: HTMLElement): void {
    if (this.said) return this.drawGame(body);
    if (this.friends.joining) {
      body.append(el('p', 'table-wait', `⏳ ${tr('Sedíš pri šachovnici. Čaká sa, kým kamarát začne…', 'You are at the board. Waiting for your friend to begin…')}`));
      return;
    }
    const friend = this.friends.hosting?.people[1];
    body.append(
      ...(friend ? [] : [choice('chess-level', tr('Súper', 'Opponent'), LEVELS.map((l, i) => ({ value: i, text: `${tr(l.sk, l.en)} · €${PRIZE[i]}` })), this.level, (n) => { this.level = n; this.window.draw(); })]),
      choice('chess-colour', tr('Hráš', 'You play'), [{ value: 'white', text: `♔ ${tr('biele', 'white')}` }, { value: 'black', text: `♚ ${tr('čierne', 'black')}` }], this.colour, (c) => { this.colour = c; this.window.draw(); }),
      button('btn-chess', 'mini-btn wide go', friend ? `♟️ ${tr('Hrať proti', 'Play against')}: ${friend.name}` : `♟️ ${tr('Hrať', 'Play')}`, () => this.begin(), this.friends.hosting !== null && !friend),
      inviteBox(this.friends, 'sach'),
    );
  }

  private drawGame(body: HTMLElement): void {
    const { p, me } = this, white = this.said!.white === me, last = this.said!.list.at(-1), prev = last === undefined ? null : unpack(last);
    const mine = !this.end && this.turn === me, to = this.picked === null ? [] : moves(p).filter((m) => m.from === this.picked).map((m) => m.to), check = inCheck(p) ? kingOf(p, p.turn) : -1;
    const board = el('div', 'chess');
    for (let i = 0; i < 64; i++) {
      const sq = white ? i : 63 - i, there = p.board[sq], x = sq & 7, y = sq >> 3;
      const b = button(`sq-${sq}`, `${(x + y) % 2 ? 'dark' : 'light'}${prev && (prev.from === sq || prev.to === sq) ? ' last' : ''}${this.picked === sq ? ' on' : ''}${to.includes(sq) ? ' to' : ''}${check === sq ? ' check' : ''}`, '', () => this.press(sq));
      if (there) b.innerHTML = man(there);
      b.setAttribute('aria-label', `${nameOf(sq)}${there ? ` ${there > 0 ? tr('biely', 'white') : tr('čierny', 'black')} ${tr(...NAMES[Math.abs(there)])}` : ''}`);
      // Letters and numbers along the edge
      if (i >= 56) b.append(el('i', 'file', 'abcdefgh'[x]));
      if (i % 8 === 0) b.append(el('i', 'rank', String(8 - y)));
      board.append(b);
    }
    const left = el('div', 'chess-side'), foe = this.friends.room ? this.friends.room.people[1 - me]?.name ?? '?' : tr(LEVELS[this.level].sk, LEVELS[this.level].en);
    const why = this.end && { mate: tr('Šach mat!', 'Checkmate!'), stalemate: tr('Pat', 'Stalemate'), repetition: tr('Tretíkrát to isté postavenie', 'The same position for the third time'), fifty: tr('50 ťahov bez brania a pešiaka', '50 moves without a capture or a pawn'), material: tr('Mat už nie je možný', 'Nobody can mate any more'), gaveUp: tr('Partia je vzdaná', 'The game was given up') }[this.end];
    const state = this.end ? `${why} ${this.winner === null ? tr('Remíza.', 'A draw.') : this.winner === me ? tr('Vyhrávaš!', 'You win!') : tr(`Vyhráva ${foe}.`, `${foe} wins.`)}`
      : mine ? check >= 0 ? tr('Šach! Si na ťahu', 'Check! Your move') : tr('Si na ťahu', 'Your move') : `${foe} ${tr('rozmýšľa…', 'is thinking…')}`;
    const line = el('p', `faraon-state${mine ? ' on' : ''}`, state);
    line.setAttribute('aria-live', 'polite');
    left.append(line, lost(p));
    if (this.becoming) {
      const pick = el('div', 'faraon-pick');
      pick.append(el('span', '', tr('Pešiak sa mení na:', 'The pawn becomes:')));
      for (const k of [5, 4, 3, 2]) {
        const b = button(`becomes-${k}`, 'mini-btn', '', () => this.act({ ...this.becoming!, becomes: k }));
        b.innerHTML = man(k * p.turn);
        b.append(tr(...NAMES[k]));
        pick.append(b);
      }
      left.append(pick);
    }
    if (this.end) {
      if (this.paid) left.append(el('p', 'table-prize', `+ €${PRIZE[this.level]}`));
      if (this.friends.joining) left.append(el('p', 'hint', tr('Ďalšiu partiu začne kamarát', 'Your friend starts the next game')));
      else left.append(button('btn-again', 'mini-btn wide go', tr('Ešte jednu partiu', 'Another game'), () => { this.reset(); this.friends.hosting?.unlock(); this.window.draw(); }));
    } else left.append(button('btn-give-up', 'mini-btn wide', `🏳️ ${tr('Vzdať partiu', 'Give up')}`, () => (this.friends.joining ? this.friends.joining.send({ giveUp: true }) : this.giveUp(0))));
    const both = el('div', 'chess-table');
    both.append(board, left);
    body.append(both);
  }
}

/** Men that have been taken, small beside the board. */
function lost(p: Position): HTMLElement {
  const box = el('div', 'chess-lost'), full = [0, 8, 2, 2, 2, 1];
  for (const side of [1, -1]) {
    const row = el('div');
    let html = '';
    for (let k = 5; k > 0; k--) html += man(k * side).repeat(Math.max(0, full[k] - p.board.filter((q) => q === k * side).length));
    row.innerHTML = html;
    box.append(row);
  }
  return box;
}
