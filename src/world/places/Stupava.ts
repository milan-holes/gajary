import type { Place } from '../Kit';
import { lettering } from '../Lettering';
import { sides } from '../landmarks/Landmark';
import { beerTable, grandstand, nave } from './Fittings';
import { ends } from './Fronts';
import { station } from './Fuel';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import type { Person, VenuePlan } from './Venue';

/**
 * Rooms and grounds of Stupava. Outlines and heights are measured. Published (see the wiki): the jug makers of Stupava and Ferdiš Kostka with his lying kiln, the
 * Cabbage Days with sauerkraut trodden in the barrel, handball, the château park. The real museum is closed; here it is open. How the rooms are arranged is a guess;
 * everybody one meets is invented.
 */
const ROOMS = {
  church: { sk: 'Kostol sv. Štefana', en: "St Stephen's church", b: 147538870, door: [8061.1, 21540.9], w: 1.9, thick: 7.2, oak: true, x0: -6, x1: 6, deep: 31, top: 8.6, floor: 0xc6b79c, wall: 0xf6efdf },
  kostka: { sk: 'Múzeum Ferdiša Kostku', en: 'Ferdiš Kostka museum', b: 147543319, door: [7749.6, 20998.8], w: 1.3, oak: true, x0: -3.3, x1: 3.3, deep: 11.2, top: 2.7, floor: 0xa8714a, wall: 0xf4f1e6, ceiling: 0xe6dcc4 },
  billa: { sk: 'Billa Stupava', en: 'Billa Stupava', b: 298759191, door: [7927.9, 21821], w: 2.6, x0: -9.4, x1: 9.2, deep: 30, top: 3.9, floor: 0xdcdcd6, wall: 0xf1f0ea, frame: 0xc4161c },
  culture: { sk: 'Kultúrne centrum Stupava', en: 'Stupava culture centre', b: 8000003269, door: [7603, 21628.6], x0: -6.9, x1: 6.9, deep: 13, top: 3.6, floor: 0xa9805a, wall: 0xf3ecdc, frame: 0x6b3f2a },
  hall: { sk: 'Športová hala Stupava', en: 'Stupava sports hall', b: 408855303, door: [8093, 22196.1], w: 2.4, x0: -17.6, x1: 9, deep: 44, top: 5.9, floor: 0xc68f52, wall: 0xe9ecec, frame: 0x1f4f8f },
  pub: { sk: 'Stupavská krčma', en: 'Stupavská krčma pub', b: 147540341, door: [7790.1, 20986.2], x0: -9, x1: 9, deep: 12, top: 3.1, floor: 0x8f6a48, wall: 0xf2e6c8, frame: 0x5a3a26 },
} satisfies Record<string, RoomPlan>;

/** The filling station at the southern edge: shop, roof and sign seen in the aerial photo, the firm after Overture Maps. */
const AS24: RoomPlan = { sk: 'Čerpacia stanica AS 24', en: 'AS 24 petrol station', b: 73674456, door: [7843, 23423.7], x0: -5.8, x1: 5.8, deep: 8.8, top: 3 };

const CREAM = 0xf7f1de, BLUE = 0x2b4f9a, YELLOW = 0xe8b93a, GREEN = 0x3f8a4c, BROWN = 0x8a4a2c;

/** Faience jug as they were made here: white glaze with blue, yellow and green brush strokes. */
function jug(g: Place, x: number, y: number, z: number, k = 1, i = 0): void {
  const c = [BLUE, GREEN, BROWN][i % 3];
  g.cyl(0.07 * k, 0.1 * k, 0.1 * k, x, y, z, CREAM, 9).cyl(0.1 * k, 0.075 * k, 0.1 * k, x, y + 0.1 * k, z, CREAM, 9).cyl(0.075 * k, 0.055 * k, 0.08 * k, x, y + 0.2 * k, z, CREAM, 9).cyl(0.06 * k, 0.06 * k, 0.03 * k, x, y + 0.28 * k, z, c, 9);
  g.cyl(0.105 * k, 0.105 * k, 0.018 * k, x, y + 0.1 * k, z, c, 9).ball(0.035 * k, x, y + 0.15 * k, z + 0.085 * k, YELLOW, 1, 6).bar([x + 0.06 * k, y + 0.26 * k, z], [x + 0.14 * k, y + 0.14 * k, z], 0.014 * k, CREAM, 4);
}

function kostka(site: PlaceSite): void {
  const d = openRoom(site, 'kostka', ROOMS.kostka);
  if (!d) return;
  const { g } = d;
  d.board('MÚZEUM FERDIŠA KOSTKU', 3, 0.42, 0, 3.05, '#2b4f9a', '#f7f1de');
  // Shelves with jugs and plates on both walls
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) {
    g.box(0.3, 0.05, 4.4, s * 3.12, 0.75 + r * 0.55, -3.4, 0x8a5c36);
    for (let i = 0; i < 8; i++) jug(g, s * 3.1, 0.8 + r * 0.55, -1.5 - i * 0.54, 1 + ((i + r) % 3) * 0.2, i + r);
  }
  for (const s of [-1, 1]) d.fit.solid(s * 3.12, -3.4, 0.35, 4.4, 2);
  // Potter's wheel, lump of clay, and the lying kiln at the back
  g.cyl(0.55, 0.55, 0.08, 1.6, 0.12, -7, 0x6b4a30, 16).cyl(0.06, 0.06, 0.6, 1.6, 0.15, -7, 0x3a3f44, 7).cyl(0.26, 0.26, 0.05, 1.6, 0.74, -7, 0x8a5c36, 14).cyl(0.11, 0.08, 0.2, 1.6, 0.79, -7, 0xb5623c, 10).box(0.9, 0.06, 0.3, 1.6, 0.45, -7.8, 0x8a5c36).box(0.07, 0.45, 0.25, 1.25, 0, -7.8, 0x6b4a30).box(0.07, 0.45, 0.25, 1.95, 0, -7.8, 0x6b4a30);
  d.fit.solid(1.6, -7, 0.8, 0.8, 0.9);
  g.ball(0.24, 2.8, 0.15, -6.3, 0xb5623c, 0.8, 8).ball(0.18, 2.95, 0.13, -6.8, 0xa8553a, 0.8, 8);
  g.box(3, 0.7, 2, -1.7, 0, -10, 0x9a5038).bar([-3.2, 0.7, -10], [-0.2, 0.7, -10], 0.95, 0xa8573e, 16).box(0.06, 0.6, 0.6, -0.16, 0.25, -10, 0x1b1410).box(0.04, 0.3, 0.4, -0.12, 0.28, -10, 0xff8a2a).box(0.5, 1.2, 0.5, -2.9, 1.3, -10, 0x9a5038);
  d.fit.solid(-1.7, -10, 3.1, 2, 1.8);
  d.table(-1.9, -6.2, 0x8a5c36);
  jug(g, -2.1, 0.78, -6.2, 1.4, 0);
  for (const [i, c] of [BLUE, YELLOW, GREEN, BROWN].entries()) g.cyl(0.05, 0.04, 0.05, -1.75 + i * 0.13, 0.78, -6, c, 7);
  d.sign('DŽBÁNKARSTVO V STUPAVE', 2.6, 0.34, 1.6, 2.1, -11.12, '#f7f1de', '#2b4f9a').lights([0], [-3, -8], 2.6);
  d.person(1.6, -8, 0, 5001, { act: 'sit', look: { build: 'm', beard: true, top: 0xe6dcc4, accent: BLUE, hairStyle: 'cap' }, lines: [['Hlina je ako žena. Keď sa ponáhľaš, rozsype sa ti celý deň.', 'Clay is like the weather. Hurry, and the whole day falls apart.'], ['Skutočné múzeum je zavreté, čaká na opravu. Tak sme si ho otvorili aspoň tu.', 'The real museum is closed and waiting for repairs. So we opened it at least here.']] });
  d.errand(0.5, -6.4, { r: 1.3, icon: 'pot', sk: 'Vytočiť džbán na hrnčiarskom kruhu', en: "Throw a jug on the potter's wheel", strokes: 8, pose: 'kneel', at: { x: 0.7, z: -7, yaw: Math.PI / 2 }, earn: 16, title: ['DŽBÁN DRŽÍ!', 'THE JUG STANDS!'], text: ['Trochu nakrivo. Volá sa to rukopis', 'A little crooked. That is called a personal touch'] });
  d.errand(-1.9, -5, { r: 1.2, icon: 'pot', sk: 'Maľovať džbánok na modro', en: 'Paint a jug blue', strokes: 6, pose: 'write', at: { x: -1.9, z: -5.3, yaw: Math.PI }, earn: 12, title: ['KVIETOK AKO ŽIVÝ', 'A FLOWER LIKE A REAL ONE'], text: ['Alebo kapusta. Modrá kapusta', 'Or a cabbage. A blue cabbage'] });
  d.errand(0.8, -9.6, { r: 1.2, icon: 'candle', sk: 'Priložiť do ležatej pece', en: 'Stoke the lying kiln', strokes: 5, pose: 'throw', at: { x: 0.8, z: -10, yaw: -Math.PI / 2 }, earn: 10, title: ['TISÍC STUPŇOV', 'A THOUSAND DEGREES'], text: ['Obočie ti dorastie', 'Your eyebrows will grow back'] });
  d.venue.hours = [8, 18];
}

function billa(site: PlaceSite): void {
  const d = openRoom(site, 'billa', ROOMS.billa), RED = 0xc4161c;
  if (!d) return;
  const { fit } = d;
  d.board('BILLA', 5, 1.5, 0, 5.4, '#ffd200', '#c4161c').canopy(8, 2.2, 3.4, RED);
  for (let x = -6.6; x < 6; x += 2.9) for (const [z0, z1] of [[-15.6, -7.6], [-26, -17.4]]) fit.gondola(x, z0, z1, Math.round(x * 5 + z0) + 190);
  fit.fridge(-8.2, 0.6, -29.9, 4);
  fit.bread(2, 8, -29.9);
  fit.produce(6, -26.6, 5);
  for (const [i, x] of [-6.4, -3.4].entries()) fit.till(x, -4.2, i + 1);
  d.lights([-6, 0, 6], [-3, -10, -17, -24], 3.8).window(5.4, 0, 5, 2, 0.7, Math.PI).window(-5.6, 0, 5, 2, 0.7, Math.PI);
  d.shop([-6.4, -2.5], [-5.6, -4.4], -Math.PI / 2, [[5.4, -28.8, 'roll'], [5, -25.4, 'apples'], [-3, -28.8, 'milk'], [0, -28.8, 'kofola'], [-5.2, -11, 'wafer'], [3.6, -20, 'beans']], { top: RED, accent: 0xffd200 });
  d.person(1, -16.4, 0, 5101, { act: 'chat', lines: [['Kapustu v obchode? V Stupave? To ma nikto nesmie vidieť!', 'Cabbage from a shop? In Stupava? Nobody must see me!']] });
  d.person(-8, -12, Math.PI, 5104, { act: 'stand', look: { build: 'f', hairStyle: 'scarf' }, lines: [['Ja sa len pozerám. Už hodinu. Je tu chládok.', 'I am only looking. For an hour now. It is nice and cool here.']] });
  d.venue.hours = [7, 21];
}

function culture(site: PlaceSite): void {
  const d = openRoom(site, 'culture', ROOMS.culture);
  if (!d) return;
  const { g } = d, WINE = 0x7a2f3a;
  // Orange fields between the floors, as seen from the street
  const wall = site.map.buildings.find((b) => b.id === ROOMS.culture.b);
  if (wall) for (const w of sides(site.out, wall.pts)) if (w.length > 4) w.g.box(w.length - 0.1, 0.75, 0.05, 0, 4.1, 0.03, 0xe08a4a);
  d.board('KULTÚRNE CENTRUM · KULTURKA', 7.4, 0.7, 0, 4.3, '#7a2f3a', '#fff6e0');
  // Café on the right by the window, stage of the folk group at the back
  d.desk(3.2, 6.4, -3.4, WINE, 0x8a5c36).table(-5, -2.4).table(-2.4, -4.6).table(-5.2, -5.4);
  d.cabinet(2.6, 1.8, 0.4, 5.2, -6.1, 0x6b3f2a, 0xcfe6f2);
  g.box(13.6, 0.4, 3.6, 0, 0, -11.1, 0x8a5c36).box(13.6, 2.6, 0.08, 0, 0.5, -12.9, WINE);
  d.fit.solid(0, -11.1, 13.6, 3.6, 0.5);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.cyl(0.16, 0.16, 2.9, s * (6.5 - i * 0.28), 0.4, -9.6, i % 2 ? WINE : 0x5e2530, 8);
  d.sign('DNI ZELÁ', 3.4, 0.7, 0, 2.2, -12.8, '#4f8f3a', '#fff6e0').lights([-4, 4], [-2.5, -7, -11], 3.5).window(-4.4, 0, 3.6, 1.7, 0.8, Math.PI).window(4.4, 0, 3.6, 1.7, 0.8, Math.PI).green(-6.3, -8.4).green(6.4, -8.4);
  d.bar([4.8, -4.5], 0, [[3.5, -2.5, 'coffee'], [4.4, -2.5, 'icecream'], [5.3, -2.5, 'kofola'], [6.1, -2.5, 'wine']], ['Káva, koláč, kultúra. V tomto poradí.', 'Coffee, cake, culture. In this order.'], { build: 'f', top: WINE, accent: 0xfff6e0 });
  for (const [i, x] of [-3.6, -1.8, 0, 1.8, 3.6].entries()) d.person(x, -10.6, 0, 5201 + i * 3, { act: i === 2 ? 'strum' : i % 2 ? 'sing' : 'dance', y: d.F + 0.4, look: { build: i % 2 ? 'f' : 'm', top: 0xf4f1e6, accent: i % 2 ? 0xc8352c : BLUE, lower: i % 2 ? 'skirt' : 'trousers', hairStyle: i % 2 ? 'bun' : 'cap' }, lines: i === 1 ? [['Ešte raz od začiatku! A Jano, ty radšej len otváraj ústa!', 'Once more from the top! And Jano, you had better just open your mouth!']] : [] });
  d.person(-4.7, -3.1, 0, 5220, { act: 'sit', look: { glasses: true }, lines: [['Píšem báseň o kapuste. Rýmuje sa s ňou len hanba pusta.', 'I am writing a poem about cabbage. Almost nothing rhymes with it.']] });
  d.errand(0, -8.4, { r: 1.8, icon: 'dance', sk: 'Zatancovať si s folklórnym súborom', en: 'Dance with the folk group', strokes: 7, earn: 12, title: ['BRAVÓ!', 'BRAVO!'], text: ['Súbor ti ponúka miesto. V sklade krojov', 'The group offers you a place. In the costume store'] });
  d.venue.hours = [9, 22];
}

/** Handball is the indoor game of Stupava. The markings have the size of the rules, as far as the hall allows. */
function hall(site: PlaceSite): void {
  const d = openRoom(site, 'hall', ROOMS.hall);
  if (!d) return;
  const { g } = d, cx = -4.3, cz = -23.4, W = 20, L = 38;
  d.board('ŠPORTOVÁ HALA STUPAVA', 7, 0.8, 0, 4.1, '#1f4f8f', '#ffffff');
  d.frameLine(cx, cz, W, L, 0xf4f5f5, 0.07).frameLine(cx, cz, W, 0.07, 0xf4f5f5, 0.035);
  for (const s of [-1, 1] as const) {
    const z = cz + (s * L) / 2, [a, b] = s > 0 ? [Math.PI, Math.PI * 2] : [0, Math.PI];
    d.circle(cx, z, 6, 0xf4f5f5, 0.07, 0.012, a, b).circle(cx, z, 9, 0xf2c229, 0.05, 0.012, a + 0.2, b - 0.2);
    for (const e of [-1.5, 1.5]) g.box(0.08, 2, 0.08, cx + e, 0, z, 0xf4f5f5).box(0.09, 0.3, 0.09, cx + e, 0.5, z, 0xd8232a).box(0.09, 0.3, 0.09, cx + e, 1.3, z, 0xd8232a);
    g.box(3.08, 0.08, 0.08, cx, 2, z, 0xf4f5f5);
    for (let k = 0; k < 13; k++) g.bar([cx - 1.5 + k * 0.25, 0, z + s * 0.7], [cx - 1.5 + k * 0.25, 2, z + s * 0.1], 0.006, 0xf4f5f5, 3);
    d.fit.solid(cx, z + s * 0.4, 3.1, 0.6, 2);
  }
  // Two rows of seats along the right wall
  for (let r = 0; r < 2; r++) for (let i = 0; i < 22; i++) g.box(0.42, 0.06, 0.46, 7.4 + r * 0.9, 0.42 + r * 0.4, -12 - i * 0.9, i % 2 ? 0x1f4f8f : 0xf2c229).box(0.06, 0.34, 0.46, 7.62 + r * 0.9, 0.46 + r * 0.4, -12 - i * 0.9, i % 2 ? 0x1f4f8f : 0xf2c229);
  g.box(0.9, 0.4, 20.4, 8.4, 0, -21.5, 0x8d9296);
  d.fit.solid(8, -21.5, 1.6, 20.4, 1);
  d.lights([-13, -4.3, 4.4], [-8, -18, -28, -38], 5.7).window(-4, -44, 22, 1.1, 4).sign('DOMÁCI 27 : 26 HOSTIA', 3.6, 0.7, cx, 4.3, -43.9, '#16191c', '#ffd23a');
  const spots: [number, number][] = [[-9, -12], [-5, -14.2], [0.4, -12.6], [-8, -34], [-3, -31.8], [1, -33.6]];
  spots.forEach(([x, z], i) => d.person(x, z, i < 3 ? 0 : Math.PI, 5301 + i * 3, { act: 'stand', look: { lower: 'shorts', top: i < 3 ? 0xd8232a : 0x1f4f8f, accent: 0xffffff, build: 'm' }, pose: (b, t) => { b.walk(t, 0, 0.016); if ((t + i * 1.3) % 5 < 1) b.handUp(t * 3); }, lines: i === 1 ? [['Hádzaná! Ako futbal, len keď spadneš, tak ťa naozaj sotili.', 'Handball! Like football, except that when you fall, somebody really pushed you.']] : [] }));
  d.person(cx, -42, 0, 5330, { act: 'stand', look: { build: 'm', girth: 1.25, top: 0xf2c229, lower: 'trousers' }, lines: [['Ja chytám všetko. Aj chrípku.', 'I catch everything. Even the flu.']] });
  d.person(7.5, -15.6, -Math.PI / 2, 5333, { act: 'sit', lines: [['V Stupave sa pod loptou rodíme. A pod sudom s kapustou.', 'In Stupava we are born under a ball. And under a barrel of cabbage.']] });
  d.errand(cx, -35.6, { r: 2, icon: 'ball', sk: 'Strieľať sedmičky', en: 'Take seven-metre throws', strokes: 6, pose: 'throw', at: { x: cx, z: -35.4, yaw: Math.PI }, earn: 12, title: ['GÓÓÓL!', 'GOAL!'], text: ['Brankár tvrdí, že mu svietilo slnko. V hale', 'The goalkeeper says the sun was in his eyes. Indoors'] });
  d.errand(6, -19, { r: 1.6, icon: 'party', sk: 'Fandiť hádzanárom', en: 'Cheer for the handball players', seconds: 7, pose: 'sit', at: { x: 7.3, z: -19.2, yaw: -Math.PI / 2 }, hp: 15, title: ['STUPAVA! STUPAVA!', 'STUPAVA! STUPAVA!'] });
  d.venue.hours = [8, 21];
}

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'pub', ROOMS.pub);
  if (!d) return;
  const { g } = d;
  d.board('STUPAVSKÁ KRČMA', 5.4, 0.8, 0, 3.7, '#4a2c1c', '#f2d68a');
  d.desk(3, 8.2, -8.6, 0x6b3f2a, 0x8a5c36);
  for (const [x, z] of [[-6.6, -2.8], [-3.2, -2.8], [-6.6, -6.2], [-3.2, -6.2], [5.4, -2.8]]) d.table(x, z, 0x8a5c36, 0xf2e6c8);
  d.cabinet(3.6, 1.9, 0.4, 5.8, -11.6, 0x5a3a26, 0xcfe6f2).green(-8.3, -11.2);
  // Tiled stove and a row of sauerkraut barrels
  g.box(1.2, 1.9, 1, -2, 0, -11.3, 0x3f7a5a).box(1.3, 0.12, 1.1, -2, 1.9, -11.3, 0x2f5f46).box(0.5, 0.36, 0.05, -2, 0.4, -10.78, 0x1b1410).box(0.36, 0.16, 0.04, -2, 0.44, -10.74, 0xff8a2a);
  d.fit.solid(-2, -11.3, 1.2, 1, 2);
  for (let i = 0; i < 3; i++) { g.cyl(0.36, 0.3, 0.45, -5 - i * 0.9, 0, -11.3, 0x9a6a3c, 12).cyl(0.3, 0.36, 0.45, -5 - i * 0.9, 0.45, -11.3, 0x9a6a3c, 12).cyl(0.37, 0.37, 0.06, -5 - i * 0.9, 0.42, -11.3, 0x3a3f44, 12); d.fit.solid(-5 - i * 0.9, -11.3, 0.7, 0.7, 0.9); }
  d.sign('KAPUSTNICA · ŽUFANKA · PIVO', 3.6, 0.44, -5.4, 2.3, -11.9, '#4a2c1c', '#f2d68a').lights([-5, 4], [-3, -8], 3).window(-5, 0, 4, 1.4, 0.9, Math.PI).window(5, 0, 4, 1.4, 0.9, Math.PI);
  d.bar([5.6, -9.8], 0, [[3.5, -7.6, 'beer'], [4.5, -7.6, 'soup'], [5.5, -7.6, 'sausage'], [6.5, -7.6, 'spirit'], [7.5, -7.6, 'kofola']], ['Kapustnica je od rána. Od minulého rána.', 'The sauerkraut soup has been on since morning. Since yesterday morning.'], { build: 'm', girth: 1.25, top: 0xf4f5f5, accent: 0x6b3f2a });
  d.person(-6.3, -3.5, 0, 5401, { act: 'sit', look: { build: 'm', hairStyle: 'cap' }, lines: [['V Malackách majú vlak, v Marianke zázraky. My máme kapustu a nám je najlepšie.', 'Malacky has the train, Marianka has miracles. We have cabbage, and we are best off.']] });
  d.person(-2.9, -6.9, 0, 5404, { act: 'sit', look: { build: 'm', beard: true }, lines: [['Ráno autobus do Bratislavy, večer autobus z Bratislavy. Medzitým žijem.', 'The bus to Bratislava in the morning, the bus back at night. In between I live.']] });
  d.errand(-5, -4.5, { r: 1.5, icon: 'pot', sk: 'Tanier kapustnice s klobásou', en: 'A plate of sauerkraut soup with sausage', price: 5, seconds: 6, pose: 'spoon', at: { x: -6.3, z: -5.48, yaw: Math.PI }, hp: 60, title: ['TO JE ONO!', 'THAT IS IT!'], text: ['V autobuse si dnes sadni radšej sám', 'Better sit alone on the bus today'] });
  d.venue.hours = [10, 24];
}

/** Borník amphitheatre: covered stage, paved ground before it and rows of benches, as in the aerial photo. The festival of the Cabbage Days in the game is held here. */
function amphitheatre(site: PlaceSite): void {
  const yaw = -0.321, { out, addWall, signs } = site, g = out.at(8689.3, 21436, yaw), spot = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  const wall = (x0: number, z0: number, x1: number, z1: number, t: number, h: number) => { const a = spot(x0, z0), b = spot(x1, z1); addWall(a.x, a.z, b.x, b.z, t, h); };
  g.box(16, 0.06, 11, -1, 0, 5.6, 0xb9b6ac);
  for (let r = 0; r < 7; r++) for (const s of [-1, 1]) {
    const z = 14.5 + r * 1.7;
    g.box(6.6, 0.07, 0.34, s * 4.4, 0.42, z, 0x8a5c36);
    for (const e of [-2.8, 0, 2.8]) g.box(0.12, 0.42, 0.28, s * 4.4 + e, 0, z, 0xa9a59a);
    wall(s * 4.4 - 3.2, z, s * 4.4 + 3.2, z, 0.34, 0.45);
  }
  // Stage: a raised floor between three walls under a flat roof
  g.box(11.4, 0.8, 11.6, 0, 0, -6, 0xa9a59a).box(11.4, 0.05, 11.6, 0, 0.8, -6, 0x8a5c36).box(12.2, 0.35, 12.8, 0, 5.3, -5.8, 0x8d8a80).box(11.4, 4.5, 0.25, 0, 0.8, -11.6, 0xe6ddc4);
  for (const s of [-1, 1]) g.box(0.25, 4.5, 9, s * 5.6, 0.8, -7.2, 0xe6ddc4).box(0.3, 4.5, 0.3, s * 5.5, 0.8, -0.4, 0x6a4326);
  for (const s of [-1, 1]) g.box(0.9, 1.1, 0.7, s * 4.4, 0.85, -1.2, 0x1d2024);
  wall(-5.7, -6, 5.7, -6, 11.6, 5.3);
  lettering(signs, g, ['DNI ZELÁ'], 6, 0.9, 0, 4.75, 0.7, '#4f8f3a', '#fff6e0', 0, false, 384);
  // Barrel for treading, a hill of cabbage heads, and two stalls
  const CAB = [0xa9c97a, 0xbfd88e, 0x93b866];
  g.cyl(0.95, 0.8, 0.5, -6, 0.06, 5, 0x9a6a3c, 16).cyl(0.97, 0.97, 0.07, -6, 0.3, 5, 0x3a3f44, 16).cyl(0.86, 0.86, 0.03, -6, 0.5, 5, 0xdfe6b0, 16);
  wall(-6.7, 5, -5.3, 5, 1.4, 0.55);
  for (let i = 0; i < 26; i++) { const l = i < 16 ? 0 : i < 24 ? 1 : 2, n = [16, 8, 2][l], k = i - [0, 16, 24][l], a = (k / n) * Math.PI * 2; g.ball(0.2, -2.6 + Math.cos(a) * (0.9 - l * 0.4), 0.22 + l * 0.3, 4.6 + Math.sin(a) * (0.9 - l * 0.4), CAB[i % 3], 0.9, 7); }
  wall(-3.5, 4.6, -1.7, 4.6, 1.8, 0.8);
  for (const [x, text, cloth] of [[3, 'KAPUSTNICA', 0x4f8f3a], [6.4, 'LANGOŠE', 0xc8352c]] as const) {
    g.box(2.6, 0.95, 0.7, x, 0.06, 4.6, 0x8a5c36).box(3, 0.1, 2.4, x, 2.4, 4, cloth);
    for (const s of [-1, 1]) for (const z of [2.95, 5.05]) g.box(0.09, 2.4, 0.09, x + s * 1.35, 0, z, 0x5d3b24);
    lettering(signs, g, [text], 2.4, 0.42, x, 2.15, 5.12, '#fff6e0', '#4a2c1c', 0, false, 224);
    wall(x - 1.3, 4.6, x + 1.3, 4.6, 0.7, 1);
  }
  g.cyl(0.34, 0.3, 0.42, 2.5, 1, 4.5, 0x3a3f44, 12).cyl(0.31, 0.31, 0.02, 2.5, 1.4, 4.5, 0xc98a3c, 12);
  for (let i = 0; i < 4; i++) g.cyl(0.2, 0.2, 0.04, 5.6 + i * 0.5, 1.02, 4.6, 0xe0aa5a, 10);
  const people: Person[] = [
    { ...spot(-4.3, 5.6), yaw, seed: 5501, act: 'chat', look: { build: 'f', hairStyle: 'scarf', lower: 'skirt', top: 0x4f8f3a }, lines: [['Nohy umyté? Poriadne? Tak poď šlapať zelé!', 'Feet washed? Properly? Then come and tread the cabbage!'], ['Rasca, soľ a dobrá nálada. Viac do suda nepatrí.', 'Caraway, salt and a good mood. Nothing else belongs in the barrel.']] },
    { ...spot(3, 3.6), yaw, seed: 5504, act: 'chat', look: { build: 'f', girth: 1.2, hairStyle: 'scarf', top: 0xf4f1e6 }, lines: [['Kapustnica so šľahačkou nebude. Odkiaľ ste, z Bratislavy?', 'No, not with whipped cream. Where are you from, Bratislava?']] },
    { ...spot(6.4, 3.6), yaw, seed: 5507, act: 'chat', look: { build: 'm', hairStyle: 'cap' }, lines: [['Cesnak áno? Cesnak áno.', 'Garlic, yes? Garlic, yes.']] },
    ...[-2.6, 0, 2.6].map((u, i) => ({ ...spot(u, -2.4), yaw, seed: 5510 + i * 3, act: (['strum', 'sing', 'play'] as const)[i], y: 0.85, look: { build: i === 1 ? 'f' as const : 'm' as const, top: 0xf4f1e6, accent: [BLUE, 0xc8352c, GREEN][i], lower: i === 1 ? 'skirt' as const : 'trousers' as const } })),
  ];
  for (let i = 0; i < 9; i++) people.push({ ...spot((i % 2 ? 1 : -1) * (2.2 + ((i * 1.9) % 5)), 14.5 + (i % 4) * 1.7), yaw: yaw + Math.PI, seed: 5520 + i * 3, act: i % 3 ? 'sit' : 'clap', y: 0, lines: i === 1 ? [['Do októbra je ďaleko, ale kapusta nepočká.', 'October is a long way off, but cabbage does not wait.']] : i === 4 ? [['V šesťdesiatom ôsmom tu bolo ľudí, že aj strom mal lístok.', 'In sixty-eight it was so full here that even the tree had a ticket.']] : [] });
  // Somebody who claps stands between the rows
  people.filter((p) => p.act === 'clap').forEach((p, i) => Object.assign(p, spot(-0.6 + i * 0.6, 15 + i * 2)));
  site.venues.push({ id: 'amphitheatre', middle: spot(0, 9), reach: 80, hours: [9, 22], outdoor: true, people, errands: [
    { ...spot(-6, 6.6), r: 1.7, icon: 'pot', sk: 'Šlapať zelé v sude', en: 'Tread the cabbage in the barrel', strokes: 10, pose: 'climb', at: { ...spot(-6, 5), y: 0.5, yaw }, earn: 18, title: ['ZELÉ UŠLAPANÉ!', 'THE CABBAGE IS TRODDEN!'], text: ['O šesť týždňov bude hotové. Ponožky už nikdy', 'It will be ready in six weeks. Your socks never will'] },
    { ...spot(-2.6, 6.2), r: 1.4, icon: 'trophy', sk: 'Uhádnuť váhu najväčšej hlávky', en: 'Guess the weight of the biggest head', price: 1, seconds: 4, earn: 6, title: ['DEVÄŤ KÍL!', 'NINE KILOS!'], text: ['Tesne. Vyhrávaš hlávku a susedovu závisť', 'Close. You win a cabbage and your neighbour’s envy'] },
    { ...spot(3, 5.9), r: 1.3, icon: 'pot', sk: 'Kapustnica z kotla', en: 'Sauerkraut soup from the cauldron', price: 4, seconds: 5, pose: 'spoon', hp: 55, title: ['HREJE AŽ V PALCOCH', 'WARMS YOU TO THE TOES'] },
    { ...spot(6.4, 5.9), r: 1.3, icon: 'basket', sk: 'Langoš s cesnakom', en: 'Langoš with garlic', price: 4, seconds: 4, hp: 45, title: ['CESNAKOVÝ DYCH', 'GARLIC BREATH'], text: ['Policajti si dnes radšej držia odstup', 'Even the police prefer to keep their distance today'] },
  ] });
}

function stadium(site: PlaceSite): void {
  const yaw = 1.661, people: Person[] = [], errands: VenuePlan['errands'] = [];
  const stands = [[8637.8, 21027.4, 20.6, 5.6], [8632.1, 20958.1, 14.4, 5.7]] as const;
  stands.forEach(([x, z, half, h], n) => {
    const g = grandstand(site, x, z, yaw, { half, deep: 6, rows: 4, h, seat: 0xf2c229, other: 0x2b5aa0, wall: 0xe4e6e2, edge: 0xf4f5f5, roof: 0xa9b0b4 }), spot = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
    for (let i = 0; i < 7; i++) { const row = (i * 3) % 4, u = -half + 2 + i * ((half * 2 - 4) / 6.4) + (i === 3 ? 1.8 : 0); people.push({ ...spot(u, -(row + 0.5) * 1.2 - 0.1), yaw, seed: 5600 + n * 40 + i * 3, act: 'sit', y: 0.4 * (row + 1), lines: i === 2 ? n ? [['Tráva umelá, nadávky pravé.', 'The grass is artificial, the swearing is real.']] : [['Kedysi sme tu mali derby s Malackami. Dodnes ma bolí hrdlo.', 'We used to play the derby against Malacky here. My throat still hurts.']] : [] }); }
    errands.push({ ...spot(5, -0.3), r: 2.2, icon: 'ball', sk: 'Sadnúť si na tribúnu a fandiť', en: 'Take a seat and cheer', seconds: 8, pose: 'sit', at: { ...spot(5, -0.8), y: 0.4, yaw }, hp: 15, title: ['STUPAVA, DO TOHO!', 'COME ON, STUPAVA!'] });
  });
  site.venues.push({ id: 'stadium', middle: { x: 8640, z: 20992 }, reach: 95, hours: [9, 21], outdoor: true, people, errands });
}

/** Three statues on pillars and a stone grotto before the church of St Sebastian: seen in Street View, their places read off one picture. */
function mast(site: PlaceSite): void {
  const yaw = -Math.PI / 2, WHITE = 0xe9e4d6, STONE = 0x8d8779;
  for (const [x, z] of [[7870, 22360.5], [7872, 22366], [7873.5, 22371]] as const) {
    const g = site.out.at(x, z, yaw);
    g.box(1, 0.35, 1, 0, 0, 0, STONE).box(0.7, 1.1, 0.7, 0, 0.35, 0, WHITE).box(0.9, 0.14, 0.9, 0, 1.45, 0, WHITE).cyl(0.3, 0.17, 1.2, 0, 1.59, 0, WHITE, 9).ball(0.16, 0, 2.95, 0, WHITE, 1.1, 8);
    site.addWall(...ends(g, 0.5), 1, 2);
  }
  const g = site.out.at(7876, 22377.5, yaw);
  for (const [x, y, z, r] of [[-1.5, 0.6, -0.3, 1], [1.5, 0.6, -0.3, 1], [-1, 1.9, -0.5, 0.95], [1, 1.9, -0.5, 0.95], [0, 2.6, -0.6, 1], [0, 1, -1.4, 1.5]] as const) g.ball(r, x, y, z, STONE, 0.95, 6);
  g.box(1.2, 2, 0.1, 0, 0, 0.15, 0x2b2822).cyl(0.2, 0.1, 0.95, 0, 0.75, 0.25, 0xf4f5f5, 8).ball(0.1, 0, 1.78, 0.25, 0xe3bd9a, 1.1, 7).box(0.9, 0.7, 0.3, 0, 0, 0.25, STONE);
  site.addWall(...ends(g, 2), 2, 3);
}

/** Château park with its pond: bench and ducks by the water. */
function park(site: PlaceSite): void {
  const { out, addWall, signs } = site;
  for (const [x, z, yaw] of [[8085, 21366, 1.5], [8086, 21354, 1.7]] as const) {
    const q = out.at(x, z, yaw);
    q.box(1.8, 0.06, 0.42, 0, 0.44, 0, 0x8a5c36).box(1.8, 0.4, 0.05, 0, 0.55, -0.22, 0x8a5c36);
    for (const s of [-1, 1]) q.box(0.08, 0.46, 0.4, s * 0.75, 0, 0, 0x3d4348);
    addWall(...ends(q, 0.9), 0.4, 0.5);
  }
  for (const [i, [x, z]] of ([[8099, 21362], [8101, 21359.5], [8103.5, 21364], [8100, 21356]] as const).entries()) {
    const k = out.at(x, z, i * 1.7), c = i % 2 ? 0x8a6a48 : 0xb9b6ac;
    k.ball(0.2, 0, 0.14, 0, c, 0.7, 8).box(0.12, 0.08, 0.2, 0, 0.16, -0.22, c).cyl(0.045, 0.06, 0.16, 0, 0.2, 0.15, i % 2 ? c : 0xf4f5f5, 7).ball(0.08, 0, 0.4, 0.17, i % 2 ? c : 0x2f6b4a, 1, 7).box(0.06, 0.025, 0.1, 0, 0.37, 0.27, YELLOW);
  }
  const b = out.at(8082, 21372, 1.2);
  b.box(2.2, 1.3, 0.08, 0, 0.8, 0, 0x6a4326);
  for (const s of [-1, 1]) b.box(0.1, 2.2, 0.1, s * 1.1, 0, 0, 0x5d3b24);
  lettering(signs, b, ['KAŠTIEĽSKY PARK'], 1.9, 0.34, 0, 1.75, 0.06, '#e9e4da', '#2f4a3c', 0, false, 320);
  addWall(...ends(b, 1.1), 0.2, 2);
  site.venues.push({ id: 'park', middle: { x: 8086, z: 21361 }, reach: 70, hours: [6, 21], outdoor: true,
    people: [
      { x: 8085.1, z: 21366.5, yaw: 1.5, seed: 5701, act: 'sit', look: { hairStyle: 'scarf', build: 'f' }, lines: [['V kaštieli bol gróf Károlyi, teraz sme tam my dôchodcovia. Pokrok!', 'Count Károlyi used to live in the château, now it is us pensioners. Progress!']] },
      { x: 8082.6, z: 21358.6, yaw: 1.2, seed: 5704, act: 'chat', lines: [['Kačky nežerú rožky od včera. Sú z dobrej rodiny.', 'The ducks will not eat yesterday’s rolls. They come from a good family.']] },
    ],
    errands: [
      { x: 8089.4, z: 21361, r: 1.9, icon: 'tree', sk: 'Hodiť kačkám šalát', en: 'Throw lettuce to the ducks', strokes: 4, pose: 'throw', at: { x: 8089.4, z: 21361, yaw: 1.55 }, hp: 10, title: ['KAČKY ŤA MAJÚ RADY', 'THE DUCKS LIKE YOU'], text: ['Asi desať sekúnd', 'For about ten seconds'] },
      { x: 8087.4, z: 21354, r: 1.5, icon: 'sun', sk: 'Oddýchnuť si na lavičke', en: 'Rest on the bench', seconds: 7, pose: 'sit', at: { x: 8086, z: 21354, yaw: 1.7 }, hp: 20, title: ['TICHO A VODA', 'QUIET AND WATER'] },
      { x: 8083.4, z: 21372.5, r: 1.5, icon: 'news', sk: 'Prečítať tabuľu o kaštieli', en: 'Read the board about the château', seconds: 3, title: ['KAŠTIEĽ STUPAVA', 'STUPAVA CHÂTEAU'], text: ['Patril Pálffyovcom, potom Károlyiovcom. Dnes je v ňom domov pre seniorov', 'It belonged to the Pálffys, then to the Károlyis. Today it is a home for the elderly'] },
    ] });
  // Terrace of beer tables before the pub
  const t = out.at(7771, 20991.6, -0.62);
  for (const x of [-2, 2]) beerTable(site, t, x, 0, Math.PI / 2);
}

export const STUPAVA: TownPlaces = {
  rooms: { ...ROOMS, as24: AS24 },
  open: new Set([147542340, 147542199, 583510326, 583510327, 8000007046, 8000001850, 8000001851]),
  bare: new Set([147542340, 147542199, 583510326, 583510327, 8000007046, 8000001850, 8000001851]),
  signed: new Set(['AS 24', 'Billa', 'Stupavská krčma', 'Kaviaren Kulturka']),
  skins: { 298759191: { wall: 0xe9e9e4, roof: 0xb9bdbf, blank: true }, 408855303: { wall: 0xd9dcd8, roof: 0xa9afb2, blank: true } },
  build(site) {
    kostka(site);
    billa(site);
    culture(site);
    hall(site);
    pub(site);
    amphitheatre(site);
    stadium(site);
    park(site);
    mast(site);
    station(site, { id: 'as24', shop: AS24, canopy: [[7839.6, 23441.3], [7858.5, 23432.5], [7862, 23439.5], [7843.3, 23449]], h: 5.6, pumps: [[7846.2, 23443.8], [7855, 23439.7]], yaw: 0.43, totem: [7848.5, 23464], totemYaw: 0.43, brand: 'AS 24', main: 0x1f4f8f, second: 0xd8232a, ink: '#ffffff', hello: ['Posledná pumpa pred zázrakmi. Ďalej je už len Marianka.', 'The last pump before the miracles. Next is Marianka.'] });
    const d = openRoom(site, 'church', ROOMS.church);
    if (d) nave(d, 'stephen', 0xb98a3c);
  },
};
