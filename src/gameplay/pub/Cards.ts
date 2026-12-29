import { tr } from '../../i18n';
import { drawCard, suitDraw } from './CardArt';
import { rankOf, suitOf, type Card } from './FaraonRules';

/** The four suits of sedmové karty. */
export const SUITS: { sk: string; en: string }[] = [{ sk: 'červeň', en: 'hearts' }, { sk: 'zeleň', en: 'leaves' }, { sk: 'guľa', en: 'bells' }, { sk: 'žaluď', en: 'acorns' }];

const RANKS: [sk: string, en: string][] = [
  ['sedma', 'seven'], ['osma', 'eight'], ['deviatka', 'nine'], ['desiatka', 'ten'], ['dolník', 'dolník'], ['horník', 'horník'], ['kráľ', 'king'], ['eso', 'ace'],
];

export const suitName = (s: number): string => tr(SUITS[s].sk, SUITS[s].en);
export const cardName = (c: Card): string => `${suitName(suitOf(c))} ${tr(RANKS[rankOf(c)][0], RANKS[rankOf(c)][1])}`;
export const suitSign = (s: number): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${suitDraw(s)}</svg>`;

const drawn = new Map<Card, string>();
/** The whole card as a picture, 90 × 140, see CardArt.ts. */
export function cardPicture(c: Card): string {
  let s = drawn.get(c);
  if (!s) drawn.set(c, s = drawCard(suitOf(c), rankOf(c)));
  return s;
}
