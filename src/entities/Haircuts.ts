import type { Look } from './Humanoid';

/** What the barber can do: a cut on the head, a colour, a beard. Free of the browser, so that the tests can read it. */
export interface Style { id: string; sk: string; en: string; price: number; look: Partial<Look> }

/** Euros are invented: the price list of the real shop is not known. */
export const STYLES: readonly Style[] = [
  { id: 'crop', sk: 'Nakrátko', en: 'Short crop', price: 10, look: { hairStyle: 'short', cut: 'crop' } },
  { id: 'part', sk: 'S pútcom', en: 'Side parting', price: 12, look: { hairStyle: 'short', cut: 'part' } },
  { id: 'back', sk: 'Dozadu s gélom', en: 'Slicked back', price: 14, look: { hairStyle: 'short', cut: 'back' } },
  { id: 'fringe', sk: 'S ofinou', en: 'With a fringe', price: 12, look: { hairStyle: 'short', cut: 'fringe' } },
  { id: 'mullet', sk: 'Vpredu krátke, vzadu dlhé', en: 'Mullet', price: 16, look: { hairStyle: 'short', cut: 'mullet' } },
  { id: 'mohawk', sk: 'Číro', en: 'Mohawk', price: 20, look: { hairStyle: 'short', cut: 'mohawk' } },
  { id: 'long', sk: 'Dlhé', en: 'Long', price: 25, look: { hairStyle: 'long' } },
  { id: 'bun', sk: 'Do drdola', en: 'In a bun', price: 15, look: { hairStyle: 'bun' } },
  { id: 'bald', sk: 'Dohola', en: 'Shaved off', price: 8, look: { hairStyle: 'bald' } },
];

export const COLOURS: readonly { hex: number; sk: string; en: string }[] = [
  { hex: 0x2a1c14, sk: 'Tmavá', en: 'Dark' }, { hex: 0x5a3820, sk: 'Hnedá', en: 'Brown' }, { hex: 0xb8894a, sk: 'Blond', en: 'Blond' }, { hex: 0xa8481e, sk: 'Ryšavá', en: 'Ginger' },
  { hex: 0xc9c6bf, sk: 'Šedivá', en: 'Grey' }, { hex: 0xefe6c4, sk: 'Odfarbená', en: 'Bleached' }, { hex: 0xb01f2e, sk: 'Červená z drogérie', en: 'Red from the chemist\'s' }, { hex: 0x2f62a8, sk: 'Modrá ako ŠK Gajary', en: 'Blue like ŠK Gajary' },
];
export const DYE = 15, BEARD = 6;

export interface Hair { style: string; hair: number; beard: boolean }

/** `driver:mohawk:2a1c14:1;student:…`, one for each character. */
export function readCuts(text: string): Record<string, Hair> {
  const out: Record<string, Hair> = {};
  for (const one of text.split(';')) {
    const [id, style, hex, beard] = one.split(':');
    if (!id || !STYLES.some((s) => s.id === style) || !/^[0-9a-f]{6}$/.test(hex ?? '')) continue;
    out[id] = { style, hair: parseInt(hex, 16), beard: beard === '1' };
  }
  return out;
}
export const writeCuts = (cuts: Record<string, Hair>): string => Object.entries(cuts).map(([id, h]) => `${id}:${h.style}:${h.hair.toString(16).padStart(6, '0')}:${h.beard ? 1 : 0}`).join(';');

/** The same person after the barber. Caps and headscarves come off. */
export const withHair = (look: Look, h: Hair | undefined): Look => (h ? { ...look, cut: undefined, ...STYLES.find((s) => s.id === h.style)!.look, hair: h.hair, beard: h.beard } : look);

/** What the change costs; nothing changed costs nothing. */
export function priceOf(before: Hair | null, now: Hair, own: Look): number {
  const was = before ?? { style: '', hair: own.hair, beard: Boolean(own.beard) };
  return (was.style === now.style ? 0 : STYLES.find((s) => s.id === now.style)?.price ?? 0) + (was.hair === now.hair ? 0 : DYE) + (was.beard === now.beard ? 0 : BEARD);
}
