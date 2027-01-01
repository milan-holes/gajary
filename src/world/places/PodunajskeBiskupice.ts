import { COLUMN, oldStore, trinityColumn } from '../landmarks/Biskupice';
import { lettering } from '../Lettering';
import { beerTable } from './Fittings';
import { ends, pumpRoof } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Podunajské Biskupice. Outlines are measured. Published (see the wiki): the Museum of Trade in the manor of Juraj Albert shows a general store and a tavern of old,
 * its own brewery pours a pale and a dark lager, a Red Ale and an IPA from Tuesday to Sunday between five and ten in the evening, the borough holds a contest in cooking goulash, the column on the
 * square is of 1730. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  muzeum: { sk: 'Múzeum obchodu', en: 'Museum of Trade', b: 67840260, door: [20727, 37597.8], w: 1.8, x0: -9, x1: 9, deep: 9.6, top: 3.2, oak: true, floor: 0x9a7248, wall: 0xf3ead2, frame: 0x5c3a22 },
  pivovar: { sk: 'Múzejný pivovar', en: 'Museum brewery', b: 587226065, door: [20745.3, 37609.3], x0: -4.9, x1: 4.9, deep: 9.3, top: 3, oak: true, floor: 0x8a4a34, wall: 0xe9dcc0, ceiling: 0x6a4630, frame: 0x5c3a22 },
  vetvar: { sk: 'Dom kultúry Vetvár', en: 'Vetvár culture house', b: 67840296, door: [20883.7, 37749.8], w: 2.6, x0: -9, x1: 9, deep: 12.5, top: 4.6, floor: 0xa87a48, wall: 0xf1e2c0, frame: 0xb8342c },
  hviezda: { sk: 'Piváreň Hviezda', en: 'Beer house Hviezda', b: 67837311, door: [21408.3, 37397.4], x0: -5.4, x1: 5.4, deep: 9.5, top: 3, floor: 0x7a5636, wall: 0xe6d6b4, frame: 0x2f4a7a },
} satisfies Record<string, RoomPlan>;

/** Free plaza between the kiosks and the column, sign of the football ground, platform of the station. */
export const PLAZA = { x: 21161, z: 38020 } as const, GROUND = { x: 20951, z: 37532 } as const, STATION = { x: 21902.9, z: 37312 } as const;

const OAK = 0x6a4326, WHITE = 0xf4f1e6, RED = 0xb8342c, GREEN = 0x3f7a46, BLUE = 0x2f4a7a, COPPER = 0xb8733a, GOLD = 0xd8b04a;

function museum(site: PlaceSite): void {
  const d = openRoom(site, 'muzeum', ROOMS.muzeum);
  if (!d) return;
  const { g } = d;
  d.board('MÚZEUM OBCHODU', 4.4, 0.6, 0, 3.35, '#5c3a22', '#f4e6b8').lights([-5.5, 0, 5.5], [-2.8, -7.6], 3.12).window(-5.5, -0.12, 1.1, 1.5, 1, Math.PI).window(5.5, -0.12, 1.1, 1.5, 1, Math.PI);
  // General store on the left, tavern on the right, a wall with a wide doorway to each
  d.partition([-2.4, -9.6], [-2.4, -2.6], WHITE, [[4.4, 2]]).partition([2.6, -9.6], [2.6, -2.6], WHITE, [[4.4, 2]]);
  oldStore(d, -8.8, -2.7, -9.25);
  d.desk(-7.6, -3.8, -7.4, OAK, 0x8a5c36);
  // Scales with two pans, a mill for coffee, jars of sweets, a sack of flour
  g.box(0.5, 0.06, 0.16, -6.6, 1.07, -7.4, 0x2f3438).cyl(0.02, 0.02, 0.45, -6.6, 1.13, -7.4, GOLD, 6).box(0.56, 0.03, 0.03, -6.6, 1.55, -7.4, GOLD).cyl(0.12, 0.08, 0.04, -6.86, 1.3, -7.4, GOLD, 10).cyl(0.12, 0.08, 0.04, -6.34, 1.38, -7.4, GOLD, 10);
  for (let i = 0; i < 4; i++) g.cyl(0.09, 0.09, 0.24, -5.6 + i * 0.3, 1.07, -7.5, [RED, 0xe8c23a, GREEN, 0xe08ab0][i], 10).cyl(0.07, 0.07, 0.04, -5.6 + i * 0.3, 1.31, -7.5, 0xc9ced0, 10);
  g.cyl(0.34, 0.28, 0.8, -8.3, 0, -6.2, 0xd8c8a0, 9).cyl(0.3, 0.3, 0.75, -8.3, 0, -5.2, 0x8a5c36, 10);
  d.fit.solid(-8.3, -5.7, 0.7, 1.7, 0.8);
  d.sign(['KOLONIÁL', 'KÁVA · CUKOR · PETROLEJ'], 3, 0.6, -5.8, 2.62, -9, '#7a1f1f', '#f4e6b8').sign(['DNES ZA PENIAZE,', 'ZAJTRA NA DLH'], 1.7, 0.6, -8.86, 1.7, -3.4, '#f4e6b8', '#3a2418', Math.PI / 2);
  // The tavern
  d.desk(4.4, 8.2, -7.5, OAK, 0xb9b2a4).table(5, -4).table(7.6, -5.6);
  g.cyl(0.4, 0.4, 0.9, 8.3, 0.25, -8.8, OAK, 12).cyl(0.41, 0.41, 0.06, 8.3, 0.45, -8.8, 0x2f3438, 12).cyl(0.41, 0.41, 0.06, 8.3, 0.9, -8.8, 0x2f3438, 12);
  for (let i = 0; i < 9; i++) g.cyl(0.05, 0.05, 0.17, 4.6 + i * 0.24, 1.9, -9.4, 0xdfe8ea, 8);
  g.box(2.4, 0.05, 0.25, 5.6, 1.85, -9.4, OAK);
  d.sign(['VÝČAP', 'NA PODLAHU NEPĽUŤ'], 2.2, 0.6, 5.8, 2.4, -9.45, '#2f4a3a', '#f4e6b8');
  // Cash desk in the middle, and behind it enamel signs and a till of 1910
  d.desk(-1.2, 1.2, -5.8, 0x8a5c36, 0xd9c7a2);
  for (const [i, x] of [-1.5, 0, 1.5].entries()) d.sign([['MYDLO', 'S JELEŇOM'], ['POKLADNICA', 'ROK 1910'], ['CIKÓRIA', 'DO KÁVY']][i], 1.25, 0.8, x, 1.5, -9.48, ['#1f5a3a', '#3a2418', '#1f3f7a'][i], '#ffffff');
  g.box(0.7, 0.5, 0.5, 0, 0.95, -9, 0x8a7a3a).box(0.6, 0.2, 0.1, 0, 1.45, -8.9, GOLD).box(0.9, 0.95, 0.6, 0, 0, -9, OAK);
  d.fit.solid(0, -9, 0.9, 0.6, 1.4);
  d.person(-0.3, -6.7, 0, 10601, { act: 'chat', look: { build: 'f', hairStyle: 'bun', glasses: true, top: 0x3a2f4a, accent: GOLD }, lines: [['Vstúpte do čias, keď bol zákazník pán. Trvalo to asi dva roky.', 'Step into the days when the customer was king. It lasted about two years.'], ['Kúriu si postavil hlavný dohliadač na arcibiskupove peniaze. Dohliadol veľmi dobre.', 'The manor was built by the chief overseer of the archbishop’s money. He oversaw it very well.']] });
  d.person(-5.5, -8.2, 0, 10604, { act: 'stand', look: { build: 'm', girth: 1.15, hairStyle: 'bald', top: WHITE, accent: GREEN }, lines: [['Nech sa páči, mladý pán! Štvrť kila klincov a cukor na špagátiku?', 'What will it be, young sir? Quarter of a kilo of nails and sugar on a string?'], ['Podpultový tovar nevystavujeme. Preto je podpultový.', 'Goods under the counter are not on show. That is why they are under the counter.']] });
  d.errand(-5.2, -6.3, { r: 1.5, icon: 'basket', sk: 'Navážiť pol kila cukru', en: 'Weigh half a kilo of sugar', strokes: 9, pose: 'press', earn: 11, title: ['PRESNE!', 'SPOT ON!'], text: ['Palec na váhe si dal dole. Starý kupec by s tebou nebol spokojný.', 'You took your thumb off the scales. The old shopkeeper would not be pleased.'] });
  d.errand(0, -4.6, { r: 1.4, icon: 'search', sk: 'Prezrieť si expozíciu', en: 'See the exhibition', price: 3, seconds: 7, hp: 12, title: ['STARÉ DOBRÉ ČASY', 'GOOD OLD DAYS'], text: ['Rožok za tridsať halierov. Jedna pani tu prišla len sa na tú cenu pozerať.', 'A bread roll for thirty hellers. One lady comes just to look at that price.'] });
  d.errand(6.3, -6.4, { r: 1.5, icon: 'talk', sk: 'Dohodnúť sa s krčmárom z vosku', en: 'Strike a deal with the wax innkeeper', seconds: 5, title: ['MLČÍ', 'HE SAYS NOTHING'], text: ['Najlepší krčmár, akého si stretol. Nenalial, ale ani nenaúčtoval.', 'The best innkeeper you ever met. He poured nothing, but he charged nothing either.'] });
  d.person(6.3, -8.5, 0, 10607, { act: 'stand', look: { build: 'm', beard: true, girth: 1.3, top: WHITE, accent: 0x3a2418 } });
  d.venue.hours = [9, 17];
}

function brewery(site: PlaceSite): void {
  const d = openRoom(site, 'pivovar', ROOMS.pivovar);
  if (!d) return;
  const { g } = d;
  d.board('MÚZEJNÝ PIVOVAR', 3.6, 0.5, 0, 2.95, '#5c3a22', '#f4e6b8').desk(-4.6, 0.6, -6, OAK, COPPER).table(-3, -2.4).table(3.2, -2.4).lights([-2.6, 2.6], [-2.6, -7], 2.9);
  // Two copper kettles and three lagering tanks
  for (const x of [2.3, 4]) g.cyl(0.72, 0.72, 1.3, x, 0.3, -7.9, COPPER, 16).cyl(0.72, 0.16, 0.55, x, 1.6, -7.9, 0xcc8a4a, 16).cyl(0.1, 0.1, 0.7, x, 2.15, -7.9, COPPER, 8).cyl(0.76, 0.76, 0.3, x, 0, -7.9, 0x8a4a34, 16);
  d.fit.solid(3.15, -7.9, 3.2, 1.5, 2.2);
  for (let i = 0; i < 3; i++) g.cyl(0.4, 0.4, 1.9, -4.1 + i * 1.1, 0.2, -8.75, 0xb9c0c4, 14);
  d.fit.solid(-3, -8.75, 3.2, 0.9, 2.1);
  for (let i = 0; i < 4; i++) g.cyl(0.035, 0.035, 0.4, -3.4 + i * 0.5, 1.07, -6.1, 0xc9ced0, 7).box(0.06, 0.2, 0.06, -3.4 + i * 0.5, 1.47, -6.1, [0xe8c23a, 0x2a1c14, RED, GREEN][i]);
  d.sign(['SVETLÝ LEŽIAK 13,7°', 'TMAVÝ LEŽIAK 13°', 'RED ALE 13,5°', 'IPA 13,5°'], 1.9, 0.95, -2.9, 1.85, -9.2, '#2a2420', '#f4e6b8');
  d.bar([-1.4, -6.9], 0, [[-3, -5, 'beer'], [-1.6, -5, 'beer'], [-0.2, -5, 'sausage']], ['Svetlý, tmavý, červený alebo horký? Kyslý máme len vedúceho.', 'Pale, dark, red or bitter? The only sour one here is the manager.'], { build: 'm', beard: true, girth: 1.2, top: 0x5c3a22, accent: GOLD });
  d.person(-3.1, -1.7, Math.PI, 10611, { act: 'sit', look: { build: 'm', glasses: true, girth: 1.1 }, lines: [['Ja sem chodím do múzea. Táto časť expozície ma zaujíma najviac.', 'I come here for the museum. This part of the exhibition interests me most.']] });
  d.person(3.4, -3.1, 0, 10614, { act: 'sit', look: { build: 'f', hairStyle: 'short', top: GREEN }, lines: [['V pondelok je zavreté. V pondelok je celá ulica smutná.', 'Closed on Mondays. On Mondays the whole street is sad.']] });
  d.errand(2.4, -6.4, { r: 1.5, icon: 'pot', sk: 'Miešať sladinu', en: 'Stir the mash', strokes: 11, pose: 'spoon', earn: 15, title: ['BUDE Z TOHO LEŽIAK', 'THIS WILL BE A LAGER'], text: ['Teraz už len osem týždňov čakať. Sládek si k tomu sadol.', 'Now just wait eight weeks. The brewer has taken a seat for it.'] });
  d.venue.hours = [17, 22];
}

function vetvar(site: PlaceSite): void {
  const d = openRoom(site, 'vetvar', ROOMS.vetvar);
  if (!d) return;
  const { g } = d;
  d.board('DOM KULTÚRY VETVÁR', 5.6, 0.6, 0, 3.6, '#b8342c', '#ffffff').canopy(4.4, 1.6, 2.9, 0xb8342c).lights([-6, 0, 6], [-3, -8], 4.5);
  // Stage with a curtain, chairs for the audience along the walls: today is a dance
  g.box(12, 0.6, 3, 0, 0, -11, 0x8a5c36);
  d.fit.solid(0, -11, 12, 3, 0.6);
  for (let i = 0; i < 40; i++) g.box(0.32, 3.4, 0.1, -6.3 + i * 0.32, 0.6, -12.35 + (i % 2) * 0.08, i % 2 ? 0x8a1f24 : 0xa82a2f);
  d.sign(['TANEČNÁ ZÁBAVA', 'TÁNCMULATSÁG'], 4.4, 0.8, 0, 3.4, -12.2, '#f4e6b8', '#7a1f1f');
  g.box(0.5, 0.4, 0.4, -1.6, 1.3, -10.9, 0x1d2024).box(0.9, 0.06, 0.4, -1.6, 1.5, -10.9, 0x1d2024).cyl(0.28, 0.28, 0.36, 2.6, 0.6, -11.3, RED, 14).cyl(0.17, 0.17, 0.2, 2.1, 1.1, -11.1, RED, 12).cyl(0.24, 0.24, 0.02, 3.1, 1.6, -11.2, GOLD, 12).bar([3.1, 0.6, -11.2], [3.1, 1.6, -11.2], 0.02, 0xc9ced0, 5);
  d.chairsZ(-8.4, -9, 11, Math.PI / 2, 0x7a1f1f).chairsZ(8.4, -9, 11, -Math.PI / 2, 0x7a1f1f).table(-6.2, -2).table(6.2, -2);
  d.person(-1.6, -11.5, 0, 10621, { act: 'keys', y: d.F + 0.6, look: { build: 'm', beard: true, top: WHITE, accent: RED }, lines: [['Čardáš začína pomaly, aby starší stihli prísť na parket. Končí rýchlo, aby stihli odísť.', 'The csárdás starts slowly so the old can get to the floor. It ends fast so they leave it.']] });
  d.person(2.6, -11.9, 0, 10624, { act: 'drum', y: d.F + 0.6, look: { build: 'm', girth: 1.2, top: WHITE, accent: RED } });
  for (const [i, [x, z]] of ([[-2, -6], [-1.2, -6.4], [2, -5], [2.8, -5.6]] as const).entries()) d.person(x, z, i % 2 ? -0.7 : 2.4, 10627 + i * 3, { act: i > 1 ? 'dance' : 'groove', look: i % 2 ? { build: 'f', lower: 'skirt', bottoms: RED, hairStyle: 'bun', top: WHITE } : { build: 'm', hairStyle: 'short', top: WHITE, accent: 0x26292d }, ...(i ? {} : { lines: [['U nás sa povie jó napot aj dobrý deň. Tancuje sa rovnako.', 'Here one says jó napot as well as dobrý deň. The dancing is the same.']] as [string, string][] }) });
  d.person(6.2, -1.3, Math.PI, 10641, { act: 'sit', look: { build: 'f', hairStyle: 'scarf', top: 0x4a3a5a }, lines: [['Koláčov je na tri dni. Zábava je do desiatej. Počítaj.', 'There is cake for three days. The dance ends at ten. Do the sums.']] });
  d.errand(0, -7.4, { r: 1.8, icon: 'dance', sk: 'Zatancovať si čardáš', en: 'Dance a csárdás', strokes: 13, pose: 'climb', earn: 15, title: ['HÓP, HÓP!', 'HÓP, HÓP!'], text: ['Posledné kolo si už netancoval. Točila sa sála.', 'You did not dance the last round. The hall was spinning by itself.'] });
  d.errand(5, -3.4, { r: 1.4, icon: 'sweet', sk: 'Zobrať si štrúdľu', en: 'Take some strudel', seconds: 5, hp: 24, title: ['JABLKOVÁ', 'APPLE'], text: ['„Ešte jeden, si celý chudý.“ To platí od roku 1974.', '‘One more, you are all skin and bones.’ That has been true since 1974.'] });
  d.venue.hours = [14, 22];
}

function star(site: PlaceSite): void {
  const d = openRoom(site, 'hviezda', ROOMS.hviezda);
  if (!d) return;
  const { g } = d;
  d.board('PIVÁREŇ HVIEZDA', 4, 0.55, 0, 2.95, '#2f4a7a', '#ffffff').desk(-1, 5, -6.6, BLUE, 0x8a5c36).table(-4.6, -2.4).table(-4.6, -5.4).table(4.4, -2.6).lights([-3.4, 3.4], [-2.6, -7], 2.9);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + Math.PI / 2; g.bar([2.6, 2.2, -9.3], [2.6 + Math.cos(a) * 0.5, 2.2 + Math.sin(a) * 0.5, -9.3], 0.09, 0xe8c23a, 5); }
  // Table football in the corner
  g.box(1.3, 0.5, 0.75, -4.4, 0.45, -8.3, OAK).box(1.14, 0.02, 0.6, -4.4, 0.95, -8.3, GREEN);
  for (let i = 0; i < 6; i++) { g.bar([-4.9 + i * 0.2, 1.02, -8.85], [-4.9 + i * 0.2, 1.02, -7.75], 0.012, 0xc9ced0, 5); for (const z of [-8.45, -8.3, -8.15]) g.box(0.04, 0.13, 0.05, -4.9 + i * 0.2, 0.96, z, i % 2 ? RED : BLUE); }
  for (const x of [-4.95, -3.85]) g.box(0.08, 0.45, 0.6, x, 0, -8.3, OAK);
  d.fit.solid(-4.4, -8.3, 1.3, 0.8, 1);
  d.bar([2, -7.6], 0, [[0.4, -5.6, 'beer'], [2, -5.6, 'schnitzel'], [3.6, -5.6, 'kofola']], ['Hviezda má na obrube tri. Dve si prikreslil majiteľ.', 'Three stars on the sign. The owner drew two of them himself.'], { build: 'f', hairStyle: 'long', girth: 1.1, top: BLUE, accent: WHITE });
  d.person(-4.3, -1.7, Math.PI, 10651, { act: 'sit', look: { build: 'm', hairStyle: 'cap', top: 0x5a5f4a }, lines: [['Najväčšia mestská časť Bratislavy. A aj tak tu na pivo chodia stále tí istí štyria.', 'The largest borough of Bratislava. And still it is the same four who come for beer.']] });
  d.person(4.7, -3.3, 0, 10654, { act: 'sit', look: { build: 'm', glasses: true, beard: true }, lines: [['Jantárová cesta tadiaľto viedla. Dnes vedie dvadsaťtisíc ľudí do Lidla.', 'The Amber Road led through here. Today it leads twenty thousand people to Lidl.']] });
  d.errand(-4.4, -7.1, { r: 1.5, icon: 'ball', sk: 'Zahrať si stolný futbal', en: 'Play table football', strokes: 11, pose: 'press', earn: 12, title: ['10 : 9', '10 : 9'], text: ['Súper tvrdí, že sa točiť nesmie. Vždy to tvrdí po zápase.', 'Your rival says spinning is not allowed. He always says so after the match.'] });
  d.venue.hours = [10, 24];
}

/** The square with the column, and goulash cooked in two cauldrons against each other. */
function square(site: PlaceSite): void {
  trinityColumn(site);
  const g = site.out.at(PLAZA.x, PLAZA.z, -2.3), on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  for (const [x, col] of [[-1.7, 0x3a3f44], [1.7, 0x7a3a24]] as const) {
    g.cyl(0.55, 0.45, 0.6, x, 0.55, 0, col, 14).cyl(0.48, 0.48, 0.03, x, 1.1, 0, 0xa8401f, 14);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; g.bar([x + Math.cos(a) * 1, 0, Math.sin(a) * 1], [x, 2.3, 0], 0.035, 0x5b6166, 5); g.bar([x + Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7], [x, 0.14, 0], 0.07, OAK, 6).cyl(0.13, 0, 0.45, x + Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2, 0xff8a2a, 6); }
    for (let i = 0; i < 5; i++) g.ball(0.07, x + Math.cos(i * 1.4) * 0.28, 1.13, Math.sin(i * 1.4) * 0.28, i % 2 ? 0x6a3a24 : 0xe8b04a, 0.7, 6);
    const p = g.p(x - 0.5, 0, 0), q = g.p(x + 0.5, 0, 0);
    site.addWall(p[0], p[2], q[0], q[2], 0.9, 1.2);
  }
  const b = site.out.at(on(0, -2.4).x, on(0, -2.4).z, -2.3);
  for (const e of [-1, 1]) b.box(0.08, 2.9, 0.08, e * 1.9, 0, 0, 0x8d959a);
  lettering(site.signs, b, ['SÚŤAŽ VO VARENÍ GULÁŠA', 'KTO OCHUTNÁ, TEN HLASUJE'], 3.8, 0.8, 0, 2, 0.06, '#b8342c', '#f4e6b8', 0, false, 512);
  site.addWall(...ends(b, 1.95), 0.12, 2);
  beerTable(site, g, -4.9, 1, 0.3);
  site.venues.push({ id: 'namestie', middle: PLAZA, reach: 90, hours: [8, 22], outdoor: true,
    people: [
      { ...on(-1.7, -1.35), yaw: -2.3, seed: 10661, act: 'stand', look: { build: 'm', girth: 1.35, hairStyle: 'cap', top: WHITE, accent: RED }, lines: [['Cibule toľko čo mäsa a papriky toľko čo odvahy.', 'As much onion as meat and as much paprika as courage.'], ['Ten vedľa dáva do guláša mrkvu. Modlíme sa za neho.', 'The one next to me puts carrots in his goulash. We pray for him.']] },
      { ...on(1.7, -1.35), yaw: -2.3, seed: 10664, act: 'stand', look: { build: 'f', girth: 1.15, hairStyle: 'scarf', top: GREEN, accent: WHITE }, lines: [['Recept je po starej mame. Ona ho mala z hrozby.', 'The recipe is my grandmother’s. She got it by threats.'], ['Áno, je tam mrkva. Nech sa naučí.', 'Yes, there is a carrot in it. He should learn.']] },
      { ...on(4.4, 1.6), yaw: 2.6, seed: 10667, act: 'chat', look: { build: 'm', hairStyle: 'cap' }, lines: [['Ten stĺp stojí od roku 1730. Parkovacie miesto sa pri ňom odvtedy neuvoľnilo.', 'That column has stood since 1730. No parking space beside it has come free since.'], ['Po maďarsky Püspöki, po nemecky Bischdorf, po slovensky Biskupice. Biskupa tu už dlho nikto nevidel.', 'Püspöki in Hungarian, Bischdorf in German, Biskupice in Slovak. Nobody has seen a bishop here for ages.']] },
    ],
    errands: [
      { ...on(-1.7, 1.6), r: 1.4, icon: 'pot', sk: 'Miešať súťažný guláš', en: 'Stir the contest goulash', strokes: 11, pose: 'spoon', earn: 16, title: ['PRVÉ MIESTO', 'FIRST PRIZE'], text: ['Porota bola nestranná. Okrem tvojho strýka.', 'The jury was impartial. Except your uncle.'] },
      { ...on(1.7, 1.6), r: 1.4, icon: 'bell', sk: 'Ochutnať guláš s mrkvou', en: 'Taste the goulash with carrot', seconds: 6, pose: 'spoon', price: 3, hp: 40, title: ['KACÍRSTVO, ALE DOBRÉ', 'HERESY, BUT TASTY'], text: ['Nikomu to nehovor. Nad stĺpom sa zamračilo.', 'Tell nobody. A cloud has gathered over the column.'] },
      { x: COLUMN.x - 4.2, z: COLUMN.z - 4.6, r: 1.8, icon: 'eye', sk: 'Prečítať si, prečo tu stĺp stojí', en: 'Read why the column stands here', seconds: 5, hp: 8, title: ['STĹP Z ROKU 1730', 'COLUMN OF 1730'], text: ['Panna Mária a Svätá Trojica. Ľudia ho postavili z vďaky, že prežili.', 'The Virgin Mary and the Holy Trinity. People put it up in thanks for having survived.'] },
    ] });
}

/** Football ground and railway station. */
function around(site: PlaceSite): void {
  const p = site.out.at(GROUND.x, GROUND.z, 1);
  for (const e of [-1, 1]) p.box(0.1, 1.9, 0.1, e * 1.3, 0, 0, 0x4f565c);
  lettering(site.signs, p, ['FUTBALOVÉ IHRISKO', 'PODUNAJSKÉ BISKUPICE'], 2.7, 0.85, 0, 1.05, 0.07, '#1f6a3a', '#ffffff', 0, false, 384);
  site.addWall(...ends(p, 1.35), 0.15, 2);
  const on = (u: number, v: number) => { const q = p.p(u, 0, v); return { x: q[0], z: q[2] }; };
  site.venues.push({ id: 'ihrisko', middle: GROUND, reach: 90, hours: [8, 21], outdoor: true,
    people: [{ ...on(-2.6, 1.2), yaw: 1.2, seed: 10671, act: 'cheer', look: { build: 'm', girth: 1.3, top: GREEN, accent: WHITE }, lines: [['Dnes ideme na istotu. Istota je, že prehráme.', 'Today we play it safe. It is safe to say we will lose.']] }],
    errands: [{ ...on(1, 2.2), r: 1.8, icon: 'ball', sk: 'Pomôcť s rozcvičkou', en: 'Help with the warm-up', strokes: 11, pose: 'climb', earn: 13, title: ['ROZCVIČENÍ', 'WARMED UP'], text: ['Dvaja si natrhli sval. Ty nie, ty si ich len rátal.', 'Two pulled a muscle. Not you, you were only counting.'] }] });
  site.venues.push({ id: 'stanica', middle: STATION, reach: 85, hours: [4, 24], outdoor: true,
    people: [{ x: STATION.x + 2.5, z: STATION.z + 8.4, yaw: 1.2, seed: 10674, act: 'stand', look: { build: 'f', hairStyle: 'scarf', top: 0x5a4a6a }, lines: [['Veziem sliepku do Dunajskej Stredy. Lístok má lacnejší než ja.', 'I am taking a hen to Dunajská Streda. Her ticket is cheaper than mine.']] }],
    errands: [{ x: STATION.x - 1.6, z: STATION.z - 5.2, r: 1.5, icon: 'train', sk: 'Čítať cestovný poriadok', en: 'Read the timetable', seconds: 4, title: ['PODUNAJSKÉ BISKUPICE', 'PODUNAJSKÉ BISKUPICE'], text: ['Meškanie vlaku nie je v poriadku. Poriadok je na stene.', 'The train is late and out of order. The order of trains hangs on the wall.'] }] });
}

export const PODUNAJSKE_BISKUPICE: TownPlaces = {
  rooms: ROOMS,
  open: new Set([8000004746, 8000000874, 8000000879]),
  bare: new Set(),
  signed: new Set(['Múzejný pivovar', 'Piváreň Hviezda', 'Kúria Juraja Alberta']),
  build(site) {
    museum(site);
    brewery(site);
    vetvar(site);
    star(site);
    square(site);
    around(site);
    pumpRoof(site, 8000004746, 0x1f3f8a);
    pumpRoof(site, 8000000874, 0x1f5fa8);
    pumpRoof(site, 8000000879, 0x1f3f8a);
  },
};
