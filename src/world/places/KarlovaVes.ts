import { lettering } from '../Lettering';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Karlova Ves. Outlines are measured. Published (see the wiki): chimpanzees and orangutans live in the house of the apes, the zoo opened in 1960, the botanical
 * garden was founded in 1942 and has a rose garden, the television tower was finished in 1974 or 1975. Insides, prices and everybody one meets are invented; no ape here is anybody in particular.
 */
const ROOMS = {
  club: { sk: 'Klub 39', en: 'Klub 39', b: 79872763, door: [10517.5, 34354.2], x0: -8, x1: 8, deep: 9.2, top: 3, floor: 0x5f6468, wall: 0xd9d4c6, frame: 0x8f2f2a },
} satisfies Record<string, RoomPlan>;

function club(site: PlaceSite): void {
  const d = openRoom(site, 'club', ROOMS.club);
  if (!d) return;
  const { g } = d;
  d.board('KLUB 39', 2.4, 0.5, 0, 2.95, '#1c1f24', '#ffcf3d');
  d.desk(3, 7.4, -6.2, 0x26292d, 0x8a5c36).table(-5.8, -2.6).table(-5.8, -6.4).table(-2.2, -4.4).table(4.6, -2.6);
  d.cabinet(3.6, 1.9, 0.35, 5.2, -8.9, 0x26292d, 0xcfe6f2).lights([-4.6, 0, 4.6], [-2.6, -6.6], 2.9).window(-5, 0, 4, 1.4, 1, Math.PI).window(5, 0, 4, 1.4, 1, Math.PI);
  d.sign(['DNES: SKÚŠKOVÉ', 'ZAJTRA: OPRAVNÝ TERMÍN', 'V PIATOK: VLAK DOMOV'], 3, 1.1, -3, 1.5, -9.05, '#1f4a33', '#f4f1e6');
  // Washing line, as in every dormitory
  g.bar([-7.9, 2.5, -7.6], [-3.9, 2.5, -9], 0.012, 0xd9dcde, 4);
  for (const [i, c] of [0xb8443a, 0xf4f5f5, 0x3a5a8f, 0xf4f5f5].entries()) g.box(0.24, 0.36, 0.02, -7.2 + i * 0.9, 2.14, -7.85 - i * 0.31, c);
  d.bar([5.2, -7.4], 0, [[3.6, -5, 'beer'], [4.6, -5, 'kofola'], [5.6, -5, 'soup'], [6.6, -5, 'coffee']], ['Na index nepredávame. Na čestné slovo tiež nie. Na otca áno.', 'No credit on your student book. Nor on your word of honour. On your father, yes.'], { build: 'f', top: 0x26292d, accent: 0xffcf3d });
  d.person(-5.5, -3.3, 0, 8901, { act: 'sit', look: { build: 'm', beard: true }, lines: [['Študujem jedenásty rok. Som tu dlhšie než výťah.', 'I am in my eleventh year of studies. I have been here longer than the lift.']] });
  d.person(-1.9, -5.1, 0, 8904, { act: 'sit', look: { build: 'f', glasses: true }, lines: [['Mama poslala rezne. Na izbe mám zrazu dvanásť kamarátov.', 'Mum sent schnitzels. Suddenly I have twelve friends in my room.']] });
  d.errand(-5.8, -4.5, { r: 1.5, icon: 'news', sk: 'Učiť sa na skúšku', en: 'Study for an exam', seconds: 7, pose: 'write', title: ['ZÁPOČET JE DOMA!', 'CREDIT EARNED!'], text: ['Otázka znela: ako sa voláte. Na druhý pokus.', 'The question was: what is your name. Passed at the second try.'] });
  d.venue.hours = [10, 27];
}

/** Before the house of the apes: who is looking at whom? */
function zoo(site: PlaceSite): void {
  const g = site.out.at(11077.5, 34129, 1.15), FUR = 0x2b2521, SKIN = 0xa8806a;
  // Statue of a thinking chimpanzee on a stone
  g.box(1.3, 0.8, 1.1, 0, 0, 0, 0xa9a396).ball(0.42, 0, 1.25, 0, FUR, 1.1, 10).ball(0.26, 0, 1.85, 0.12, FUR, 1, 10).ball(0.17, 0, 1.78, 0.3, SKIN, 0.85, 8);
  for (const s of [-1, 1]) g.ball(0.08, s * 0.27, 1.88, 0.1, SKIN, 1, 6).ball(0.025, s * 0.07, 1.88, 0.45, 0x111111, 1, 5).bar([s * 0.3, 0.95, 0.1], [s * 0.3, 1.2, 0.55], 0.1, FUR, 7).bar([s * 0.3, 1.2, 0.55], [s * 0.26, 0.82, 0.6], 0.08, FUR, 7);
  g.bar([0.38, 1.45, 0.05], [0.3, 1.25, 0.55], 0.08, FUR, 7).bar([0.3, 1.25, 0.55], [0.06, 1.62, 0.44], 0.07, FUR, 7).bar([-0.38, 1.45, 0.05], [-0.28, 1.22, 0.55], 0.08, FUR, 7);
  lettering(site.signs, g, ['KTO SA TU NA KOHO POZERÁ?'], 1.2, 0.2, 0, 0.3, 0.57, '#a9a396', '#2b2925', 0, false, 240);
  site.addWall(...ends(g, 0.65), 1.1, 2);
  const p = g.p(-1.2, 0, 2), q = g.p(1.4, 0, 2.2), r = g.p(0, 0, 1.9);
  site.venues.push({ id: 'zoo', middle: { x: 11080, z: 34127 }, reach: 80, hours: [9, 19], outdoor: true,
    people: [
      { x: p[0], z: p[2], yaw: -2, seed: 9001, act: 'chat', look: { build: 'f' }, lines: [['Ten šimpanz sa tvári presne ako môj svokor, keď mu dôjde pivo.', 'That chimpanzee looks just like my father-in-law when he runs out of beer.']] },
      { x: q[0], z: q[2], yaw: -2.2, seed: 9004, act: 'stand', look: { build: 'm', top: 0x4a6a3a, hairStyle: 'cap' }, lines: [['Nekŕmiť! Naposledy mu niekto dal rožok s treskou. Doteraz ho hľadá.', 'No feeding! Last time somebody gave him a roll with cod salad. He is still looking for that man.']] },
    ],
    errands: [{ x: r[0], z: r[2], r: 1.5, icon: 'eye', sk: 'Súťaž v pozeraní so šimpanzom', en: 'Staring contest with a chimpanzee', price: 2, strokes: 6, hp: 15, title: ['ŠIMPANZ VYHRAL', 'THE CHIMPANZEE WON'], text: ['Ani nežmurkol. Odporúča ti menej piť.', 'He did not even blink. He recommends you drink less.'] }] });
}

/** Weather forecast before the tall block of the television. */
function television(site: PlaceSite): void {
  const x = 10985, z = 34585;
  site.venues.push({ id: 'television', middle: { x, z }, reach: 80, hours: [6, 23], outdoor: true,
    people: [{ x: x + 1.8, z: z + 0.8, yaw: -1.9, seed: 9101, act: 'stand', look: { build: 'm', glasses: true, top: 0x26292d }, lines: [['Rosnička ochorela. Potrebujem niekoho, kto vie ukazovať rukou na Oravu.', 'The weather girl is ill. I need somebody who can point a hand at Orava.']] }],
    errands: [{ x, z, r: 1.8, icon: 'sun', sk: 'Predpovedať počasie v televízii', en: 'Forecast the weather on television', seconds: 7, pose: 'photo', earn: 22, title: ['ZAJTRA BUDE. NEJAKO.', 'TOMORROW THERE WILL BE. SOMETHING.'], text: ['Na Záhorí vietor, na Orave zima. Trafíš vždy.', 'Wind in Záhorie, cold in Orava. You are never wrong.'] }] });
}

function river(site: PlaceSite): void {
  const k = site.out.at(10555, 35606, 0.25);
  // Two kayaks on trestles
  for (const [i, c] of [0xd8433a, 0xe0b646].entries()) {
    for (const s of [-1, 1]) k.box(0.08, 0.55 + i * 0.5, 0.7, s * 1.1, 0, 0, 0x6a4326);
    k.bar([-1, 0.68 + i * 0.5, 0], [1, 0.68 + i * 0.5, 0], 0.26, c, 8);
    for (const s of [-1, 1]) k.bar([s, 0.68 + i * 0.5, 0], [s * 2.1, 0.78 + i * 0.5, 0], 0.13, c, 8);
  }
  site.addWall(...ends(k, 2), 0.7, 1.3);
  const p = k.p(0, 0, 1.6), q = k.p(2.6, 0, 1.4);
  site.venues.push({ id: 'arm', middle: { x: 10558, z: 35608 }, reach: 80, hours: [7, 21], outdoor: true,
    people: [{ x: q[0], z: q[2], yaw: -1.4, seed: 9201, act: 'stand', look: { build: 'f', tank: true, lower: 'shorts' }, lines: [['Naľavo olympionici, napravo kačice. Kačice majú prednosť.', 'Olympians on the left, ducks on the right. The ducks have right of way.']] }],
    errands: [{ x: p[0], z: p[2], r: 1.7, icon: 'boat', sk: 'Trénovať pádlovanie na suchu', en: 'Practise paddling on dry land', strokes: 8, pose: 'throw', hp: 25, title: ['SUCHÝ REKORD DRÁHY', 'DRY TRACK RECORD'], text: ['Nula metrov za dve minúty. Kačice tlieskajú.', 'Zero metres in two minutes. The ducks applaud.'] }] });
  site.venues.push({ id: 'garden', middle: { x: 11060, z: 35700 }, reach: 90, hours: [9, 18], outdoor: true,
    people: [{ x: 11062, z: 35702, yaw: -2.2, seed: 9204, act: 'chat', look: { build: 'f', hairStyle: 'scarf', glasses: true }, lines: [['Stodvadsať druhov ruží. A jeden druh záhradníka. Unavený.', 'A hundred and twenty kinds of roses. And one kind of gardener. Tired.']] }],
    errands: [{ x: 11059, z: 35698, r: 1.8, icon: 'weeds', sk: 'Ovoniavať ruže', en: 'Smell the roses', seconds: 6, hp: 25, title: ['ŤAP! VČELA', 'OUCH! A BEE'], text: ['Krása bolí. Botanika tiež.', 'Beauty hurts. So does botany.'] }] });
}

export const KARLOVA_VES: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  bare: new Set(),
  signed: new Set(['Klub 39']),
  build(site) {
    club(site);
    zoo(site);
    television(site);
    river(site);
  },
};
