/**
 * Pictures for the sedmové karty, drawn here after the double-headed "Tell" or "Seasons" pattern that is printed in Slovakia (International Playing-Card Society, pattern
 * sheet 93, and the World of Playing Cards on the Slovak edition). Who is on which card and what they hold is that of the pattern; no printed picture is copied.
 * Everything is the upper half of a card, 90 wide and 70 high; the lower half is the same upside down.
 */
const INK = '#2b1d15', SKIN = '#f1c9a5', RED = '#c6262e', PINK = '#e98c9b', GREEN = '#3f7f3b', LEAF = '#86b04a', GOLD = '#efbb2f', BLUE = '#3d6da2', BROWN = '#8a5a33', FUR = '#e6d9bd', IRON = '#b4bdc2', WHITE = '#f8f3e4';

const p = (d: string, fill: string, more = ''): string => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, colour = INK, width = 0.8): string => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
const dot = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

/** The four suits in 24 × 24, two-coloured as on the printed cards. `pink` is for every other heart. */
export function suitDraw(suit: number, pink = false): string {
  const edge = `stroke="${INK}" stroke-width=".9" stroke-linejoin="round"`;
  if (suit === 0) return p('M12 22C6 16.5 1.5 13 1.5 7.8A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 10.5 1.8C22.5 13 18 16.5 12 22z', pink ? PINK : RED, edge) + line('M5 7.5c.4-1.7 1.6-2.5 3-2.6', '#fff', 0.9);
  if (suit === 1) return line('M12 17c0 3 1 4 3.5 5.5', '#5d3b1c', 1.7) + p('M12 1.5 8.3 5 5 3.7C3.2 9 3.5 14.5 7 18.5h5z', GREEN, edge) + p('M12 1.5 15.7 5 19 3.7c1.8 5.3 1.5 10.8-2 14.8h-5z', LEAF, edge)
    + line('M12 4v14M12 9 8.5 7M12 13 7.5 10.5M12 9l3.5-2M12 13l4.5-2.5', INK, 0.5);
  if (suit === 2) return `<circle cx="12" cy="11.5" r="9.8" fill="${GOLD}" ${edge}/>` + p('M2.5 14.2a9.8 9.8 0 0 0 19 0z', GREEN, edge) + p('M2.2 10h19.6l-.3 4.2h-19z', RED, edge) + dot(12, 17.3, 1.5, INK) + line('M12 17.5v3.7') + line('M5.5 7c1-2 2.5-3 4.5-3.4', '#fff', 0.9);
  return line('M12 21c.5 1.5 2 2 3.5 1.6', '#5d3b1c', 1.6) + p('M6.3 12.5V5.5C7 3 9 1.7 12 1.3c3 .4 5 1.7 5.7 4.2v7z', GOLD, edge) + p('M12 1.3c3 .4 5 1.7 5.7 4.2v7H12z', RED, edge)
    + p('M3.3 12.2c3-1.6 14.4-1.6 17.4 0 .6 5-3.2 8.8-8.7 8.8s-9.3-3.8-8.7-8.8z', GREEN, edge) + line('M5 15.5c4-2 10-2 14 0M7 18.5c3-1.6 7-1.6 10 0M8 12l3 8M16 12l-3 8', INK, 0.45);
}

interface Head { hair: string; beard?: 'full' | 'long' | 'tip' | 'lip'; hat?: 'beret' | 'plume' | 'helmet' | 'fur' | 'straw' | 'crown'; colour?: string; feather?: string }

/** Head seen from the front, turned a little; middle at 0, 0. The Slovak edition has no white in the eyes. */
function head(x: number, y: number, h: Head, turn = 1): string {
  const { hair, beard, hat, colour = RED, feather = WHITE } = h;
  let s = p('M-7 -2C-9 4-8 9-6 10H6C8 9 9 4 7-2z', hair) + p('M-3 6h6v7h-6z', '#dcae88', 'stroke="none"') + p('M-6-3C-6-9 6-9 6-3 6.4 4 4 8.5 0 8.5S-6.4 4-6-3z', SKIN);
  if (beard === 'full' || beard === 'tip') s += p(beard === 'full' ? 'M-6 0C-6.5 8-3 12.5 0 12.5S6.5 8 6 0C5 3 3 3.3 0 3.3S-5 3-6 0z' : 'M-3 5.5C-2.5 9-1 12 0 12s2.5-3 3-6.5z', hair);
  if (beard === 'long') s += p('M-6 0C-8 10-5 20-1 23c4-3 8-13 7-23C5 3 3 3.3 0 3.3S-5 3-6 0z', hair) + line('M-3 7c0 5 .5 9 1.5 12M2.5 7c0 5-.5 8-1.5 11', '#8d8d88', 0.5);
  s += line('M-4.3-2.6h2.8M1.5-2.6h2.8', hair, 1) + dot(-2.7, -1, 0.75, INK) + dot(2.9, -1, 0.75, INK) + line('M.6-.8 1.3 2h-1.5', '#a8653f', 0.6);
  s += beard && beard !== 'tip' ? line('M-2.8 4.2C-1.5 3.2 1.5 3.2 3 4.2', beard === 'lip' ? hair : '#8f3f33', beard === 'lip' ? 1.4 : 0.8) : line('M-1.7 4.9Q.2 6 2 4.8', '#a03c34', 0.8);
  const plume = p('M4-9C10-17 17-14 18-7c-4-3-8-2-13 1z', feather) + line('M5-8c4-3 8-4 12-1.5', INK, 0.4);
  if (hat === 'beret' || hat === 'plume') s += p('M-10-4C-12-11-4-13 1-12.5S12-9 9.5-4C4-6.5-4-6.5-10-4z', colour) + (hat === 'plume' ? plume : '');
  if (hat === 'helmet') s += p('M-7 3C-9-8-5-13 0-13S9-8 7 3L4.5 2V-3H-4.5V2z', IRON) + line('M0-13v9') + p('M0-13C6-22 16-17 16-6c-3-4-8-7-16-7z', feather);
  if (hat === 'fur') s += p('M-8.5-3C-10-12 10-12 8.5-3 4-5-4-5-8.5-3z', BROWN) + line('M-6-6l1-2M-2-7l.5-2.2M2.5-7l1-2M6-6l.5-1.5', '#5c3a1e', 0.7);
  if (hat === 'straw') s += p('M-13-3C-8-7 8-7 13-3 7-1.5-7-1.5-13-3z', GOLD) + p('M-6-5C-6-11 6-11 6-5 2-6-2-6-6-5z', GOLD) + line('M-6-5.2C-2-6.4 2-6.4 6-5.2', colour, 1.6);
  if (hat === 'crown') s += p('M-7-3.5-8.5-12l4.5 3.5L0-14l4 5.5L8.5-12 7-3.5C3-5-3-5-7-3.5z', GOLD) + dot(0, -7, 1.1, RED) + dot(-8.5, -12, 1, GOLD) + dot(8.5, -12, 1, GOLD) + dot(0, -14, 1, GOLD);
  return `<g transform="translate(${x} ${y}) scale(${turn} 1)">${s}</g>`;
}
const hand = (x: number, y: number): string => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2.5" fill="${SKIN}"/>`;
const arm = (d: string, colour: string): string => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9.5" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${colour}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`;
/** Shoulders to belt, and the skirt of the coat down to the middle of the card. */
const trunk = (colour: string, skirt = colour): string => p('M38 40c5-4 23-4 28 0l1 19H37z', colour) + p('M36.5 59h31l3 11h-37z', skirt) + p('M36.5 57h31v3h-31z', BROWN);

const HORNICI: (() => string)[] = [
  // Gessler: fur-lined coat, a falcon on his fist
  () => trunk(RED, BLUE) + p('M38 39c-8 3-11 14-12 31h13l3-31z', PINK) + p('M66 39c8 3 11 14 12 31H65l-3-31z', PINK) + p('M42 38c-3 9-4 20-4 32h4.5l3.5-31zM62 38c3 9 4 20 4 32h-4.5L58 39z', FUR) + arm('M38 45 31 57 34 54', PINK) + hand(34, 52)
    + p('M30 51c-4-6-2-14 3-16 4 1 5 5 4 9l-3 8z', BROWN) + p('M33 35c1-3 5-3 5 0l2 1-3 1z', FUR) + dot(36, 35, 0.6, INK) + line('M46 45q6 5 12 0', GOLD, 1.6) + dot(52, 48, 1.7, GOLD) + head(52, 26, { hair: '#2d2019', beard: 'full', hat: 'plume', colour: RED, feather: WHITE }, -1),
  // Rudenz: slashed sleeves, cape, hand on the sword
  () => p('M37 40C24 45 23 60 24 70h56c1-12-1-25-13-30z', RED) + trunk(GOLD, WHITE) + line('M47 45v8M52 45v9M57 45v8', RED, 2) + arm('M39 44 32 54 25 57', GREEN) + hand(23, 58) + arm('M65 44 71 55 64 60', GREEN) + line('M35 46l-3 5M69 47l2 4', GOLD, 1.5) + line('M60 60 72 70', IRON, 2.4) + line('M58 63l6-6', GOLD, 1.8) + hand(62, 60)
    + p('M46 38c4 3 8 3 12 0l1 4c-4 3-10 3-14 0z', WHITE) + head(52, 25, { hair: '#7a4b22', beard: 'lip', hat: 'plume', colour: GREEN, feather: RED }),
  // The young huntsman: staff, strap across the chest, two fingers raised
  () => trunk(GREEN, WHITE) + p('M46 39h12l-6 9z', WHITE) + line('M41 41 64 60', '#5d3b1c', 2.6) + arm('M39 44 33 57 31 60', RED) + line('M29 38 32 70', BROWN, 2.4) + hand(31, 59) + arm('M65 44 75 47 74 36', RED) + p('M71 33c0-3 1-9 2-9s1 4 1.3 5c.4-1 .9-5 2-4.5 1 .4 0 6-.3 9.5z', SKIN) + head(51, 25, { hair: '#5d3b1c', hat: 'beret', colour: GOLD }, -1) + line('M42 21c-4 0-7 1-9 3', GREEN, 1.4),
  // Wilhelm Tell himself: crossbow over the shoulder, a bolt in his hand
  () => trunk(WHITE, GREEN) + p('M40 40l4-2 3 19h-6zM64 40l-4-2-3 19h6z', GREEN) + line('M64 42 42 58', '#5d3b1c', 2.4) + `<g transform="translate(74 42) rotate(28)">${p('M-1.8-17h3.6v36h-3.6z', BROWN)}${line('M-11-9C-7-17 7-17 11-9', IRON, 2.2)}${line('M-11-9 0-3 11-9', INK, 0.6)}</g>` + arm('M65 44 71 55 74 50', WHITE) + hand(75, 48) + arm('M39 44 32 55 38 60', WHITE) + line('M27 63 48 58', BROWN, 1.3) + p('M24 64l4-3 1 3z', RED) + hand(39, 60)
    + head(51, 25, { hair: '#6d451f', beard: 'full', hat: 'plume', colour: RED, feather: GREEN }),
];
const DOLNICI: (() => string)[] = [
  // Deep in thought, a hand at his chin
  () => p('M38 40C28 44 25 58 25 70h54c0-14-3-26-13-30z', BLUE) + trunk(RED, RED) + p('M45 38l7 12 7-12 3 3-8 18h-4l-8-18z', FUR) + arm('M65 46 69 60 45 62', BLUE) + hand(41, 62) + arm('M39 47 36 59 45 45', BLUE) + head(50, 25, { hair: '#3a261a', beard: 'full', hat: 'beret', colour: RED }, -1) + hand(46, 38) + line('M41 65v5', IRON, 2.4),
  // Fürst: cap, armband, hands laid one over the other
  () => trunk(GREEN, BROWN) + p('M45 38l7 9 7-9 2 3-7 17h-4l-7-17z', RED) + arm('M39 45 34 58 50 62', GREEN) + arm('M65 45 71 58 55 63', GREEN) + line('M32 50l7 2.5', WHITE, 3) + hand(51, 62) + hand(56, 64) + head(52, 25, { hair: '#54341c', beard: 'full', hat: 'beret', colour: GREEN }),
  // Reding: the old man with white hair and beard, leaning on his sword
  () => p('M38 40C27 45 26 58 26 70h52c0-12-1-25-12-30z', PINK) + trunk(GOLD, RED) + p('M41 39c-2 10-3 20-3 31h5l2-32zM63 39c2 10 3 20 3 31h-5l-2-32z', FUR) + head(52, 23, { hair: '#efefe8', beard: 'long', hat: 'plume', colour: GREEN, feather: PINK }) + line('M52 53v17', IRON, 3) + line('M45 54h14', GOLD, 2.4) + arm('M39 46 37 58 48 52', PINK) + arm('M65 46 67 58 56 52', PINK) + hand(50, 50) + hand(54, 52),
  // Harras: helmet with a plume, breastplate, hand on his hip
  () => trunk(IRON, RED) + line('M52 41v15M42 50c6 4 14 4 20 0', '#66717a', 0.8) + arm('M39 44 32 55 37 60', BLUE) + arm('M65 44 75 53 67 60', BLUE) + dot(39, 42, 5, GOLD) + dot(66, 42, 5, GOLD) + dot(39, 42, 2.2, RED) + dot(66, 42, 2.2, RED) + line('M34 63 25 47', GOLD, 2.2) + hand(37, 60) + hand(66, 60) + head(52, 26, { hair: '#4a2f1c', beard: 'tip', hat: 'helmet', feather: RED }, 1),
];
const KINGS: { horse: string; mane: string; coat: string; cloak: string; hair: string; beard: Head['beard']; holds: 'sceptre' | 'sabre' | 'orb' | 'flag' }[] = [
  { horse: '#efeae0', mane: '#c9c0ae', coat: RED, cloak: BLUE, hair: '#2d2019', beard: 'full', holds: 'sceptre' },
  { horse: '#9a6236', mane: '#4a2c16', coat: GREEN, cloak: RED, hair: '#6d451f', beard: 'lip', holds: 'sabre' },
  { horse: '#d7a468', mane: '#f1e2c2', coat: GOLD, cloak: GREEN, hair: '#d9d6cc', beard: 'full', holds: 'orb' },
  { horse: '#5b5a60', mane: '#26262b', coat: BLUE, cloak: PINK, hair: '#7a4b22', beard: 'full', holds: 'flag' },
];
/** Kings ride: the horse looks to the left, cut off by the middle of the card. */
function king(suit: number): string {
  const k = KINGS[suit];
  const held = { sceptre: line('M71 58 78 30', GOLD, 2) + dot(78.5, 28, 3, GOLD), sabre: line('M70 56C78 48 80 38 78 26', IRON, 2.4) + line('M67 55l6 3', GOLD, 2), orb: dot(73, 49, 4.5, BLUE) + line('M68.5 49h9M73 44.5V39M71 41h4', GOLD, 1.3), flag: line('M73 66V18', BROWN, 1.8) + p('M73 18c5-2 7 2 11 0v11c-4 2-6-2-11 0z', RED) + line('M73 23.5c5-2 7 2 11 0', WHITE, 2) }[k.holds];
  return p('M46 40C40 50 40 60 41 70h42c0-14-4-26-15-31z', k.cloak)
    + p('M84 70C83 60 76 57 66 58L42 57C40 51 37 47 33 45l-3-5-3 4C18 47 12 53 10 58c-1 3 2 5 5 4l9-3c2 4 1 8 0 11z', k.horse) + p('M33 45c6 3 10 9 11 17l-6-2c0-5-3-9-8-12z', k.mane) + dot(22, 51, 1, INK) + dot(12.5, 58, 0.7, INK)
    + line('M17 50 20 60M20 55 30 51M20 57C32 62 44 60 54 56', RED, 1.2) + p('M49 40c4-4 16-4 20 0l1 21H48z', k.coat) + p('M48 59h22v3H48z', GOLD) + line('M59 42v16', GOLD, 1.2) + p('M50 61c-3 3-5 6-5 9h12l3-8z', k.cloak)
    + p('M48 41c6 4 16 4 22 0l-2-4H50z', FUR) + arm('M51 45 46 54 53 56', k.coat) + hand(54, 56) + arm('M68 45 74 54 72 55', k.coat) + held + hand(72, 55) + head(59, 27, { hair: k.hair, beard: k.beard, hat: 'crown' }, -1);
}

const ground = (colour: string): string => p('M5 61c16-5 30-3 44-2 14-3 26-3 36 0v11H5z', colour, 'stroke="none"');
const hills = (colour: string): string => p('M5 58 17 48l9 6 12-9 12 9 13-10 10 7 12-5v14H5z', colour, 'stroke="none"');
/** The four seasons on the aces. */
const SEASONS: (() => string)[] = [
  // Spring: a girl sits with flowers
  () => hills('#cfe0c4') + ground('#8dbb5c') + p('M31 69c1-9 8-13 16-14 11 0 18 6 20 14z', RED) + p('M39 69c2-8 5-11 9-11s8 4 9 11z', WHITE) + p('M41 41c4-3 10-3 14 0l-2 15h-9z', GREEN) + arm('M42 44 35 54 28 58', WHITE) + arm('M54 44 61 53 58 59', WHITE) + hand(27, 59) + hand(58, 60) + p('M17 60h15l-2 8H19z', BROWN)
    + [[18, 59, RED], [22, 57, GOLD], [26, 58, PINK], [30, 59, WHITE], [72, 64, PINK], [77, 61, GOLD], [80, 66, RED], [11, 66, GOLD]].map(([x, y, c]) => dot(x as number, y as number, 1.9, c as string)).join('') + head(48, 28, { hair: '#7a4b22', hat: 'straw', colour: RED }, -1),
  // Autumn: a man tastes the juice by the vat
  () => hills('#e4d0a4') + ground('#b58a45') + p('M12 46h30l-3 22H15z', BROWN) + `<ellipse cx="27" cy="46" rx="15" ry="4" fill="#6b2342"/>` + line('M13 52h28M14.5 62h25', IRON, 1.8) + line('M20 50v18M27 51v17M34 50v18', '#5d3b1c', 0.7) + line('M33 47 38 24', BROWN, 2.4) + arm('M56 64 68 60 76 68', BLUE) + p('M48 42c4-4 12-4 15 0l1 22H48z', RED) + p('M48 60h16v4H48z', GOLD) + arm('M50 46 42 48 41 40', WHITE) + hand(41, 38) + p('M73 55c4 0 7 3 7 7h-8z', LEAF) + [[74, 61], [77, 61], [75.5, 64], [72.5, 58]].map(([x, y]) => dot(x, y, 1.8, '#6b2342')).join('') + head(55, 29, { hair: '#7a4b22', beard: 'tip' }, -1) + arm('M62 46 65 52 56 40', WHITE) + p('M46 33h7v7h-6z', IRON) + hand(54, 38),
  // Summer: a tired reaper with his scythe and a sheaf
  () => hills('#dfe2b8') + ground('#e2bd55') + p('M66 68c-4-9-3-17 0-24 3-3 10-3 13 0 3 8 3 16 0 24z', GOLD) + line('M66 56h13', RED, 2) + line('M68 46v8M72 44v10M76 46v8M69 59v8M76 59v8', '#a8781c', 0.7) + arm('M50 62 37 56 30 67', GREEN) + arm('M54 66 42 66 33 69', GREEN) + p('M47 41c4-3 11-3 14 0l2 23H46z', WHITE) + p('M46 60h17v4H46z', RED) + line('M37 69 41 25', BROWN, 2) + p('M41 26C32 25 24 30 20 38c7-6 14-8 21-8z', IRON) + arm('M48 45 42 54 40 50', WHITE) + hand(40, 49) + arm('M61 46 66 52 60 38', WHITE) + hand(60, 36) + head(53, 29, { hair: '#5d3b1c', hat: 'straw', colour: GREEN }, -1),
  // Winter: a man in a fur hat warms his hands at a small fire
  () => p('M5 5h80v60H5z', '#dfe8ee', 'stroke="none"') + hills('#f4f7f9') + ground('#ffffff') + line('M12 62V38M12 46 7 40M12 43l5-6M12 51l5-5', '#5d3b1c', 1.4) + p('M16 66c-3-8 4-11 4-20 5 4 5 8 5 11 2-2 3-4 3-7 5 6 5 12 2 16z', GOLD) + p('M19 66c-1-5 3-7 4-11 3 3 4 7 3 11z', RED, 'stroke="none"') + line('M12 67 33 64M13 64 34 68', BROWN, 2.4) + p('M48 41c10-5 22 1 24 14 1 7-1 12-4 14H47c-5-9-4-20 1-28z', BROWN) + p('M47 66h22v3H47z', FUR) + line('M66 30 60 58', '#5d3b1c', 2.4) + arm('M52 47 48 57 39 54', BROWN) + hand(36, 53) + arm('M50 44 44 51 38 48', BROWN) + hand(35, 47) + p('M46 39c4-3 10-3 14 0l-2 4H47z', FUR) + head(52, 28, { hair: '#4a2f1c', beard: 'full', hat: 'fur' }, -1),
];

/** Little views between the signs of the number cards, invented in the manner of the pattern: castle, chapel, boat on the lake, chamois. */
const VIEWS: (() => string)[] = [
  () => p('M-13 6-6-4l4 4 5-8L13 6z', '#b9c9c4') + p('M-4 4v-9h2v-2h2v2h2v-2h2v2h2v9z', '#e6cfa2') + p('M-1.3 4V0h2.6v4z', BROWN) + p('M-13 6c8-3 18-3 26 0v2h-26z', LEAF),
  () => p('M-13 6-5-6l5 6 5-4 8 10z', '#c3d2dc') + p('M-5 5v-6l4-3 4 3v6z', WHITE) + p('M-6-1l5-4 5 4z', RED) + line('M-1-5v-4M-2.5-7.5h3') + p('M-13 6c8-3 18-3 26 0v2h-26z', GREEN),
  () => p('M-13 0-6-8l5 5 6-6 8 9z', '#c3d2dc') + p('M-13 0h26v8h-26z', '#8fb7d3', 'stroke="none"') + p('M-8 2H8L5 6H-5z', BROWN) + line('M0 2v-9') + p('M0-7l6 7H0z', WHITE),
  () => p('M-13 7-7 1l5-1 4-5 5 3 6 9z', '#a8a79a') + p('M-4-1c1-4 6-4 9-3l2-2v3l-1 1v4h-1.3V-1H1l-1 3h-1.3V-1z', BROWN) + line('M6-6c0-1.6-1-2.4-2-2.4', INK, 0.8),
];

const placed = (suit: number, x: number, y: number, size: number, pink = false): string => `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 24 24">${suitDraw(suit, pink)}</svg>`;
const NUMBERS = ['VII', 'VIII', 'IX', 'X'];
/** Heights of the signs along both edges of the upper half; the seven has its last one in the middle. */
const EDGE: number[][] = [[21, 48], [18, 49], [18, 49], [18, 47]];

/** One face, 90 × 140. `rank`: 0 … 3 are VII … X, then dolník, horník, king, ace. */
export function drawCard(suit: number, rank: number): string {
  let half: string, middle = '';
  if (rank < 4) {
    const number = (y: number) => `<text x="45" y="${y}" font-family="Georgia,'Times New Roman',serif" font-size="13" font-weight="700" text-anchor="middle" fill="${INK}" stroke="none">${NUMBERS[rank]}</text>`;
    half = EDGE[rank].map((y, i) => placed(suit, 19, y, 21, i % 2 === 1) + placed(suit, 71, y, 21, i % 2 === 0)).join('') + number(17);
    if (rank === 3) half += placed(suit, 45, 31, 19, true);
    const view = `<g transform="translate(45 ${rank === 3 ? 56 : 41}) scale(${rank === 3 ? 0.95 : 1.05})">${VIEWS[(suit + rank) % 4]()}</g>`;
    half += view;
    if (rank === 0 || rank === 2) middle = placed(suit, 45, 70, 21);
    // The seven has six at the edges: three rows of two
    if (rank === 0) half = placed(suit, 19, 21, 21) + placed(suit, 71, 21, 21, true) + number(17) + view + placed(suit, 19, 70, 21, true);
  } else if (rank === 7) half = SEASONS[suit]() + placed(suit, 18, 18, 22) + placed(suit, 72, 18, 22, true);
  else half = (rank === 6 ? king(suit) : rank === 5 ? HORNICI[suit]() : DOLNICI[suit]()) + placed(suit, 17, rank === 4 ? 55 : 18, 20);
  const clip = `half${suit}${rank}`;
  return `<svg viewBox="0 0 90 140" aria-hidden="true"><clipPath id="${clip}"><path d="M5 11a6 6 0 0 1 6-6h68a6 6 0 0 1 6 6v${rank < 4 ? 124 : 59}H5z"/></clipPath><rect x=".5" y=".5" width="89" height="139" rx="8" fill="#fcf8ea" stroke="#a89d80"/>`
    + `<g stroke="${INK}" stroke-width=".7" stroke-linejoin="round"><g clip-path="url(#${clip})">${half}</g></g><g stroke="${INK}" stroke-width=".7" stroke-linejoin="round" transform="rotate(180 45 70)"><g clip-path="url(#${clip})">${half}</g></g>`
    + `${middle}${rank < 4 ? '' : line('M5 70h80', INK, 0.8)}<rect x="5" y="5" width="80" height="130" rx="6" fill="none" stroke="${INK}" stroke-width=".7"/></svg>`;
}
