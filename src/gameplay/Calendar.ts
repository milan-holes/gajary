/** The traditions of the village, one on each game day, so that two never fall on the same day. Free of drawing, so that it can be tested. */
export type FeastId = 'sibacka' | 'maj' | 'hody' | 'ficak' | 'basa';

export interface Feast {
  id: FeastId;
  icon: string;
  sk: string;
  en: string;
  /** Day in the real calendar. */
  dateSk: string;
  dateEn: string;
  /** Hours of the game day it lasts from and to. The dates are real, the hours are shortened to fit a game day. */
  from: number;
  to: number;
  placeSk: string;
  placeEn: string;
  x: number;
  z: number;
  yaw: number;
  whatSk: string;
  whatEn: string;
}

/**
 * In the order of the year, beginning with Easter: a new player starts on such a morning. What happens at each feast comes from Gajarské noviny and
 * gajary.sk (see wiki/places/traditions.md); people, words and the exact spots are invented.
 */
export const FEASTS: Feast[] = [
  {
    id: 'sibacka', icon: '🥚', sk: 'Šibačka (šlahačka)', en: 'Šibačka (Easter whipping)', dateSk: 'Veľkonočný pondelok', dateEn: 'Easter Monday', from: 7, to: 13,
    placeSk: 'domy na Skuteckého pri spoločenskom dome', placeEn: 'houses on Skuteckého near the community hall', x: 60, z: -44, yaw: -2.4,
    whatSk: 'Šohaji v kroji chodia s korbáčmi z vŕbového prútia od domu k domu, povedia vinš a dostanú maľované vajcia a koláče. Pridaj sa k nim a obíď všetky domy.',
    whatEn: 'Boys in folk dress go from house to house with whips plaited from willow, say a rhyme and are given painted eggs and cakes. Join them and call at every house.',
  },
  {
    id: 'maj', icon: '🌲', sk: 'Stavanie mája', en: 'Raising the maypole', dateSk: '30. apríla', dateEn: '30 April', from: 15, to: 21,
    placeSk: 'park pri spoločenskom dome', placeEn: 'park by the community hall', x: 59, z: 0.5, yaw: -1.6,
    whatSk: 'Dievčatá ozdobia vrchovec stuhami a chlapi máj zdvihnú žrďami. Hrá sa, tancuje a pečie sa mäso. Podopri máj aj ty!',
    whatEn: 'Girls tie ribbons to the top and the men raise the maypole with poles. There is music, dancing and roast meat. Lend a hand!',
  },
  {
    id: 'hody', icon: '🎡', sk: 'Hody', en: 'Parish feast', dateSk: 'posledná augustová nedeľa', dateEn: 'last Sunday in August', from: 12, to: 22,
    placeSk: 'Templ', placeEn: 'Templ', x: -33, z: -181, yaw: 1.2,
    whatSk: 'Na Templ prídu kolotočári a s nimi celá dedina. Kolotoče, horská dráha aj autodróm: jazda za €2.',
    whatEn: 'The fair comes to Templ, and the whole village with it. Carousels, a roller coaster and dodgems: €2 a ride.',
  },
  {
    id: 'ficak', icon: '🏁', sk: 'Gajarský Fičák', en: 'Gajarský Fičák', dateSk: 'sobota v septembri', dateEn: 'a Saturday in September', from: 9, to: 19,
    placeSk: 'pred spoločenským domom', placeEn: 'in front of the community hall', x: 69, z: -13, yaw: -1.2,
    whatSk: 'Zraz veteránov, o 11:00 spanilá jazda obcou, popoludní Gajarský silák ťahá nákladiak. Nasadni do veterána alebo si zmeraj sily.',
    whatEn: 'A meeting of vintage cars, a parade through the village at 11:00, and in the afternoon the strongman of Gajary pulls a lorry. Take a seat in a vintage car, or try your strength.',
  },
  {
    id: 'basa', icon: '🎻', sk: 'Pochovávanie basy', en: 'Burial of the double bass', dateSk: 'fašiangový utorok', dateEn: 'Shrove Tuesday', from: 17, to: 23,
    placeSk: 'sála spoločenského domu', placeEn: 'in the community hall', x: 94, z: -15.6, yaw: 1.35,
    whatSk: 'Koniec fašiangov: „farár“, „kostelník“ a plačky pochovajú basu, až do Veľkej noci sa nebude hrať. Poplač si s nimi, dostaneš šišku.',
    whatEn: 'The end of carnival: a mock priest, a sexton and wailing women bury the double bass; no music until Easter. Weep with them and you get a doughnut.',
  },
];

const wrap = (day: number): number => ((Math.floor(day) % FEASTS.length) + FEASTS.length) % FEASTS.length;

/** What the village celebrates on that game day: exactly one thing. */
export const feastOn = (day: number): Feast => FEASTS[wrap(day)];

/** The feast going on now, if any. */
export const feastNow = (day: number, hour: number): Feast | null => {
  const f = feastOn(day);
  return hour >= f.from && hour < f.to ? f : null;
};

/** Days until the next time; 0 if it is still to come or going on today. */
export const daysUntil = (f: Feast, day: number, hour: number): number => {
  const n = (FEASTS.indexOf(f) - wrap(day) + FEASTS.length) % FEASTS.length;
  return n === 0 && hour >= f.to ? FEASTS.length : n;
};

export const hours = (f: Feast): string => `${f.from}:00 – ${f.to}:00`;
