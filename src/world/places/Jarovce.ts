import { lettering } from '../Lettering';
import { beerTable } from './Fittings';
import { ends, pumpRoof } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Jarovce. Outlines are measured. Published (see the wiki): the culture house is at Jantárová 1, a night of the Krampuses with Saint Nicholas is held in December,
 * the village is Hrvatski Jandrof to its Croats, who have a choir; FC Jarovce plays on the pitch beside the snack bar. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  kultura: { sk: 'Dom kultúry Jarovce', en: 'Jarovce culture house', b: 58095021, door: [13952.9, 44725], w: 2.4, x0: -5.1, x1: 5.1, deep: 11.2, top: 3.9, floor: 0xa87a48, wall: 0xf1e6cc, frame: 0x7a2f2a },
  viecha: { sk: 'Viecha Jarovce', en: 'Viecha wine tavern', b: 1387892465, door: [14266.3, 44191.9], x0: -5.6, x1: 5.6, deep: 9, top: 2.9, oak: true, floor: 0x7a5636, wall: 0xefe2c4, ceiling: 0x8a6a48, frame: 0x5c3a22 },
  stadion: { sk: 'Bufet Štadión', en: 'Stadium snack bar', b: 58094477, door: [14298.2, 44738.1], x0: -4.8, x1: 4.8, deep: 7.8, top: 2.6, floor: 0xb8b0a0, wall: 0xeef0ea, frame: 0x2f6a3f },
} satisfies Record<string, RoomPlan>;

/** Where the Krampuses rehearse beside the culture house, the choir under the trees of the church, the edge of the pitch, and the bank of the lake. */
export const YARD = { x: 13986, z: 44727 } as const, TREES = { x: 13846, z: 44660 } as const, PITCH = { x: 14366, z: 44709 } as const, LAKE = { x: 15172, z: 44432 } as const;

const OAK = 0x7a4a28, WHITE = 0xf4f4f1, RED = 0xb8342c, GREEN = 0x3f6a46, BLUE = 0x2f5fa0, FUR = 0x3a2c22;

function culture(site: PlaceSite): void {
  const d = openRoom(site, 'kultura', ROOMS.kultura);
  if (!d) return;
  const { g } = d;
  d.board('DOM KULTÚRY JAROVCE', 5.6, 0.6, 0, 3.3, '#7a2f2a', '#ffffff').lights([-2.6, 2.6], [-3, -8], 3.8);
  // Stage with a red curtain
  g.box(9.8, 0.55, 2.6, 0, 0, -9.8, 0x8a5c36).box(10.1, 0.5, 0.2, 0, 3.3, -8.6, RED);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box(0.2, 2.8, 0.2, s * (4.95 - i * 0.2), 0.55, -8.6 - (i % 2) * 0.1, i % 2 ? RED : 0x8f2822);
  d.fit.solid(0, -9.8, 9.8, 2.6, 0.6);
  // Masks of the Krampuses on a bench to be finished
  g.box(3, 0.06, 0.9, -3.3, 0.85, -3, OAK);
  for (const s of [-1, 1]) g.box(0.1, 0.85, 0.8, -3.3 + s * 1.3, 0, -3, OAK);
  d.fit.solid(-3.3, -3, 3, 0.9, 0.9);
  for (const [i, x] of [-4.3, -3.3, -2.3].entries()) {
    g.ball(0.24, x, 1.14, -3, [0x5a3426, 0x3a3230, 0x7a2f2a][i], 1.25, 9).box(0.24, 0.06, 0.06, x, 1, -2.78, WHITE);
    for (const s of [-1, 1]) g.bar([x + s * 0.13, 1.3, -3], [x + s * 0.36, 1.72, -3.12], 0.05, 0xd8c8a0, 6).ball(0.04, x + s * 0.09, 1.22, -2.79, 0xffc23a, 1, 6);
  }
  d.clothes(3.5, -2, 2.4, [FUR, 0x2a211b, 0x4a382a, FUR]).chairs(-1.6, 6, -5.8, Math.PI, RED).chairs(-1.6, 6, -4.6, Math.PI, RED);
  d.sign(['NOC KRAMPUSOV', 'MIKULÁŠ PRÍDE PRVÝ', 'POTOM UŽ NIKTO NEZODPOVEDÁ'], 2.8, 0.9, 3.3, 1.9, -0.18, '#26180f', '#ff9a3a', Math.PI);
  d.sign(['HRVATSKI JANDROF', 'ZBOR SKÚŠA V STREDU'], 2.6, 0.7, 0, 2.7, -11.1, '#f4f4f1', '#b8342c');
  d.person(-3.9, -4, 0, 10701, { act: 'stand', look: { build: 'm', beard: true, girth: 1.2, top: FUR, accent: RED }, lines: [['Rohy sú pravé. Baran o tom vie, zhodil ich dobrovoľne.', 'The horns are real. The ram knows, he shed them of his own free will.'], ['Krampus nebije. Krampus pripomína.', 'A Krampus does not beat you. He reminds you.']] });
  d.person(3.8, -3.2, -0.5, 10704, { act: 'chat', look: { build: 'f', hairStyle: 'bun', top: WHITE, accent: BLUE }, lines: [['Mikuláša hrá vždy najslušnejší z dediny. Hľadáme už tretí rok.', 'Saint Nicholas is always played by the best-behaved man in the village. We have been looking for three years.']] });
  for (let i = 0; i < 4; i++) d.person(-2.4 + i * 1.5, -9.8, 0, 10707 + i * 3, { act: 'sing', y: d.F + 0.55, look: i % 2 ? { build: 'm', hairStyle: 'cap', top: WHITE, accent: 0x26292d } : { build: 'f', hairStyle: 'scarf', lower: 'skirt', top: WHITE, accent: RED }, ...(i === 1 ? { lines: [['Spievame po chorvátsky. Keď zabudneme slová, po jarovsky.', 'We sing in Croatian. When we forget the words, in Jarovce.']] as [string, string][] } : {}) });
  d.errand(-3.3, -1.9, { r: 1.5, icon: 'pumpkin', sk: 'Vyrezať masku Krampusa', en: 'Carve a Krampus mask', strokes: 11, pose: 'press', earn: 18, title: ['STRAŠNÁ', 'TERRIFYING'], text: ['Podobá sa na svokru. Nikto to nepovedal prvý.', 'It looks like the mother-in-law. Nobody wanted to say it first.'] });
  d.errand(3.5, -1, { r: 1.4, icon: 'flag', sk: 'Obliecť si kožuch a zvonce', en: 'Put on the fur and the bells', seconds: 6, hp: 12, title: ['CINK, CINK', 'CLANG, CLANG'], text: ['Štrnásť kíl kožušiny. V decembri radosť, v júli pokuta.', 'Fourteen kilos of fur. A joy in December, a punishment in July.'] });
  d.errand(1.4, -7.6, { r: 1.5, icon: 'radio', sk: 'Zaspievať si so zborom', en: 'Sing with the choir', seconds: 9, pose: 'stand', hp: 16, title: ['DRUHÝ HLAS', 'SECOND VOICE'], text: ['Zborovodca povedal, že si bol počuť. Viac nepovedal.', 'The choirmaster said you could be heard. That is all he said.'] });
  d.venue.hours = [10, 22];
}

function tavern(site: PlaceSite): void {
  const d = openRoom(site, 'viecha', ROOMS.viecha);
  if (!d) return;
  const { g } = d;
  d.board('VIECHA', 2.6, 0.6, 0, 3, '#4a1f2a', '#f4e6b8');
  // A green bush on a pole: here they pour their own wine
  d.street.bar([1.7, 2.7, 0.4], [2.5, 3.3, 1.4], 0.04, OAK).plant('shrub', 2.5, 2.7, 1.4, 0.9, 0.9);
  d.desk(0.8, 5, -6, OAK, 0x8a5c36).table(-3.6, -2.2, OAK, 0x8f2f3a).table(-3.6, -5.2, OAK, 0x8f2f3a).table(3.2, -2.4, OAK, 0x8f2f3a).lights([-3, 3], [-2.4, -6.6], 2.8);
  for (const [i, x] of [1.4, 2.9, 4.4].entries()) {
    g.bar([x, 0.75, -8.8], [x, 0.75, -7.9], 0.55, i % 2 ? 0x8a5430 : 0x9a6238, 14).cyl(0.03, 0.03, 0.14, x, 0.4, -7.84, 0xd8b04a, 6);
    for (const z of [-8.7, -8]) g.bar([x, 0.75, z - 0.03], [x, 0.75, z + 0.03], 0.57, 0x3a3f44, 14);
  }
  for (let i = 0; i < 9; i++) g.bar([-5.4 + (i % 3) * 0.16, 1.1 + Math.floor(i / 3) * 0.16, -8.8], [-5.4 + (i % 3) * 0.16, 1.1 + Math.floor(i / 3) * 0.16, -8.4], 0.05, i % 2 ? 0x2f4a34 : 0x5a1f2a, 7);
  d.sign(['BIELE · ČERVENÉ · EŠTE JEDNO', 'VODA LEN NA KVETY'], 2.4, 0.8, 0, 1.7, -8.85, '#4a1f2a', '#f4e6b8');
  d.bar([2.9, -7], 0, [[1.6, -5, 'wine'], [2.9, -5, 'cheese'], [4.2, -5, 'sausage']], ['Vitaj vo vieche! Kým visí zelená ratolesť, nalievame. Visí od marca.', 'Welcome to the viecha! As long as the green bush hangs, we pour. It has hung since March.'], { build: 'f', girth: 1.15, hairStyle: 'scarf', top: WHITE, accent: 0x7a1f35 });
  d.person(-3.3, -1.5, Math.PI, 10721, { act: 'sit', look: { build: 'm', hairStyle: 'cap', girth: 1.25 }, lines: [['Od hranice sme kilometer. Rakúšan príde na pohár a odvezie demižón.', 'We are a kilometre from the border. An Austrian comes for a glass and leaves with a demijohn.'], ['Po nemecky Kroatisch Jahrndorf, po chorvátsky Hrvatski Jandrof. Po litri už len Jarovce.', 'In German Kroatisch Jahrndorf, in Croatian Hrvatski Jandrof. After a litre just Jarovce.']] });
  d.person(3.5, -3.1, 0, 10724, { act: 'sit', look: { build: 'm', glasses: true, top: 0x2f4a7a }, lines: [['Cítim egreš, lúčnu trávu a diaľnicu D2.', 'I taste gooseberry, meadow grass and the D2 motorway.']] });
  d.errand(-4.4, -7.6, { r: 1.5, icon: 'wine', sk: 'Koštovať sedem vzoriek', en: 'Taste seven samples', price: 6, seconds: 9, pose: 'spoon', hp: 20, title: ['VÍŤAZNÁ JE ŠTVRTÁ', 'NUMBER FOUR WINS'], text: ['Alebo šiesta. Porota sa o siedmej vzorke nevedela dohodnúť, kto je porota.', 'Or six. By the seventh sample the jury could not agree who the jury was.'] });
  d.venue.hours = [12, 24];
}

function snackBar(site: PlaceSite): void {
  const d = openRoom(site, 'stadion', ROOMS.stadion);
  if (!d) return;
  const { g } = d;
  d.board('BUFET ŠTADIÓN', 3.2, 0.45, 0, 2.65, '#2f6a3f', '#ffffff');
  d.desk(0.2, 4.4, -5, GREEN, 0xd9c7a2).table(-2.7, -2.2).table(-2.7, -5.4).lights([-2, 2.4], [-2.2, -5.8], 2.52);
  g.box(4, 0.05, 0.3, 2.4, 1.5, -7.6, OAK);
  for (const [i, x] of [0.8, 1.6, 2.4, 3.2, 4].entries()) g.cyl(0.07, 0.14, 0.3, x, 1.55, -7.6, [0xd8b04a, 0xb8bec2, 0xb8763a][i % 3], 9).cyl(0.02, 0.07, 0.1, x, 1.45, -7.6, 0x3a3f44, 7);
  d.sign(['FC JAROVCE', 'DRUHÝ POLČAS SA ZAČÍNA, KEĎ DOPIJEME'], 2.8, 0.7, -2.4, 1.5, -7.65, '#2f6a3f', '#ffffff');
  d.bar([2.4, -6], 0, [[1, -4, 'beer'], [2.4, -4, 'hotdog'], [3.7, -4, 'kofola']], ['Párok v rožku, pivo v kelímku, rozhodca v najhoršom.', 'Hot dog in a roll, beer in a cup, referee in a bad way.'], { build: 'm', hairStyle: 'cap', girth: 1.2, top: GREEN, accent: WHITE });
  d.person(-2.4, -1.5, Math.PI, 10731, { act: 'sit', look: { build: 'm', hairStyle: 'bald', top: GREEN }, lines: [['Ja som tu hral ešte, keď bola tráva vyššia ako obranca.', 'I played here when the grass was still taller than the defender.']] });
  d.venue.hours = [10, 22];
}

/** Krampuses who rehearse whatever the season, and the choir of the church on its bench. */
function village(site: PlaceSite): void {
  const g = site.out.at(YARD.x, YARD.z, 0.8), on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  g.cyl(0.42, 0.42, 0.9, 0, 0, 0, 0x4a3a34, 12);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.cyl(0.12, 0, 0.5 + (i % 3) * 0.15, Math.cos(a) * 0.2, 0.85, Math.sin(a) * 0.2, [0xff7a2a, 0xffc23a, 0xe8442a][i % 3], 6); }
  site.addWall(...ends(g, 0.25), 0.4, 1);
  site.venues.push({ id: 'krampus', middle: YARD, reach: 80, hours: [15, 24], outdoor: true,
    people: [
      { ...on(-1.9, 0.7), yaw: 2, seed: 10741, act: 'groove', look: { build: 'm', girth: 1.3, beard: true, hairStyle: 'scarf', top: FUR, bottoms: FUR, accent: RED }, lines: [['Skúšame celý rok. V lete sa straší ťažko, každý nás len ľutuje.', 'We rehearse all year. In summer it is hard to scare anyone, they just feel sorry for us.'], ['Bol si dobrý? Nehovor mne. Povedz to jemu, on má zoznam.', 'Have you been good? Do not tell me. Tell him, he has the list.']] },
      { ...on(1.9, 0.9), yaw: -2, seed: 10744, act: 'swish', look: { build: 'm', girth: 1.2, hairStyle: 'cap', top: 0x2a211b, bottoms: 0x2a211b, accent: 0xd8b04a }, lines: [['Bu!', 'Boo!'], ['Zvonec váži tri kilá. Preto Krampusa vždy počuť skôr než jeho výhovorky.', 'The bell weighs three kilos. That is why you hear a Krampus before you hear his excuses.']] },
      { ...on(0.2, -2), yaw: 0.8, seed: 10747, act: 'stand', look: { build: 'm', beard: true, hair: 0xf0f0ee, top: 0xa8242c, bottoms: 0xa8242c, accent: 0xd8b04a }, lines: [['Som Mikuláš. Od pondelka do piatku účtovník. Zoznamy mi idú.', 'I am Saint Nicholas. Monday to Friday an accountant. I am good at lists.']] },
    ],
    errands: [
      { ...on(-0.2, 2.2), r: 1.6, icon: 'whip', sk: 'Strašiť s Krampusmi', en: 'Scare people with the Krampuses', strokes: 11, pose: 'throw', earn: 16, title: ['VŠETCI UTIEKLI', 'EVERYBODY RAN'], text: ['Okrem jednej babky. Tá sa spýtala, či máš čapicu.', 'Except one grandmother. She asked whether you had a hat.'] },
      { ...on(1.3, -2.1), r: 1.3, icon: 'sweet', sk: 'Povedať Mikulášovi básničku', en: 'Recite a poem to Saint Nicholas', seconds: 6, hp: 15, title: ['DOSTAL SI MANDARÍNKU', 'YOU GOT A TANGERINE'], text: ['A jeden zemiak. Pre rovnováhu.', 'And one potato. For balance.'] },
    ] });
  const t = site.out.at(TREES.x, TREES.z, 0.4), by = (u: number, v: number) => { const p = t.p(u, 0, v); return { x: p[0], z: p[2] }; };
  t.box(2.4, 0.06, 0.45, 0, 0.45, 0, OAK).box(2.4, 0.35, 0.05, 0, 0.6, -0.22, OAK);
  for (const s of [-1, 1]) t.box(0.08, 0.45, 0.4, s, 0, 0, 0x3a3f44);
  site.addWall(...ends(t, 1.1), 0.25, 0.6);
  site.venues.push({ id: 'farska', middle: TREES, reach: 70, hours: [7, 20], outdoor: true,
    people: [
      { ...by(-0.5, 0.05), yaw: 0.4, seed: 10751, act: 'sit', look: { build: 'f', hairStyle: 'scarf', lower: 'skirt', glasses: true, top: 0x2f4a7a }, lines: [['Vežu nám vojaci vyhodili do vzduchu, keď utekali. Od roku 1970 stojí nová a tá už neuteká.', 'Soldiers blew up our tower when they fled. Since 1970 a new one has stood here, and it is not going anywhere.'], ['Prvá zmienka je z roku 1208. Ja si pamätám až od dvanásteho.', 'We are first mentioned in 1208. I only remember from twelve on.']] },
    ],
    errands: [{ ...by(1.8, 1.2), r: 1.5, icon: 'church', sk: 'Obzrieť si vežu sv. Mikuláša', en: 'Look at the tower of Saint Nicholas', seconds: 5, hp: 10, title: ['VEŽA Z ROKU 1970', 'TOWER OF 1970'], text: ['Kostol je z osemnásteho storočia, veža zo dvadsiateho. Vekový rozdiel im neprekáža.', 'The church is of the 18th century, the tower of the 20th. They do not mind the age gap.'] }] });
}

/** Edge of the pitch, and the lake. */
function around(site: PlaceSite): void {
  const p = site.out.at(PITCH.x, PITCH.z, -0.66);
  for (const e of [-1, 1]) p.box(0.1, 1.9, 0.1, e * 1.2, 0, 0, 0x4f565c);
  lettering(site.signs, p, ['FC JAROVCE', 'HOSTIA VĽAVO, VÝHOVORKY VPRAVO'], 2.5, 0.85, 0, 1.05, 0.07, '#2f6a3f', '#ffffff', 0, false, 384);
  site.addWall(...ends(p, 1.25), 0.15, 2);
  site.venues.push({ id: 'futbal', middle: PITCH, reach: 90, hours: [9, 21], outdoor: true,
    people: [{ x: PITCH.x - 2.4, z: PITCH.z - 1.4, yaw: 0.6, seed: 10761, act: 'cheer', look: { build: 'm', girth: 1.35, hairStyle: 'cap', top: GREEN, accent: WHITE }, lines: [['Hráme v Bratislave, domácich máme z troch štátov.', 'We play in Bratislava, and the home side comes from three countries.']] }],
    errands: [{ x: 14384, z: 44742, r: 2.2, icon: 'ball', sk: 'Precvičiť rohy', en: 'Practise corners', strokes: 9, pose: 'press', earn: 13, title: ['ROVNO NA HLAVU', 'STRAIGHT TO THE HEAD'], text: ['Vlastnú. Ale zákrok to bol pekný.', 'Your own. But it was a fine move.'] }] });
  const l = site.out.at(LAKE.x, LAKE.z, -2.6);
  l.cyl(0.2, 0.17, 0.3, 1.2, 0, 0.2, 0x3f7a8f, 10).box(0.45, 0.04, 0.45, 0, 0.42, 0, GREEN);
  for (const s of [-1, 1]) l.bar([-0.2 * s, 0, -0.2], [0.2 * s, 0.42, 0.2], 0.02, 0x8d959a, 4);
  beerTable(site, l, -3.4, -2.4, 0.3);
  site.venues.push({ id: 'jazero', middle: LAKE, reach: 90, hours: [5, 22], outdoor: true,
    people: [{ x: LAKE.x + 1.6, z: LAKE.z - 1, yaw: -2.6, seed: 10764, act: 'sip', look: { build: 'm', hairStyle: 'cap', beard: true, top: 0x4a5a3a }, lines: [['Na Jarovskom jazere berie kapor, šťuka aj sused. Ten berie všetko.', 'In the lake of Jarovce the carp bite, the pike bite, and the neighbour takes everything.']] }],
    errands: [{ x: LAKE.x - 1.4, z: LAKE.z - 0.8, r: 1.6, icon: 'rod', sk: 'Nahodiť na Jarovskom jazere', en: 'Cast a line in the lake', strokes: 9, pose: 'throw', earn: 14, title: ['ZÁBER!', 'A BITE!'], text: ['Kapor dva kilá. V krčme bude mať päť.', 'A two-kilo carp. In the pub it will be five.'] }] });
}

export const JAROVCE: TownPlaces = {
  rooms: ROOMS,
  open: new Set([8000000384, 58095135]),
  bare: new Set(),
  signed: new Set(['Viecha Jarovce']),
  build(site) {
    culture(site);
    tavern(site);
    snackBar(site);
    village(site);
    around(site);
    pumpRoof(site, 8000000384, 0x1f5fa8);
    pumpRoof(site, 58095135, 0x2f9a4a);
  },
};
