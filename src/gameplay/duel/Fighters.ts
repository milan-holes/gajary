import type { Look } from '../../entities/Humanoid';

/** Somebody who takes on every challenger. All of them are invented. */
export interface Champion {
  id: string;
  name: string;
  sk: string;
  en: string;
  /** Name of the special blow. */
  blow: [sk: string, en: string];
  skill: number;
  strength: number;
  prize: number;
  look: Look;
}

const base: Look = { build: 'm', height: 1.8, girth: 1, skin: 0xd9a582, hair: 0x2f241c, hairStyle: 'short', top: 0x8a3038, accent: 0x3a4048, sleeves: 'short', bottoms: 0x2b3550, lower: 'trousers', shoes: 0x1e1b18 };

/** From the weakest to the strongest; each opens once the one before has been beaten. */
export const LADDER: readonly Champion[] = [
  { id: 'jozo', name: 'Jožo', sk: 'štamgast', en: 'regular of the pub', blow: ['PIVNÝ VAL', 'BEER BELLY'], skill: 0.05, strength: 0.75, prize: 20, look: { ...base, height: 1.74, girth: 1.3, top: 0x5a7a4a, hairStyle: 'cap', accent: 0x4a4038 } },
  { id: 'marka', name: 'Tetka Marka', sk: 'nikto si k nej netrúfne', en: 'nobody dares to cross her', blow: ['VARECHA', 'WOODEN SPOON'], skill: 0.25, strength: 0.85, prize: 30, look: { ...base, build: 'f', height: 1.62, girth: 1.25, hairStyle: 'scarf', accent: 0xc83a34, top: 0x4a5f8a, sleeves: 'long', bottoms: 0x2a2c3a, lower: 'skirt' } },
  { id: 'fero', name: 'Traktorista Fero', sk: 'ruky ako lopaty', en: 'hands like shovels', blow: ['PLNÝ PLYN', 'FULL THROTTLE'], skill: 0.45, strength: 0.95, prize: 50, look: { ...base, height: 1.84, girth: 1.12, top: 0x2f62ad, accent: 0x2f62ad, sleeves: 'long', bottoms: 0x2f62ad, hairStyle: 'cap' } },
  { id: 'laco', name: 'Mäsiar Laco', sk: 'raz udrie a stačí', en: 'one blow is enough', blow: ['KLEPÁČ', 'MEAT HAMMER'], skill: 0.65, strength: 1.1, prize: 80, look: { ...base, height: 1.88, girth: 1.28, top: 0xe8e6df, accent: 0xb8322a, hairStyle: 'bald', beard: true } },
  { id: 'bado', name: 'Veľký Bado', sk: 'na férovku ešte neprehral', en: 'has never lost a fair fight', blow: ['ZÁHORSKÁ BÚRKA', 'STORM OF ZÁHORIE'], skill: 0.9, strength: 1.2, prize: 200, look: { ...base, height: 1.96, girth: 1.18, top: 0x1b1b1d, accent: 0xd0242b, bottoms: 0x1b1b1d, hairStyle: 'short', beard: true } },
];
