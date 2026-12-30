import type { Look } from './Humanoid';
import { STYLES } from './Haircuts';

/**
 * The player's own look: body, hair and clothes put together by themselves, as one short line of text for the settings and for the other players online.
 * Free of the browser, so that the tests can read it.
 */
export type Hairdo = { id: string; sk: string; en: string; look: Partial<Look> };
/** Everything the barber can do, and what he would never sell. */
export const HAIRDOS: readonly Hairdo[] = [
  ...STYLES.map(({ id, sk, en, look }) => ({ id, sk, en, look })),
  { id: 'cap', sk: 'Šiltovka', en: 'Cap', look: { hairStyle: 'cap' } },
  { id: 'scarf', sk: 'Šatka', en: 'Headscarf', look: { hairStyle: 'scarf' } },
];

export const SIZES = { height: [1.5, 2.02], girth: [0.86, 1.36] } as const;
export const SKINS = [0xf3d3bd, 0xecc3a5, 0xe3b594, 0xd9a582, 0xc98f66, 0xa9744f, 0x7d5236, 0x54362a];
export const FABRICS = [0xf2f1ec, 0x9a9d9f, 0x1b1b1d, 0xc8281e, 0xe8701e, 0xd9a21c, 0x1f7a3d, 0x1595a8, 0x1f56a8, 0x1d2b4d, 0x7a3fa0, 0xe06a9a, 0x5a4330];

const LOWER = ['trousers', 'shorts', 'skirt'] as const, hex = (c: number) => c.toString(16).padStart(6, '0');
const clamp = (v: number, [a, b]: readonly [number, number]) => Math.max(a, Math.min(b, v));

/** Which of the hairdos somebody wears. */
export const hairdoOf = (look: Look): string => HAIRDOS.find((h) => h.look.hairStyle === look.hairStyle && (look.cut ? h.look.cut === look.cut : true))?.id ?? 'crop';

/** `m-180-095-crop-tls0-d9a582-…`: build, height and girth in hundredths, hair, clothes, then the colours of skin, hair, top, second colour, bottoms and shoes. */
export function packLook(l: Look): string {
  const flags = `${LOWER.indexOf(l.lower)}${l.tank ? 't' : l.sleeves[0]}${l.beard ? 1 : 0}${l.glasses ? 1 : 0}`;
  return [l.build, Math.round(l.height * 100), Math.round(l.girth * 100), hairdoOf(l), flags, ...[l.skin, l.hair, l.top, l.accent, l.bottoms, l.shoes].map(hex)].join('-');
}

const FORM = /^([mf])-(\d{3})-(\d{2,3})-([a-z]{2,8})-([012])([tls])([01])([01])((?:-[0-9a-f]{6}){6})$/;
export const isLook = (text: string): boolean => FORM.test(text);

/** Read it again; `null` for anything else. Sizes stay within what a person can be. */
export function readLook(text: string): Look | null {
  const m = FORM.exec(text), hair = m && HAIRDOS.find((h) => h.id === m[4]);
  if (!m || !hair) return null;
  const [skin, dye, top, accent, bottoms, shoes] = m[9].slice(1).split('-').map((c) => parseInt(c, 16)), build = m[1] as 'm' | 'f';
  return {
    build, height: clamp(+m[2] / 100, SIZES.height), girth: clamp(+m[3] / 100, SIZES.girth), skin, hair: dye, hairStyle: 'short', cut: undefined, ...hair.look,
    top, accent, sleeves: m[6] === 'l' ? 'long' : 'short', bottoms, lower: LOWER[+m[5]], shoes, tank: m[6] === 't', beard: m[7] === '1' && build === 'm', glasses: m[8] === '1',
  };
}

/** `driver:m-180-…;granny:f-160-…`, one for each character. */
export function readLooks(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const one of text.split(';')) {
    const at = one.indexOf(':'), id = one.slice(0, at), look = one.slice(at + 1);
    if (at > 0 && isLook(look)) out[id] = look;
  }
  return out;
}
export const writeLooks = (looks: Record<string, string>): string => Object.entries(looks).map(([id, l]) => `${id}:${l}`).join(';');

/** Something nobody has worn yet, and hopefully never will again. */
export function anyLook(random: () => number = Math.random): Look {
  const one = <T,>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))], build = one(['m', 'f'] as const), tank = random() < 0.12;
  return {
    build, height: SIZES.height[0] + random() * (SIZES.height[1] - SIZES.height[0]), girth: SIZES.girth[0] + random() * (SIZES.girth[1] - SIZES.girth[0]), skin: one(SKINS), hair: one([...FABRICS, 0x2a1c14, 0x5a3820, 0xb8894a]),
    hairStyle: 'short', cut: undefined, ...one(HAIRDOS).look, top: one(FABRICS), accent: one(FABRICS), sleeves: one(['short', 'long'] as const), bottoms: one(FABRICS), lower: one(LOWER), shoes: one(FABRICS), tank,
    beard: build === 'm' && random() < 0.4, glasses: random() < 0.3,
  };
}
