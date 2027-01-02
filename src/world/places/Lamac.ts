import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import { buildMall, mallRoom } from './Mall';
import { BORY } from './Malls';

/**
 * Rooms and squares of Bratislava – Lamač and Dúbravka. Outlines are measured. Published (see the wiki): chapel of 1680 to 1682, the last battle of the war of 1866 on 22 July, fought although an
 * armistice had been signed for noon. The pub is on the map with its name. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  eagle: { sk: 'Eagle’s Pub', en: 'Eagle’s Pub', b: 69026419, door: [9005, 31811.6], x0: -5.2, x1: 5.2, deep: 8, top: 2.8, floor: 0x7a5a40, wall: 0xe8dcb4 },
} satisfies Record<string, RoomPlan>;

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'eagle', ROOMS.eagle);
  if (!d) return;
  const { g } = d;
  d.board('EAGLE’S PUB', 3.4, 0.65, 0, 3.3, '#3a5a2f', '#f6e6b8');
  d.desk(0.6, 4.6, -5.2, 0x5a3a26, 0x8a5c36).table(-3.6, -2.4).table(-3.6, -6).lights([-2.4, 2.4], [-2.4, -6], 2.7);
  d.cabinet(2.4, 1.7, 0.3, 2.6, -7.8, 0x5a3a26, 0xcfe6f2);
  // Stuffed eagle, or rather a well-fed hen with a painted beak
  const z = -7.95, x = -1.4;
  g.box(1.3, 0.5, 0.05, x, 1.25, z, 0x6a4326).ball(0.24, x, 1.95, z + 0.24, 0x5a3c28, 1.2, 9).ball(0.15, x, 2.32, z + 0.28, 0xf4f1e6, 1, 8).bar([x, 2.3, z + 0.4], [x, 2.22, z + 0.56], 0.04, 0xe0a030, 6);
  for (const s of [-1, 1]) g.ball(0.025, x + s * 0.06, 2.36, z + 0.42, 0x1c1c1c, 1, 5).bar([x + s * 0.18, 2.05, z + 0.16], [x + s * 0.75, 2.45, z + 0.08], 0.09, 0x4a3020, 6).bar([x + s * 0.08, 1.4, z + 0.24], [x + s * 0.08, 1.75, z + 0.24], 0.025, 0xe0a030, 5);
  d.bar([2.6, -6.5], 0, [[1.4, -4.2, 'beer'], [2.6, -4.2, 'spirit'], [3.8, -4.2, 'kofola']], ['Ten orol na stene? To bola sliepka. Ale Sliepka pub by neznelo svetovo.', 'That eagle on the wall? It was a hen. But Hen’s Pub would not sound worldly.'], { build: 'm', beard: true, top: 0x3a5a2f, accent: 0xf4f5f5 });
  d.person(-3.3, -3.1, 0, 8401, { act: 'sit', look: { build: 'm', tank: true, girth: 1.2 }, lines: [['V Dúbravke je všetko do kopca. Aj cesta domov z krčmy. Hlavne tá.', 'Everything in Dúbravka is uphill. Even the way home from the pub. Especially that one.']] });
  d.venue.hours = [11, 24];
}

/** On the platform side of the station. */
function halt(site: PlaceSite): void {
  site.venues.push({ id: 'halt', middle: { x: 9327, z: 31347 }, reach: 80, hours: [4, 24], outdoor: true,
    people: [
      { x: 9330, z: 31344.5, yaw: -1.2, seed: 8501, act: 'stand', look: { build: 'f' }, lines: [['Na hlavnú stanicu je to vlakom osem minút. Autom hodinu. Hádaj, čím chodia všetci.', 'It is eight minutes to the main station by train. An hour by car. Guess what everybody takes.']] },
      { x: 9323.6, z: 31346, yaw: 1.3, seed: 8504, act: 'stand', look: { build: 'm', hairStyle: 'cap' }, lines: [['Blumenau. Tak sa Lamač volal po nemecky. Kvetinová lúka. Dnes je tu diaľnica.', 'Blumenau. That was Lamač in German. A meadow of flowers. Now it is a motorway.']] },
    ],
    errands: [{ x: 9326, z: 31349, r: 1.6, icon: 'train', sk: 'Čítať cestovný poriadok', en: 'Read the timetable', seconds: 4, title: ['BRATISLAVA-LAMAČ', 'BRATISLAVA-LAMAČ'], text: ['Jedno nástupište do Malaciek, druhé na hlavnú stanicu. Zmeškal si oba.', 'One platform for Malacky, the other for the main station. You have missed both.'] }] });
}

/** The war that was already over. */
function battle(site: PlaceSite): void {
  const g = site.out.at(9266, 30934, -1.9);
  g.box(2.2, 0.06, 1.1, 0, 0, 0, 0xa9a396);
  // Small cannon of wood for the children
  for (const s of [-1, 1]) g.bar([s * 0.45, 0.42, 0], [s * 0.53, 0.42, 0], 0.42, 0x6a4326, 12);
  g.bar([-0.45, 0.42, 0], [0.45, 0.42, 0], 0.05, 0x3a3f45, 6).bar([0, 0.55, -0.7], [0, 0.85, 1], 0.13, 0x3a3f45, 9).bar([0, 0.45, 0], [0, 0.08, -1.3], 0.07, 0x6a4326, 5);
  site.addWall(...ends(g, 0.6), 1.2, 1);
  const p = g.p(1.9, 0, 0.2), q = g.p(-1.9, 0, 0.3);
  site.venues.push({ id: 'battle', middle: { x: 9266, z: 30934 }, reach: 70, hours: [7, 21], outdoor: true,
    people: [{ x: q[0], z: q[2], yaw: 1, seed: 8601, act: 'chat', look: { build: 'm', beard: true, glasses: true, top: 0x2f4a7a }, lines: [['Dvadsiateho druhého júla 1866. Na poludnie mal byť mier. O jedenástej sa ešte strieľalo. Typický Lamač, všetko na poslednú chvíľu.', 'The twenty-second of July 1866. Peace was due at noon. At eleven they were still shooting. Typical Lamač, everything at the last minute.']] }],
    errands: [{ x: p[0], z: p[2], r: 1.6, icon: 'trophy', sk: 'Dobojovať vojnu z roku 1866', en: 'Finish the war of 1866', strokes: 6, pose: 'throw', earn: 12, title: ['JE POLUDNIE, MIER!', 'IT IS NOON, PEACE!'], text: ['Posledná bitka prusko-rakúskej vojny sa skončila. Zase nikto nevie, kto vyhral.', 'The last battle of the Austro-Prussian war is over. Once more nobody knows who won.'] }] });
}

function estates(site: PlaceSite): void {
  site.venues.push({ id: 'saratov', middle: { x: 8166, z: 30500 }, reach: 80, hours: [7, 21], outdoor: true,
    people: [
      { x: 8168.4, z: 30502, yaw: -2, seed: 8701, act: 'chat', look: { build: 'f', hairStyle: 'scarf' }, lines: [['Idem len po rožky. To hovorím už od rána.', 'I only came for rolls. I have been saying that since morning.']] },
      { x: 8167, z: 30504.4, yaw: 2.4, seed: 8704, act: 'chat', look: { build: 'f', glasses: true }, lines: [['Tá zo štvrtého si kúpila nový gauč. Výťahom nešiel. Celý vchod ho niesol a teraz na ňom sedí sama.', 'The one from the fourth bought a new sofa. It would not fit in the lift. The whole staircase carried it and now she sits on it alone.']] },
    ],
    errands: [{ x: 8165, z: 30497.6, r: 1.6, icon: 'talk', sk: 'Zastaviť sa na klebety', en: 'Stop for gossip', seconds: 5, title: ['O HODINU NESKÔR', 'ONE HOUR LATER'], text: ['Rožky vypredané. Ale vieš všetko o štvrtom poschodí.', 'The rolls are sold out. But you know everything about the fourth floor.'] }] });
  site.venues.push({ id: 'mall', middle: { x: 7985, z: 29050 }, reach: 90, hours: [9, 21], outdoor: true,
    people: [{ x: 7987, z: 29053, yaw: -2, seed: 8801, act: 'stand', look: { build: 'm', girth: 1.1 }, lines: [['Žena šla len vymeniť topánky. To bolo v sobotu.', 'My wife only went to exchange a pair of shoes. That was on Saturday.']] }],
    errands: [{ x: 7983.4, z: 29048, r: 1.7, icon: 'basket', sk: 'Čakať na manželku pred nákupným centrom', en: 'Wait outside the mall with the husbands', seconds: 8, hp: 15, title: ['EŠTE PÄŤ MINÚT', 'JUST FIVE MORE MINUTES'], text: ['Spolok čakajúcich manželov ti dal čestné členstvo.', 'The society of waiting husbands has made you an honorary member.'] }] });
}

export const LAMAC: TownPlaces = {
  rooms: { ...ROOMS, 'bory-mall': mallRoom(BORY) },
  open: new Set(),
  bare: new Set(),
  signed: new Set(["Eagle's PUB"]),
  build(site) {
    buildMall(site, BORY);
    pub(site);
    halt(site);
    battle(site);
    estates(site);
  },
};
