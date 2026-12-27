/**
 * Faraón with the 32 German-suited cards, as it is played in Slovak pubs. Written descriptions on the web differ in details; these are the house rules
 * here: match the suit or the rank, or draw one. A seven makes the next one draw three unless they add another seven. An ace makes the next one
 * wait unless they have an ace as well. The horník goes on anything and names a suit. The green dolník goes on anything, takes back the sevens, and
 * anything goes on it. The last one with cards in the hand loses the round and gets one card fewer from then on; with none left they are out.
 */

/** 0 … 31: suit * 8 + rank. Suits: hearts, leaves, bells, acorns. Ranks: 7, 8, 9, 10, dolník, horník, king, ace. */
export type Card = number;
export const SEVEN = 0, DOLNIK = 4, HORNIK = 5, KING = 6, ACE = 7;
export const GREEN = 1;
export const suitOf = (c: Card): number => c >> 3;
export const rankOf = (c: Card): number => c & 7;
export const START_CARDS = 5;
export const GREEN_DOLNIK: Card = GREEN * 8 + DOLNIK;

export interface Seat {
  hand: Card[];
  /** How many cards they are dealt; one fewer after each lost round, 0 is out of the game. */
  limit: number;
}

export type Event =
  | { what: 'play'; who: number; card: Card; suit?: number }
  | { what: 'draw'; who: number; n: number }
  | { what: 'wait'; who: number }
  | { what: 'safe'; who: number }
  | { what: 'lost'; who: number; limit: number }
  | { what: 'won'; who: number };

export type Turn = { do: 'play'; card: Card; suit?: number } | { do: 'draw' };

export interface Faraon {
  seats: Seat[];
  deck: Card[];
  pile: Card[];
  /** Suit that has to be followed; `null` right after the green dolník: anything goes. */
  suit: number | null;
  /** Cards the next one has to draw. */
  draw: number;
  /** The next one has to wait. */
  wait: boolean;
  turn: number;
  round: number;
  phase: 'play' | 'dealt' | 'over';
  events: Event[];
}

type Random = () => number;

export function shuffled(cards: Card[], random: Random): Card[] {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(players: number, random: Random): Faraon {
  const g: Faraon = { seats: Array.from({ length: players }, () => ({ hand: [], limit: START_CARDS })), deck: [], pile: [], suit: 0, draw: 0, wait: false, turn: 0, round: 0, phase: 'dealt', events: [] };
  deal(g, 0, random);
  return g;
}

/** Deal the next round; `first` begins. */
export function deal(g: Faraon, first: number, random: Random): void {
  g.deck = shuffled(Array.from({ length: 32 }, (_, i) => i), random);
  for (const s of g.seats) s.hand = g.deck.splice(0, s.limit).sort((a, b) => a - b);
  g.pile = g.deck.splice(0, 1);
  // The card turned over only shows the suit, it does nothing to anybody
  g.suit = suitOf(g.pile[0]);
  g.draw = 0;
  g.wait = false;
  g.turn = first;
  g.round++;
  g.phase = 'play';
  if (!g.seats[first].limit) g.turn = next(g, first);
}

/** Who still has cards in this round. */
export const holding = (g: Faraon): number[] => g.seats.flatMap((s, i) => (s.hand.length ? [i] : []));
export const alive = (g: Faraon): number[] => g.seats.flatMap((s, i) => (s.limit ? [i] : []));

function next(g: Faraon, from: number): number {
  for (let k = 1; k <= g.seats.length; k++) {
    const i = (from + k) % g.seats.length;
    if (g.seats[i].hand.length) return i;
  }
  return from;
}

type Table = Pick<Faraon, 'suit' | 'draw' | 'wait'> & { top: Card };
export const tableOf = (g: Faraon): Table => ({ suit: g.suit, draw: g.draw, wait: g.wait, top: g.pile[g.pile.length - 1] });

export function mayPlay(t: Table, card: Card): boolean {
  if (t.draw) return rankOf(card) === SEVEN || card === GREEN_DOLNIK;
  if (t.wait) return rankOf(card) === ACE;
  return t.suit === null || rankOf(card) === HORNIK || card === GREEN_DOLNIK || suitOf(card) === t.suit || rankOf(card) === rankOf(t.top);
}

/** One turn of `who`. False if it is not allowed; nothing has changed then. */
export function act(g: Faraon, who: number, turn: Turn, random: Random): boolean {
  if (g.phase !== 'play' || g.turn !== who) return false;
  const seat = g.seats[who];
  if (turn.do === 'draw') {
    if (g.wait) {
      g.wait = false;
      g.events.push({ what: 'wait', who });
    } else {
      const n = g.draw || 1;
      let got = 0;
      while (got < n) {
        if (!g.deck.length) {
          // Turn the pile over; the card on top stays
          const top = g.pile.pop()!;
          g.deck = shuffled(g.pile, random);
          g.pile = [top];
          if (!g.deck.length) break;
        }
        seat.hand.push(g.deck.pop()!);
        got++;
      }
      seat.hand.sort((a, b) => a - b);
      g.draw = 0;
      g.events.push({ what: 'draw', who, n: got });
    }
    g.turn = next(g, who);
    return true;
  }
  const at = seat.hand.indexOf(turn.card);
  if (at < 0 || !mayPlay(tableOf(g), turn.card)) return false;
  const rank = rankOf(turn.card), named = rank === HORNIK ? turn.suit : undefined;
  if (rank === HORNIK && !(Number.isInteger(named) && named! >= 0 && named! < 4)) return false;
  seat.hand.splice(at, 1);
  g.pile.push(turn.card);
  g.events.push({ what: 'play', who, card: turn.card, ...(named === undefined ? {} : { suit: named }) });
  if (turn.card === GREEN_DOLNIK) {
    g.draw = 0;
    g.suit = null;
  } else {
    g.suit = named ?? suitOf(turn.card);
    if (rank === SEVEN) g.draw += 3;
    g.wait = rank === ACE;
  }
  if (!seat.hand.length) g.events.push({ what: 'safe', who });
  const left = holding(g);
  if (left.length > 1) g.turn = next(g, who);
  else lose(g, left[0]);
  return true;
}

function lose(g: Faraon, who: number): void {
  const s = g.seats[who];
  s.limit--;
  s.hand = [];
  g.events.push({ what: 'lost', who, limit: s.limit });
  // The loser begins the next round
  g.turn = who;
  const still = alive(g);
  if (still.length === 1) {
    g.phase = 'over';
    g.events.push({ what: 'won', who: still[0] });
  } else g.phase = 'dealt';
}

/** Somebody has left: their cards go under the deck. */
export function leave(g: Faraon, who: number): void {
  const s = g.seats[who];
  if (!s.limit || g.phase === 'over') return;
  g.deck.unshift(...s.hand);
  s.hand = [];
  s.limit = 0;
  const still = alive(g);
  if (still.length === 1) {
    g.phase = 'over';
    g.events.push({ what: 'won', who: still[0] });
  } else if (g.phase === 'play') {
    const left = holding(g);
    if (left.length === 1) lose(g, left[0]);
    else if (g.turn === who) g.turn = next(g, who);
  }
}

/** What one player may know. This is all that goes to a friend's browser: nobody can look into the cards of the others. */
export interface View {
  me: number;
  hand: Card[];
  counts: number[];
  limits: number[];
  top: Card;
  suit: number | null;
  draw: number;
  wait: boolean;
  turn: number;
  round: number;
  phase: Faraon['phase'];
  deck: number;
  /** The last few things that happened, and how many there were in all. */
  events: Event[];
  count: number;
}

export function viewOf(g: Faraon, me: number): View {
  return {
    me, hand: [...g.seats[me].hand], counts: g.seats.map((s) => s.hand.length), limits: g.seats.map((s) => s.limit), top: g.pile[g.pile.length - 1], suit: g.suit, draw: g.draw,
    wait: g.wait, turn: g.turn, round: g.round, phase: g.phase, deck: g.deck.length, events: g.events.slice(-6), count: g.events.length,
  };
}

/** What a regular of the pub would do, knowing no more than their own view: keep the strong cards, and use them once somebody is about to finish. */
export function think(v: View, random: Random): Turn {
  const mine = v.hand.filter((c) => mayPlay({ suit: v.suit, draw: v.draw, wait: v.wait, top: v.top }, c));
  if (!mine.length) return { do: 'draw' };
  const n = v.counts.length;
  let after = v.me;
  do after = (after + 1) % n;
  while (after !== v.me && !v.counts[after]);
  const danger = v.counts[after] <= 2, much = (suit: number) => v.hand.filter((c) => suitOf(c) === suit).length;
  const worth = (c: Card): number => {
    const r = rankOf(c);
    let w = much(suitOf(c)) + random() * 0.6;
    if (r === HORNIK) w -= v.hand.length > 2 ? 3 : -1;
    if (c === GREEN_DOLNIK) w -= v.draw ? -2 : 4;
    if (r === SEVEN) w += danger ? 5 : 0.5;
    if (r === ACE) w += danger ? 4 : 0.5;
    return w;
  };
  const card = mine.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  if (rankOf(card) !== HORNIK) return { do: 'play', card };
  const rest = v.hand.filter((c) => c !== card), suits = [0, 1, 2, 3].map((s) => rest.filter((c) => suitOf(c) === s).length);
  return { do: 'play', card, suit: suits.indexOf(Math.max(...suits)) };
}
