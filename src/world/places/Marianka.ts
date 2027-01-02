import { lettering } from '../Lettering';
import { sides } from '../landmarks/Landmark';
import { nave } from './Fittings';
import { ends } from './Fronts';
import { station } from './Fuel';
import { openRoom, type PlaceSite, type Pt, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Marianka. Published (see the wiki): the legend of the hermit and the pear-wood statue, the Holy Well from which pilgrims fill their bottles, the
 * grotto with its plaques and candles, the Way of the Cross with life-size statues, the small exhibition on slate mining at the third chapel. Outlines are measured. The
 * exact places of the stations, the shape of the grotto and the rooms are estimates or guesses; everybody one meets is invented.
 */
const ROOMS = {
  basilica: { sk: 'Bazilika Narodenia Panny Márie', en: 'Basilica of the Nativity of the Virgin Mary', b: 62086339, door: [10368.1, 24333.7], w: 1.9, thick: 7.2, oak: true, x0: -6.4, x1: 6.4, deep: 35, top: 8.6, floor: 0xcabda4, wall: 0xf6efdf },
  mill: { sk: 'Pútnický mlyn', en: 'Pútnický mlyn inn', b: 606842300, door: [10237.8, 24223.7], x0: -4.2, x1: 11.6, deep: 12, top: 3, floor: 0x9a7350, wall: 0xf2e8d0, frame: 0x5a3a26 },
  tree: { sk: 'Hostinec U zeleného stromu', en: 'U zeleného stromu pub', b: 62086376, door: [10123.9, 24284.1], x0: -8.6, x1: 8.6, deep: 5.9, top: 3, floor: 0x8f6a48, wall: 0xeee2c0, frame: 0x2f6b3a },
} satisfies Record<string, RoomPlan>;

const SLOVNAFT: RoomPlan = { sk: 'Slovnaft Záhorská Bystrica', en: 'Slovnaft Záhorská Bystrica', b: 279394538, door: [8174.8, 24601.5], x0: -7.6, x1: 7.6, deep: 11, top: 3.3 };

const STONE = 0xb9b4a6, WHITE = 0xece8dc, SLATE = 0x4d555c;

/** One way through the valley from the Holy Well back to the grotto, along the paths of the map. */
const WAY: Pt[] = [[10669, 24417], [10649, 24424], [10628, 24426], [10603, 24423], [10587, 24420], [10564, 24414], [10539, 24409], [10518, 24403]];

/** Where the stations of the Way of the Cross stand: evenly along that path on its upper side, looking down on it, and a step aside where a tree is in the way. */
function stations(site: PlaceSite): { x: number; z: number; yaw: number }[] {
  const l = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1])), all = l.reduce((a, b) => a + b, 0);
  return Array.from({ length: 14 }, (_, n) => {
    const near = (site.map.trees ?? []).filter((t) => t[0] > 10490 && t[0] < 10690 && t[1] > 24390 && t[1] < 24440);
    const spots = [0, 1.5, -1.5, 3, -3].map((k) => spot(((n + 0.5) / 14) * all + k));
    const clear = (q: { x: number; z: number }) => Math.min(3, ...near.map((t) => Math.hypot(t[0] - q.x, t[1] - q.z)));
    return spots.reduce((m, q) => (clear(q) > clear(m) + 0.01 ? q : m));
  });
  function spot(along: number): { x: number; z: number; yaw: number } {
    let s = along, i = 0;
    while (s > l[i]) s -= l[i++];
    const [a, b] = [WAY[i], WAY[i + 1]], dx = (b[0] - a[0]) / l[i], dz = (b[1] - a[1]) / l[i];
    // Uphill is the side with the larger Z
    const [nx, nz] = dx < 0 ? [dz, -dx] : [-dz, dx];
    return { x: a[0] + dx * s + nx * 3.4, z: a[1] + dz * s + nz * 3.4, yaw: Math.atan2(-nx, -nz) };
  }
}

function calvary(site: PlaceSite): void {
  const all = stations(site);
  all.forEach((q, n) => {
    const g = site.out.at(q.x, q.z, q.yaw), last = n > 11;
    g.box(3, 0.55, 1.5, 0, 0, 0, STONE).box(2.7, 0.15, 1.3, 0, 0.55, 0, 0xcdc8ba);
    /** Life-size figure in a long robe; `bow` bends it forward. */
    const figure = (x: number, z: number, bow: number, h = 1.25) => g.cyl(0.26, 0.16, h, x, 0.7, z, WHITE, 9).box(0.46, 0.2, 0.24, x, 0.6 + h, z + bow * 0.5, WHITE).ball(0.13, x, 0.98 + h - bow * 0.3, z + bow, WHITE, 1.15, 8);
    if (n === 11) {
      g.box(0.16, 3.2, 0.14, 0, 0.7, -0.2, 0x7a6a52).box(1.7, 0.16, 0.14, 0, 3.1, -0.2, 0x7a6a52).bar([0, 1.5, -0.08], [0, 3, -0.08], 0.13, WHITE, 8).bar([-0.7, 3.2, -0.08], [0, 3, -0.08], 0.05, WHITE, 6).bar([0.7, 3.2, -0.08], [0, 3, -0.08], 0.05, WHITE, 6).ball(0.13, 0, 3.24, -0.02, WHITE, 1.15, 8);
      figure(-1, 0.2, 0.05);
      figure(1, 0.2, 0.05);
    } else if (last) {
      g.box(1.9, 0.5, 0.6, 0, 0.7, 0, 0xcdc8ba).bar([-0.75, 1.3, 0], [0.6, 1.3, 0], 0.15, WHITE, 8).ball(0.13, 0.78, 1.34, 0, WHITE, 1, 8);
      figure(-0.9, -0.4, 0.1);
      figure(0.5, -0.45, 0.12);
    } else {
      figure(0, 0, 0.12 + (n % 3) * 0.06, n % 4 === 2 ? 0.85 : 1.2);
      g.bar([-0.95, 0.85, -0.45], [0.55, 2.35, 0.05], 0.08, 0x7a6a52, 4).bar([0.1, 2.35, -0.35], [0.65, 1.75, 0.1], 0.08, 0x7a6a52, 4);
      figure(n % 2 ? -1.05 : 1.05, -0.1, 0.02);
      if (n % 3) figure(n % 2 ? 1.1 : -1.1, -0.2, 0);
    }
    lettering(site.signs, g, [['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'][n]], 0.6, 0.34, 0, 0.3, 0.77, '#b9b4a6', '#3a352c', 0, false, 64);
    site.addWall(...ends(g, 1.5), 1.5, 2);
  });
  const first = all[0], mid = all[11], before = (q: typeof first) => ({ x: q.x + Math.sin(q.yaw) * 2, z: q.z + Math.cos(q.yaw) * 2, yaw: q.yaw + Math.PI });
  site.venues.push({ id: 'cross', middle: { x: 10600, z: 24420 }, reach: 110, hours: [6, 21], outdoor: true,
    people: [
      { ...before(all[4]), seed: 6101, act: 'stand', look: { build: 'f', hairStyle: 'scarf' }, lines: [['Štrnásť zastavení a šesťdesiatosem kilá. Každý si nesieme svoj kríž.', 'Fourteen stations and a bad knee. We all have our cross to bear.']] },
      { ...before(all[8]), seed: 6104, act: 'chat', lines: [['Prišli sme pešo z Bratislavy. Späť ideme autobusom, to je tiež pokánie.', 'We came on foot from Bratislava. We go back by bus, which is penance too.']] },
    ],
    errands: [
      { ...before(first), r: 1.8, icon: 'church', sk: 'Zastaviť sa na krížovej ceste', en: 'Stop at the Way of the Cross', seconds: 4, pose: 'kneel', at: before(first), hp: 15, title: ['KRÍŽOVÁ CESTA', 'WAY OF THE CROSS'], text: ['Štrnásť zastavení so sochami v životnej veľkosti, postavené v rokoch 1930 až 1936', 'Fourteen stations with life-size statues, built from 1930 to 1936'] },
      { ...before(mid), r: 1.8, icon: 'church', sk: 'Pomodliť sa pri dvanástom zastavení', en: 'Pray at the twelfth station', seconds: 5, pose: 'kneel', at: before(mid), hp: 25, title: ['TICHO V ÚDOLÍ', 'QUIET IN THE VALLEY'] },
    ] });
}

function grotto(site: PlaceSite): void {
  const yaw = -0.217, { out, addWall, signs } = site, g = out.at(10451.8, 24388.6, yaw), spot = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; }, ROCK = [0x8b867a, 0x7a766c, 0x99948a];
  g.box(30, 3.1, 3.6, 0, 0, -2.3, 0x7f7a6f);
  // Rough stones over the whole face, higher over the niche
  for (let i = 0; i < 52; i++) {
    const x = -14.6 + (i % 26) * 1.17, up = i > 25, tall = Math.max(0, 1 - Math.abs(x + 7) / 5);
    if (!up && Math.abs(x + 7) < 1.9) continue;
    g.ball(0.85 + ((i * 7) % 5) * 0.08, x, up ? 2.7 + tall * 1.5 : 0.7, -0.75 - ((i * 3) % 4) * 0.12, ROCK[(i * 5) % 3], up ? 0.8 : 1.15, 7);
  }
  g.box(3.2, 3.1, 0.5, -7, 0, -0.5, 0x2a2823).ball(1.5, -7, 3, -0.6, 0x2a2823, 0.5, 9);
  // Statue in the niche, altar with candles
  g.cyl(0.5, 0.6, 0.9, -7, 0, -0.15, STONE, 10).cyl(0.3, 0.14, 1.35, -7, 0.9, -0.15, 0xf7f5ee, 10).ball(0.14, -7, 2.4, -0.15, 0xe8c7a6, 1.1, 8).ball(0.17, -7, 2.44, -0.2, 0xf7f5ee, 1.1, 8).box(0.1, 0.9, 0.04, -7, 1.1, 0.14, 0x4f86c6);
  g.box(4.4, 0.5, 0.5, -7, 0, 1.3, 0x5b5750);
  for (let i = 0; i < 22; i++) g.cyl(0.05, 0.05, 0.16, -9 + i * 0.19, 0.5, 1.2 + (i % 3) * 0.1, i % 3 ? 0xc8352c : 0xf6f0dc, 6).ball(0.03, -9 + i * 0.19, 0.7, 1.2 + (i % 3) * 0.1, 0xffcf5a, 1.6, 5);
  const [a, b] = [spot(-9.2, 1.3), spot(-4.8, 1.3)];
  addWall(a.x, a.z, b.x, b.z, 0.5, 0.7);
  // Plaques of thanks
  g.box(17, 2.5, 0.3, 6, 0.2, 0.2, 0x8b867a);
  for (let i = 0; i < 90; i++) g.box(0.44, 0.26, 0.05, -1.9 + (i % 30) * 0.545, 0.6 + Math.floor(i / 30) * 0.62 + (i % 4) * 0.04, 0.37, [0xf4f1e8, 0xe2ddd0, 0x6d6a66, 0xd8d3c4][(i * 7) % 4]);
  lettering(signs, g, ['ĎAKUJEM'], 1.5, 0.4, 2, 2.4, 0.42, '#f4f1e8', '#4a4438', 0, false, 160);
  const [p, q] = [spot(-15, -2), spot(15, -2)];
  addWall(p.x, p.z, q.x, q.z, 4.6, 4);
  // Roof on posts over an open-air altar, where the map has one
  const r = out.at(10436.5, 24407, -0.215 + Math.PI / 2);
  r.box(9.6, 0.16, 6.2, 0, 3.2, 0, 0x5f554a).box(2, 0.95, 0.8, 0, 0.2, 0, STONE).box(2.3, 0.1, 1, 0, 1.15, 0, WHITE).box(8, 0.2, 5, 0, 0, 0, 0xa9a59a);
  for (const s of [-1, 1]) for (const z of [-2.6, 2.6]) { r.box(0.2, 3.2, 0.2, s * 4.3, 0, z, 0x6a4326); const c = r.p(s * 4.3, 0, z); addWall(c[0] - 0.1, c[2], c[0] + 0.1, c[2], 0.2, 3); }
  addWall(...ends(r, 1), 0.8, 1.2);
  // Benches for the pilgrims
  for (const z of [5, 6.8]) for (const x of [-9.6, -4.4]) {
    g.box(3.6, 0.06, 0.4, x, 0.44, z, 0x8a5c36);
    for (const s of [-1, 1]) g.box(0.1, 0.44, 0.36, x + s * 1.5, 0, z, 0x5d3b24);
    const [u, v] = [spot(x - 1.8, z), spot(x + 1.8, z)];
    addWall(u.x, u.z, v.x, v.z, 0.4, 0.45);
  }
  site.venues.push({ id: 'grotto', middle: spot(-4, 3), reach: 80, outdoor: true,
    people: [
      { ...spot(-9.8, 5), yaw: yaw + Math.PI, seed: 6201, act: 'sit', look: { build: 'f', hairStyle: 'scarf' }, lines: [['Každá tabuľka je jedno poďakovanie. Moja je tretia zhora, za muža. Že počúva. Občas.', 'Every plaque is one thank-you. Mine is the third from the top, for my husband. That he listens. Sometimes.']] },
      { ...spot(-3.8, 6.8), yaw: yaw + Math.PI, seed: 6204, act: 'sit', lines: [['Tu sa nekričí. Ani do telefónu.', 'No shouting here. Not even into a phone.']] },
    ],
    errands: [
      { ...spot(-7, 2.6), r: 1.8, icon: 'candle', sk: 'Zapáliť sviečku v Lurdskej jaskyni', en: 'Light a candle in the Lourdes grotto', price: 1, seconds: 3, hp: 15, title: ['SVIEČKA HORÍ', 'THE CANDLE BURNS'], text: ['Horia tu po celý rok', 'They burn here all year round'] },
      { ...spot(4, 1.8), r: 2, icon: 'news', sk: 'Čítať ďakovné tabuľky', en: 'Read the plaques of thanks', seconds: 4, hp: 8, title: ['ĎAKUJEM ZA ZDRAVIE', 'THANK YOU FOR MY HEALTH'], text: ['A jedna nenápadná: za vodičák na piaty pokus', 'And a modest one: for the driving licence at the fifth try'] },
    ] });
}

/** Before the Holy Well: two statues, and the water. */
function well(site: PlaceSite): void {
  const { out, addWall } = site;
  for (const [z, robe] of [[24384.2, 0xd8d2c2], [24397.4, 0xcfc8b6]]) {
    const g = out.at(10709.6, z, -Math.PI / 2);
    g.box(0.9, 1.3, 0.9, 0, 0, 0, STONE).box(1.1, 0.15, 1.1, 0, 1.3, 0, 0xcdc8ba).cyl(0.32, 0.2, 1.3, 0, 1.45, 0, robe, 9).box(0.55, 0.22, 0.28, 0, 2.55, 0, robe).ball(0.15, 0, 2.94, 0, robe, 1.15, 8);
    addWall(...ends(g, 0.5), 1, 2.5);
  }
  const t = out.at(10711.2, 24387.2, -Math.PI / 2);
  t.box(0.9, 0.9, 0.5, 0, 0, 0, STONE).cyl(0.3, 0.3, 0.02, 0, 0.9, 0, 0x4f93b0, 12).bar([0, 1.3, -0.25], [0, 1.25, 0.05], 0.03, 0x8d9296, 6).box(0.1, 0.45, 0.1, 0, 0.9, -0.22, STONE);
  addWall(...ends(t, 0.45), 0.5, 1);
  site.venues.push({ id: 'well', middle: { x: 10708, z: 24390 }, reach: 70, outdoor: true,
    people: [
      { x: 10708.6, z: 24388.6, yaw: 1.9, seed: 6301, act: 'chat', look: { build: 'f', hairStyle: 'scarf' }, lines: [['Desať fliaš. Jedna na nohy, jedna na tlak a osem pre susedu. Berie si za ne koláče.', 'Ten bottles. One for the legs, one for the blood pressure and eight for the neighbour. She pays in cakes.'], ['Pustovník tu vyrezal sošku z hruškového dreva. V roku 1030! A drží.', 'A hermit carved the little statue here out of pear wood. In 1030! And it still holds.']] },
      { x: 10704.6, z: 24395.8, yaw: 2.4, seed: 6304, act: 'sip', lines: [['Voda je studená ako svokrin pohľad. Ale pomáha.', 'The water is as cold as my mother-in-law’s look. But it helps.']] },
    ],
    errands: [
      { x: 10709.8, z: 24387.2, r: 1.4, icon: 'water', sk: 'Nabrať si vodu zo Svätej studne', en: 'Fill a bottle at the Holy Well', seconds: 4, hp: 60, title: ['SVÄTÁ VODA', 'HOLY WATER'], text: ['Pútnici si ju odnášajú vo fľašiach už stáročia', 'Pilgrims have carried it home in bottles for centuries'] },
      { x: 10710.6, z: 24390.8, r: 1.3, icon: 'news', sk: 'Vypočuť si legendu o lotrovi', en: 'Hear the legend of the robber', seconds: 4, title: ['LEGENDA', 'THE LEGEND'], text: ['Lotor mal choré deti. Pri prameni našiel sošku Panny Márie, deti ozdraveli a on sa polepšil. Máš ešte čas', 'A robber had sick children. By the spring he found a statue of the Virgin, the children got well and he mended his ways. There is still time for you'] },
    ] });
}

/** The smallest exhibition on mining in the country: slate was quarried in the valley. */
function slate(site: PlaceSite): void {
  const { out, addWall, signs } = site, g = out.at(10573, 24399, -0.9);
  for (const s of [-1, 1]) for (const z of [-1, 1]) g.box(0.14, 2.3, 0.14, s * 1.9, 0, z, 0x6a4326);
  g.box(4.4, 0.1, 2.8, 0, 2.3, 0, SLATE).box(3.9, 1.5, 0.08, 0, 0.5, -1, 0x7a5232);
  lettering(signs, g, ['TU SA ŤAŽILA BRIDLICA'], 2.8, 0.4, 0, 1.7, -0.94, '#e9e4da', '#2f363c', 0, false, 320);
  g.box(1.2, 0.5, 0.7, 1, 0.3, 0, 0x5b4a3a).box(1, 0.1, 0.55, 1, 0.8, 0, SLATE);
  for (const s of [-1, 1]) for (const z of [-0.36, 0.36]) g.bar([1 + s * 0.4, 0.17, z - 0.03], [1 + s * 0.4, 0.17, z + 0.03], 0.17, 0x2b2f33, 10);
  for (let i = 0; i < 9; i++) g.box(0.9 - (i % 3) * 0.1, 0.05, 0.6, -1.1 + (i % 2) * 0.05, i * 0.055, 0, i % 2 ? SLATE : 0x5f6870);
  addWall(...ends(g, 1.9), 1.6, 1.6);
  const p = g.p(-0.9, 0, 1.9), q = g.p(1.2, 0, 1.8);
  site.venues.push({ id: 'slate', middle: { x: 10573, z: 24399 }, reach: 60, hours: [7, 20], outdoor: true,
    people: [{ x: q[0], z: q[2], yaw: -0.5, seed: 6401, act: 'chat', look: { build: 'm', beard: true, hairStyle: 'cap', top: 0x3d4348 }, lines: [['Najmenšia banícka expozícia na Slovensku! Ešte menšiu mám len výplatu.', 'The smallest mining exhibition in Slovakia! Only my pay is smaller.']] }],
    errands: [{ x: p[0], z: p[2], r: 1.5, icon: 'weeds', sk: 'Štiepať bridlicu', en: 'Split slate', strokes: 7, pose: 'throw', earn: 14, title: ['TABUĽKA AKO DO ŠKOLY', 'A SLATE FIT FOR SCHOOL'], text: ['Z tunajšej bridlice sa kedysi robili strechy aj školské tabuľky', 'The local slate once became roofs and school slates'] }] });
}

function mill(site: PlaceSite): void {
  const d = openRoom(site, 'mill', ROOMS.mill);
  if (!d) return;
  const { g } = d;
  d.board('PÚTNICKÝ MLYN', 4.6, 0.8, 1, 3.7, '#5a3a26', '#f6e6b8');
  d.desk(6.6, 10.8, -8.4, 0x6b3f2a, 0x8a5c36);
  for (const [x, z] of [[-2.2, -2.8], [3.4, -2.8], [7.6, -2.8], [-2.2, -6], [2.4, -6]]) d.table(x, z, 0x8a5c36, 0xf4f1e6);
  // Mill stones as a keepsake
  g.cyl(0.9, 0.9, 0.3, 0.4, 0, -10.6, STONE, 18).cyl(0.9, 0.9, 0.3, 0.4, 0.32, -10.6, 0xa9a497, 18).cyl(0.16, 0.16, 0.05, 0.4, 0.62, -10.6, 0x3a352c, 10).box(0.1, 0.9, 0.1, 1, 0.5, -10.6, 0x6a4326);
  d.fit.solid(0.4, -10.6, 1.8, 1.8, 1);
  d.cabinet(3, 1.9, 0.4, 8.8, -11.6, 0x5a3a26, 0xcfe6f2).green(11, -0.7).green(-3.7, -11.4);
  d.sign('PRE PÚTNIKOV POLIEVKA DO DVOCH', 3.6, 0.4, 4.6, 2.3, -11.9, '#5a3a26', '#f6e6b8').lights([-1.5, 3.6, 8.6], [-3, -8.6], 2.9).window(4.6, 0, 4.6, 1.4, 0.9, Math.PI).window(9.4, 0, 2.6, 1.4, 0.9, Math.PI);
  d.bar([8.8, -9.6], 0, [[7, -7.4, 'soup'], [8, -7.4, 'schnitzel'], [9, -7.4, 'kofola'], [10, -7.4, 'beer'], [10.7, -7.4, 'coffee']], ['Pútnik platí bežne, hriešnik dvojnásobne. A vy?', 'Pilgrims pay the usual, sinners double. And you?'], { build: 'f', top: 0xf4f5f5, accent: 0x6b3f2a });
  for (const [i, [x, z]] of ([[-1.9, -3.5], [3.7, -3.5], [-1.9, -6.7]] as const).entries()) d.person(x, z, 0, 6501 + i * 3, { act: 'sit', look: i === 1 ? { build: 'f', hairStyle: 'scarf' } : {}, lines: [[['Od Gajár sem je to pešo deň. S babkou dva. S babkou a taškami radšej ani nejdi.', 'From Gajary it is a day on foot. With grandma two. With grandma and her bags, do not even start.'] as [string, string]], [['Ôsmeho septembra tu neprejde ani myš. Samý pútnik.', 'On the eighth of September not even a mouse gets through. Pilgrims everywhere.'] as [string, string]], [['Mlynské koleso tu už nemelie. Zato jazyky áno.', 'The mill wheel has stopped turning. The tongues have not.'] as [string, string]]][i] });
  d.errand(5.4, -5, { r: 1.4, icon: 'pot', sk: 'Pútnická polievka s chlebom', en: 'Pilgrim soup with bread', price: 4, seconds: 5, pose: 'spoon', hp: 50, title: ['DUŠA AJ ŽALÚDOK V PORIADKU', 'SOUL AND STOMACH BOTH WELL'] });
  d.venue.hours = [9, 22];
}

function tree(site: PlaceSite): void {
  const d = openRoom(site, 'tree', ROOMS.tree);
  if (!d) return;
  const { g } = d;
  d.board('HOSTINEC U ZELENÉHO STROMU', 7, 0.7, 0, 3.6, '#2f6b3a', '#fff6d8');
  d.desk(3.8, 8, -3.6, 0x2f6b3a, 0x8a5c36).table(-6.6, -2.2).table(-3.2, -3.4).lights([-5, 0, 5], [-2.8], 2.9).window(-5, 0, 4, 1.3, 1, Math.PI).window(5, 0, 4, 1.3, 1, Math.PI);
  d.cabinet(3.4, 1.9, 0.35, 6, -5.7, 0x5a3a26, 0xcfe6f2);
  // The green tree of the name, in a tub
  g.cyl(0.35, 0.28, 0.45, 0.9, 0, -5.2, 0x9a6a3c, 10).cyl(0.06, 0.06, 1, 0.9, 0.4, -5.2, 0x6a4326, 6).ball(0.5, 0.9, 1.7, -5.2, 0x3f8a3c, 1.1, 9).ball(0.34, 0.9, 2.25, -5.2, 0x4f9a48, 1, 8);
  d.fit.solid(0.9, -5.2, 0.7, 0.7, 1.2);
  d.bar([6, -4.7], 0, [[4.2, -2.6, 'beer'], [5.2, -2.6, 'spirit'], [6.2, -2.6, 'sausage'], [7.2, -2.6, 'kofola']], ['Zázraky sú hore v údolí. U nás je len pivo. Tiež pomáha.', 'The miracles are up the valley. We only have beer. It helps too.'], { build: 'm', beard: true, top: 0x2f6b3a, accent: 0xf4f5f5 });
  d.person(-6.3, -2.9, 0, 6601, { act: 'sit', look: { build: 'm', girth: 1.25 }, lines: [['Žena išla k studni. Ja strážim pivo. Každý po svojom.', 'My wife went to the well. I am guarding the beer. To each their own.']] });
  d.person(-2.9, -4.1, 0, 6604, { act: 'sit', look: { build: 'm', hairStyle: 'cap' }, lines: [['Prisahal som, že už nepijem. Ale to bolo pri inej studni.', 'I swore I would never drink again. But that was at a different well.']] });
  d.venue.hours = [11, 24];
}

/** Sign of the Kaufland on its timber post by the road: seen in Street View (pano in scripts/places/marianka.json), its height is estimated. */
function kaufland(site: PlaceSite): void {
  const g = site.out.at(8169.8, 24927.3, 1.58), RED = 0xd8232a;
  for (let i = -3; i <= 3; i++) g.box(0.12, 5.2, 0.5, i * 0.2, 0, 0, 0xa8703f);
  g.box(2.5, 2.5, 0.55, 0, 5.2, 0, RED).box(2.3, 2.3, 0.6, 0, 5.3, 0, 0xf4f5f5);
  for (const s of [0, Math.PI]) lettering(site.signs, g, ['Kaufland'], 2.1, 0.6, 0, 5.85, s ? -0.32 : 0.32, '#f4f5f5', '#d8232a', s, false, 256);
  g.box(0.95, 0.95, 0.66, 0, 6.35, 0, RED).box(0.18, 0.7, 0.7, -0.2, 6.47, 0, 0xf4f5f5).box(0.35, 0.3, 0.7, 0.16, 6.87, 0, 0xf4f5f5).box(0.35, 0.3, 0.7, 0.16, 6.47, 0, 0xf4f5f5);
  site.addWall(...ends(g, 0.7), 0.5, 5);
}

/** Blind end wall of the garage by the main road with its big board: seen in Street View. */
function garage(site: PlaceSite): void {
  const b = site.map.buildings.find((q) => q.id === 279394539), end = b && sides(site.out, b.pts).reduce((m, s) => (Math.hypot(s.a[0] - 8161.8, s.a[1] - 24674) + Math.hypot(s.b[0] - 8161.8, s.b[1] - 24674) < Math.hypot(m.a[0] - 8161.8, m.a[1] - 24674) + Math.hypot(m.b[0] - 8161.8, m.b[1] - 24674) ? s : m));
  if (!b || !end) return;
  end.g.box(end.length - 0.1, b.h - 0.9, 0.16, 0, 0.6, 0.04, 0xc9cccd).box(end.length - 0.9, 3.5, 0.08, 0, 1, 0.15, 0x23282c);
  lettering(site.signs, end.g, ['AUTOSERVIS'], 4.4, 0.7, 0.6, 4.7, 0.14, '#c9cccd', '#ffffff', 0, false, 512);
  lettering(site.signs, end.g, ['SKYFOX'], 2.9, 1.1, -end.length / 2 + 2.1, 3.1, 0.21, '#f4f5f5', '#23282c', 0, false, 256);
  lettering(site.signs, end.g, ['AUTOSERVIS A PNEUSERVIS', 'PRE VŠETKY ZNAČKY VOZIDIEL'], end.length - 4.9, 1.1, 1.6, 3.1, 0.21, '#23282c', '#f4f5f5', 0, false, 512);
  end.g.box(end.length - 1.1, 1.5, 0.04, 0, 1.35, 0.19, 0xf4f5f5);
}

export const MARIANKA: TownPlaces = {
  rooms: { ...ROOMS, slovnaft: SLOVNAFT },
  open: new Set([1360202852, 1360202853]),
  bare: new Set([1360202852, 1360202853]),
  signed: new Set(['Slovnaft', 'Pútnický mlyn', 'Hostinec u Zeleného stromu', 'U zeleného stromu']),
  skins: { 279394538: { wall: 0xe9ebeb, roof: 0xd9dbda, blank: true }, 1210620577: { wall: 0xdcdad4, roof: 0xb9bdbf, blank: true } },
  build(site) {
    const d = openRoom(site, 'basilica', ROOMS.basilica);
    if (d) nave(d, 'mary', 0x8a5c36);
    well(site);
    calvary(site);
    grotto(site);
    slate(site);
    mill(site);
    tree(site);
    kaufland(site);
    garage(site);
    station(site, { id: 'slovnaft', shop: SLOVNAFT, canopy: [[8169.2, 24606.2], [8193, 24604.4], [8193.9, 24615], [8170, 24616.9]], h: 5.6, pumps: [[8176.5, 24611.2], [8186.5, 24610.4]], yaw: -0.08, totem: [8163.5, 24629], totemYaw: 0, brand: 'SLOVNAFT', main: 0x1f8a4c, second: 0xffd200, ink: '#ffffff', hello: ['Do Marianky? Hore kopcom. Natankujte, spasenie je zadarmo, benzín nie.', 'To Marianka? Up the hill. Fill up: salvation is free, petrol is not.'] });
  },
};
