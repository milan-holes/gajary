import { nave } from './Fittings';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and squares of Bratislava – Záhorská Bystrica. Outlines are measured. Published (see the wiki): the church of Saints Peter and Paul, the fair called Hrubé hody, the first mention of
 * 1314 under the name Pistrich. That a television station has its studios by the main road is on the map. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  church: { sk: 'Kostol sv. Petra a Pavla', en: 'Church of Saints Peter and Paul', b: 49173429, door: [8497.4, 25077.2], w: 1.9, thick: 7.4, oak: true, x0: -6, x1: 6, deep: 20, top: 8.8, floor: 0xcabda4, wall: 0xf6efdf },
  pub: { sk: 'Hostinec U Muchu', en: 'U Muchu pub', b: 135758567, door: [8672.7, 25069.5], x0: -8, x1: 8, deep: 11, top: 3, oak: true, floor: 0x8f6a48, wall: 0xf1e6c8 },
} satisfies Record<string, RoomPlan>;

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'pub', ROOMS.pub);
  if (!d) return;
  const { g } = d;
  d.board('U MUCHU', 3.6, 0.7, 0, 3.6, '#5a2f22', '#f6e6b8');
  d.desk(2.6, 7.4, -7.6, 0x5a3a26, 0x8a5c36).table(-5.6, -2.8).table(-5.6, -6.4).table(-1.8, -4.6).table(4.6, -2.8);
  d.cabinet(3.6, 1.9, 0.35, 5, -10.7, 0x5a3a26, 0xcfe6f2).lights([-4.5, 0, 4.5], [-3, -7.5], 2.9).window(-4.5, 0, 3.6, 1.3, 1, Math.PI).window(4.5, 0, 3.6, 1.3, 1, Math.PI);
  // The fly of the name, as a hunting trophy on a shield
  const y = 2.05, z = -10.86;
  g.box(0.9, 1, 0.06, -4.6, y - 0.5, z, 0x6a4326).ball(0.2, -4.6, y - 0.05, z + 0.2, 0x26282c, 1.25, 9).ball(0.13, -4.6, y + 0.27, z + 0.22, 0x26282c, 1, 8);
  for (const s of [-1, 1]) {
    g.ball(0.08, -4.6 + s * 0.09, y + 0.3, z + 0.31, 0xb5382c, 1, 7).bar([-4.6 + s * 0.08, y + 0.08, z + 0.24], [-4.6 + s * 0.4, y - 0.38, z + 0.14], 0.07, 0xcfe0e6, 5);
    for (const k of [0, 1, 2]) g.bar([-4.6 + s * 0.15, y - 0.12 + k * 0.1, z + 0.2], [-4.6 + s * 0.36, y - 0.3 + k * 0.17, z + 0.05], 0.014, 0x26282c, 4);
  }
  d.sign('ULOVENÁ 1987, VÁHA NEUVEDENÁ', 2.6, 0.24, -4.6, 1.3, -10.84, '#5a3a26', '#f6e6b8');
  d.bar([5, -8.8], 0, [[3.2, -6.5, 'beer'], [4.2, -6.5, 'spirit'], [5.2, -6.5, 'sausage'], [6.4, -6.5, 'kofola']], ['Mucha v pive? To je podnikový maskot. Priplácať netreba.', 'A fly in your beer? That is the house mascot. No extra charge.'], { build: 'm', girth: 1.2, top: 0xf4f5f5, accent: 0x5a2f22 });
  d.person(-5.3, -3.5, 0, 8101, { act: 'sit', look: { build: 'm', hairStyle: 'cap' }, lines: [['My nie sme Blavaci. My sme Bystričania. Blavák je sused, ten sa prisťahoval v dvetisícom.', 'We are no city folk. We are from Bystrica. City folk is the neighbour, he moved here in 2000.']] });
  d.person(-1.5, -5.3, 0, 8104, { act: 'sit', look: { build: 'm', girth: 1.15 }, lines: [['Cez pole mi postavili dvesto domov. Všetci chceli ticho na dedine. A všetci majú kosačku.', 'They built two hundred houses across my field. They all wanted village quiet. And they all own a lawnmower.']] });
  d.venue.hours = [10, 24];
}

/** The square before the church: news of the village, and cakes for the fair. */
function square(site: PlaceSite): void {
  const t = site.out.at(8456, 25071.8, 0);
  for (const x of [-0.9, 0.9]) for (const z of [-0.3, 0.3]) t.box(0.06, 0.74, 0.06, x, 0, z, 0x6a4326);
  t.box(2, 0.05, 0.8, 0, 0.74, 0, 0xf4f1e6).box(2.04, 0.3, 0.02, 0, 0.5, 0.41, 0xb8443a);
  for (let i = 0; i < 6; i++) t.cyl(0.13, 0.13, 0.05, -0.75 + i * 0.3, 0.79, (i % 2) * 0.24 - 0.12, i % 2 ? 0x6a3a2a : 0xe0b860, 10);
  const a = t.p(-1, 0, 0), b = t.p(1, 0, 0), behind = t.p(0, 0, -0.9), before = t.p(0, 0, 1.3);
  site.addWall(a[0], a[2], b[0], b[2], 0.8, 0.9);
  site.venues.push({ id: 'square', middle: { x: 8462, z: 25075 }, reach: 80, hours: [7, 21], outdoor: true,
    people: [
      { x: behind[0], z: behind[2], yaw: 0, seed: 8201, act: 'stand', look: { build: 'f', hairStyle: 'scarf', top: 0x7a4a7a }, lines: [['Koláče na hrubé hody! Kto nezje tri, toho neuznáme za domáceho.', 'Cakes for the big fair! Whoever does not eat three will never pass for a local.']] },
      { x: 8463.6, z: 25073.4, yaw: -1.5, seed: 8204, act: 'chat', look: { build: 'm', hairStyle: 'cap' }, lines: [['Roku 1314 nás písali Pistrich. Dnes nás píšu na blok. Parkovanie na chodníku.', 'In 1314 they wrote us down as Pistrich. Today they write us down for tickets. Parking on the pavement.']] },
      { x: 8461.8, z: 25073.3, yaw: 1.6, seed: 8207, act: 'chat', look: { build: 'f' }, lines: [['Novým sa nepáčia zvony. Ráno o šiestej. Kohút im vadí tiež. A traktor. Ale vajíčka chcú domáce.', 'The newcomers do not like the bells. Six in the morning. Nor the rooster. Nor the tractor. But eggs they want home-laid.']] },
    ],
    errands: [{ x: before[0], z: before[2], r: 1.6, icon: 'pot', sk: 'Ochutnať hodové koláče', en: 'Taste the fair cakes', price: 2, seconds: 5, pose: 'spoon', hp: 40, title: ['TRETÍ KOLÁČ!', 'THE THIRD CAKE!'], text: ['Uznaný za domáceho. Papiere netreba.', 'Accepted as a local. No papers needed.'] }] });
}

/** Extras wanted for a serial without end. */
function studio(site: PlaceSite): void {
  const x = 7861, z = 25738, c = site.out.at(x - 4.5, z - 3.5, 0.9);
  for (const a of [0, 2.1, 4.2]) c.bar([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1.25, 0], 0.03, 0x2b2f33, 5);
  c.box(0.3, 0.34, 0.6, 0, 1.25, 0, 0x26292d).cyl(0.11, 0.11, 0.04, 0, 1.62, -0.1, 0x3a3f45, 10).bar([0, 1.42, 0.3], [0, 1.42, 0.5], 0.08, 0x111315, 8);
  const p = c.p(0, 0, 0), man = c.p(-0.2, 0, -0.9);
  site.addWall(p[0] - 0.3, p[2], p[0] + 0.3, p[2], 0.6, 1.6);
  site.venues.push({ id: 'studio', middle: { x, z }, reach: 80, hours: [6, 22], outdoor: true,
    people: [
      { x: man[0], z: man[2], yaw: 0.9, seed: 8301, act: 'stand', look: { build: 'm', hairStyle: 'cap', top: 0x26292d }, lines: [['Ticho, točíme! … Dobre, ten traktor tam necháme. Je autentický.', 'Quiet, we are rolling! … Fine, leave the tractor in. It is authentic.']] },
      { x: x + 2.4, z: z + 1.6, yaw: -2.2, seed: 8304, act: 'chat', look: { build: 'f', glasses: true }, lines: [['V tomto seriáli som umrela už dvakrát. Raz ako sestra, raz ako svokra.', 'I have died in this serial twice. Once as a nurse, once as a mother-in-law.']] },
    ],
    errands: [{ x, z, r: 1.8, icon: 'radio', sk: 'Zahrať si kompars v nekonečnom seriáli', en: 'Be an extra in the endless serial', seconds: 7, pose: 'photo', earn: 20, title: ['EPIZÓDA 4 812', 'EPISODE 4,812'], text: ['Tvoja rola: muž s rožkom v pozadí. Kritika mlčí dojatím.', 'Your part: person with a roll in the background. The critics are speechless.'] }] });
}

export const ZAHORSKA_BYSTRICA: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  bare: new Set(),
  signed: new Set(['U Muchu']),
  build(site) {
    const d = openRoom(site, 'church', ROOMS.church);
    if (d) nave(d, 'apostles', 0x8a5c36);
    pub(site);
    square(site);
    studio(site);
  },
};
