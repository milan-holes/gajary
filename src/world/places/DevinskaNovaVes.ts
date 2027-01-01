import { lettering } from '../Lettering';
import { cyklomost } from '../landmarks/Cyklomost';
import { scar } from '../landmarks/Crag';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Devínska Nová Ves. Outlines are measured. Published (see the wiki): Croats settled the village in the sixteenth century and have a museum and a yearly festival
 * here, the sand of Sandberg holds some 300 kinds of sea animals, sharks among them. The pubs are on the map with their names. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  jumba: { sk: 'Piváreň u Jumba', en: 'Beer hall U Jumba', b: 170454333, door: [3612.2, 28972.1], x0: -2.5, x1: 2.5, deep: 11, top: 2.7, floor: 0x6a4a30, wall: 0xe6d8b0 },
  pub64: { sk: 'Pub 64', en: 'Pub 64', b: 170446193, door: [3660.15, 28351.4], x0: -2.9, x1: 2.9, deep: 10, top: 2.8, floor: 0x5a3c28, wall: 0x6f3b34, frame: 0x26292d },
  museum: { sk: 'Múzeum kultúry Chorvátov', en: 'Museum of Croatian culture', b: 170446187, door: [3691.4, 28333.9], x0: -7, x1: 7, deep: 10.6, top: 3, floor: 0xb08a5c, wall: 0xf4f0e4, frame: 0x6a4326 },
} satisfies Record<string, RoomPlan>;

const OAK = 0x6a4326, SAND = [0xd6c08a, 0xe8d6a6, 0xcdb47c, 0xecdcae, 0xdcc892];

function jumba(site: PlaceSite): void {
  const d = openRoom(site, 'jumba', ROOMS.jumba);
  if (!d) return;
  const { g } = d;
  d.board('U JUMBA', 2.4, 0.55, 0, 2.95, '#2f4a7a', '#f6e6b8');
  d.desk(-2.3, 0.9, -8.6, OAK, 0x8a5c36).table(-1.5, -2.6).table(-1.5, -5.4).lights([0], [-2.6, -6.4, -9.6], 2.6);
  // Grey elephant on the shelf with a hat and a half-litre
  g.box(1.2, 0.06, 0.4, 1.2, 1.3, -10.7, OAK).ball(0.3, 1.2, 1.62, -10.6, 0x8d9398, 0.9, 10).ball(0.2, 1.2, 1.85, -10.35, 0x8d9398, 1, 9);
  for (const s of [-1, 1]) g.ball(0.18, 1.2 + s * 0.24, 1.9, -10.42, 0x7a8086, 1, 8).ball(0.02, 1.2 + s * 0.08, 1.9, -10.17, 0x1c1c1c, 1, 5);
  g.bar([1.2, 1.8, -10.16], [1.2, 1.5, -10.02], 0.05, 0x8d9398, 7).cyl(0.14, 0.1, 0.16, 1.2, 2.02, -10.36, 0x2f5a3a, 10);
  d.bar([-0.8, -9.6], 0, [[-1.6, -7.6, 'beer'], [-0.5, -7.6, 'spirit'], [0.5, -7.6, 'sausage']], ['Slon nezabúda. Ani kto mi dlží za minulý piatok.', 'An elephant never forgets. Nor who owes me for last Friday.'], { build: 'm', girth: 1.25, top: 0x2f4a7a, accent: 0xf4f5f5 });
  d.person(-1.2, -3.3, 0, 10201, { act: 'sit', look: { build: 'm', beard: true, hairStyle: 'cap' }, lines: [['Robím na páse. Štyridsať sekúnd na jedno auto. Na jedno pivo tridsať.', 'I work on the line. Forty seconds for one car. Thirty for one beer.']] });
  d.person(-1.2, -6.1, 0, 10204, { act: 'sit', look: { build: 'm', tank: true, girth: 1.15 }, lines: [['Devínska, Devínska... my sme Nová Ves. Hrad nech si nechajú.', 'Devín this, Devín that... we are Nová Ves. They can keep the castle.']] });
  d.venue.hours = [10, 24];
}

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'pub64', ROOMS.pub64);
  if (!d) return;
  const { g } = d;
  d.board('PUB 64', 2.6, 0.6, 0, 3, '#26292d', '#f2c14e');
  d.desk(0.2, 2.7, -6.8, 0x3a2418, 0x8a5c36).table(-1.9, -2.6).table(-1.9, -6.2).lights([-1.4, 1.4], [-2.6, -6.8], 2.7);
  // Fiddles and a tamburitza on the wall
  for (const [i, c] of [0xb8662f, 0x8a3f22, 0xc98a45].entries()) { const x = -2 + i * 0.9; g.ball(0.2, x, 1.62, -9.62, c, 1.2, 10).ball(0.14, x, 1.92, -9.62, c, 1, 9).box(0.05, 0.55, 0.05, x, 2, -9.58, 0x2a1c14); }
  d.bar([1.4, -8], 0, [[0.6, -5.8, 'beer'], [1.5, -5.8, 'wine'], [2.4, -5.8, 'kofola']], ['Prečo šesťdesiatštyri? Lebo toľko je číslo domu. Ale hovoríme, že toľko druhov piva.', 'Why sixty-four? Because that is the house number. But we say it is how many beers we have.'], { build: 'f', top: 0x26292d, accent: 0xf2c14e, hairStyle: 'bun' });
  d.person(-1.6, -3.3, 0, 10211, { act: 'sit', look: { build: 'm', hairStyle: 'long' }, lines: [['Hrám na tamburicu. Susedia už predali dom.', 'I play the tamburitza. The neighbours have sold their house.']] });
  d.errand(-0.4, -8.2, { r: 1.4, icon: 'radio', sk: 'Zahrať na tamburici', en: 'Play the tamburitza', strokes: 9, pose: 'spoon', earn: 11, title: ['CELÝ PUB SPIEVA', 'THE WHOLE PUB SINGS'], text: ['Každý inú pieseň. Ale nahlas.', 'Each a different song. But loudly.'] });
  d.venue.hours = [14, 24];
}

function museum(site: PlaceSite): void {
  const d = openRoom(site, 'museum', ROOMS.museum);
  if (!d) return;
  const { g } = d;
  d.board('MÚZEUM KULTÚRY CHORVÁTOV', 6, 0.55, 0, 3.15, '#f4f1e6', '#8a2f2f');
  d.cabinet(2, 2, 0.5, -5, -10.2, OAK, 0xcfe6f2).cabinet(2, 2, 0.5, 5, -10.2, OAK, 0xcfe6f2).clothes(-5.9, -4.4, 2.6, [0xf4f1e6, 0xb8443a, 0x2f4a7a, 0xf4f1e6, 0xc8352c]).lights([-4, 0, 4], [-2.6, -7.4], 2.9);
  // Loom with a red pattern, and a painted chest
  for (const s of [-1, 1]) g.box(0.1, 1.5, 0.1, 4.6 + s * 0.8, 0, -5.4, OAK).box(0.1, 1.5, 0.1, 4.6 + s * 0.8, 0, -4, OAK).box(0.1, 0.1, 1.5, 4.6 + s * 0.8, 1.45, -4.7, OAK);
  g.box(1.5, 0.03, 1.3, 4.6, 0.85, -4.7, 0xf4f1e6).box(1.7, 0.1, 0.1, 4.6, 1.5, -4.7, OAK);
  for (let i = 0; i < 5; i++) g.box(1.5, 0.035, 0.1, 4.6, 0.851, -5.2 + i * 0.24, 0xb8443a);
  const c = g.p(4.6, 0, -4.7);
  site.addWall(c[0] - 0.7, c[2], c[0] + 0.7, c[2], 1.5, 1.5);
  g.box(1.5, 0.7, 0.7, 0, 0, -10, 0x2f5a7a).box(1.56, 0.1, 0.76, 0, 0.7, -10, OAK);
  for (const s of [-1, 1]) g.ball(0.14, s * 0.4, 0.38, -9.67, 0xe8b23a, 0.3, 8);
  d.sign(['PRIŠLI SME V 16. STOROČÍ', 'NA CHVÍĽU.'], 2.8, 0.8, 0, 1.5, -10.5, '#f4f1e6', '#8a2f2f');
  d.person(-1.8, -6.4, 0.5, 10221, { act: 'chat', look: { build: 'f', hairStyle: 'scarf', lower: 'skirt', top: 0xf4f1e6, accent: 0xb8443a }, lines: [['Naši prišli z Chorvátska pred päťsto rokmi. K moru sa odvtedy vraciame každé leto. Autom a s rezňami.', 'Our people came from Croatia five hundred years ago. Since then we go back to the sea every summer. By car, with schnitzels.'], ['Priezvisko na -ić tu má každý druhý. Ten prvý je zo Záhoria.', 'Every second person here has a surname ending in -ić. The first one is from Záhorie.']] });
  d.errand(2.9, -4.4, { r: 1.5, icon: 'pencil', sk: 'Tkať na krosnách', en: 'Weave at the loom', strokes: 10, pose: 'milk', earn: 14, title: ['TRI CENTIMETRE PLÁTNA', 'THREE CENTIMETRES OF CLOTH'], text: ['Na trenky to ešte nie je, ale vreckovka sa rysuje.', 'Not enough for underpants yet, but a handkerchief is taking shape.'] });
  d.errand(1.6, -9, { r: 1.5, icon: 'dance', sk: 'Naučiť sa chorvátske kolo', en: 'Learn the Croatian round dance', seconds: 7, hp: 15, title: ['V KOLE', 'IN THE ROUND'], text: ['Doľava, doľava, doprava. Ty: doprava, skriňa, doľava.', 'Left, left, right. You: right, cupboard, left.'] });
  d.venue.hours = [9, 18];
}

/** Cliffs of sand over the path: where the sand lies open is seen in the aerial photo, height and layers are estimated. */
function sandberg(site: PlaceSite): void {
  scar(site, [3698, 29634], [3730, 29622], 6, SAND);
  scar(site, [3668, 29704], [3646, 29713], 4.6, SAND);
  const s = { x: 3694, z: 29641 }, g = site.out.at(s.x, s.z, -0.6);
  // Board, and a sandpit with a find
  for (const e of [-1, 1]) g.box(0.1, 1.9, 0.1, e * 0.9, 0, 0, OAK);
  lettering(site.signs, g, ['SANDBERG', 'TU BOLO MORE', 'PLAVKY SI TREBA PRINIESŤ'], 1.9, 1, 0, 1.2, 0.07, '#5c3a20', '#f6e6b8', 0, false, 384);
  site.addWall(...ends(g, 0.95), 0.15, 2);
  const on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  g.cyl(1.1, 0.9, 0.12, 2.6, 0, 1.2, SAND[0], 14);
  g.bar([2.42, 0.1, 1.2], [2.42, 0.4, 1.15], 0.07, 0x4a4640, 3);
  site.venues.push({ id: 'sandberg', middle: { x: 3694, z: 29645 }, reach: 90, hours: [6, 21], outdoor: true,
    people: [
      { ...on(4.2, 0.6), yaw: -1.4, seed: 10231, act: 'chat', look: { build: 'm', glasses: true, beard: true, hairStyle: 'cap', lower: 'shorts' }, lines: [['Pred štrnástimi miliónmi rokov tu plávali žraloky. Dnes tu plávam v dôkazoch.', 'Fourteen million years ago sharks swam here. Today I swim in the evidence.']] },
      { ...on(-2.6, 1.4), yaw: 1.1, seed: 10234, act: 'stand', look: { build: 'f', lower: 'shorts', hairStyle: 'long' }, lines: [['Sľúbil mi more. Toto je pláž bez mora. Ale je zadarmo.', 'He promised me the sea. This is a beach without one. But it is free.']] },
    ],
    errands: [
      { ...on(2.6, 2.8), r: 1.6, icon: 'search', sk: 'Hľadať žraločí zub', en: 'Look for a shark’s tooth', strokes: 9, pose: 'kneel', earn: 13, title: ['ŽRALOČÍ ZUB!', 'A SHARK’S TOOTH!'], text: ['Odovzdal si ho múzeu. Ten druhý bol tvoj vlastný.', 'You handed it in to the museum. The other one was your own.'] },
      { ...on(0, 2.2), r: 1.2, icon: 'eye', sk: 'Pozerať sa na Rakúsko', en: 'Look at Austria', seconds: 6, pose: 'photo', hp: 15, title: ['SCHLOSSHOF A LÚKY', 'SCHLOSSHOF AND MEADOWS'], text: ['Za riekou je všetko rovné. Aj trávnik. Hlavne trávnik.', 'Beyond the river everything is level. The lawn too. Especially the lawn.'] },
    ] });
}

function bridge(site: PlaceSite): void {
  cyklomost(site);
  const g = site.out.at(3352, 28511, 2.9);
  for (const s of [-1, 1]) g.box(0.1, 1.9, 0.1, s * 0.95, 0, 0, 0x5b6166);
  lettering(site.signs, g, ['CYKLOMOST SLOBODY', 'DO RAKÚSKA 955 m', 'PO ŠPRICER A SPÄŤ'], 2, 1, 0, 1.2, 0.07, '#24445f', '#ffffff', 0, false, 384);
  site.addWall(...ends(g, 1), 0.15, 2);
  const on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'bridge', middle: { x: 3352, z: 28506 }, reach: 90, hours: [6, 22], outdoor: true,
    people: [
      { ...on(-2.2, 0.6), yaw: 2.4, seed: 10241, act: 'chat', look: { build: 'm', lower: 'shorts', girth: 1.2, hairStyle: 'cap', top: 0xd8342c }, lines: [['Bicykel za štyri tisíc, dres za tristo. A idem päťsto metrov na pivo.', 'A bike for four thousand, a jersey for three hundred. And I ride five hundred metres for a beer.'], ['O mene mosta hlasovali ľudia. Úradom sa výsledok nepáčil, tak je to most slobody.', 'People voted on the name of the bridge. The offices did not like the result, so it is the bridge of freedom.']] },
    ],
    errands: [{ ...on(0.4, 1.9), r: 1.6, icon: 'bicycle', sk: 'Nafúkať duše cyklistom', en: 'Pump up tyres for cyclists', strokes: 8, pose: 'press', earn: 10, title: ['TVRDÉ AKO KAMEŇ', 'HARD AS ROCK'], text: ['Tretia duša praskla. To bol jednoznačne výrobca.', 'The third tube burst. That was clearly the manufacturer’s fault.'] }] });
}

/** Before the station, and at the gate of the car works. */
function streets(site: PlaceSite): void {
  site.venues.push({ id: 'station', middle: { x: 3926, z: 27612 }, reach: 80, hours: [4, 24], outdoor: true,
    people: [
      { x: 3923.5, z: 27613, yaw: 1.2, seed: 10251, act: 'stand', look: { build: 'm', hairStyle: 'cap', top: 0x3a5a7a }, lines: [['Vlak do Malaciek ide hneď. „Hneď“ je na železnici presný pojem. Znamená potom.', 'The train to Malacky comes at once. “At once” is an exact term on the railway. It means later.']] },
      { x: 3925, z: 27615.6, yaw: 2.6, seed: 10254, act: 'chat', look: { build: 'f', glasses: true }, lines: [['Z Devínskej do centra vlakom za dvanásť minút. Autom ťa za dvanásť minút pustia zo sídliska.', 'From Devínska to the centre in twelve minutes by train. By car, twelve minutes get you out of the estate.']] },
    ],
    errands: [{ x: 3927.5, z: 27612.4, r: 1.5, icon: 'train', sk: 'Čítať cestovný poriadok', en: 'Read the timetable', seconds: 4, title: ['DEVÍNSKA NOVÁ VES', 'DEVÍNSKA NOVÁ VES'], text: ['Jedna koľaj do Malaciek, druhá na hlavnú stanicu, zvyšných dvadsať je na ozdobu.', 'One track to Malacky, one to the main station, the other twenty are for decoration.'] }] });
  site.venues.push({ id: 'works', middle: { x: 4917, z: 25582 }, reach: 80, hours: [5, 23], outdoor: true,
    people: [
      { x: 4917, z: 25581, yaw: -1, seed: 10261, act: 'chat', look: { build: 'm', top: 0x4a5a6a, accent: 0xd5dbdf }, lines: [['Ranná končí o druhej. O druhej päť je plná zastávka aj krčma.', 'The early shift ends at two. At five past two the bus stop is full, and so is the pub.']] },
      { x: 4918.6, z: 25583.6, yaw: -2.4, seed: 10264, act: 'stand', look: { build: 'f', top: 0x4a5a6a, accent: 0xd5dbdf, hairStyle: 'bun' }, lines: [['Celý deň montujem autá za stotisíc. Domov idem autobusom.', 'All day I put together cars worth a hundred thousand. I go home by bus.']] },
    ],
    errands: [{ x: 4915.6, z: 25583.6, r: 1.5, icon: 'wrench', sk: 'Odrobiť zmenu na páse', en: 'Work a shift on the line', strokes: 12, pose: 'press', earn: 24, title: ['KONIEC ZMENY', 'END OF THE SHIFT'], text: ['Zostala ti jedna skrutka. Nikomu to nehovor.', 'You have one screw left over. Tell nobody.'] }] });
}

export const DEVINSKA_NOVA_VES: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  bare: new Set(),
  signed: new Set(['Piváreň u Jumba', 'Pub 64', 'Múzeum kultúry Chorvátov na Slovensku']),
  build(site) {
    jumba(site);
    pub(site);
    museum(site);
    sandberg(site);
    bridge(site);
    streets(site);
  },
};
