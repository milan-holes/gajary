import { railMuseum, TABLE } from '../landmarks/RailMuseum';
import { lettering } from '../Lettering';
import { beerTable } from './Fittings';
import { ends, pumpRoof } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Rača. Outlines are measured. Published (see the wiki): Frankovka from Rača was allowed to the imperial court in 1767, the vintage feast ends in the amphitheatre
 * with Bacchus at its head, the wine growers' German culture house is of 1939, the brewery U Ábela pours Frajmark and Račišdorfer since 2017. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  abel: { sk: 'Pivovar U Ábela', en: 'Brewery U Ábela', b: 126233290, door: [16959, 28022.7], x0: -6, x1: 6, deep: 9, top: 3.2, floor: 0x6a4a30, wall: 0xe9dfc6, frame: 0x3a2418 },
  kuria: { sk: 'Koloničova kúria', en: 'Kolonič manor', b: 119262506, door: [16809.4, 28128.1], x0: -5.5, x1: 5.5, deep: 7.4, top: 2.8, floor: 0x9a6a48, wall: 0xf4ecd8, frame: 0x5c3a26 },
  nkd: { sk: 'Nemecký kultúrny dom', en: 'German culture house', b: 23169575, door: [16673, 28740], w: 2.6, x0: -9, x1: 9, deep: 11.6, top: 4.2, floor: 0xa87a4c, wall: 0xf2ead6, frame: 0x6a4326 },
  peklo: { sk: 'Reštaurácia Peklo', en: 'Restaurant Hell', b: 278034902, door: [17263.3, 28512.4], x0: -4, x1: 4, deep: 11, top: 3, floor: 0x3a2622, wall: 0x8a2f26, ceiling: 0x2a1a18, frame: 0x26292d },
  vodaren: { sk: 'Veľká vodáreň', en: 'Big water tower', b: 119325428, door: [17648.3, 29833.1], x0: -7, x1: 7, deep: 7, top: 2.9, floor: 0x8f8a80, wall: 0xe4dccb, frame: 0x4f565c },
} satisfies Record<string, RoomPlan>;

/** On the track through the vineyard Slovenské Záhumenice, and before the station. */
export const VINES = { x: 16961.8, z: 27772.5 } as const, STOP = { x: 17441, z: 28687.6 } as const;

const OAK = 0x6a4326, COPPER = 0xb8703c, WINE = 0x7a1f35;

function abel(site: PlaceSite): void {
  const d = openRoom(site, 'abel', ROOMS.abel);
  if (!d) return;
  const { g } = d;
  d.board('PIVOVAR U ÁBELA', 5, 0.7, 0, 3.15, '#3a2418', '#f2d58a').canopy(3.4, 1.4, 2.9, 0x3a2418);
  d.desk(0.6, 5.6, -5.6, OAK, 0x8a5c36).table(-4.2, -2.4).table(-4.2, -5.4).table(3.4, -2.2).lights([-4, 0, 4], [-2.4, -6.6], 2.9);
  // Two copper kettles and steel tanks behind the glass
  for (const x of [-4.4, -2.2]) {
    g.cyl(0.75, 0.8, 1.1, x, 0.15, -8, COPPER, 16).cyl(0.8, 0.16, 0.55, x, 1.25, -8, 0xd08a52, 16).cyl(0.13, 0.13, 1, x, 1.75, -8, COPPER, 9);
    d.fit.solid(x, -8, 1.6, 1.6, 1.9);
  }
  for (const x of [1.4, 2.6, 3.8, 5]) g.cyl(0.42, 0.42, 1.7, x, 0.2, -8.45, 0xc4cacd, 12).cyl(0.42, 0.1, 0.25, x, 1.9, -8.45, 0xb0b6ba, 12);
  d.fit.solid(3.2, -8.45, 4.6, 0.9, 2);
  d.sign(['FRAJMARK 11,5°', 'RAČIŠDORFER 13°', 'VODA – LEN DO VARNE'], 2.8, 0.95, 3, 2.1, -8.9, '#20262a', '#f2d58a');
  d.bar([3, -6.6], 0, [[1.6, -4.7, 'beer'], [3, -4.7, 'beer'], [4.4, -4.7, 'sausage']], ['Prvý pivovarník je v Rači zapísaný roku 1768. Odvtedy mu vinári neodpustili.', 'The first brewer of Rača is on record in 1768. The wine growers have not forgiven him since.'], { build: 'm', beard: true, girth: 1.2, top: 0x3a2418, accent: 0xf2d58a });
  d.person(-3.8, -3.1, 0, 10301, { act: 'sit', look: { build: 'm', hairStyle: 'cap' }, lines: [['Som vinár. Toto si nevidel.', 'I grow wine. You did not see this.'], ['Pivo pijem len zo študijných dôvodov. Študujem už šiesty rok.', 'I drink beer for study only. This is my sixth year of it.']] });
  d.person(3.8, -2.9, 0, 10304, { act: 'sit', look: { build: 'f', glasses: true, hairStyle: 'bun' }, lines: [['Jedenásť a pol stupňa, trinásť stupňov... to nie je pivný lístok, to je predpoveď počasia.', 'Eleven and a half degrees, thirteen degrees... that is no beer list, that is a weather forecast.']] });
  d.errand(-3.3, -6.7, { r: 1.3, icon: 'beer', sk: 'Miešať rmut', en: 'Stir the mash', strokes: 10, pose: 'spoon', earn: 15, title: ['RMUT SEDÍ', 'THE MASH IS GOOD'], text: ['Lyžica je väčšia než ty. Aspoň vieš, kto je tu sládok.', 'The spoon is bigger than you. Now you know who is the brewer here.'] });
  d.venue.hours = [11, 24];
}

function kuria(site: PlaceSite): void {
  const d = openRoom(site, 'kuria', ROOMS.kuria);
  if (!d) return;
  const { g } = d;
  d.board('KOLONIČOVA KÚRIA', 4.4, 0.55, 0, 2.95, '#f4ecd8', '#7a1f35');
  d.desk(1.4, 5, -4.2, OAK, 0x8a5c36).table(-3.8, -2.4, OAK, 0xf4f1e6).lights([-3.4, 0, 3.4], [-2.2, -5.6], 2.6);
  // Casks along the back wall, painted ends towards the guests
  for (const [i, x] of [-4.6, -3.1, -1.6].entries()) {
    g.bar([x, 0.85, -7.2], [x, 0.85, -5.9], 0.62, 0x8a5c36, 14).bar([x, 0.85, -5.95], [x, 0.85, -5.86], 0.52, 0x6a4326, 14);
    for (const z of [-7, -6.1]) g.bar([x, 0.85, z - 0.04], [x, 0.85, z + 0.04], 0.64, 0x3a3f44, 14);
    d.sign(['1767', 'FRANKOVKA', 'DVOR'][i], 0.9, 0.3, x, 0.7, -5.83, '#6a4326', '#f2d58a');
  }
  d.fit.solid(-3.1, -6.5, 4.6, 1.5, 1.6);
  for (let r = 0; r < 4; r++) { g.box(3.4, 0.05, 0.3, 3.2, 0.6 + r * 0.5, -7.15, OAK); for (let i = 0; i < 11; i++) g.bar([1.7 + i * 0.3, 0.72 + r * 0.5, -7.2], [1.7 + i * 0.3, 0.72 + r * 0.5, -6.85], 0.05, [0x2a1a22, 0x35502f, 0x4a2c1c][(i + r) % 3], 6); }
  // Tub for treading the grapes
  g.cyl(0.85, 0.95, 0.55, 0.1, 0, -5.6, 0x8a5c36, 14).cyl(0.84, 0.84, 0.02, 0.1, 0.5, -5.6, WINE, 14);
  d.sign(['FRANKOVKA SMELA NA CISÁRSKY DVOR', 'MÁRIA TERÉZIA, 1767'], 3, 0.6, 3.2, 2.1, -4.1 - 3.2, '#f4ecd8', '#7a1f35');
  d.bar([3.2, -5.2], 0, [[2.2, -3.3, 'wine'], [3.3, -3.3, 'wine'], [4.4, -3.3, 'cheese']], ['Frankovku pila už Mária Terézia. Ona ju ale aj zaplatila.', 'Maria Theresa drank our Frankovka. Mind you, she paid for it.'], { build: 'm', girth: 1.15, hairStyle: 'cap', top: 0xf4f1e6, accent: WINE });
  d.person(-3.4, -3.1, 0, 10311, { act: 'sit', look: { build: 'm', glasses: true, beard: true }, lines: [['Cítim čerešňu, zamat a trochu starú pneumatiku. Tá bude od môjho auta.', 'I get cherry, velvet and a hint of old tyre. That last one is my car.']] });
  d.errand(0.1, -4.2, { r: 1.5, icon: 'wine', sk: 'Šliapať hrozno', en: 'Tread the grapes', strokes: 12, pose: 'climb', earn: 16, title: ['PRVÝ MUŠT', 'FIRST MUST'], text: ['Ročník s jemným tónom ponožky.', 'A vintage with a gentle note of sock.'] });
  d.venue.hours = [10, 22];
}

function culture(site: PlaceSite): void {
  const d = openRoom(site, 'nkd', ROOMS.nkd);
  if (!d) return;
  const { g } = d;
  d.board('NEMECKÝ KULTÚRNY DOM', 6.4, 0.65, 0, 3.1, '#f2ead6', '#4a2c1c').canopy(4.4, 2, 2.95, 0x8a4a2c);
  // Stage at the back, shelves of the library on the left
  g.box(9, 0.4, 2.6, 3.6, 0, -10.2, 0x8a5c36).box(9.4, 0.5, 0.1, 3.6, 3.5, -8.95, WINE);
  for (const x of [-0.9, 8.2]) g.box(0.9, 3.1, 0.12, x, 0.4, -8.95, 0x8f2440);
  d.fit.solid(3.6, -10.2, 9, 2.6, 0.9);
  d.partition([-3, -11.6], [-3, -4.6], 0xf2ead6, [[5.6, 1.6]], 2.6);
  for (const z of [-11, -9.1, -7.2]) { g.box(4.2, 2, 0.35, -6.6, 0, z, OAK); for (let r = 0; r < 4; r++) for (let i = 0; i < 20; i++) g.box(0.14, 0.34, 0.2, -8.5 + i * 0.2, 0.12 + r * 0.47, z + 0.1, [0x8a2f2f, 0x2f4a7a, 0x3f6a46, 0xc9a24a, 0x5c4a3b][(i * 5 + r * 3) % 5]); d.fit.solid(-6.6, z, 4.2, 0.4, 2); }
  d.sign('MIESTNA KNIŽNICA', 2.4, 0.4, -3.05 + 0.15, 2.2, -5.4, '#4a2c1c', '#f2ead6', Math.PI / 2);
  for (const z of [-3.2, -4.7, -6.2]) d.chairs(0.6, 10, z, Math.PI, 0x8f2440);
  d.desk(-8.4, -5.6, -3.6, OAK, 0x8a5c36).lights([-6, 0, 6], [-2.6, -7.2], 4);
  // Accordion waits on a chair of the stage
  g.box(0.5, 0.45, 0.5, 5.6, 0.4, -9.8, 0x2a1c14).box(0.5, 0.45, 0.3, 5.6, 0.85, -9.8, 0xb8342c).box(0.06, 0.45, 0.32, 5.9, 0.85, -9.8, 0xf4f1e6);
  d.person(-7, -4.5, 0, 10321, { act: 'chat', look: { build: 'f', glasses: true, hairStyle: 'bun', top: 0x3f6a46 }, lines: [['Dom si postavili vinohradnícke rodiny: lisovňa dolu, sála hore. Knihy prišli neskôr, zato sa menej rozlievajú.', 'The families of wine growers built it: press below, hall above. The books came later, but they spill less.'], ['Kniha o abstinencii je vrátená. Nečítaná.', 'The book on abstinence is back. Unread.']] });
  d.person(2.2, -7.6, Math.PI, 10324, { act: 'chat', look: { build: 'm', girth: 1.1, top: 0xf4f1e6, accent: WINE }, lines: [['Nacvičujeme na vinobranie. Text vieme. Problém robí stáť.', 'We rehearse for the vintage feast. We know the words. Standing is the problem.']] });
  d.errand(-7, -6.1, { r: 1.5, icon: 'pencil', sk: 'Zoradiť vrátené knihy', en: 'Put returned books in order', strokes: 9, pose: 'press', earn: 12, title: ['PODĽA ABECEDY', 'BY THE ALPHABET'], text: ['Kuchárky, detektívky a štrnásť kníh o víne.', 'Cookbooks, crime stories and fourteen books about wine.'] });
  d.errand(5.6, -7.9, { r: 1.5, icon: 'radio', sk: 'Zahrať na harmonike', en: 'Play the accordion', strokes: 10, pose: 'press', earn: 14, title: ['ZÁHUMENICE TLIESKAJÚ', 'ZÁHUMENICE APPLAUDS'], text: ['Druhý rad žiada prídavok, prvý rad poštára.', 'The second row wants an encore, the first row a postman.'] });
  d.venue.hours = [9, 21];
}

function hell(site: PlaceSite): void {
  const d = openRoom(site, 'peklo', ROOMS.peklo);
  if (!d) return;
  const { g } = d;
  d.board('PEKLO', 2.6, 0.75, 0, 3, '#26110e', '#ff7a2a');
  d.desk(-3.6, 0.4, -8, 0x3a1c18, 0x8a3a26).table(-2.2, -2.4).table(2.3, -3.4).table(2.3, -6.6).lights([0], [-2.4, -5.4, -9.4], 2.9);
  // Cauldron over a fire
  g.cyl(0.4, 0.62, 0.35, 2.4, 0.45, -9.8, 0x26292d, 14).cyl(0.62, 0.55, 0.3, 2.4, 0.8, -9.8, 0x26292d, 14).cyl(0.54, 0.54, 0.02, 2.4, 1.05, -9.8, 0xa8442a, 14);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.cyl(0.12, 0, 0.4 + (i % 3) * 0.12, 2.4 + Math.cos(a) * 0.45, 0, -9.8 + Math.sin(a) * 0.45, [0xff7a2a, 0xffc23a, 0xe8442a][i % 3], 6); }
  d.fit.solid(2.4, -9.8, 1.5, 1.5, 1.2);
  d.sign(['DUŠA SA NEPRIJÍMA', 'LEN HOTOVOSŤ'], 2, 0.6, -1.6, 1.9, -10.85, '#26110e', '#ffc23a');
  d.bar([-1.4, -9.2], 0, [[-2.8, -7.1, 'beer'], [-1.4, -7.1, 'spirit'], [-0.1, -7.1, 'soup']], ['Vitaj v Pekle. Polievka je horúca, šéf tiež.', 'Welcome to Hell. The soup is hot, and so is the boss.'], { build: 'm', beard: true, top: 0x26110e, accent: 0xff7a2a });
  d.person(-1.8, -3.1, 0, 10331, { act: 'sit', look: { build: 'm', girth: 1.2, hairStyle: 'bald' }, lines: [['Žena mi povedala, nech idem do pekla. Tak som si objednal guláš.', 'My wife told me to go to hell. So I ordered a goulash.']] });
  d.person(2.7, -4.1, 0, 10334, { act: 'sit', look: { build: 'f', hairStyle: 'long', top: 0xb8342c }, lines: [['Do kostola je to odtiaľto päť minút. Naspäť tri.', 'From here to church it is five minutes. Back it takes three.']] });
  d.errand(1, -8.9, { r: 1.5, icon: 'pot', sk: 'Miešať kotol', en: 'Stir the cauldron', strokes: 10, pose: 'spoon', earn: 13, title: ['HRIEŠNE DOBRÝ GULÁŠ', 'A SINFULLY GOOD GOULASH'], text: ['Hľadal si v ňom strýka. Bolo tam len hovädzie.', 'You looked for your uncle in it. There was only beef.'] });
  d.venue.hours = [11, 24];
}

function waterTower(site: PlaceSite): void {
  const d = openRoom(site, 'vodaren', ROOMS.vodaren);
  if (!d) return;
  const { g } = d;
  d.board('VEĽKÁ VODÁREŇ', 3.4, 0.5, 0, 2.85, '#24445f', '#ffffff').lights([-4, 0, 4], [-3.4], 2.7);
  // Steam pump with its flywheel, a stand pipe for engines, and a model railway
  g.box(2.2, 0.35, 1.1, -4.8, 0, -5.6, 0x5b6166).bar([-5.6, 0.8, -5.6], [-4.4, 0.8, -5.6], 0.32, 0x2f6a46, 12).bar([-3.9, 1, -5.75], [-3.9, 1, -5.6], 0.75, 0x3a3f44, 18).bar([-3.9, 1, -5.77], [-3.9, 1, -5.58], 0.6, 0xe4dccb, 18).bar([-4.4, 0.8, -5.5], [-3.9, 1.3, -5.5], 0.04, 0xa9afb3, 5);
  for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI; g.bar([-3.9 - Math.cos(t) * 0.7, 1 - Math.sin(t) * 0.7, -5.68], [-3.9 + Math.cos(t) * 0.7, 1 + Math.sin(t) * 0.7, -5.68], 0.04, 0x3a3f44, 4); }
  d.fit.solid(-4.5, -5.6, 2.6, 1.3, 1.6);
  g.cyl(0.18, 0.15, 2, 0, 0, -6.2, 0x2f4a7a, 10).bar([0, 2, -6.2], [1.1, 2, -5.6], 0.12, 0x2f4a7a, 8).bar([1.1, 2, -5.6], [1.1, 1.5, -5.6], 0.1, 0x3a3f44, 8);
  g.box(3, 0.1, 1.6, 4.8, 0.85, -5.4, 0x4e7a42).box(2.8, 0.85, 1.4, 4.8, 0, -5.4, OAK);
  for (const s of [-1, 1]) g.box(2.5, 0.02, 0.05, 4.8, 0.96, -5.4 + s * 0.5, 0x8d8f92).box(0.05, 0.02, 1, 4.8 + s * 1.25, 0.96, -5.4, 0x8d8f92);
  g.box(0.5, 0.12, 0.1, 4.3, 0.98, -4.9, 0xb8342c).box(0.4, 0.1, 0.1, 4.85, 0.98, -4.9, 0xe8c23a).box(0.3, 0.25, 0.3, 5.3, 0.95, -5.5, 0xe4dccb).cyl(0.26, 0, 0.16, 5.3, 1.2, -5.5, 0xb8633c, 4);
  d.fit.solid(4.8, -5.4, 3, 1.6, 1.2);
  d.sign(['VODA PRE PARNÉ RUŠNE', 'RUŠEŇ VYPIJE KUBÍKY', 'A NEZAPLATÍ'], 2.6, 0.9, -4.6, 1.75, -6.9, '#24445f', '#ffffff');
  d.person(-1.8, -4.4, 0.5, 10341, { act: 'chat', look: { build: 'm', hairStyle: 'cap', top: 0x24445f, accent: 0xc9a24a, beard: true }, lines: [['Sprevádzam tu od apríla do októbra. V zime sprevádzam iba sám seba.', 'I show people round from April to October. In winter I only show myself round.'], ['Bez vody nejde parný rušeň, bez kávy nejde sprievodca.', 'A steam engine does not run without water, a guide not without coffee.']] });
  d.errand(-2.6, -4.3, { r: 1.5, icon: 'wrench', sk: 'Roztočiť parné čerpadlo', en: 'Start the steam pump', strokes: 9, pose: 'press', earn: 13, title: ['ČERPÁ!', 'IT PUMPS!'], text: ['Voda tečie hore. Časť aj tebe do topánky.', 'Water goes up. Some of it into your shoe.'] });
  d.errand(4.8, -3.9, { r: 1.5, icon: 'train', sk: 'Pustiť vláčiky', en: 'Run the model trains', seconds: 6, hp: 10, title: ['MODEL IDE NAČAS', 'THE MODEL RUNS ON TIME'], text: ['Jediný vlak v republike, čo nemá meškanie.', 'The only train in the country without a delay.'] });
  // Railway museum: 15 April to 15 October, 10 to 17 (published); the calendar of the game does not close it
  d.venue.hours = [10, 17];
}

function museumYard(site: PlaceSite): void {
  railMuseum(site);
  const s = { x: 17471, z: 29754.5 }, g = site.out.at(s.x, s.z, 0.5);
  for (const e of [-1, 1]) g.box(0.1, 1.9, 0.1, e * 1.05, 0, 0, 0x4f565c);
  lettering(site.signs, g, ['ŽELEZNIČNÉ MÚZEUM', 'BRATISLAVA VÝCHOD', 'NEŤAHAŤ, ŤAHÁ RUŠEŇ'], 2.2, 1, 0, 1.2, 0.07, '#24445f', '#ffffff', 0, false, 384);
  site.addWall(...ends(g, 1.1), 0.15, 2);
  site.venues.push({ id: 'museum', middle: { x: TABLE.x, z: TABLE.z }, reach: 100, hours: [10, 17], outdoor: true,
    people: [
      { x: 17470, z: 29743, yaw: -2, seed: 10351, act: 'chat', look: { build: 'm', hairStyle: 'cap', top: 0x24445f, accent: 0xb8342c, girth: 1.2 }, lines: [['Rušeň z roku 1936 má tri tisícky koní. Moja Felícia päťdesiat a tie tri sú choré.', 'The engine of 1936 has thousands of horses. My Felicia has fifty, and three of them are ill.'], ['Točňu pootočí aj jeden človek. Musí to byť ale ten správny. Ja nie som.', 'One man alone can turn the turntable. But it has to be the right one. I am not.']] },
      { x: 17495, z: 29746, yaw: 1.2, seed: 10354, act: 'stand', child: 1.3, look: { build: 'm', hairStyle: 'cap' }, lines: [['Keď budem veľký, budem parný rušeň.', 'When I grow up I will be a steam engine.']] },
    ],
    errands: [
      { x: 17470.6, z: 29735, r: 2, icon: 'wrench', sk: 'Otočiť točňu s rušňom', en: 'Turn the turntable with an engine on it', strokes: 14, pose: 'press', earn: 20, title: ['OTOČENÉ', 'TURNED ROUND'], text: ['Rušeň stojí naopak. Rušňovodič tiež.', 'The engine faces the other way. So does its driver.'] },
      { x: 17504, z: 29741.8, r: 2, icon: 'train', sk: 'Leštiť parný rušeň', en: 'Polish the steam engine', strokes: 11, pose: 'press', earn: 17, title: ['LESKNE SA', 'IT SHINES'], text: ['Stopäťdesiat ton a ty si vyleštil zvonček.', 'A hundred and fifty tonnes, and you have polished the bell.'] },
      { x: 17431, z: 29737.4, r: 2, icon: 'pot', sk: 'Prikladať pod kotol', en: 'Stoke the boiler', strokes: 12, pose: 'press', earn: 18, title: ['PARA JE', 'STEAM IS UP'], text: ['Píska ako rozhodca na derby.', 'It whistles like a referee at a derby.'] },
    ] });
}

/** The amphitheatre in Knižková dolina: paving, stage house and benches are seen in the aerial photo. */
function amphitheatre(site: PlaceSite): void {
  const C = [16298, 28121] as const, w = site.out;
  for (let r = 0; r < 13; r++) for (let i = 0; i < 9; i++) {
    if (i === 4) continue;
    const a = 1.35 + (i - 4) * 0.155, q = 13 + r * 1.15, x = C[0] + Math.sin(a) * q, z = C[1] + Math.cos(a) * q, g = w.at(x, z, a), half = q * 0.072;
    g.box(half * 2, 0.06, 0.34, 0, 0.42, 0, 0x6a5140);
    for (const s of [-0.8, 0.8]) g.box(0.1, 0.42, 0.3, s * half, 0, 0, 0x9aa0a4);
  }
  const g = w.at(16306.6, 28117.8, 1.35);
  g.box(8, 0.5, 3.4, 0, 0, 0, 0x8a5c36);
  for (const s of [-1, 1]) g.box(0.14, 3.2, 0.14, s * 3.9, 0, 1.5, 0x5b6166).box(0.14, 3.2, 0.14, s * 3.9, 0, -1.5, 0x5b6166);
  g.box(8.4, 0.12, 3.6, 0, 3.2, 0, 0x8f2440);
  lettering(site.signs, g, ['RAČIANSKE VINOBRANIE'], 6.4, 0.7, 0, 2.45, 1.62, '#7a1f35', '#f6e6b8', 0, false, 512);
  const p = g.p(0, 0, 0);
  site.platforms.push({ x: p[0], z: p[2], yaw: 1.35, hw: 4, hd: 1.7, y0: 0.5, y1: 0.5 });
  // Cart with a cask, a tub of grapes and tables of the wine growers
  const c = w.at(16301, 28087, 2.2);
  c.box(1.5, 0.12, 3, 0, 0.7, 0, OAK).bar([0, 1.35, -1.2], [0, 1.35, 1.2], 0.62, 0x8a5c36, 14);
  for (const q of [-0.9, 0, 0.9]) c.bar([0, 1.35, q - 0.05], [0, 1.35, q + 0.05], 0.64, 0x3a3f44, 14);
  for (const s of [-1, 1]) for (const q of [-1, 1]) c.bar([s * 0.8, 0.45, q], [s * 0.88, 0.45, q], 0.45, 0x5c3a26, 12);
  const [a, b] = [c.p(0, 0, -1.5), c.p(0, 0, 1.5)];
  site.addWall(a[0], a[2], b[0], b[2], 1.6, 2);
  const t = w.at(16309, 28097, 0.9);
  for (const x of [-2.4, 0, 2.4]) beerTable(site, t, x, 0);
  const on = (u: number, v: number) => { const q = t.p(u, 0, v); return { x: q[0], z: q[2] }; };
  const tub = on(-4.6, 2.4), h = w.at(tub.x, tub.z, 0);
  h.cyl(0.8, 0.9, 0.5, 0, 0, 0, 0x8a5c36, 14).cyl(0.78, 0.78, 0.02, 0, 0.46, 0, WINE, 14);
  site.venues.push({ id: 'amfi', middle: { x: 16306, z: 28100 }, reach: 90, hours: [10, 24], outdoor: true,
    people: [
      { ...on(-3.4, 4), yaw: 0.6, seed: 10361, act: 'sip', look: { build: 'm', girth: 1.45, beard: true, hairStyle: 'scarf', top: 0xf4f1e6, accent: 0x4f8a3a, lower: 'skirt', bottoms: 0xf4f1e6 }, lines: [['Som Bakchus. Vediem sprievod. Kam, to zistíme na konci.', 'I am Bacchus. I lead the parade. Where to, we shall find out at the end.'], ['Boh vína sa nezapotáca. Boh vína tancuje.', 'The god of wine does not stagger. The god of wine dances.']] },
      { ...on(0, 3.4), yaw: 2.9, seed: 10364, act: 'chat', look: { build: 'f', hairStyle: 'scarf', lower: 'skirt', top: 0xf4f1e6, accent: WINE }, lines: [['Burčiak je ako zeť: prvý týždeň sladký, potom nafukuje.', 'Young wine is like a son-in-law: sweet for the first week, then it gives you wind.']] },
      { ...on(3.4, 3.2), yaw: 3.4, seed: 10367, act: 'sip', look: { build: 'm', hairStyle: 'cap', top: 0x3f6a46 }, lines: [['Tretia generácia vinárov. Dedko sadil, otec lisoval, ja ochutnávam.', 'Third generation of wine growers. Grandfather planted, father pressed, I taste.']] },
    ],
    errands: [
      { ...on(-3.6, 1.2), r: 1.5, icon: 'wine', sk: 'Ochutnať burčiak', en: 'Taste the young wine', price: 2, seconds: 4, pose: 'stand', hp: 20, title: ['SLADKÝ', 'SWEET'], text: ['Mestská časť neručí za cestu domov.', 'The borough takes no responsibility for your way home.'] },
      { ...on(4.9, 1.6), r: 1.5, icon: 'dance', sk: 'Ísť v sprievode s Bakchom', en: 'Walk in the parade with Bacchus', seconds: 7, hp: 15, title: ['CELÁ RAČA MÁVA', 'ALL OF RAČA WAVES'], text: ['Mávala by aj bez teba, ale takto to bolo krajšie.', 'It would have waved without you, but it was nicer this way.'] },
    ] });
}

/** In the rows of vines, on the pitch of the field hockey players and before the station. */
function outdoors(site: PlaceSite): void {
  site.venues.push({ id: 'vineyard', middle: VINES, reach: 90, hours: [6, 20], outdoor: true,
    people: [
      { x: VINES.x + 2.4, z: VINES.z + 1, yaw: -1.4, seed: 10371, act: 'chat', look: { build: 'm', hairStyle: 'cap', beard: true, top: 0x4a5a6a }, lines: [['Z Huštekle do Žajdlíka, z Komandla na Puštiak. Tu má meno aj kameň.', 'From Huštekle to Žajdlík, from Komandl to Puštiak. Here even a stone has a name.'], ['Vinohrad chce pána vidieť každý deň. Žena ma vidí menej a nesťažuje sa.', 'A vineyard wants to see its master every day. My wife sees me less, and does not complain.']] },
    ],
    errands: [
      { x: VINES.x - 1.6, z: VINES.z + 1.2, r: 1.8, icon: 'sweet', sk: 'Oberať hrozno', en: 'Pick grapes', strokes: 12, pose: 'kneel', earn: 18, title: ['PLNÁ PUTŇA', 'A FULL BASKET'], text: ['Jeden strapec do putne, dva do teba. Tak sa to robí.', 'One bunch for the basket, two for you. That is how it is done.'] },
      { x: VINES.x + 0.6, z: VINES.z - 1.8, r: 1.8, icon: 'weeds', sk: 'Strihať vinič', en: 'Prune the vines', strokes: 10, pose: 'press', earn: 15, title: ['OSTRIHANÉ', 'PRUNED'], text: ['Nechal si dva očká. Aj vinič sa musí na niečo pozerať.', 'You left two eyes on it. A vine has to look at something too.'] },
    ] });
  site.venues.push({ id: 'hockey', middle: { x: 16651, z: 28407 }, reach: 90, hours: [8, 21], outdoor: true,
    people: [
      { x: 16648, z: 28404, yaw: 1, seed: 10381, act: 'chat', look: { build: 'f', lower: 'shorts', top: 0xb8342c, accent: 0xffffff, hairStyle: 'long' }, lines: [['Pozemný hokej. Ako ľadový, len bez ľadu, bez zubárov a bez divákov.', 'Field hockey. Like ice hockey, only without ice, dentists and spectators.']] },
      { x: 16655, z: 28411, yaw: -2, seed: 10384, act: 'stand', look: { build: 'm', lower: 'shorts', top: 0xffffff, accent: 0xb8342c } },
    ],
    errands: [{ x: 16651, z: 28409.5, r: 1.8, icon: 'target', sk: 'Strieľať rohy v pozemnom hokeji', en: 'Shoot corners in field hockey', strokes: 9, pose: 'press', earn: 12, title: ['GÓL!', 'GOAL!'], text: ['Loptička je v bránke, hokejka vo vedľajšej záhrade.', 'The ball is in the goal, the stick in the garden next door.'] }] });
  site.venues.push({ id: 'station', middle: STOP, reach: 80, hours: [4, 24], outdoor: true,
    people: [
      { x: STOP.x + 1.8, z: STOP.z + 0.8, yaw: -1.2, seed: 10391, act: 'stand', look: { build: 'f', glasses: true, top: 0x3a5a7a }, lines: [['Vlakom na hlavnú za štrnásť minút. Električkou uvidíš viac ľudí a cítiš viac obedov.', 'Fourteen minutes to the main station by train. On the tram you see more people and smell more lunches.']] },
    ],
    errands: [{ x: STOP.x - 1.2, z: STOP.z + 0.6, r: 1.5, icon: 'train', sk: 'Čítať cestovný poriadok', en: 'Read the timetable', seconds: 4, title: ['BRATISLAVA-RAČA', 'BRATISLAVA-RAČA'], text: ['Doľava Trnava, doprava hlavná stanica. Alebo naopak, podľa toho, koľko si mal burčiaku.', 'Left is Trnava, right the main station. Or the other way round, depending on how much young wine you had.'] }] });
}

export const RACA: TownPlaces = {
  rooms: ROOMS,
  open: new Set([8000002299]),
  bare: new Set(),
  signed: new Set(['Pivovar U Ábela', 'Koloničova kúria', 'Nemecký kultúrny dom', 'Reštaurácia Peklo']),
  build(site) {
    abel(site);
    kuria(site);
    culture(site);
    hell(site);
    waterTower(site);
    museumYard(site);
    amphitheatre(site);
    outdoors(site);
    pumpRoof(site, 8000002299, 0x1f3f8a);
  },
};
