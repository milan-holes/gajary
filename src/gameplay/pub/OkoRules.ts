import { ACE, DOLNIK, HORNIK, KING, rankOf, RED_SEVEN, shuffled, type Card } from './FaraonRules';

/**
 * Oko ("oko bere"), the village cousin of black jack, with the 32 sedmové karty. Values and the triple pay for 21 are those of the Czech Wikipedia article "Jednadvacet", which
 * leans on printed rule books; the red seven as 7, 10 or 11 (šantal) is a variant it names. Our own table rules: the stake is named before the cards, the bank wins a draw and with
 * its own oko beats everybody. Simulated 40 000 times that is an even game: about 1 % for the player.
 */
const WORTH = [7, 8, 9, 10, 1, 1, 2, 11];
export const OKO = 21;
export const worthOf = (c: Card): number => WORTH[rankOf(c)];
if (WORTH[DOLNIK] !== 1 || WORTH[HORNIK] !== 1 || WORTH[KING] !== 2 || WORTH[ACE] !== 11) throw new Error('order of ranks has changed');

/** Two aces and nothing else: 21 as well, called fojer. */
export const fojer = (h: Card[]): boolean => h.length === 2 && h.every((c) => rankOf(c) === ACE);
/** Best the hand can be: over 21 only if there is no other way. */
export function total(h: Card[]): number {
  if (fojer(h)) return OKO;
  const sum = h.reduce((s, c) => s + worthOf(c), 0);
  if (!h.includes(RED_SEVEN)) return sum;
  const ways = [sum, sum + 3, sum + 4].filter((n) => n <= OKO);
  return ways.length ? Math.max(...ways) : sum;
}

export interface Round {
  hands: Card[][];
  stakes: number[];
  /** Who holds the bank; it draws last. */
  bank: number;
  turn: number;
  phase: 'draw' | 'over';
  deck: Card[];
  /** Won or lost by everybody when it is over. */
  net: number[];
}

/** Stakes are on the table, everybody gets two cards. `stakes` of the bank does not matter. */
export function newRound(stakes: number[], bank: number, random: () => number): Round {
  const deck = shuffled(Array.from({ length: 32 }, (_, i) => i), random);
  const hands = stakes.map(() => [deck.pop()!, deck.pop()!]);
  const r: Round = { hands, deck, bank, stakes, turn: bank, phase: 'draw', net: stakes.map(() => 0) };
  // The bank's own oko ends it at once
  if (total(hands[bank]) === OKO) settle(r);
  else next(r);
  return r;
}

/** On to the next one who still has something to decide. */
function next(r: Round): void {
  do r.turn = (r.turn + 1) % r.hands.length;
  while (r.turn !== r.bank && total(r.hands[r.turn]) >= OKO);
  // Nobody left to beat: the bank need not draw
  if (r.turn === r.bank && r.hands.every((h, i) => i === r.bank || total(h) >= OKO)) settle(r);
}

/** One more card; whoever gets 21 or more is done. */
export function draw(r: Round): void {
  if (r.phase !== 'draw') return;
  const h = r.hands[r.turn];
  h.push(r.deck.pop()!);
  if (total(h) >= OKO) stand(r);
}

export function stand(r: Round): void {
  if (r.phase !== 'draw') return;
  if (r.turn === r.bank) settle(r);
  else next(r);
}

function settle(r: Round): void {
  const bank = total(r.hands[r.bank]);
  r.hands.forEach((h, i) => {
    if (i === r.bank) return;
    const n = total(h);
    // Oko gets three times the stake back whatever the others hold, unless the bank has it too
    r.net[i] = r.stakes[i] * (bank === OKO || n > OKO ? -1 : n === OKO ? 2 : bank > OKO || n > bank ? 1 : -1);
  });
  r.net[r.bank] = -r.net.reduce((s, n, i) => (i === r.bank ? s : s + n), 0) || 0;
  r.phase = 'over';
}

/** Who holds the bank next: the first after it to have had oko, otherwise the same one. */
export function nextBank(r: Round): number {
  for (let k = 1; k < r.hands.length; k++) {
    const i = (r.bank + k) % r.hands.length;
    if (total(r.hands[i]) === OKO) return i;
  }
  return r.bank;
}

/** Regulars draw until they have as much as their courage says. */
export const wantsMore = (h: Card[], courage: number): boolean => total(h) < courage;
