import { GALLERY } from '../landmarks/Koliba';
import { lettering } from '../Lettering';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Koliba, Kramáre and Kamzík. Outlines are measured. Published (see the wiki): the tower had a restaurant that turned, the chairlift to Železná studnička has run
 * since the seventies, and the film studios stood on Koliba. Slamená búda and both buffets are on the map with their names. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  buda: { sk: 'Slamená búda', en: 'Slamená búda inn', b: 92242415, door: [13172.4, 32908.3], x0: -6, x1: 6, deep: 11, top: 3, oak: true, floor: 0x8a6240, wall: 0xf1e3bf, ceiling: 0xc9a36a },
} satisfies Record<string, RoomPlan>;

function inn(site: PlaceSite): void {
  const d = openRoom(site, 'buda', ROOMS.buda);
  if (!d) return;
  const { g } = d, STRAW = 0xd9b65a, OAK = 0x6a4326;
  d.board('SLAMENÁ BÚDA', 4.6, 0.7, 0, 3.4, '#6a4326', '#f6e6b8');
  // Straw over the bar, as the name promises
  for (let i = 0; i < 22; i++) g.box(0.24, 0.5 + (i % 3) * 0.06, 0.12, 0.7 + i * 0.235, 2.3 - (i % 3) * 0.06, -6.3, i % 2 ? STRAW : 0xc79f45);
  d.desk(0.7, 5.8, -7, OAK, 0x8a5c36).table(-4, -2.6, OAK, 0xb8443a).table(-4, -6, OAK, 0xb8443a).table(-4, -9.2, OAK, 0xb8443a).table(3.6, -2.6, OAK, 0xb8443a);
  d.cabinet(3, 1.9, 0.35, 3.6, -10.7, OAK, 0xcfe6f2).lights([-3.4, 0, 3.4], [-3, -8.4], 2.9);
  // Shepherd's axes and a wooden cheese mould on the wall
  for (const s of [-1, 1]) g.bar([-5.9, 1.5, -4.4 + s * 0.5], [-5.9, 2.4, -4.4 - s * 0.5], 0.02, OAK, 5).box(0.05, 0.1, 0.24, -5.88, 2.34, -4.4 - s * 0.5, 0xc9ced2);
  d.bar([3.6, -8.4], 0, [[1.6, -5.6, 'cheese'], [2.7, -5.6, 'soup'], [3.8, -5.6, 'beer'], [4.9, -5.6, 'spirit']], ['Bryndzové halušky dochádzajú. Dochádzajú od roku 1970.', 'We are running out of bryndza dumplings. We have been running out since 1970.'], { build: 'f', hairStyle: 'scarf', top: 0xf4f1e6, accent: 0xb8443a });
  d.person(-3.7, -3.3, 0, 9601, { act: 'sit', look: { build: 'm', beard: true, girth: 1.2 }, lines: [['Išiel som na túru na Kamzík. To bolo o desiatej. Ďalej ako sem som nedošiel.', 'I set out to hike up Kamzík. That was at ten. This is as far as I got.']] });
  d.person(-3.7, -6.7, 0, 9604, { act: 'sit', look: { build: 'f', glasses: true }, lines: [['Objednala som si šalát. Priniesli ho s oškvarkami.', 'I ordered a salad. It came with crackling.']] });
  d.errand(-4, -7.6, { r: 1.5, icon: 'pot', sk: 'Zjesť halušky na čas', en: 'Eat dumplings against the clock', price: 6, strokes: 9, pose: 'spoon', hp: 50, title: ['TANIER VYLÍZANÝ', 'PLATE LICKED CLEAN'], text: ['Rekord drží bača. Ty držíš brucho.', 'The record is held by a shepherd. You are holding your belly.'] });
  d.venue.hours = [10, 24];
}

/** Lift to the gallery of the television tower. */
function tower(site: PlaceSite): void {
  const x = 12642, z = 31649;
  const g = site.out.at(x + 1.8, z + 1.6, -2.2);
  for (const s of [-1, 1]) g.box(0.1, 2.1, 0.1, s * 0.9, 0, 0, 0x5b6166);
  lettering(site.signs, g, ['TELEVÍZNA VEŽA', 'KAMZÍK', 'VYHLIADKA'], 1.9, 1, 0, 1.05, 0.07, '#24445f', '#ffffff', 0, false, 320);
  site.addWall(...ends(g, 0.95), 0.15, 2);
  site.venues.push({ id: 'kamzik', middle: { x, z }, reach: 100, hours: [8, 23], outdoor: true,
    people: [{ x: x - 1.8, z: z + 1.6, yaw: 1.4, seed: 9701, act: 'stand', look: { build: 'm', top: 0x24445f, accent: 0xd5dbdf }, lines: [['Reštaurácia sa kedysi otáčala. Hostia po slivovici tvrdia, že sa otáča doteraz.', 'The restaurant used to turn. After plum brandy, guests say it still does.']] }],
    errands: [{ x, z, r: 1.9, icon: 'eye', sk: 'Vyviezť sa na vežu na Kamzíku', en: 'Ride up the tower on Kamzík', price: 6, seconds: 16, pose: 'photo', at: { x: 12608.2, z: 31638.4, y: GALLERY, yaw: 0.429 }, hp: 20,
      title: ['VIDNO AJ GAJARY', 'YOU CAN SEE GAJARY'], text: ['Teda, keby neprekážali Malé Karpaty.', 'Or you could, were it not for the Little Carpathians.'] }] });
}

/** Line of the chairlift from its upper station down to Železná studnička, as far as the map goes: the clearing is seen in the aerial photo, pylons and chairs are estimated. */
const LIFT = { from: [12771.5, 31262] as [number, number], to: [12802, 30908] as [number, number], rope: 8.4 };

function chairlift(site: PlaceSite): void {
  const { from: [ax, az], to: [bx, bz], rope } = LIFT, l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), on = (s: number) => site.out.at(ax + ((bx - ax) * s) / l, az + ((bz - az) * s) / l, yaw);
  const STEEL = 0x7d878e, n = 6, step = l / n;
  for (let i = 0; i <= n; i++) {
    const g = on(i * step), a = g.p(0, 0, 0);
    g.cyl(0.32, 0.2, rope + 0.3, 0, 0, 0, STEEL, 8).box(4.6, 0.25, 0.25, 0, rope + 0.3, 0, STEEL);
    for (const s of [-1, 1]) g.box(0.2, 0.2, 1.6, s * 2.1, rope + 0.05, 0, 0x33383c);
    site.addWall(a[0] - 0.25, a[2], a[0] + 0.25, a[2], 0.5, rope);
  }
  // Ropes and chairs, in pieces so that they follow the slope
  const piece = 8, m = Math.floor(l / piece);
  for (let i = 0; i < m; i++) {
    const g = on(i * piece);
    for (const s of [-1, 1]) {
      g.bar([s * 2.1, rope, 0], [s * 2.1, rope, piece], 0.03, 0x26292d, 4);
      if ((i + (s > 0 ? 1 : 0)) % 2) continue;
      g.bar([s * 2.1, rope, 4], [s * 2.1, rope - 2.6, 4], 0.035, STEEL, 4).box(1.1, 0.06, 0.45, s * 2.1, rope - 4, 4, 0xd8433a).box(1.1, 0.5, 0.06, s * 2.1, rope - 3.9, 4 + s * 0.22, 0xd8433a);
      for (const e of [-1, 1]) g.bar([s * 2.1, rope - 2.6, 4], [s * 2.1 + e * 0.55, rope - 3.95, 4], 0.025, STEEL, 4);
    }
  }
  const s = on(20).p(2.1, 0, 0), e = on(l - 16).p(2.1, 0, 0), p = { x: 12756.5, z: 31290.5 };
  const b = site.out.at(12754, 31286.5, -1.2);
  for (const k of [-1, 1]) b.box(0.1, 2.1, 0.1, k * 0.9, 0, 0, 0x6a4326);
  lettering(site.signs, b, ['LANOVKA', 'ŽELEZNÁ STUDNIČKA'], 1.9, 0.7, 0, 1.3, 0.07, '#d8433a', '#ffffff', 0, false, 320);
  site.venues.push({ id: 'lift', middle: p, reach: 90, hours: [9, 19], outdoor: true,
    people: [{ x: 12755, z: 31293.5, yaw: -2, seed: 9711, act: 'stand', look: { build: 'm', hairStyle: 'cap', top: 0xd8433a }, lines: [['Sadnúť, sklopiť zábradlie, nekývať nohami. Kto kýva, platí dvakrát.', 'Sit, lower the bar, do not swing your legs. Whoever swings pays twice.']] }],
    errands: [{ ...p, r: 1.7, icon: 'ride', sk: 'Zviezť sa lanovkou', en: 'Take the chairlift', price: 5, seconds: 24, pose: 'sit', at: { x: s[0], z: s[2], y: rope - 4.1, yaw }, to: { x: e[0], z: e[2], y: rope - 4.1 }, hp: 30,
      title: ['ŽELEZNÁ STUDNIČKA A SPÄŤ', 'TO ŽELEZNÁ STUDNIČKA AND BACK'], text: ['Jeden šľap zostal dolu. Veveričky sa tešia.', 'One flip-flop stayed below. The squirrels are delighted.'] }] });
}

function outdoors(site: PlaceSite): void {
  const t = site.out.at(12911, 31510.5, 0.3);
  t.box(2.1, 0.05, 0.7, 0, 0.74, 0, 0xc98a3c);
  for (const s of [-1, 1]) t.box(2.1, 0.05, 0.28, 0, 0.44, s * 0.68, 0xb9782f).box(0.08, 0.74, 1.3, s * 0.8, 0, 0, 0x6a4326);
  site.addWall(...ends(t, 1), 0.6, 0.8);
  site.venues.push({ id: 'buffet', middle: { x: 12911, z: 31513 }, reach: 80, hours: [9, 20], outdoor: true,
    people: [
      { x: 12913.4, z: 31511.8, yaw: -2, seed: 9721, act: 'sip', look: { build: 'm', tank: true, lower: 'shorts', girth: 1.15 }, lines: [['Na Kamzík chodím kvôli zdraviu. Zdravie má dnes dvanásť stupňov a penu.', 'I come up Kamzík for my health. Today my health is twelve degrees strong and has a head on it.']] },
      { x: 12908.4, z: 31512.6, yaw: 1.8, seed: 9724, act: 'chat', look: { build: 'f', hairStyle: 'cap' }, lines: [['Kamzíka som tu nevidela ani jedného. Zato cyklistov dvesto.', 'I have not seen a single chamois here. But two hundred cyclists.']] },
    ],
    errands: [{ x: 12911, z: 31513.6, r: 1.6, icon: 'pot', sk: 'Dať si klobásu v bufete Kamzík', en: 'Have a sausage at the Kamzík buffet', price: 5, seconds: 5, hp: 35, title: ['TÚRA SPLNENÁ', 'HIKE COMPLETED'], text: ['Od parkoviska k bufetu: 90 metrov. Do denníka píšeš deväť kilometrov.', 'From the car park to the buffet: 90 metres. In your diary you write nine kilometres.'] }] });
  site.venues.push({ id: 'hospital', middle: { x: 12312, z: 33361 }, reach: 80, outdoor: true,
    people: [{ x: 12314, z: 33363, yaw: -2, seed: 9731, act: 'stand', look: { build: 'f', top: 0xf4f6f8, accent: 0x4fb3d9 }, lines: [['Parkovisko je plné od osemdesiateho ôsmeho. Helikoptéra sa pýta, či by nemohla na trávnik.', 'The car park has been full since eighty-eight. The helicopter is asking whether it may use the lawn.']] }],
    errands: [{ x: 12310.4, z: 33363, r: 1.6, icon: 'heart', sk: 'Čakať na pohotovosti', en: 'Wait at casualty', price: 2, seconds: 9, hp: 60, title: ['ĎALŠÍ, PROSÍM!', 'NEXT, PLEASE!'], text: ['Kým si sa dostal na rad, prešlo to samo.', 'By the time it was your turn it had healed by itself.'] }] });
  // The studios themselves are gone; where the crew stands is a guess
  const f = site.out.at(13130.5, 32741, -1.3);
  for (const a of [0, 2.1, 4.2]) f.bar([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1.25, 0], 0.03, 0x26292d, 5);
  f.box(0.24, 0.34, 0.6, 0, 1.25, 0, 0x1c1f24).cyl(0.07, 0.09, 0.02, 0, 1.4, 0.3, 0x26292d).bar([0, 1.42, 0.3], [0, 1.42, 0.5], 0.08, 0x3a3f45, 9).cyl(0.16, 0.16, 0.06, 0, 1.6, -0.14, 0x26292d, 12).cyl(0.16, 0.16, 0.06, 0, 1.6, 0.16, 0x26292d, 12);
  site.addWall(...ends(f, 0.5), 0.5, 1.5);
  site.venues.push({ id: 'film', middle: { x: 13131, z: 32744 }, reach: 80, hours: [8, 20], outdoor: true,
    people: [{ x: 13132.4, z: 32743, yaw: -2.4, seed: 9741, act: 'chat', look: { build: 'm', beard: true, glasses: true, hairStyle: 'cap' }, lines: [['Točíme komédiu z dediny. Hľadáme niekoho, kto vie presvedčivo krútiť hlavou nad susedmi.', 'We are shooting a village comedy. We need somebody who can shake their head at the neighbours convincingly.']] }],
    errands: [{ x: 13130, z: 32745, r: 1.7, icon: 'photo', sk: 'Zahrať si vo filme na Kolibe', en: 'Play in a film on Koliba', strokes: 7, pose: 'throw', earn: 25, title: ['KLAPKA, SEDEMNÁSTY RAZ!', 'TAKE SEVENTEEN!'], text: ['Hráš susedu, čo klebetí cez plot. Režisér plače od smiechu. Alebo od zúfalstva.', 'You play the woman gossiping over the fence. The director weeps with laughter. Or despair.'] }] });
  site.venues.push({ id: 'halt', middle: { x: 15300, z: 31262 }, reach: 80, hours: [4, 24], outdoor: true,
    people: [{ x: 15302, z: 31264, yaw: -2, seed: 9751, act: 'stand', look: { build: 'f', glasses: true }, lines: [['Vinohrady. Vinohrad nikde, zato vlakov ako strapcov.', 'Vinohrady means vineyards. No vineyard in sight, but trains grow here like grapes.']] }],
    errands: [{ x: 15298.6, z: 31264, r: 1.6, icon: 'train', sk: 'Čítať cestovný poriadok vo Vinohradoch', en: 'Read the timetable at Vinohrady', seconds: 4, title: ['BRATISLAVA-VINOHRADY', 'BRATISLAVA-VINOHRADY'], text: ['Na hlavnú stanicu šesť minút. Čakanie na vlak: pätnásť.', 'Six minutes to the main station. Fifteen of waiting for the train.'] }] });
}

export const KOLIBA: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  bare: new Set(),
  signed: new Set(['Slamená búda']),
  build(site) {
    inn(site);
    tower(site);
    chairlift(site);
    outdoors(site);
  },
};
