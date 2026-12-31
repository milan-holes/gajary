import type { Place } from '../Kit';
import { beerTable, grandstand, nave } from './Fittings';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import type { Person } from './Venue';

/**
 * Rooms and grounds of Kostolište. Outlines and heights are measured; menu, prices and hours of the pizzeria, the milk of Jakos and the altar painting of St Martin
 * are published (see the wiki). Doors and rooms are a guess; everybody one meets is invented.
 */
const ROOMS = {
  zaba: { sk: 'Pizzéria Žaba', en: 'Pizzeria Žaba', b: 152781451, door: [4499.5, 2421.5], porch: 3.4, x0: -7.2, x1: 7.2, deep: 13, top: 3.2, floor: 0xa9714a, wall: 0xf3ead0, frame: 0x2f7a3c },
  club: { sk: 'Klubovňa TJ Záhoran Kostolište', en: 'Clubhouse of TJ Záhoran Kostolište', b: 8000001226, door: [4909, 2331.2], x0: -5.9, x1: 6.4, deep: 12.4, top: 3, floor: 0xa08f78, wall: 0xf1ead8 },
  barn: { sk: 'Kravín Jakos', en: 'Jakos cowshed', b: 916170346, door: [3704.65, 2782.15], w: 3.4, x0: -5.8, x1: 5.8, deep: 60, top: 4.2, floor: 0x8f8b80, wall: 0xdedacd, ceiling: 0xb9b2a0, frame: 0x6b7a72 },
  church: { sk: 'Kostol sv. Martina', en: "St Martin's church", b: 152780460, door: [4649.5, 2162.6], w: 1.8, oak: true, x0: -3.3, x1: 3.3, deep: 17.6, top: 6.6, floor: 0xbfae94, wall: 0xf6efdf },
} satisfies Record<string, RoomPlan>;

/** Black and white cow, looking to +Z. */
function cow(g: Place, x: number, z: number, s: 1 | -1, red: boolean): void {
  const hide = red ? 0x9a5a34 : 0xf1efe8, spot = red ? 0xf1efe8 : 0x26241f, k = s;
  g.box(0.72, 0.8, 1.6, x, 0.72, z, hide).box(0.74, 0.5, 0.55, x, 0.98, z - k * 0.3, spot).box(0.5, 0.4, 0.4, x, 0.9, z + k * 0.6, spot);
  g.box(0.38, 0.55, 0.55, x, 1.15, z + k * 1, hide, k * 0.5).box(0.34, 0.36, 0.52, x, 1.25, z + k * 1.38, spot).box(0.28, 0.2, 0.12, x, 1.25, z + k * 1.68, 0xe3b3a4);
  for (const e of [-1, 1]) {
    g.box(0.2, 0.08, 0.1, x + e * 0.26, 1.5, z + k * 1.2, spot).bar([x + e * 0.12, 1.6, z + k * 1.22], [x + e * 0.2, 1.76, z + k * 1.26], 0.025, 0xe6dcc2, 5).box(0.08, 0.1, 0.02, x + e * 0.36, 1.4, z + k * 1.2, 0xf2c229);
    for (const f of [-0.62, 0.62]) g.box(0.17, 0.75, 0.18, x + e * 0.24, 0, z + f, hide).box(0.18, 0.12, 0.19, x + e * 0.24, 0, z + f, 0x3a332b);
  }
  g.ball(0.2, x, 0.68, z - k * 0.45, 0xe3b3a4, 0.8, 7).bar([x, 1.4, z - k * 0.8], [x, 0.7, z - k * 0.95], 0.025, spot, 5);
}

function zaba(site: PlaceSite): void {
  const d = openRoom(site, 'zaba', ROOMS.zaba);
  if (!d) return;
  const { g } = d, GREEN = 0x3f8a3c;
  d.board('PIZZÉRIA ŽABA', 5, 0.8, 0, 4.7, '#2f7a3c', '#fff6d8');
  // A frog over the door, the namesake
  const top = 5.35;
  d.street.ball(0.42, 3.3, top - 0.35, 0.5, GREEN, 0.75, 9).ball(0.14, 3.12, top, 0.65, 0xf4f5f5, 1, 7).ball(0.14, 3.48, top, 0.65, 0xf4f5f5, 1, 7).ball(0.06, 3.12, top, 0.78, 0x16181b, 1, 5).ball(0.06, 3.48, top, 0.78, 0x16181b, 1, 5);
  for (const [x, z] of [[-5, -2.4], [-1.9, -2.6], [-5, -5.6], [5, -2.4]]) d.table(x, z, 0x8a5c36, 0x3f8a3c);
  // Room for family feasts behind an arch: one long table
  d.partition([1.6, -7.2], [7.2, -7.2], 0xf3ead0, [[1.4, 1.4]]);
  g.box(4, 0.05, 0.9, 4.4, 0.72, -10.4, 0xf4f1e6).box(3.6, 0.72, 0.4, 4.4, 0, -10.4, 0x5b3a22);
  d.chairs(2.8, 6, -9.5, Math.PI, 0x8a5c36).chairs(2.8, 6, -11.3, 0, 0x8a5c36);
  d.fit.solid(4.4, -10.4, 4, 0.8, 0.8);
  for (let i = 0; i < 6; i++) g.cyl(0.13, 0.13, 0.015, 2.8 + i * 0.62, 0.775, -10.6, 0xffffff, 10).cyl(0.03, 0.03, 0.14, 2.95 + i * 0.62, 0.77, -10.2, 0xcfe0e8, 6);
  // Counter and oven
  d.desk(-6.4, -1, -8.6, GREEN, 0x8a5c36);
  g.cyl(1.3, 1.15, 0.9, -5.2, 0, -11.6, 0xa8553a, 14).ball(1.15, -5.2, 1.15, -11.6, 0xc06a48, 0.75, 12).box(0.7, 0.42, 0.1, -5.2, 0.95, -10.5, 0x16110d).box(0.5, 0.16, 0.06, -5.2, 0.97, -10.44, 0xff8a2a).cyl(0.16, 0.16, 1.4, -5.2, 1.8, -11.6, 0x3a3f44, 8);
  d.fit.solid(-5.2, -11.6, 2.4, 2.3, 2);
  d.cabinet(1.6, 1.9, 0.6, -1.6, -12.6, 0x8a5c36, 0xcfe6f2);
  for (let i = 0; i < 5; i++) g.cyl(0.17, 0.17, 0.02, -3.2 + i * 0.05, 1.08 + i * 0.03, -8.6, 0xe8c27a, 12);
  d.sign('PIZZA · DENNÉ MENU 11–14 · 6,50 €', 5, 0.4, -3.7, 2.6, -12.9, '#2f7a3c', '#fff6d8').window(-4.4, 0, 3.6, 1.4, 0.9, Math.PI).window(4.4, 0, 3.6, 1.4, 0.9, Math.PI).lights([-4, 4], [-3.4, -9.6], 3.1).green(6.6, -0.7).green(0.9, -12.4);
  d.bar([-3, -9.5], 0, [[-6, -7.7, 'soup'], [-5, -7.7, 'schnitzel'], [-4, -7.7, 'cheese'], [-3, -7.7, 'pizza'], [-2, -7.7, 'beer'], [-1.2, -7.7, 'kofola']], ['Rozvážame aj do Gajár. Ale od dvoch pízz!', 'We deliver to Gajary too. But only from two pizzas!'], { build: 'm', top: 0xf4f5f5, accent: 0x3f8a3c, hairStyle: 'cap', hair: 0xf4f5f5 });
  d.person(-4.7, -3.1, 0, 3001, { act: 'sit', lines: [['Žaba na jedálnom lístku nie je. Pýtal som sa.', 'There is no frog on the menu. I asked.'], ['Rezeň cez celý tanier. Tak sa meria kvalita.', 'A schnitzel as big as the plate. That is how quality is measured.']] });
  d.person(4.7, -3.1, 0, 3004, { act: 'sit', look: { build: 'm', girth: 1.3 }, lines: [['Držím diétu. Dal som si len jednu.', 'I am on a diet. I only had one.']] });
  [0, 2, 3, 5].forEach((i) => d.person(2.8 + i * 0.6, -11.35, 0, 3010 + i * 3, { act: 'sit', look: i === 2 ? { hairStyle: 'scarf', build: 'f' } : {}, lines: i === 2 ? [['Krstiny! Malý spí, oslavujú len dospelí.', 'A christening! The baby sleeps, only the grown-ups celebrate.']] : i === 3 ? [['Ujo Fero, nespievaj, ešte len nosia polievku!', 'Uncle Fero, do not sing, they are only serving the soup!']] : [] }));
  d.errand(-1.9, -1.2, { r: 1.2, icon: 'pizza', sk: 'Obedové menu: polievka a rezeň', en: 'Lunch menu: soup and schnitzel', price: 7, seconds: 7, pose: 'spoon', at: { x: -2.2, z: -1.88, yaw: Math.PI }, hp: 80, title: ['DOBRÝ OBED', 'A GOOD LUNCH'], text: ['Teraz by to chcelo dvadsať minút na gauči', 'Now twenty minutes on the sofa would be right'] });
  d.errand(4.4, -8.6, { r: 1.5, icon: 'party', sk: 'Pripiť si s oslavou', en: 'Drink to the family feast', seconds: 3, hp: 10, title: ['NA ZDRAVIE!', 'CHEERS!'], text: ['Nikto nevie, kto si, ale už si v rodine', 'Nobody knows who you are, but you are family now'] });
  d.venue.hours = [11, 23];
}

function barn(site: PlaceSite): void {
  const d = openRoom(site, 'barn', ROOMS.barn);
  if (!d) return;
  const { g } = d, HAY = 0xc9a64a;
  d.board('JAKOS a.s.', 3.4, 0.7, 0, 3.4, '#2f6b3a', '#ffffff');
  // Feeding alley in the middle, a rail and a row of cows on each side
  for (const s of [-1, 1]) {
    g.box(0.5, 0.35, 46, s * 1.75, 0, -34, 0xa7a297).box(0.4, 0.2, 46, s * 1.75, 0.33, -34, HAY);
    for (let z = -11.4; z > -57; z -= 1.2) g.bar([s * 2.1, 0, z], [s * 2.1, 1.35, z], 0.03, 0x8d9296, 5);
    for (const y of [0.55, 1.35]) g.bar([s * 2.1, y, -11], [s * 2.1, y, -57], 0.03, 0x8d9296, 5);
    d.fit.solid(s * 1.95, -34, 0.6, 46, 1.4);
    g.box(3.4, 0.05, 46, s * 4, 0, -34, 0xb79a5a);
    for (let i = 0; i < 17; i++) {
      const at = g.p(s * 3.75, 0, -12.6 - i * 2.7), q = site.inn.at(at[0], at[2], d.yaw - (s * Math.PI) / 2, d.F);
      cow(q, 0, 0, 1, (i * 3 + (s > 0 ? 1 : 0)) % 5 === 0);
    }
    for (let z = -14; z > -57; z -= 6) d.window(s * 5.8, z, 2.6, 0.9, 2.4, (-s * Math.PI) / 2);
  }
  for (let z = -6; z > -59; z -= 6) g.box(11.4, 0.2, 0.2, 0, 3.95, z, 0x7a6a52).box(0.16, 4, 0.16, -2.7, 0, z, 0x8d9296).box(0.16, 4, 0.16, 2.7, 0, z, 0x8d9296);
  // Milking place at the front, milk tank, bales
  d.partition([-5.8, -10.4], [-1.6, -10.4], 0xdedacd).partition([1.6, -10.4], [5.8, -10.4], 0xdedacd);
  const p = g.p(-3.6, 0, -5.6), milked = site.inn.at(p[0], p[2], d.yaw + Math.PI / 2, d.F);
  cow(milked, 0, 0, 1, false);
  d.fit.solid(-3.6, -5.6, 2.8, 0.8, 1.6);
  g.cyl(0.15, 0.17, 0.05, -3.9, 0, -4.4, 0x9a6a3c, 9).cyl(0.03, 0.03, 0.26, -3.9, 0, -4.4, 0x7a5232, 6).cyl(0.15, 0.17, 0.05, -3.9, 0.26, -4.4, 0x9a6a3c, 9).cyl(0.13, 0.17, 0.3, -3.8, 0, -5, 0xc7ccd0, 10);
  g.bar([4.3, 0.95, -6.8], [4.3, 0.95, -3.4], 0.85, 0xc7ccd0, 16).box(1.4, 0.2, 0.3, 4.3, 0, -6, 0x5b6166).box(1.4, 0.2, 0.3, 4.3, 0, -4.2, 0x5b6166);
  d.fit.solid(4.3, -5.1, 1.7, 3.5, 1.8);
  d.sign('MLIEKO', 1.2, 0.4, 3.42, 0.9, -5.1, '#c7ccd0', '#1f4f8f', -Math.PI / 2);
  for (let i = 0; i < 5; i++) g.box(1.1, 0.5, 0.6, -5, (i % 3) * 0.5, -8.9 + Math.floor(i / 3) * 0.7, i % 2 ? HAY : 0xb8943e);
  d.fit.solid(-5, -8.6, 1.2, 1.3, 1.5);
  d.lights([0], [-4, -14, -24, -34, -44, -54], 4);
  d.person(1.2, -8.4, 0, 3101, { act: 'chat', look: { build: 'm', top: 0x2f6b3a, accent: 0xf2c229, lower: 'trousers', bottoms: 0x3d4b6b, hairStyle: 'cap', beard: true }, lines: [['Mlieko ide do Raja. Teda do mliekarne. Kravy majú raj tu.', 'The milk goes to Rajo. Which means paradise. The cows have theirs here.'], ['Volá sa Malina. A táto tiež. A tamtá tiež.', 'Her name is Malina. This one too. And that one as well.'], ['Dvetisícšesťsto hektárov a žiadne nie je rovné.', 'Two thousand six hundred hectares and not one of them level.']] });
  d.person(0.5, -30, Math.PI, 3104, { act: 'stand', look: { build: 'f', hairStyle: 'scarf', lower: 'trousers' }, move: (t) => { const s = (t * 1.1) % 60, away = s < 30; return { ...d.at(0.5, -14 - (away ? s : 60 - s)), yaw: d.yaw + (away ? Math.PI : 0), pace: 1.1 }; } });
  d.errand(-3.9, -3.6, { r: 1.6, icon: 'water', sk: 'Podojiť kravu', en: 'Milk the cow', strokes: 8, pose: 'milk', at: { x: -3.9, z: -4.4, yaw: Math.PI }, earn: 14, title: ['PLNÉ VEDRO', 'A FULL BUCKET'], text: ['Malina ťa len raz kopla. Má ťa rada', 'Malina only kicked you once. She likes you'] });
  d.errand(0, -16, { r: 2.2, icon: 'weeds', sk: 'Nahádzať kravám seno', en: 'Throw hay to the cows', strokes: 6, pose: 'throw', earn: 10, title: ['NAKŔMENÉ', 'FED'], text: ['Všetky pozerajú, akoby chceli dezert', 'They all look as if they want pudding'] });
  d.errand(2.9, -5.1, { r: 1.2, icon: 'water', sk: 'Hrnček čerstvého mlieka', en: 'A mug of fresh milk', price: 1, seconds: 2, hp: 30, title: ['EŠTE TEPLÉ', 'STILL WARM'], text: ['Fúzy z mlieka ti pristanú', 'The milk moustache suits you'] });
  d.venue.hours = [4, 20];
}

function ground(site: PlaceSite): void {
  const g = grandstand(site, 4927.6, 2330, 0.031, { half: 11, deep: 12.6, rows: 6, h: 5.7, seat: 0x2f7a4c, other: 0xf4f5f5, wall: 0xdfe3e0, edge: 0x5b6166, roof: 0xb4bcc2 });
  const spot = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  // Terrace beside the clubhouse
  const t = site.out.at(4885.2, 2320, 0);
  for (const x of [-6, -2, 2, 6]) beerTable(site, t, x, 0.3, Math.PI / 2);
  const d = openRoom(site, 'club', ROOMS.club);
  if (d) {
    d.board('TJ ZÁHORAN KOSTOLIŠTE', 7, 0.7, 0, 2.9, '#2f7a4c', '#ffffff');
    d.desk(-4.6, 1.6, -9.4, 0x2f7a4c, 0x5a3a26).table(-3.6, -3.2).table(0.6, -6).table(4, -3.2).table(-3.6, -6.4).lights([-3, 3], [-3, -9], 2.9).window(-3.8, 0, 3, 1.3, 1, Math.PI).window(4, 0, 3, 1.3, 1, Math.PI);
    d.g.box(5.4, 1.7, 0.3, -1.5, 0.3, -12.2, 0x5a3a26);
    for (let i = 0; i < 9; i++) d.g.cyl(0.05, 0.09, 0.14, -3.8 + i * 0.56, 1.5, -12, 0xd2a748, 8).ball(0.09, -3.8 + i * 0.56, 1.76, -12, 0xe0bb5a, 0.9, 8).box(0.12, 0.05, 0.12, -3.8 + i * 0.56, 1.45, -12, 0x3a2a1c);
    d.lockers(3.2, 8, -12.1, [0x2f7a4c, 0xf4f5f5]).bench(4.6, -10.6, 3.4).sign('ŠATNE', 1.1, 0.3, 4.7, 2.3, -12.3, '#2f7a4c').sign('ŠPEK ROZUM NEKAZÍ', 3, 0.34, -1.5, 2.4, -12.3, '#f1ead8', '#5a3a26');
    d.bar([-1.4, -10.4], 0, [[-3.8, -8.5, 'beer'], [-2.4, -8.5, 'sausage'], [-1, -8.5, 'spirit'], [0.6, -8.5, 'kofola']], ['Prehrali sme? Tak na žiaľ. Vyhrali? Tak na radosť.', 'Did we lose? One for sorrow. Did we win? One for joy.']);
    d.person(-3.3, -7.1, 0, 3201, { act: 'sit', look: { build: 'm', girth: 1.3 }, lines: [['Ja som mal ísť do Slovana. Ale koleno. A svokra.', 'I should have played for Slovan. But my knee. And my mother-in-law.']] });
    d.person(4.3, -3.9, 0, 3204, { act: 'sit', lines: [['Gajary? Tie sme rozobrali v osemdesiatom štvrtom!', 'Gajary? We took them apart in eighty-four!']] });
    d.venue.hours = [10, 24];
  }
  const people: Person[] = [];
  for (let i = 0; i < 9; i++) {
    const row = (i * 2) % 6, u = -9.4 + i * 2.1 + (Math.abs(-9.4 + i * 2.1) < 1.5 ? 1.8 : 0);
    people.push({ ...spot(u, -(row + 0.5) * 1.87 - 0.1), yaw: 0.031, seed: 3300 + i * 3, act: 'sit', y: 0.4 * (row + 1), lines: i === 2 ? [['Zahraj to na krídlo! Na krídlo! … To nie je krídlo.', 'Play it to the wing! The wing! … That is not the wing.']] : i === 6 ? [['Vstupné? Dve eurá a jedna pagáčová ruka.', 'Admission? Two euros and one hand of crackling scones.']] : [] });
  }
  site.venues.push({ id: 'ground', middle: spot(0, 0), reach: 85, hours: [9, 21], outdoor: true, people, errands: [
    { ...spot(6, -0.4), r: 2.2, icon: 'ball', sk: 'Sadnúť si na tribúnu a fandiť', en: 'Take a seat and cheer', seconds: 8, pose: 'sit', at: { ...spot(6, -1), y: 0.4, yaw: 0.031 }, hp: 15, title: ['ZÁHORAN, DO TOHO!', 'COME ON, ZÁHORAN!'] },
    { x: 4885.2, z: 2323.4, r: 2.6, icon: 'beer', sk: 'Posedieť na terase s kofolou', en: 'Sit on the terrace with a kofola', price: 2, seconds: 5, hp: 15, title: ['POHODA', 'EASY LIFE'], text: ['Zápas je vlastne len zámienka', 'The match is really just an excuse'] },
  ] });
}

export const KOSTOLISTE: TownPlaces = {
  rooms: ROOMS,
  open: new Set([152780671, 8000000695, 7500001363]),
  bare: new Set([152780671]),
  signed: new Set(['Pizzeria Žaba']),
  build(site) {
    zaba(site);
    barn(site);
    ground(site);
    const d = openRoom(site, 'church', ROOMS.church);
    // The altar painting of St Martin by Martin Benka (1930) is real; the one here is drawn for the game
    if (d) nave(d, 'martin', 0x7a5232);
  },
};
