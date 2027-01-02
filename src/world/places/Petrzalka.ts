import { ufoBridge } from '../landmarks/Bratislava';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import { buildMall, mallRoom } from './Mall';
import { AUPARK, GALERIA } from './Malls';

/**
 * Rooms and grounds of Bratislava – Petržalka. Outlines are measured; the viewpoint over the SNP bridge, the inn Leberfinger and the spire in the Janko Kráľ park are real, their insides,
 * prices and everybody one meets are invented.
 */
const ROOMS = {
  leberfinger: { sk: 'Hostinec Leberfinger', en: 'Leberfinger inn', b: 27280677, door: [13555, 36736.5], x0: -9, x1: 9, deep: 9.4, top: 3.3, oak: true, floor: 0x9a6a44, wall: 0xf4ead0, ceiling: 0xe2d2ac },
} satisfies Record<string, RoomPlan>;

function inn(site: PlaceSite): void {
  const d = openRoom(site, 'leberfinger', ROOMS.leberfinger);
  if (!d) return;
  const { g } = d;
  d.board('LEBERFINGER', 5, 0.8, 0, 3.9, '#5a2f22', '#f6e6b8');
  d.desk(3.6, 8, -6.6, 0x5a3a26, 0x8a5c36).table(-6.6, -2.6, 0x8a5c36, 0xf4f1e6).table(-3, -2.6, 0x8a5c36, 0xf4f1e6).table(-6.6, -6.2, 0x8a5c36, 0xf4f1e6).table(-3, -6.2, 0x8a5c36, 0xf4f1e6);
  d.cabinet(3, 1.9, 0.35, 6, -9.1, 0x5a3a26, 0xcfe6f2).lights([-5, 0, 5], [-3, -6.5], 3.1).window(-5, 0, 4, 1.4, 1, Math.PI).window(5, 0, 4, 1.4, 1, Math.PI);
  g.cyl(0.5, 0.5, 0.9, 1.2, 0, -8.4, 0x6a4326, 12).cyl(0.52, 0.52, 0.08, 1.2, 0.3, -8.4, 0x33363a, 12);
  d.fit.solid(1.2, -8.4, 1, 1, 1);
  d.bar([6, -7.6], 0, [[4.3, -5.4, 'schnitzel'], [5.3, -5.4, 'beer'], [6.3, -5.4, 'wine'], [7.3, -5.4, 'coffee']], ['U nás vraj sedel Napoleon. Neplatil. Odvtedy chceme vopred.', 'They say Napoleon sat here. He did not pay. Since then we ask for it in advance.']);
  d.person(-6.9, -3.3, 0, 7601, { act: 'sit', look: { build: 'm', girth: 1.2 }, lines: [['Do mesta? Cez most? To ako na dovolenku?', 'Into town? Over the bridge? Like on holiday?']] });
  d.person(-2.7, -6.9, 0, 7604, { act: 'sit', look: { build: 'f' }, lines: [['Petržalka bola kedysi dedina s marhuľami. Teraz je to dedina s výťahmi.', 'Petržalka used to be a village with apricots. Now it is a village with lifts.']] });
  d.venue.hours = [10, 24];
}

/** Lift to the viewpoint on the saucer: for a while one stands up there. */
function ufo(site: PlaceSite): void {
  const g = site.out.at(13347, 36734, -2.4);
  g.box(3, 2.9, 3, 0, 0, 0, 0xd6dad8).box(1.5, 2.2, 0.1, 0, 0, 1.52, 0x2b3640).box(3.4, 0.2, 3.4, 0, 2.9, 0, 0x8d9594);
  site.addWall(...ends(g, 1.5), 3, 3);
  const door = g.p(0, 0, 2.6), up = { x: 13330, z: 36702, y: 91.5, yaw: Math.PI };
  site.venues.push({ id: 'ufo', middle: { x: door[0], z: door[2] }, reach: 60, outdoor: true,
    people: [{ x: door[0] + 1.8, z: door[2] + 0.6, yaw: 1, seed: 7701, act: 'stand', look: { build: 'm', top: 0x22303c, accent: 0xd6dad8 }, lines: [['Výťah ide tou ľavou nohou. V pravej sú schody. 430. Radím výťah.', 'The lift runs in the left leg. In the right one there are stairs. 430 of them. Take the lift.']] }],
    errands: [{ x: door[0], z: door[2], r: 1.8, icon: 'eye', sk: 'Vyviezť sa na vyhliadku UFO', en: 'Ride up to the UFO viewpoint', price: 12, seconds: 16, pose: 'photo', at: up, hp: 20, title: ['95 METROV NAD DUNAJOM', '95 METRES ABOVE THE DANUBE'], text: ['Mimozemšťania nikde. Len účet za kávu je mimozemský.', 'No aliens anywhere. Only the price of the coffee is out of this world.'] }] });
}

/** Life between the blocks of flats. */
function estate(site: PlaceSite): void {
  const { out, addWall } = site, r = out.at(13600, 39306, 0);
  // Frame for beating carpets, the meeting place of every estate
  for (const s of [-1, 1]) r.cyl(0.05, 0.05, 1.7, s * 1.5, 0, 0, 0x7a7f82, 6);
  r.cyl(0.001, 0.001, 0.01, 0, 0, 0, 0x7a7f82).bar([-1.5, 1.7, 0], [1.5, 1.7, 0], 0.05, 0x7a7f82, 6).box(1.8, 1.5, 0.06, 0, 0.25, 0, 0x8f2f2a).box(1.2, 1, 0.08, 0, 0.5, 0, 0xc9a040);
  addWall(...ends(r, 1.5), 0.2, 1.7);
  const p = out.at(13605, 39300, 0.5);
  p.box(2, 0.08, 0.5, 0, 0.45, 0, 0x7a5a38).box(2, 0.45, 0.06, 0, 0.55, -0.24, 0x7a5a38);
  for (const s of [-1, 1]) p.box(0.08, 0.45, 0.45, s * 0.85, 0, 0, 0x33363a);
  const seat = p.p(-0.4, 0, 0.05);
  site.venues.push({ id: 'estate', middle: { x: 13602, z: 39303 }, reach: 80, outdoor: true,
    people: [
      { x: seat[0], z: seat[2], yaw: 0.5, seed: 7801, act: 'sit', look: { build: 'f', hairStyle: 'scarf' }, lines: [['Ten zo siedmeho nesie tretie pivo. A je len utorok. Ja nič, ja len sedím.', 'The one from the seventh is carrying his third beer. And it is only Tuesday. I say nothing, I just sit.']] },
      { x: 13596.5, z: 39302, yaw: 1.2, seed: 7804, act: 'chat', look: { build: 'm', girth: 1.15, tank: true }, lines: [['Parkujem tu od roku 1989. Nikdy som neodišiel, inak by mi to obsadili.', 'I have been parked here since 1989. I never left, or somebody would take the spot.']] },
      { x: 13598.4, z: 39302.8, yaw: -1.9, seed: 7807, act: 'chat', lines: [['Výťah zase nejde. Kondička zadarmo.', 'The lift is out again. Free fitness.']] },
    ],
    errands: [
      { x: 13600, z: 39307.2, r: 1.6, icon: 'whip', sk: 'Vyprášiť koberec na prašiaku', en: 'Beat a carpet on the frame', strokes: 8, pose: 'throw', earn: 15, title: ['KOBEREC ČISTÝ, OKNÁ ŠPINAVÉ', 'CLEAN CARPET, DIRTY WINDOWS'], text: ['Celý vchod si ťa zapamätal. V zlom.', 'The whole staircase will remember you. Not fondly.'] },
      { x: 13603.4, z: 39298.6, r: 1.5, icon: 'talk', sk: 'Spýtať sa na novinky z vchodu', en: 'Ask for the news of the staircase', seconds: 5, title: ['DOMOVÁ SCHÔDZA', 'RESIDENTS’ MEETING'], text: ['Kto dal kočík pred výťah, kto varí rybu a kto má návštevu. Všetko do piatich minút.', 'Who left a pram at the lift, who cooks fish and who has company. All within five minutes.'] },
    ] });
}

/** The oldest public park of these parts, and the lake where the whole estate swims. */
function outdoors(site: PlaceSite): void {
  site.venues.push({ id: 'park', middle: { x: 13990, z: 37032 }, reach: 90, outdoor: true,
    people: [{ x: 13992, z: 37034, yaw: -1.2, seed: 7901, act: 'chat', look: { build: 'm', glasses: true, beard: true }, lines: [['Tá vežička stála na streche kostola františkánov. Zemetrasenie ju presťahovalo sem.', 'This spire used to stand on the roof of the Franciscan church. An earthquake moved it here.']] }],
    errands: [{ x: 13990, z: 37030, r: 2.4, icon: 'weeds', sk: 'Ľahnúť si do trávy v najstaršom parku', en: 'Lie down in the grass of the oldest park', seconds: 8, pose: 'lie', hp: 35, title: ['POHODA', 'EASE'], text: ['Mravce súhlasia.', 'The ants agree.'] }] });
  site.venues.push({ id: 'lake', middle: { x: 13770, z: 40080 }, reach: 90, outdoor: true,
    people: [
      { x: 13773, z: 40082, yaw: 2.4, seed: 7904, act: 'sip', look: { build: 'm', tank: true, lower: 'shorts' }, lines: [['More? Načo more? Draždiak má všetko. Aj kačice.', 'The sea? What for? Draždiak has everything. Even ducks.']] },
      { x: 13767, z: 40079, yaw: 2.9, seed: 7907, act: 'stand', look: { build: 'f', glasses: true }, lines: [['Deka je moja, voda je obecná.', 'The blanket is mine, the water is public.']] },
    ],
    errands: [{ x: 13770, z: 40082, r: 2, icon: 'sun', sk: 'Opaľovať sa pri Draždiaku', en: 'Sunbathe at Draždiak', seconds: 8, pose: 'lie', hp: 30, title: ['PETRŽALSKÁ RIVIÉRA', 'THE PETRŽALKA RIVIERA'], text: ['Spálený nos, uterák plný piesku. Dovolenka splnená.', 'A burnt nose and a towel full of sand. Holiday done.'] }] });
}

/** The part before the entrance of Aupark is a block on the map; here it is a high roof on posts, so that one gets to the door (guess). */
function portico(site: PlaceSite): void {
  const g = site.out.at(0, 0, 0);
  for (const [x, z] of [[13664.6, 37153.2], [13671, 37152.9], [13683.4, 37154.6], [13696.4, 37155.8]]) {
    g.cyl(0.28, 0.28, 13.2, x, 0, z, 0xc9ced2, 10);
    site.addWall(x - 0.2, z, x + 0.2, z, 0.5, 13);
  }
}

export const PETRZALKA: TownPlaces = {
  rooms: { ...ROOMS, 'aupark-mall': mallRoom(AUPARK), 'galeria-mall': mallRoom(GALERIA) },
  // The saucer on its pylon is drawn below, and its outline on the map hangs over the bridge
  open: new Set([378574918, 123233334, 123233335, 8000004229]),
  bare: new Set([378574918, 123233334, 123233335]),
  signed: new Set(['Leberfinger', 'UFO']),
  build(site) {
    buildMall(site, AUPARK);
    portico(site);
    buildMall(site, GALERIA);
    ufoBridge(site, [36300, 36502]);
    inn(site);
    ufo(site);
    estate(site);
    outdoors(site);
  },
};
