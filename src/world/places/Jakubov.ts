import { basket, desks, grandstand, nave } from './Fittings';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import type { Person } from './Venue';

/**
 * Rooms and grounds of Jakubov. Outlines and heights are measured. The school publishes that it has a gym, a canteen, a library, a computer room and interactive boards, and
 * the parish church its age and its baroque pulpit (see the wiki). How the rooms are arranged is a guess; everybody one meets is invented.
 */
const ROOMS = {
  school: { sk: 'Základná škola Jakubov', en: 'Jakubov primary school', b: 71729111, door: [-485.7, 5706.5], w: 2.2, x0: -3.4, x1: 40.2, deep: 10.8, top: 3.3, floor: 0xc9b48c, wall: 0xf4edd2, frame: 0x3f7a9a },
  gym: { sk: 'Telocvičňa školy', en: 'School gym', b: 681928686, door: [-496.6, 5653.2], thick: 0.8, x0: -15.8, x1: 21.4, deep: 16, top: 4.9, floor: 0xc68f52, wall: 0xf1ead2 },
  club: { sk: 'Bufet TJ Záhoran Jakubov', en: 'Clubhouse of TJ Záhoran Jakubov', b: 1154637384, door: [-668.9, 5527.7], porch: 7, x0: -8.8, x1: 5.6, deep: 8.6, top: 2.9, floor: 0x9a8a74, wall: 0xf1ead8 },
  church: { sk: 'Kostol sv. Filipa a Jakuba', en: 'Church of St Philip and St James', b: 34722931, door: [244.4, 5922.85], w: 1.8, thick: 7.1, oak: true, x0: -4.5, x1: 4.5, deep: 25.6, top: 7.6, floor: 0xc6b79c, wall: 0xf6efdf },
} satisfies Record<string, RoomPlan>;

function school(site: PlaceSite): void {
  const d = openRoom(site, 'school', ROOMS.school);
  if (!d) return;
  const { g } = d, GREEN = 0x2f6b4a, KIDS = [0xd8433a, 0x2b5aa0, 0xf2c229, 0x3f9a4d, 0x9a5fb0, 0xe07a2c];
  d.board('ZÁKLADNÁ ŠKOLA JAKUBOV', 6.4, 0.7, 0, 2.9, '#3f7a9a', '#ffffff');
  // Corridor by the windows, rooms behind it
  d.partition([-3.4, -3.2], [40.2, -3.2], 0xf4edd2, [[8.4, 1.3], [18, 1.3], [27.6, 1.8], [38, 1.3]]);
  for (const x of [3, 12.6, 21.4, 32]) d.partition([x, -3.2], [x, -10.8], 0xf4edd2);
  d.lockers(-3, 12, -2.9, KIDS).lights([-1, 8, 17, 26, 35], [-1.6], 3.2).green(3, -0.6);
  for (const x of [5, 9.4, 13.8, 18.2, 22.6, 27, 31.4, 35.8]) d.window(x, 0, 2.6, 1.5, 1, Math.PI);
  for (let i = 0; i < 14; i++) g.box(0.5, 0.36, 0.02, 6.2 + i * 2.3 + (i % 2) * 0.2, 1.45, -3.1, KIDS[(i * 5) % 6]).ball(0.09, 6.2 + i * 2.3 + (i % 2) * 0.2, 1.62, -3.07, KIDS[(i * 5 + 2) % 6], 1, 6);
  d.sign('VITAJTE V ŠKOLE', 2.4, 0.34, 0.4, 2.7, -3.08, '#3f7a9a');
  d.sign('5. A', 0.6, 0.26, 5, 2.45, -3.08, '#ffffff', '#3f7a9a').sign('INFORMATIKA', 1.3, 0.26, 14.6, 2.45, -3.08, '#ffffff', '#3f7a9a').sign('JEDÁLEŇ', 1, 0.26, 24.2, 2.45, -3.08, '#ffffff', '#3f7a9a').sign('KNIŽNICA', 1.1, 0.26, 34.6, 2.45, -3.08, '#ffffff', '#3f7a9a');
  /** Interactive board on the wall at the left end of a room, read from +X. */
  const board = (x: number, z: number, text: string) => {
    g.box(0.06, 1.3, 2.4, x + 0.1, 0.95, z, GREEN).box(0.05, 1.1, 1.8, x + 0.14, 1.05, z, 0xf4f8fb);
    d.sign(text, 1.7, 0.3, x + 0.18, 1.55, z, '#f4f8fb', '#1f4f8f', Math.PI / 2);
    g.box(0.7, 0.75, 1.3, x + 1.1, 0, z - 2.3, 0xc9a36c);
    d.fit.solid(x + 1.1, z - 2.3, 0.7, 1.3, 0.8);
  };
  board(3.05, -7, '7 × 8 = ?');
  const seats = desks(d, 6.4, -5.1, 4, 3, -Math.PI / 2, 1.6, 2.2);
  seats.forEach((s, i) => { if (i % 3 !== 2 || i > 18) d.person(s.x, s.z, -Math.PI / 2, 4001 + i, { act: 'sit', child: 1.3 + (i % 4) * 0.04, pose: (b, t) => { b.sit(t, 0.47); if ((Math.floor(t / 5) + i) % 4 === 0) b.handUp(t); else b.write(t + i); }, lines: i === 4 ? [['Pani učiteľka, on odpisuje! Odo mňa! Zle!', 'Miss, he is copying! From me! Wrongly!']] : i === 9 ? [['Päťdesiatšesť! … Alebo päťdesiatštyri?', 'Fifty-six! … Or fifty-four?']] : [] }); });
  d.person(4.3, -6, Math.PI / 2, 4040, { act: 'chat', look: { build: 'f', hairStyle: 'bun', glasses: true, lower: 'skirt' }, lines: [['Zvonček je pre mňa, nie pre vás! Sadnúť!', 'The bell is for me, not for you! Sit down!'], ['Kto príde k tabuli? Všetci pozerajú do lavice. Ako vždy.', 'Who is coming to the board? Everybody stares at the desk. As always.']] });
  d.errand(5, -7.4, { r: 1.2, icon: 'school', sk: 'Ísť k tabuli', en: 'Go to the board', strokes: 5, pose: 'throw', at: { x: 3.9, z: -7.2, yaw: -Math.PI / 2 }, earn: 5, title: ['JEDNOTKA!', 'TOP MARKS!'], text: ['Mama si to odloží. Ty si to zarámuješ', 'Your mum will keep it. You will frame it'] });
  // Computer room
  board(12.65, -7, 'INFORMATIKA');
  desks(d, 16, -5.1, 3, 3, -Math.PI / 2, 1.7, 2.2, (x, z) => { for (const e of [-0.32, 0.32]) g.box(0.04, 0.34, 0.5, x - 0.1, 0.82, z + e, 0x1d2024).box(0.02, 0.28, 0.44, x - 0.075, 0.85, z + e, 0x4fb3d9).box(0.16, 0.02, 0.4, x + 0.14, 0.76, z + e, 0x3a3f44); });
  d.errand(19.9, -4.3, { r: 1.4, icon: 'gamepad', sk: 'Tajne hrať hru na školskom počítači', en: 'Secretly play a game on the school computer', strokes: 6, pose: 'write', at: { x: 19.95, z: -4.78, yaw: -Math.PI / 2 }, hp: 10, title: ['NOVÝ REKORD', 'A NEW RECORD'], text: ['Hra o nejakej dedine na Záhorí. Podozrivo realistická', 'A game about some village in Záhorie. Suspiciously realistic'] });
  // Canteen
  for (const x of [23.6, 26.2, 28.8]) d.table(x, -5.4, 0xe9d9b0).table(x, -8, 0xe9d9b0);
  d.desk(30.4, 31.6, -9.6, 0xd9dcde, 0xf4f5f5).g.cyl(0.3, 0.3, 0.4, 30.8, 1.07, -9.6, 0xb4b9bd, 12);
  d.person(31, -10.3, 0, 4050, { act: 'chat', look: { build: 'f', girth: 1.25, top: 0xf4f5f5, accent: 0xf4f5f5, hairStyle: 'scarf' }, lines: [['Krupicová kaša! Kto nechce kakao, dostane dvakrát.', 'Semolina pudding! Whoever does not want cocoa gets it twice.'], ['Dojedz tanier! Ja som ho v tvojom veku aj vylízala!', 'Finish your plate! When I was your age we licked it clean!']] });
  [[23.3, -6.12], [25.9, -6.12], [28.5, -4.68]].forEach(([x, z], i) => d.person(x, z, i === 2 ? Math.PI : 0, 4052 + i, { act: 'sit', child: 1.35, pose: (b, t) => { b.sit(t, 0.47); b.spoon((t * 0.4 + i * 0.3) % 1); } }));
  d.errand(29.4, -8.9, { r: 1.5, icon: 'pot', sk: 'Školský obed: krupicová kaša s kakaom', en: 'School lunch: semolina pudding with cocoa', price: 2, seconds: 6, pose: 'spoon', at: { x: 29.1, z: -8.72, yaw: 0 }, hp: 45, title: ['CHUTÍ AKO DETSTVO', 'TASTES LIKE CHILDHOOD'], text: ['Aj hrudky sú ako vtedy', 'Even the lumps are the same'] });
  // Library
  for (const x of [33.6, 35.6, 37.4]) {
    g.box(1.4, 2, 0.4, x, 0, -10.5, 0x9a6a3c);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) g.box(0.08, 0.28 + (i % 3) * 0.03, 0.2, x - 0.58 + i * 0.105, 0.2 + r * 0.46, -10.28, KIDS[(i * 7 + r * 3) % 6]);
  }
  d.fit.solid(35.5, -10.5, 5.4, 0.45, 2);
  d.table(35, -6.6, 0xc9a36c).green(39.6, -10.2);
  d.errand(35.5, -9.4, { r: 1.7, icon: 'news', sk: 'Prečítať si rozprávku', en: 'Read a fairy tale', seconds: 6, hp: 12, title: ['A ŽILI ŠŤASTNE', 'HAPPILY EVER AFTER'], text: ['Zvonec a koniec. Doslova, práve zvoní', 'The bell and the end. Literally, it is ringing'] });
  d.lights([5.5, 9.5, 15, 19, 24, 29, 36], [-7], 3.2);
  for (const x of [7.6, 17, 26.4, 36]) d.window(x, -10.8, x === 36 ? 0.6 : 5, 1.4, 1.1);
  d.venue.hours = [7.5, 15];
  d.venue.weekdays = true;
}

function gym(site: PlaceSite): void {
  const d = openRoom(site, 'gym', ROOMS.gym);
  if (!d) return;
  const { g } = d, [cx, cz] = [4, -8.2];
  d.frameLine(cx, cz, 30, 13.4, 0xf4f5f5, 0.07).frameLine(cx, cz, 0.07, 13.4, 0xf4f5f5, 0.035).circle(cx, cz, 1.8, 0xf4f5f5).frameLine(cx, cz, 18, 9, 0xf2c229, 0.05);
  // Wall bars, vaulting horse, mats, volleyball net
  for (let i = 0; i < 6; i++) {
    const x = -14.4 + i * 1.1;
    for (const e of [-0.45, 0.45]) g.box(0.06, 2.6, 0.12, x + e, 0, -15.85, 0xb98a55);
    for (let k = 1; k < 14; k++) g.bar([x - 0.45, k * 0.19, -15.78], [x + 0.45, k * 0.19, -15.78], 0.018, 0xd9b98a, 5);
  }
  g.box(0.42, 0.4, 1.5, -11, 0.9, -7, 0x8a4a2c).box(0.36, 0.9, 1.3, -11, 0, -7, 0xc9a36c).box(2, 0.12, 1.2, -11, 0, -4.6, 0x2b5aa0).box(2, 0.12, 1.2, -13.6, 0, -4.6, 0x2b5aa0);
  d.fit.solid(-11, -7, 0.45, 1.5, 1.3);
  for (const s of [-1, 1]) g.cyl(0.05, 0.05, 2.5, cx, 0, cz + s * 5.2, 0x3a3f44, 7);
  for (let k = 0; k < 6; k++) g.bar([cx, 1.5 + k * 0.19, cz - 5.2], [cx, 1.5 + k * 0.19, cz + 5.2], 0.008, 0xf4f5f5, 3);
  for (let k = 0; k < 40; k++) g.bar([cx, 1.5, cz - 5.2 + k * 0.265], [cx, 2.45, cz - 5.2 + k * 0.265], 0.006, 0xf4f5f5, 3);
  basket(d, -7, -15.7, 1);
  basket(d, 12, -15.7, 1);
  d.window(3, -16, 26, 1.1, 3.2).lights([-12, -5, 2, 9, 16], [-5, -11], 4.7);
  for (const [i, [x, z]] of ([[-1, -6], [-3, -10], [1, -11], [7, -6], [10, -10], [8, -12]] as const).entries()) d.person(x, z, x < cx ? Math.PI / 2 : -Math.PI / 2, 4101 + i, { act: 'stand', child: 1.45, look: { lower: 'shorts' }, pose: (b, t) => { b.walk(t, 0, 0.016); if ((t + i * 1.7) % 6 < 1.2) b.handUp(t * 3); }, lines: i === 1 ? [['Mám ospravedlnenku! Od babky! Aj pre babku!', 'I have a note! From my grandma! For my grandma too!']] : [] });
  d.person(-6, -4, Math.PI / 2, 4120, { act: 'clap', look: { build: 'm', top: 0x2b5aa0, accent: 0xf4f5f5, lower: 'trousers', hairStyle: 'bald' }, lines: [['Kto padol, robí kliky. Kto nepadol, tiež.', 'Whoever fell does push-ups. Whoever did not, too.']] });
  d.errand(-11, -4.6, { r: 1.8, icon: 'jump', sk: 'Preskočiť kozu', en: 'Vault the horse', strokes: 4, pose: 'skid', at: { x: -11, z: -4.6, yaw: Math.PI }, hp: 15, title: ['ČISTÝ DOSKOK', 'A CLEAN LANDING'], text: ['Rozhodcovia dvíhajú desiatku. Školník hlavu', 'The judges hold up a ten. The caretaker holds his head'] });
  d.errand(12, -11.6, { r: 1.8, icon: 'ball', sk: 'Hádzať na kôš', en: 'Shoot at the basket', strokes: 5, pose: 'throw', at: { x: 12, z: -11.6, yaw: Math.PI }, earn: 8, title: ['PÄŤ KOŠOV', 'FIVE BASKETS'] });
  d.venue.hours = [7.5, 19];
  d.venue.weekdays = true;
}

function ground(site: PlaceSite): void {
  const yaw = 2.538, g = grandstand(site, -622.4, 5560.3, yaw, { half: 15.2, deep: 7.6, rows: 4, h: 5.2, seat: 0xd8433a, other: 0x2b5aa0, wall: 0xe9e6dc, edge: 0xf4f5f5, roof: 0xe6e8e8 });
  const spot = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  const d = openRoom(site, 'club', ROOMS.club);
  if (d) {
    d.board('TJ ZÁHORAN JAKUBOV', 6, 0.6, -1, 2.72, '#b3262c', '#ffffff');
    d.desk(-7.6, -2.6, -6.2, 0xb3262c, 0x5a3a26).table(-6.4, -2.4).table(-3, -2.4).table(3.4, -2.4).table(2.4, -6).lights([-5, 2], [-2.6, -6.4], 2.8).window(-5, 0, 4, 1.2, 1, Math.PI);
    d.g.box(4.6, 1.6, 0.3, -5.1, 0.4, -8.4, 0x5a3a26);
    for (let i = 0; i < 7; i++) d.g.cyl(0.05, 0.09, 0.14, -7 + i * 0.62, 1.5, -8.2, 0xd2a748, 8).ball(0.09, -7 + i * 0.62, 1.76, -8.2, 0xe0bb5a, 0.9, 8);
    d.sign('BUFET', 1.3, 0.34, -5.1, 2.3, -8.5, '#b3262c');
    d.bar([-5, -7.2], 0, [[-6.8, -5.4, 'beer'], [-5.6, -5.4, 'sausage'], [-4.4, -5.4, 'kofola'], [-3.2, -5.4, 'wine']], ['Pivo pred zápasom, po zápase aj namiesto zápasu.', 'Beer before the match, after it, and instead of it.']);
    d.person(-6.1, -3.1, 0, 4201, { act: 'sit', look: { build: 'm', hairStyle: 'cap' }, lines: [['Štvrtá liga! Vyššie je už len profesionálny alkohol.', 'The fourth league! Above that it is only professional drinking.']] });
    d.venue.hours = [10, 24];
  }
  const people: Person[] = [];
  for (let i = 0; i < 11; i++) {
    const row = (i * 3) % 4, u = -13.5 + i * 2.6 + (Math.abs(-13.5 + i * 2.6) < 1.5 ? 1.6 : 0);
    people.push({ ...spot(u, -(row + 0.5) * 1.55 - 0.1), yaw, seed: 4300 + i * 3, act: 'sit', y: 0.4 * (row + 1), lines: i === 3 ? [['Ofsajd! Neviem, čo to je, ale ofsajd!', 'Offside! I do not know what it is, but offside!']] : i === 8 ? [['Brankár je môj synovec. Preto zatváram oči.', 'The goalkeeper is my nephew. That is why I close my eyes.']] : [] });
  }
  site.venues.push({ id: 'ground', middle: spot(0, 0), reach: 85, hours: [9, 21], outdoor: true, people, errands: [
    { ...spot(6, -0.3), r: 2.2, icon: 'ball', sk: 'Sadnúť si na tribúnu a fandiť', en: 'Take a seat and cheer', seconds: 8, pose: 'sit', at: { ...spot(6, -0.9), y: 0.4, yaw }, hp: 15, title: ['JAKUBOV, GÓL!', 'GOAL, JAKUBOV!'] },
  ] });
}

export const JAKUBOV: TownPlaces = {
  rooms: ROOMS,
  open: new Set([1154637385, 8000000630, 8000000633]),
  bare: new Set([1154637385]),
  build(site) {
    school(site);
    gym(site);
    ground(site);
    const d = openRoom(site, 'church', ROOMS.church);
    if (d) nave(d, 'apostles', 0xb98a3c);
  },
};
