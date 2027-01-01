import { FOUNTAIN, gerulata, manorYard, RUINS } from '../landmarks/Rusovce';
import { lettering } from '../Lettering';
import { beerTable } from './Fittings';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Rusovce. Outlines are measured. Published (see the wiki): the museum of the Roman camp Gerulata (world heritage since 2021), the folk ensemble SĽUK at home beside the
 * manor, the manor under repair since June 2024 with Roman finds in the way, MFK Rusovce in green and yellow since 1995. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  gerulata: { sk: 'Múzeum Antická Gerulata', en: 'Ancient Gerulata museum', b: 847796165, door: [16582.9, 45795.8], x0: -9, x1: 9, deep: 8.6, top: 3.6, floor: 0xbfb39a, wall: 0xf1ead8, frame: 0x7a3a2a },
  sluk: { sk: 'Sála SĽUK-u', en: 'SĽUK rehearsal hall', b: 8000001720, door: [16688.2, 45977.9], w: 2.6, x0: -9, x1: 9, deep: 5, top: 3.8, floor: 0xb98a52, wall: 0xf3ead2, frame: 0x7a2f2a },
  mufuza: { sk: 'Mufuza Pub', en: 'Mufuza Pub', b: 50389197, door: [16402.9, 45816.6], x0: -4.6, x1: 4.6, deep: 6.2, top: 2.5, oak: true, floor: 0x5c4028, wall: 0xdccba4, frame: 0x3a2418 },
  stanica: { sk: 'Stanica Rusovce', en: 'Rusovce station', b: 50487284, door: [16757.8, 46745.8], x0: -5, x1: 5, deep: 7.6, top: 3.2, floor: 0xa9a296, wall: 0xefe6cc, frame: 0x4a5a3a },
} satisfies Record<string, RoomPlan>;

/** Quay on the arm of Jarovce with its houseboats, beach of the lake, and the sign of the football ground. */
export const QUAY = { x: 16046, z: 43897 } as const, BEACH = { x: 17020, z: 44945 } as const, PITCH = { x: 16352, z: 45474 } as const, SITE = { x: 16729, z: 46117 } as const;
/** Platform of the station. */
export const PLATFORM = { x: 16745.9, z: 46744.2 } as const;

const OAK = 0x7a4a28, WHITE = 0xf4f4f1, RED = 0xb8342c, GREEN = 0x2f7a3f, YELLOW = 0xe8c23a, STONE = 0xc9bfa8, TILE = 0xb8603a, STEEL = 0x8d959a;

function museum(site: PlaceSite): void {
  const d = openRoom(site, 'gerulata', ROOMS.gerulata);
  if (!d) return;
  const { g } = d;
  d.board('ANTICKÁ GERULATA', 5, 0.55, 0, 3.3, '#7a3a2a', '#f4e6b8');
  d.desk(-8, -5.4, -2.6, 0x7a3a2a, 0xd9c7a2).lights([-6, 0, 6], [-3, -6.4], 3.5);
  // Carved stones along the back wall, a tomb stone with a rider, an altar
  for (const [i, x] of [-7.4, -5.2, -3].entries()) {
    g.box(1.1, 1.3 + i * 0.3, 0.35, x, 0.2, -8, STONE).box(1.3, 0.2, 0.55, x, 0, -8, 0xa59a82).box(0.8, 0.06, 0.06, x, 1.1, -7.8, 0xa59a82).box(0.8, 0.06, 0.06, x, 0.9, -7.8, 0xa59a82).ball(0.16, x, 1.3 + i * 0.25, -7.82, 0xb3a78e, 1.2, 8);
    d.fit.solid(x, -8, 1.3, 0.6, 1.6);
  }
  // Helmet, pots and coins behind glass
  for (const [i, x] of [1, 3.6, 6.2].entries()) {
    g.box(1.6, 0.85, 0.8, x, 0, -7.6, 0x5a3a2a).box(1.6, 0.05, 0.8, x, 1.75, -7.6, 0x5a3a2a);
    d.fit.solid(x, -7.6, 1.6, 0.8, 1.7);
    if (i === 0) g.ball(0.24, x, 1.1, -7.6, 0xb8862a, 1, 10).box(0.04, 0.16, 0.5, x, 1.32, -7.6, RED);
    else if (i === 1) for (const s of [-0.45, 0, 0.45]) g.cyl(0.1, 0.16, 0.22, x + s, 0.85, -7.6, TILE, 10).cyl(0.16, 0.07, 0.16, x + s, 1.07, -7.6, TILE, 10);
    else for (let k = 0; k < 9; k++) g.cyl(0.07, 0.07, 0.02, x - 0.5 + (k % 5) * 0.25, 0.86, -7.75 + Math.floor(k / 5) * 0.28, k % 2 ? 0xd8b04a : 0x8f8a5a, 10);
  }
  // Model of the camp: a square with towers by a blue river
  g.box(2.8, 0.75, 2.2, 1.2, 0, -3.4, 0x5a3a2a).box(2.6, 0.02, 0.5, 1.2, 0.75, -4.2, 0x3f7a9f).box(2.6, 0.02, 1.6, 1.2, 0.75, -3.2, 0x7a9a5a);
  for (const s of [-1, 1]) g.box(1.5, 0.12, 0.05, 1.2, 0.77, -3.2 + s * 0.6, STONE).box(0.05, 0.12, 1.2, 1.2 + s * 0.75, 0.77, -3.2, STONE);
  for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(0.16, 0.22, 0.16, 1.2 + s * 0.75, 0.77, -3.2 + t * 0.6, TILE);
  d.fit.solid(1.2, -3.4, 2.8, 2.2, 0.8);
  d.sign(['LIMES ROMANUS', 'SVETOVÉ DEDIČSTVO OD ROKU 2021'], 3.4, 0.75, 3.6, 2.4, -8.5, '#7a3a2a', '#f4e6b8').sign(['HRANICA RÍMSKEJ RÍŠE', 'PAS SI NECHAJ, TU NEPLATÍ'], 2.8, 0.7, -5.2, 2.55, -8.5, '#f4e6b8', '#7a3a2a');
  d.person(-6.7, -3.5, 0, 10771, { act: 'chat', look: { build: 'f', glasses: true, hairStyle: 'bun', top: 0x7a3a2a }, lines: [['Tu sa končila Rímska ríša. Za Dunajom už boli len barbari, po slovensky naši.', 'The Roman Empire ended here. Across the Danube there were only barbarians, that is, our people.'], ['Vojaci tu boli od prvého do štvrtého storočia. Najdlhšia vojenčina v Rusovciach.', 'Soldiers were here from the first to the fourth century. The longest military service in Rusovce.']] });
  d.person(6.4, -2.4, -1.9, 10774, { act: 'stand', look: { build: 'm', girth: 1.15, top: RED, accent: 0xd8b04a, lower: 'skirt', bottoms: RED }, lines: [['Salve! Som legionár na dohodu. Štyri hodiny denne bránim pokladnicu.', 'Salve! I am a legionary on a part-time contract. Four hours a day I defend the till.']] });
  d.errand(6.2, -6.2, { r: 1.5, icon: 'eye', sk: 'Spočítať rímske mince', en: 'Count the Roman coins', seconds: 6, hp: 14, title: ['DEVÄŤ KUSOV', 'NINE OF THEM'], text: ['Na parkovanie v Bratislave nestačia ani dnes.', 'Not enough to park in Bratislava, even today.'] });
  d.errand(5.6, -1.6, { r: 1.5, icon: 'photo', sk: 'Odfotiť sa s legionárom', en: 'Take a photo with the legionary', seconds: 5, pose: 'photo', price: 2, hp: 12, title: ['VENI, VIDI, SELFIE', 'VENI, VIDI, SELFIE'], text: ['Meč bol z plastu. Hrdosť nie.', 'The sword was plastic. The pride was not.'] });
  d.errand(1.2, -1.7, { r: 1.5, icon: 'castle', sk: 'Zlepiť model tábora', en: 'Glue the model of the camp', strokes: 9, pose: 'press', earn: 14, title: ['RÍM STOJÍ', 'ROME STANDS'], text: ['Nebol postavený za deň, tento za desať minút.', 'It was not built in a day. This one took ten minutes.'] });
  d.venue.hours = [10, 17];
}

function ensemble(site: PlaceSite): void {
  const d = openRoom(site, 'sluk', ROOMS.sluk);
  if (!d) return;
  const { g } = d;
  d.board('SĽUK', 2.6, 0.9, 0, 3.4, '#7a2f2a', '#ffffff').canopy(4, 1.5, 2.9, 0x7a2f2a).lights([-5, 0, 5], [-2.5], 3.7);
  for (let i = 0; i < 8; i++) g.box(2, 2.4, 0.04, -7.1 + i * 2.05, 0.3, -4.9, 0xbcd3dc).box(0.04, 2.4, 0.06, -6.1 + i * 2.05, 0.3, -4.88, STEEL);
  g.bar([-8.4, 1, -4.6], [8.4, 1, -4.6], 0.035, OAK, 8);
  d.clothes(-6.6, -1.4, 3, [RED, WHITE, 0x26292d, GREEN, 0x2f4a7a]).bench(6.4, -1, 3.6);
  // Cimbalom
  g.box(1.9, 0.12, 0.9, 6.3, 0.78, -3.2, 0x8a4a24).box(1.7, 0.02, 0.7, 6.3, 0.9, -3.2, 0xd8b87a);
  for (const s of [-1, 1]) g.box(0.1, 0.78, 0.1, 6.3 + s * 0.8, 0, -2.9, 0x8a4a24).box(0.1, 0.78, 0.1, 6.3 + s * 0.8, 0, -3.5, 0x8a4a24);
  d.fit.solid(6.3, -3.2, 1.9, 0.9, 0.9);
  d.sign(['OD DETVY PO ZÁHORIE', 'DUPEŤ DO ROZSAHU NÁJOMNEJ ZMLUVY'], 4, 0.8, 0, 2.95, -4.85, '#7a2f2a', '#f4e6b8');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; d.person(Math.sin(a) * 2.4, -2.5 + Math.cos(a) * 1.5, a + Math.PI, 10781 + i * 3, { act: i % 2 ? 'dance' : 'groove', look: i % 2 ? { build: 'f', lower: 'skirt', hairStyle: 'scarf', top: WHITE, accent: RED, bottoms: RED } : { build: 'm', hairStyle: 'cap', top: WHITE, accent: GREEN, bottoms: 0x26292d }, ...(i ? {} : { lines: [['Profesionálny tanečník vyskočí tisíckrát denne. Raz z toho kvôli radosti.', 'A professional dancer jumps a thousand times a day. Once of those for joy.']] as [string, string][] }) }); }
  d.person(6.3, -4.1, 0, 10799, { act: 'play', look: { build: 'm', girth: 1.2, glasses: true, top: WHITE, accent: RED }, lines: [['Cimbal má stodvadsaťpäť strún. Ladím ho odvtedy, čo som sem nastúpil.', 'A cimbalom has a hundred and twenty-five strings. I have been tuning it since I got the job.']] });
  d.errand(0, -2.5, { r: 1.6, icon: 'dance', sk: 'Vbehnúť do kruhu a zatancovať', en: 'Run into the circle and dance', strokes: 13, pose: 'climb', earn: 18, title: ['SÓLO!', 'SOLO!'], text: ['Choreograf si niečo zapísal. Dúfajme, že meno.', 'The choreographer wrote something down. Let us hope it was your name.'] });
  d.errand(-6.6, -2.4, { r: 1.5, icon: 'flag', sk: 'Vyžehliť štyridsať sukieň', en: 'Iron forty skirts', strokes: 10, pose: 'press', earn: 15, title: ['TRIDSAŤDEVÄŤ', 'THIRTY-NINE'], text: ['Štyridsiata má na sebe tvar žehličky. Hovor, že je to ornament.', 'The fortieth has the shape of an iron on it. Say it is an ornament.'] });
  d.venue.hours = [9, 21];
}

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'mufuza', ROOMS.mufuza);
  if (!d) return;
  const { g } = d;
  d.desk(0.2, 4.3, -3.9, OAK, 0x8a5c36).table(-2.6, -2, OAK, 0x3f6a46).table(-2.6, -4.8, OAK, 0x3f6a46).lights([-2, 2.2], [-1.8, -4.8], 2.42);
  for (let r = 0; r < 2; r++) { g.box(3.8, 0.05, 0.26, 2.3, 1.3 + r * 0.5, -6, OAK); for (let i = 0; i < 11; i++) g.cyl(0.05, 0.05, 0.26, 0.65 + i * 0.33, 1.35 + r * 0.5, -6, [0x3a5a34, 0x8a5a2c, 0xc9ced0][(i + r) % 3], 7); }
  d.sign(['DNES: ZÁPAS', 'ZAJTRA: VYSVETĽOVANIE'], 1.9, 0.6, -2.6, 1.6, -6.05, '#3a2418', '#f4e6b8');
  d.bar([2.3, -5], 0, [[1.1, -2.9, 'beer'], [2.3, -2.9, 'pizza'], [3.5, -2.9, 'kofola']], ['Pivo, pivo alebo pivo? Aj kofolu máme, pre vodičov deväťdesiatjednotky.', 'Beer, beer or beer? We have kofola too, for the drivers of the 91.'], { build: 'm', beard: true, top: 0x26292d, accent: YELLOW });
  d.person(-2.3, -1.3, Math.PI, 10801, { act: 'sit', look: { build: 'm', hairStyle: 'cap', girth: 1.2, top: GREEN, accent: YELLOW }, lines: [['Zelená a žltá. Keď prehráme, vyzeráme aspoň ako jar.', 'Green and yellow. When we lose, at least we look like spring.'], ['Kopal som si jazierko a našiel rímsku studňu. Teraz mám jazierko s preukazom.', 'I dug a garden pond and found a Roman well. Now I have a pond with a permit.']] });
  d.errand(-3.8, -3.4, { r: 1.3, icon: 'dart', sk: 'Hodiť si šípky o rundu', en: 'Throw darts for a round', strokes: 8, pose: 'throw', earn: 10, title: ['DVOJITÁ DVADSIATKA', 'DOUBLE TWENTY'], text: ['Mieril si na trojku. Nikomu to nehovor.', 'You were aiming at the three. Tell nobody.'] });
  d.venue.hours = [11, 24];
}

function station(site: PlaceSite): void {
  const d = openRoom(site, 'stanica', ROOMS.stanica);
  if (!d) return;
  d.board('RUSOVCE', 3, 0.5, 0, 3, '#1f4a8a', '#ffffff');
  d.desk(1.4, 4.6, -5.4, 0x4a5a3a, 0xd9c7a2).chairs(-4.4, 5, -2.4, 0, 0x8a5c36).lights([-2.4, 2.4], [-2, -5.6], 3.1);
  d.sign(['BRATISLAVA-PETRŽALKA', 'RAJKA', 'OSTATNÉ SMERY PEŠO'], 2.8, 0.95, -2.4, 1.7, -7.5, '#1d2024', '#ffd24a');
  d.person(3, -6.2, 0, 10805, { act: 'stand', look: { build: 'f', glasses: true, top: 0x1f4a8a, accent: 0xd8b04a }, lines: [['Vlak do Rajky ide do Maďarska. Vlak do Petržalky ide domov z Maďarska s nákupom.', 'The train to Rajka goes to Hungary. The train to Petržalka comes back from Hungary with the shopping.']] });
  d.person(-3.2, -2.45, 0, 10808, { act: 'sit', look: { build: 'm', hairStyle: 'cap' }, lines: [['Čakám. Nie na vlak. Mám tu kľud.', 'I am waiting. Not for a train. It is just quiet here.']] });
  d.errand(3, -4.4, { r: 1.5, icon: 'pencil', sk: 'Naučiť sa povedať Oroszvár', en: 'Learn to say Oroszvár', seconds: 5, hp: 8, title: ['OROSZVÁR, KARLBURG, RUSOVCE', 'OROSZVÁR, KARLBURG, RUSOVCE'], text: ['Tri mená, jedna koľaj.', 'Three names, one track.'] });
  d.venue.hours = [4, 23];
}

/** The building site of the manor, and the walls of the Roman camp. */
function oldTimes(site: PlaceSite): void {
  manorYard(site);
  gerulata(site);
  const g = site.out.at(SITE.x, SITE.z, -1.16), on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  // Trench of the archaeologists with a string round it, a mixer, sand, bricks
  g.box(3.6, 0.03, 2.4, 0, 0.02, 0, 0x4a3626);
  for (const x of [-1.9, 1.9]) for (const z of [-1.3, 1.3]) g.box(0.05, 0.7, 0.05, x, 0, z, OAK);
  for (const z of [-1.3, 1.3]) g.bar([-1.9, 0.6, z], [1.9, 0.6, z], 0.015, RED, 4);
  for (const [i, x] of [-1.1, 0.1, 1].entries()) g.bar([x - 0.2, 0.08, i * 0.4 - 0.5], [x + 0.25, 0.1, i * 0.4 - 0.4], 0.09, TILE, 8);
  g.bar([4, 0.9, -1], [4.5, 1.3, -0.6], 0.42, 0xe87a2a, 12).box(0.9, 0.5, 0.7, 4.1, 0, -0.9, STEEL).cyl(1.2, 0.05, 0.9, 6, 0, 0.8, 0xd8c48a, 10);
  for (let i = 0; i < 5; i++) g.box(1.2, 0.12, 0.8, 4, i * 0.12, 2.2, i % 2 ? TILE : 0xa8503a);
  const t = site.out.at(...(([x, , z]) => [x, z] as [number, number])(g.p(-3.4, 0, -2.6)), -1.16);
  for (const e of [-1, 1]) t.box(0.1, 2.3, 0.1, e * 1.5, 0, 0, STEEL);
  lettering(site.signs, t, ['OBNOVA KAŠTIEĽA 2024 – 2029', 'POZOR, PADÁ OMIETKA AJ TERMÍN'], 3.1, 1.1, 0, 1.2, 0.07, '#f4f4f1', '#b8342c', 0, false, 512);
  site.venues.push({ id: 'stavba', middle: SITE, reach: 90, hours: [6, 19], outdoor: true,
    people: [
      { ...on(-0.5, -0.3), yaw: 0.6, seed: 10811, act: 'dig', look: { build: 'f', hairStyle: 'cap', top: 0xc9b48a, accent: YELLOW }, lines: [['Každý raz, keď bager kopne, nájdeme Rimanov. Bagrista mi už ani nemáva.', 'Each time the digger digs we find Romans. The driver no longer waves at me.'], ['Toto je rímska tehla. Toto je tiež. Toto je váš obed.', 'This is a Roman brick. So is this. This is your lunch.']] },
      { ...on(3.2, 0.9), yaw: -1.4, seed: 10814, act: 'stand', look: { build: 'm', girth: 1.3, hairStyle: 'cap', top: 0xe87a2a, accent: YELLOW }, lines: [['Piati sa pozeráme, jeden robí. Dnes je ten jeden na obede.', 'Five of us watch and one works. Today that one is at lunch.']] },
      { ...on(4.7, 1.4), yaw: -1.9, seed: 10817, act: 'sip', look: { build: 'm', beard: true, hairStyle: 'cap', top: 0xe87a2a, accent: WHITE }, lines: [['Cimburie má tristo zubov. Počítal som ich, keď meškal betón.', 'The battlements have three hundred teeth. I counted them while the concrete was late.']] },
    ],
    errands: [
      { ...on(1.3, 1.9), r: 1.5, icon: 'hand', sk: 'Kopať s archeológmi', en: 'Dig with the archaeologists', strokes: 12, pose: 'press', earn: 20, title: ['RÍMSKA TEHLA', 'A ROMAN BRICK'], text: ['Stavba sa posúva o mesiac. Na pivo ťa pozvali len archeológovia.', 'The works are put back by a month. Only the archaeologists asked you for a beer.'] },
      { ...on(3.1, -1.4), r: 1.4, icon: 'wrench', sk: 'Miešať maltu', en: 'Mix mortar', strokes: 10, pose: 'spoon', earn: 18, title: ['TRI KU JEDNEJ', 'THREE TO ONE'], text: ['Tri dielce piesku, jeden cementu a dve prestávky.', 'Three parts of sand, one of cement and two breaks.'] },
      { x: FOUNTAIN.x - 3.2, z: FOUNTAIN.z + 3.6, r: 1.5, icon: 'photo', sk: 'Odfotiť si cimburie a vežu', en: 'Photograph the battlements and the tower', seconds: 5, pose: 'photo', hp: 10, title: ['AKO V ANGLICKU', 'JUST LIKE ENGLAND'], text: ['Len so slovenským termínom dokončenia.', 'Only with a Slovak completion date.'] },
    ] });
  const r = site.out.at(RUINS.x, RUINS.z, 0.54), by = (u: number, v: number) => { const p = r.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'tabor', middle: RUINS, reach: 80, hours: [8, 20], outdoor: true,
    people: [{ ...by(-2.6, 3.6), yaw: 1.2, seed: 10821, act: 'chat', look: { build: 'm', glasses: true, lower: 'shorts', top: 0x6a7a4a }, lines: [['Tu stál múr hrubý dva metre. Dnes ho preskočí aj moja svokra.', 'There was a wall two metres thick here. Today even my mother-in-law can jump it.']] }],
    errands: [
      { ...by(0, 3.5), r: 1.4, icon: 'water', sk: 'Hodiť mincu do rímskej studne', en: 'Throw a coin into the Roman well', price: 1, seconds: 4, pose: 'throw', hp: 15, title: ['ŽBLNK', 'PLOP'], text: ['O tisíc rokov z teba budú mať archeológovia radosť.', 'In a thousand years you will make an archaeologist happy.'] },
      { ...by(3.4, 1), r: 1.5, icon: 'bell', sk: 'Strážiť hranicu ríše', en: 'Guard the border of the empire', seconds: 7, hp: 10, earn: 6, title: ['BARBARI NEPRIŠLI', 'NO BARBARIANS CAME'], text: ['Prišiel len cyklista z Petržalky. To sa neráta.', 'Only a cyclist from Petržalka. That does not count.'] },
    ] });
}

/** Houseboats, the lake, the pitch and the platform. */
function outside(site: PlaceSite): void {
  const q = site.out.at(QUAY.x, QUAY.z, 2.4);
  beerTable(site, q, 0, 1.4);
  site.venues.push({ id: 'pristav', middle: QUAY, reach: 90, hours: [8, 23], outdoor: true,
    people: [
      { x: QUAY.x - 2, z: QUAY.z - 1, yaw: 1.4, seed: 10831, act: 'sip', look: { build: 'm', beard: true, hairStyle: 'cap', top: WHITE, accent: 0x22304a }, lines: [['Bývam na hausbóte. Sused sa mi pohojdal o pol metra a tvrdí, že to ja.', 'I live on a houseboat. My neighbour rocked half a metre closer and says it was me.'], ['Kapitán som len od brehu po lávku.', 'I am a captain only from the bank to the gangway.']] },
      { x: QUAY.x + 2.6, z: QUAY.z + 2.4, yaw: -1.9, seed: 10834, act: 'chat', look: { build: 'f', hairStyle: 'long', lower: 'shorts', top: 0x3b9ab8 }, lines: [['Adresa: Jarovecké rameno, tretia loď zľava. Poštárka má vesty dve.', 'Address: the Jarovce arm, third boat on the left. The postwoman has two life jackets.']] },
    ],
    errands: [{ x: QUAY.x - 1.8, z: QUAY.z + 2.2, r: 1.6, icon: 'boat', sk: 'Preväzovať hausbót', en: 'Moor a houseboat again', strokes: 10, pose: 'press', earn: 17, title: ['DRŽÍ', 'IT HOLDS'], text: ['Uzol je námornícky. Rozviazať ho bude vedieť len nožnicami.', 'It is a sailor’s knot. Only scissors will undo it.'] }] });
  site.venues.push({ id: 'plaz', middle: BEACH, reach: 100, hours: [6, 22], outdoor: true,
    people: [
      { x: BEACH.x - 2.2, z: BEACH.z + 1.4, yaw: -0.3, seed: 10841, act: 'relax', look: { build: 'f', girth: 1.2, lower: 'shorts', top: YELLOW }, lines: [['Chodím sem od roku 1985. Uterák mám ten istý.', 'I have come here since 1985. With the same towel.']] },
      { x: BEACH.x + 2.4, z: BEACH.z + 1.2, yaw: 0.2, seed: 10844, act: 'stand', look: { build: 'm', tank: true, lower: 'shorts', hairStyle: 'bald', girth: 1.25 }, lines: [['Voda je studená len prvých dvadsať minút. Potom si prestaneš cítiť nohy.', 'The water is only cold for the first twenty minutes. Then you stop feeling your legs.']] },
    ],
    errands: [{ x: BEACH.x, z: BEACH.z + 2.6, r: 2, icon: 'swim', sk: 'Zaplávať si v Rusovskom jazere', en: 'Swim in the lake of Rusovce', strokes: 9, pose: 'swim', at: { x: BEACH.x - 1, z: BEACH.z + 32, y: -0.1, yaw: 0 }, to: { x: BEACH.x - 8, z: BEACH.z + 62, y: -0.1 }, hp: 32, title: ['OSVIEŽENÝ', 'REFRESHED'], text: ['Na druhom brehu bol bufet. Peniaze boli na prvom.', 'On the far bank there was a snack bar. Your money was on this one.'] }] });
  const p = site.out.at(PITCH.x, PITCH.z, 3.02);
  for (const e of [-1, 1]) p.box(0.1, 1.9, 0.1, e * 1.2, 0, 0, 0x4f565c);
  lettering(site.signs, p, ['MFK RUSOVCE', 'OD ROKU 1995'], 2.5, 0.85, 0, 1.05, 0.07, '#2f7a3f', '#ffe14a', 0, false, 384);
  site.addWall(...ends(p, 1.25), 0.15, 2);
  site.venues.push({ id: 'futbal', middle: PITCH, reach: 90, hours: [9, 21], outdoor: true,
    people: [{ x: PITCH.x - 2.6, z: PITCH.z - 1.2, yaw: 3, seed: 10851, act: 'cheer', look: { build: 'm', girth: 1.25, hairStyle: 'cap', top: GREEN, accent: YELLOW }, lines: [['Zelená! Žltá! Viac karát dnes nechceme.', 'Green! Yellow! That is all the cards we want today.']] }],
    errands: [{ x: 16356, z: 45458, r: 2.2, icon: 'ball', sk: 'Trénovať priame kopy', en: 'Practise free kicks', strokes: 9, pose: 'press', earn: 13, title: ['CEZ MÚR', 'OVER THE WALL'], text: ['Cez rímsky. Loptu teraz skúmajú archeológovia.', 'Over the Roman one. The archaeologists are now studying the ball.'] }] });
  site.venues.push({ id: 'nastupiste', middle: PLATFORM, reach: 80, hours: [4, 24], outdoor: true,
    people: [{ x: PLATFORM.x + 11, z: PLATFORM.z + 11.6, yaw: 2.4, seed: 10854, act: 'stand', look: { build: 'm', girth: 1.1, hairStyle: 'cap', top: 0x1f4a8a, accent: RED }, lines: [['Ďalšia stanica je už v Maďarsku. Usmievaj sa.', 'The next station is in Hungary. Smile.']] }],
    errands: [] });
}

export const RUSOVCE: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  signed: new Set(['Mufuza Pub']),
  build(site) {
    museum(site);
    ensemble(site);
    pub(site);
    station(site);
    oldTimes(site);
    outside(site);
  },
};
