/**
 * Faraón with the 32 German-suited cards, as it is played in Slovak pubs. Checked against written rules on 2026-12-29 (wiki/architecture/playing-with-friends.md):
 * match the suit or the rank, or draw one. Cards of the same rank may go down together, whatever their suits; the first has to fit, the last lies on top. Four of a
 * kind are "burnt": they do nothing to anybody, and the same player goes on with anything. Each seven makes the next one draw three unless they add sevens. An ace makes
 * the next one wait unless they have an ace as well; several aces at once count as one (our choice, no source says it). The horník goes on anything and names a suit. The
 * green dolník goes on anything, takes back the sevens, and anything goes on it. The red seven fetches back whoever got rid of the last card just before: they draw instead
 * of the next one. The last one with cards in the hand loses the round and gets one card fewer from then on; with none left they are out.
 */

/** 0 … 31: suit * 8 + rank. Suits: hearts, leaves, bells, acorns. Ranks: 7, 8, 9, 10, dolník, horník, king, ace. */
export type Card = number;
export const SEVEN = 0, DOLNIK = 4, HORNIK = 5, KING = 6, ACE = 7;
export const GREEN = 1;
export const suitOf = (c: Card): number => c >> 3;
export const rankOf = (c: Card): number => c & 7;
export const START_CARDS = 5;
export const GREEN_DOLNIK: Card = GREEN * 8 + DOLNIK;
export const RED_SEVEN: Card = SEVEN;

export interface Seat {
  hand: Card[];
  /** How many cards they are dealt; one fewer after each lost round, 0 is out of the game. */
  limit: number;
}

export type Event =
  | { what: 'play'; who: number; cards: Card[]; suit?: number }
  /** Four of a kind: the same player goes on. */
  | { what: 'burn'; who: number }
  /** Fetched back by the red seven, with so many cards. */
  | { what: 'back'; who: number; n: number }
  | { what: 'draw'; who: number; n: number }
  | { what: 'wait'; who: number }
  | { what: 'safe'; who: number }
  | { what: 'lost'; who: number; limit: number }
  | { what: 'won'; who: number };

/** `cards`: in the order they go down, the last ends on top. */
export type Turn = { do: 'play'; cards: Card[]; suit?: number } | { do: 'draw' };

export interface Faraon {
  seats: Seat[];
  deck: Card[];
  pile: Card[];
  /** Suit that has to be followed; `null` right after the green dolník or four of a kind: anything goes. */
  suit: number | null;
  /** Cards the next one has to draw. */
  draw: number;
  /** The next one has to wait. */
  wait: boolean;
  /** Who has just got rid of the last card: only the very next player can fetch them back. */
  fresh: number | null;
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
  const g: Faraon = { seats: Array.from({ length: players }, () => ({ hand: [], limit: START_CARDS })), deck: [], pile: [], suit: 0, draw: 0, wait: false, fresh: null, turn: 0, round: 0, phase: 'dealt', events: [] };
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
  g.fresh = null;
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

/** May these go down together, in this order? */
export function mayLay(t: Table, cards: Card[]): boolean {
  return cards.length > 0 && new Set(cards).size === cards.length && cards.every((c) => rankOf(c) === rankOf(cards[0])) && mayPlay(t, cards[0]);
}

/** Could somebody with these cards lay the red seven now, if need be after another seven? */
export const mayFetch = (t: Table, hand: Card[]): boolean => hand.includes(RED_SEVEN) && hand.some((c) => rankOf(c) === SEVEN && mayPlay(t, c));

/** Cards from the deck into a hand; how many there were. */
function take(g: Faraon, seat: Seat, n: number, random: Random): number {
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
  return got;
}

/** One turn of `who`. False if it is not allowed; nothing has changed then. */
export function act(g: Faraon, who: number, turn: Turn, random: Random): boolean {
  if (g.phase !== 'play' || g.turn !== who) return false;
  const seat = g.seats[who], { fresh } = g;
  if (turn.do === 'draw') {
    g.fresh = null;
    // They could have fetched the other one back, and have not
    if (holding(g).length === 1) {
      lose(g, who);
      return true;
    }
    if (g.wait) {
      g.wait = false;
      g.events.push({ what: 'wait', who });
    } else {
      g.events.push({ what: 'draw', who, n: take(g, seat, g.draw || 1, random) });
      g.draw = 0;
    }
    g.turn = next(g, who);
    return true;
  }
  const { cards } = turn;
  if (!cards.every((c) => seat.hand.includes(c)) || !mayLay(tableOf(g), cards)) return false;
  const rank = rankOf(cards[0]), top = cards[cards.length - 1], burnt = cards.length === 4, named = rank === HORNIK && !burnt ? turn.suit : undefined;
  if (rank === HORNIK && !burnt && !(Number.isInteger(named) && named! >= 0 && named! < 4)) return false;
  seat.hand = seat.hand.filter((c) => !cards.includes(c));
  g.pile.push(...cards);
  g.events.push({ what: 'play', who, cards: [...cards], ...(named === undefined ? {} : { suit: named }) });
  g.suit = burnt || top === GREEN_DOLNIK ? null : named ?? suitOf(top);
  if (burnt || cards.includes(GREEN_DOLNIK)) g.draw = 0;
  else if (rank === SEVEN) g.draw += 3 * cards.length;
  g.wait = rank === ACE && !burnt;
  g.fresh = null;
  if (fresh !== null && !burnt && cards.includes(RED_SEVEN)) {
    g.events.push({ what: 'back', who: fresh, n: take(g, g.seats[fresh], g.draw, random) });
    g.draw = 0;
  }
  if (!seat.hand.length) {
    g.events.push({ what: 'safe', who });
    g.fresh = who;
  }
  const left = holding(g);
  if (left.length === 1) {
    // The last one still has a chance: the red seven, straight away
    if (g.fresh !== null && mayFetch(tableOf(g), g.seats[left[0]].hand)) g.turn = left[0];
    else lose(g, left[0]);
  } else if (burnt && seat.hand.length) g.events.push({ what: 'burn', who });
  else g.turn = next(g, who);
  return true;
}

function lose(g: Faraon, who: number): void {
  const s = g.seats[who];
  s.limit--;
  s.hand = [];
  g.fresh = null;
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
  if (g.fresh === who) g.fresh = null;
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
  fresh: number | null;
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
    wait: g.wait, fresh: g.fresh, turn: g.turn, round: g.round, phase: g.phase, deck: g.deck.length, events: g.events.slice(-6), count: g.events.length,
  };
}

/** What a regular of the pub would do, knowing no more than their own view: many cards at once, keep the strong ones, and use them once somebody is about to finish. */
export function think(v: View, random: Random): Turn {
  const mine = v.hand.filter((c) => mayPlay({ suit: v.suit, draw: v.draw, wait: v.wait, top: v.top }, c));
  if (!mine.length) return { do: 'draw' };
  const n = v.counts.length;
  let after = v.me;
  do after = (after + 1) % n;
  while (after !== v.me && !v.counts[after]);
  const danger = v.counts[after] <= 2, much = (suit: number, without: Card[]) => v.hand.filter((c) => suitOf(c) === suit && !without.includes(c)).length;
  // Each card that fits alone, and with all others of its rank; on top the suit they have most of
  const ways = mine.flatMap((c) => {
    const others = v.hand.filter((o) => o !== c && rankOf(o) === rankOf(c));
    const all = [c, ...others.sort((a, b) => much(suitOf(a), [a]) - much(suitOf(b), [b]))];
    const plain = all.filter((o) => o === c || o !== GREEN_DOLNIK);
    return [[c], plain, all];
  });
  const worth = (cards: Card[]): number => {
    const r = rankOf(cards[0]), top = cards[cards.length - 1], left = v.hand.length - cards.length;
    if (!left) return 40;
    let w = much(suitOf(top), cards) + cards.length * 1.5 + random() * 0.6;
    if (cards.length === 4) w += 6;
    if (r === HORNIK) w -= (left > 1 ? 3 : -1) + (cards.length - 1) * 2;
    if (cards.includes(GREEN_DOLNIK)) w -= v.draw ? -2 : 4;
    if (r === SEVEN) w += danger ? 5 : 0.5;
    if (cards.includes(RED_SEVEN)) w += v.fresh !== null && cards.length < 4 ? 30 : -1;
    if (r === ACE) w += danger ? 4 : 0.5;
    return w;
  };
  let cards = ways[0], best = -Infinity;
  for (const way of ways) {
    const w = worth(way);
    if (w > best) [cards, best] = [way, w];
  }
  if (rankOf(cards[0]) !== HORNIK || cards.length === 4) return { do: 'play', cards };
  const suits = [0, 1, 2, 3].map((s) => much(s, cards));
  return { do: 'play', cards, suit: suits.indexOf(Math.max(...suits)) };
}
