import type { Look } from '../../entities/Humanoid';
import { settings, setSettings } from '../../settings';

/**
 * Courting by the old rules: dance, bring flowers, survive the parents. Everybody here is invented and grown up, and it never goes further than holding hands.
 * What is kept is in the settings: whom (`sweet`), how much (`love`), whether they are together (`pair`), and the day the parents expect the player (`wooed`).
 */
export type SweetId = 'katka' | 'maja' | 'jano' | 'miro';
export interface Sweetheart {
  id: SweetId;
  name: string;
  /** With whom, for Slovak sentences. */
  withSk: string;
  woman: boolean;
  look: Look;
  /** Speed of the dance: the better somebody dances, the more they expect. */
  tempo: number;
  words: [sk: string, en: string][];
}

const base = { height: 1.7, girth: 1, skin: 0xe6bd9c, sleeves: 'short' as const, shoes: 0x1c1d22 };
export const SWEETHEARTS: readonly Sweetheart[] = [
  {
    id: 'katka', name: 'Katka', withSk: 's Katkou', woman: true, tempo: 2.5, look: { ...base, build: 'f', height: 1.68, hair: 0x6b3f22, hairStyle: 'long', top: 0xc9302c, accent: 0xf4f1e8, bottoms: 0x2a3350, lower: 'skirt' },
    words: [['Traktor šoférujem odmalička. A ty čo?', 'I have driven a tractor since I was small. And you?'], ['Bryndza alebo tvaroh? Pozor, je to skúška.', 'Sheep cheese or curd? Careful, this is a test.']],
  },
  {
    id: 'maja', name: 'Maja', withSk: 's Majou', woman: true, tempo: 3.1, look: { ...base, build: 'f', height: 1.74, hair: 0xd8b36a, hairStyle: 'bun', top: 0x2f7a5a, accent: 0xf4e3a0, bottoms: 0x2f7a5a, lower: 'skirt' },
    words: [['Chodila som osem rokov do folklóru. Drž krok.', 'I did eight years of folk dancing. Keep up.'], ['Mama hovorí, že tanečníka spoznáš podľa topánok.', 'Mum says you can tell a dancer by the shoes.']],
  },
  {
    id: 'jano', name: 'Jano', withSk: 's Janom', woman: false, tempo: 2.4, look: { ...base, build: 'm', height: 1.84, girth: 1.08, hair: 0x2e2118, hairStyle: 'short', beard: true, top: 0xf4f1e8, accent: 0x8a2f2f, bottoms: 0x23252b, lower: 'trousers' },
    words: [['Mám vlastný les. No, dva stromy.', 'I own a forest. Well, two trees.'], ['Tancujem ako medveď, ale vytrvalo.', 'I dance like a bear, but I do not give up.']],
  },
  {
    id: 'miro', name: 'Miro', withSk: 's Mirom', woman: false, tempo: 2.9, look: { ...base, build: 'm', height: 1.79, hair: 0x9a6b3a, hairStyle: 'short', beard: false, top: 0x2c4f8a, accent: 0xf4f1e8, bottoms: 0x3b3f48, lower: 'trousers' },
    words: [['Hrám na heligónke. Susedia o tom vedia.', 'I play the button accordion. The neighbours know.'], ['Otec má vinohrad, takže v nedeľu nešoférujem.', 'Dad has a vineyard, so I do not drive on Sundays.']],
  },
];
export const sweetheart = (id = settings.sweet): Sweetheart | null => SWEETHEARTS.find((s) => s.id === id) ?? null;

/** Love from which on one is asked home, the most a dance and a bouquet are worth, dances an evening, and the hours parents receive somebody. */
export const COURT = { home: 55, dance: 24, bouquet: 16, dances: 2, from: 10, to: 18, pass: 6, pocket: 20 };

/** Points of love for that much grace on the dance floor; stepping on toes costs some. */
export const danced = (grace: number): number => (grace < 0.3 ? -4 : Math.round(grace * COURT.dance));

/** Turn to somebody: whoever was first in the heart until now does not take it well. Returns their name if there was one. */
export function charm(id: SweetId, points: number): Sweetheart | null {
  const old = sweetheart(), jilted = old && old.id !== id && settings.love > 0 ? old : null;
  if (old?.id !== id) setSettings({ sweet: id, love: Math.max(0, points), pair: false, wooed: -1 });
  else setSettings({ love: Math.max(0, Math.min(100, settings.love + points)) });
  return jilted;
}

/** Asked home for tomorrow, if it is time for that. */
export function invited(day: number): boolean {
  if (settings.pair || settings.wooed >= 0 || settings.love < COURT.home || !sweetheart()) return false;
  setSettings({ wooed: day + 1 });
  return true;
}

export const expected = (day: number, hour: number): boolean => !settings.pair && settings.wooed >= 0 && day >= settings.wooed && hour >= COURT.from && hour < COURT.to;

export interface Question { sk: string; en: string; answers: { sk: string; en: string; points: number; reply: [sk: string, en: string] }[] }
const q = (sk: string, en: string, ...answers: [string, string, number, string, string][]): Question => ({ sk, en, answers: answers.map(([s, e, points, rs, re]) => ({ sk: s, en: e, points, reply: [rs, re] })) });

/** What is asked over the Sunday soup. Two points for an answer they like, one for one they let pass. */
export const QUESTIONS: readonly Question[] = [
  q('Otec: „A čo robíš?“', 'Father: “And what do you do?”', ['„Doručujem pizzu a zachraňujem dedinu.“', '“I deliver pizza and save the village.”', 2, '„Hlavne že robíš.“', '“At least you work.”'], ['„Hľadám sa.“', '“I am finding myself.”', 0, '„Tak hľadaj rýchlejšie.“', '“Then look faster.”'], ['„Mám tank.“', '“I have got a tank.”', 1, '„…ten náš? Od bunkra?“', '“…ours? The one by the bunker?”']),
  q('Mama: „Dáš si ešte polievku?“ (Je to už tretí tanier.)', 'Mother: “Some more soup?” (It is the third plate.)', ['„Ešte sa pýtate?“', '“Need you ask?”', 2, 'Mama žiari a naberá.', 'She beams and ladles.'], ['„Ďakujem, už nevládzem.“', '“Thank you, I am full.”', 0, '„Nechutí ti?!“ Ticho pri stole.', '“You do not like it?!” Silence at the table.'], ['„Len polovičku.“', '“Just half.”', 1, 'Polovička má u nich dva naberačky.', 'Half means two ladles in this house.']),
  q('Otec nalieva slivovicu: „Na zdravie.“', 'Father pours slivovica: “Your health.”', ['Vypiť na ex a poďakovať', 'Down it in one and say thank you', 2, '„Tento je náš!“', '“This one is ours!”'], ['„Ja šoférujem.“', '“I am driving.”', 1, '„Aj ja šoférujem. Stôl.“ Ale uznal to.', '“So am I. The table.” But he accepts it.'], ['Vyliať ju do fikusu', 'Pour it into the rubber plant', 0, 'Fikus zvädol. Všimli si to všetci.', 'The plant has wilted. Everybody has noticed.']),
  q('Babka: „A v nedeľu na omšu chodievaš?“', 'Grandmother: “And do you go to mass on Sundays?”', ['„Vždy sedím vzadu.“', '“I always sit at the back.”', 2, '„Vzadu? Tam sedia všetci chlapi.“', '“At the back? That is where all the men sit.”'], ['„Jazdím okolo.“', '“I drive past it.”', 1, '„Aspoň že okolo.“', '“Past it is better than nothing.”'], ['„Čo je to omša?“', '“What is mass?”', 0, 'Babka sa prežehnala. Dvakrát.', 'She has crossed herself. Twice.']),
  q('Mama: „Vyzul si sa?“', 'Mother: “Have you taken your shoes off?”', ['„Samozrejme. Aj vlastné papuče mám.“', '“Of course. I have even brought slippers.”', 2, 'Mama si utiera slzu.', 'She wipes away a tear.'], ['„Mám dieru v ponožke…“', '“There is a hole in my sock…”', 1, '„Daj sem, zašijem!“', '“Give it here, I will darn it!”'], ['„To sa má?“', '“Is one supposed to?”', 0, 'Všetci pozerajú na koberec.', 'Everybody looks at the carpet.']),
];
/** Enough points to be let in again. */
export const accepted = (points: number): boolean => points >= COURT.pass;
