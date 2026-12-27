import { tr } from '../../i18n';
import { ACE, DOLNIK, GREEN, HORNIK, KING, rankOf, SEVEN, suitOf, type Card } from './FaraonRules';

/** German-suited cards, drawn here: nobody's printed pictures. */
export const SUITS: { sk: string; en: string; colour: string; draw: string }[] = [
  { sk: 'červeň', en: 'hearts', colour: '#c8202f', draw: '<path fill="#c8202f" d="M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/>' },
  { sk: 'zeleň', en: 'leaves', colour: '#2f7d32', draw: '<path fill="#2f7d32" d="M12 2c6 3 8 7 7 11-1 3-4 4-6 3l.5 6h-3l.5-6c-2 1-5 0-6-3C4 9 6 5 12 2z"/><path d="M12 5v11" stroke="#1b5e20" stroke-width=".8"/>' },
  { sk: 'guľa', en: 'bells', colour: '#c98a12', draw: '<circle cx="12" cy="12" r="9" fill="#e9b32a" stroke="#8a5a10"/><path d="M3 11.500h18v2H3z" fill="#c8202f"/><circle cx="12" cy="17" r="1.600" fill="#5b3a10"/><path d="M12 17v4" stroke="#5b3a10"/>' },
  { sk: 'žaluď', en: 'acorns', colour: '#7a4a1e', draw: '<path fill="#a8662a" d="M6 11h12c0 6-3 9.500-6 11-3-1.500-6-5-6-11z"/><path fill="#5f7f2e" d="M4 11c0-4 4-6 8-6s8 2 8 6z"/><path d="M12 5V2" stroke="#5f3a16" stroke-width="1.600"/>' },
];

const RANKS: [short: string, sk: string, en: string][] = [
  ['VII', 'sedma', 'seven'], ['VIII', 'osma', 'eight'], ['IX', 'deviatka', 'nine'], ['X', 'desiatka', 'ten'], ['D', 'dolník', 'dolník'], ['H', 'horník', 'horník'], ['K', 'kráľ', 'king'], ['A', 'eso', 'ace'],
];

export const suitName = (s: number): string => tr(SUITS[s].sk, SUITS[s].en);
export const cardName = (c: Card): string => `${suitName(suitOf(c))} ${tr(RANKS[rankOf(c)][1], RANKS[rankOf(c)][2])}`;
export const suitSign = (s: number): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${SUITS[s].draw}</svg>`;

/** Where the signs stand on a card with so many of them, in shares of its face. */
const PIPS: Record<number, [number, number][]> = {
  7: [[0.27, 0.2], [0.73, 0.2], [0.27, 0.5], [0.73, 0.5], [0.27, 0.8], [0.73, 0.8], [0.5, 0.35]],
  8: [[0.27, 0.2], [0.73, 0.2], [0.27, 0.5], [0.73, 0.5], [0.27, 0.8], [0.73, 0.8], [0.5, 0.35], [0.5, 0.65]],
  9: [[0.27, 0.16], [0.73, 0.16], [0.27, 0.39], [0.73, 0.39], [0.27, 0.62], [0.73, 0.62], [0.27, 0.85], [0.73, 0.85], [0.5, 0.5]],
  10: [[0.27, 0.16], [0.73, 0.16], [0.27, 0.39], [0.73, 0.39], [0.27, 0.62], [0.73, 0.62], [0.27, 0.85], [0.73, 0.85], [0.5, 0.28], [0.5, 0.73]],
};

/** A figure from the chest up: the horník with a hat and feather, the dolník bare-headed, the king with a crown. */
function figure(rank: number, colour: string): string {
  const coat = `<path d="M22 76c0-20 9-27 23-27s23 7 23 27z" fill="${colour}"/><path d="M45 50v26" stroke="#f4ead0" stroke-width="2"/>`;
  const face = '<circle cx="45" cy="37" r="11" fill="#edc6a0"/><path d="M41 36h.1M49 36h.1" stroke="#3a2a1c" stroke-width="2.400" stroke-linecap="round"/>';
  if (rank === DOLNIK) return `${coat}<path d="M33 38c-1-14 5-17 12-17s13 3 12 17z" fill="#6b4224"/>${face}<path d="M41 42q4 3 8 0" fill="none" stroke="#7a3b2a"/>`;
  if (rank === HORNIK) return `${coat}${face}<path d="M30 30h30l-5-10H36z" fill="#3a4a2a"/><path d="M54 22c6-10 11-9 13-8-3 1-6 5-9 11z" fill="#f4f1e6" stroke="#8a8a7a" stroke-width=".6"/><path d="M39 42q6-4 12 0" fill="none" stroke="#5f3a16" stroke-width="2"/>`;
  return `${coat}${face}<path d="M33 27V13l6 6 6-8 6 8 6-6v14z" fill="#e9b32a" stroke="#8a5a10"/><path d="M34 40c1 12 21 12 22 0-3 5-19 5-22 0z" fill="#8c8c84"/>`;
}

/** The whole card as a picture, 90 × 140. */
export function cardPicture(c: Card): string {
  const s = suitOf(c), r = rankOf(c), { draw, colour } = SUITS[s], label = RANKS[r][0];
  const sign = (x: number, y: number, size: number) => `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 24 24">${draw}</svg>`;
  const corner = `<text x="7" y="17" font-size="13" font-weight="800" fill="${colour}">${label}</text>`;
  let middle: string;
  if (r <= 3) middle = PIPS[r + SEVEN + 7].map(([x, y]) => sign(8 + x * 74, 20 + y * 100, r > 1 ? 19 : 21)).join('');
  else if (r === ACE) middle = `${sign(45, 70, 58)}<path d="M20 112q25 12 50 0" fill="none" stroke="${colour}" stroke-width="2"/>`;
  else middle = `<g transform="translate(0 ${r === KING ? 24 : 26})">${figure(r, colour)}</g>${sign(r === DOLNIK ? 22 : 68, r === DOLNIK ? 118 : 24, 22)}<path d="M8 104h74" stroke="${colour}" stroke-width="1.500"/>`;
  const strong = r === HORNIK || (r === DOLNIK && s === GREEN) ? '<rect x="3" y="3" width="84" height="134" rx="6" fill="none" stroke="#d9a32a" stroke-width="2"/>' : '';
  return `<svg viewBox="0 0 90 140" aria-hidden="true"><rect x=".5" y=".5" width="89" height="139" rx="8" fill="#fbf6e6" stroke="#b9ae92"/>${strong}${middle}${corner}<g transform="rotate(180 45 70)">${corner}</g></svg>`;
}
