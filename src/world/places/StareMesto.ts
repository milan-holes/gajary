import { ufoBridge } from '../landmarks/Bratislava';
import { ends } from './Fronts';
import { lettering } from '../Lettering';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import { buildMall, mallRoom } from './Mall';
import { EUROVEA, NIVY } from './Malls';

/**
 * Rooms and squares of Bratislava – Staré Mesto. Outlines are measured. That the Peeper (1997), the Napoleonic soldier and Schöner Náci stand in the old town is published, their
 * exact places are estimated; insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  hall: { sk: 'Hlavná stanica – hala', en: 'Main station – hall', b: 78147458, door: [13425, 34321.3], w: 3.4, x0: -8, x1: 8, deep: 20, top: 4.6, floor: 0x9a938a, wall: 0xdedad0, frame: 0x3a4046 },
  pub: { sk: 'Slovak Pub', en: 'Slovak Pub', b: 77918761, door: [13904.2, 35430.9], x0: -5, x1: 5, deep: 14, top: 3.2, oak: true, floor: 0x8a5f3c, wall: 0xf1e4c4, ceiling: 0xcdb48a },
} satisfies Record<string, RoomPlan>;

const BRONZE = 0x6b5a3c, DARK = 0x4a3f2c, SILVER = 0xc9ced0;

function station(site: PlaceSite): void {
  const d = openRoom(site, 'hall', ROOMS.hall);
  if (!d) return;
  const { g } = d;
  d.board('BRATISLAVA HLAVNÁ STANICA', 15, 1.2, 0, 6.2, '#1f3f7a', '#ffffff');
  // Ticket windows on the left, buffet on the right, the big board over the way to the trains
  d.desk(-7.4, -2.6, -15.4, 0x1f4f8f, 0xd9dcde).desk(3, 7.4, -15.4, 0x8a3a2a, 0xd9dcde);
  d.sign(['ODCHODY', 'Malacky – Kúty   o chvíľu   mešká 20 min', 'Trnava – Žilina   asi   mešká 45 min', 'Viedeň   načas (chyba tabule)'], 7, 2.1, 0, 2.5, -19.9, '#0c1420', '#ffc83d');
  d.sign('CESTOVNÉ LÍSTKY', 3.6, 0.5, -5, 3, -17.6, '#1f4f8f', '#ffffff').sign('BUFET', 2.4, 0.5, 5.2, 3, -17.6, '#8a3a2a', '#ffffff');
  d.bench(-5.4, -6, 3.2).bench(-5.4, -9, 3.2).bench(4.6, -6, 3.2);
  d.cabinet(1, 1.9, 0.8, 7.4, -3, 0xb02a2a, 0xcfe6f2, -Math.PI / 2).lights([-4.5, 4.5], [-4, -10, -16], 4.5);
  g.box(0.5, 0.5, 0.35, -6.4, 0, -4.6, 0x3f6f9f).box(0.4, 0.4, 0.3, -5.9, 0, -4.7, 0xb04a3a);
  d.bar([5.2, -16.5], 0, [[3.7, -14.2, 'sausage'], [4.7, -14.2, 'soup'], [5.7, -14.2, 'coffee'], [6.7, -14.2, 'beer']], ['Treska s rožkom? Došla. Rožok je. Z rána. Nie dnešného.', 'Cod salad with a roll? Gone. The roll is here. From the morning. Not this morning.'], { build: 'f', top: 0xf4f4f0, accent: 0x8a3a2a });
  d.person(-5, -16.6, 0, 7101, { act: 'stand', look: { build: 'f', top: 0x1f3f7a, glasses: true }, lines: [['Informácie sú vedľa. Vedľa vás pošlú ku mne. Takto to tu funguje.', 'Information is next door. Next door they send you to me. That is how it works here.']] });
  d.person(-5.4, -6, 0, 7104, { act: 'sit', lines: [['Čakám na vlak do Malaciek. Od roku 1997.', 'I am waiting for the train to Malacky. Since 1997.']] });
  d.person(4.6, -6, 0, 7107, { act: 'sit', look: { build: 'f' }, lines: [['Túto stanicu idú prestavať. To mi hovorila už babka.', 'They are about to rebuild this station. My gran told me so.']] });
  d.errand(-5, -14.2, { r: 1.6, icon: 'train', sk: 'Spýtať sa na meškanie vlaku', en: 'Ask how late the train is', seconds: 4, title: ['VLAK MEŠKÁ', 'THE TRAIN IS LATE'], text: ['Približne dvadsať minút. Alebo hodín. Nástupište je za stanicou.', 'About twenty minutes. Or hours. The platform is behind the station.'] });
  d.venue.hours = [4, 26];
}

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'pub', ROOMS.pub);
  if (!d) return;
  const { g } = d;
  d.board('SLOVAK PUB', 4.2, 0.7, 0, 3.7, '#3b2a1c', '#f6e6b8');
  d.desk(0.6, 4.6, -10.6, 0x5a3a26, 0x8a5c36).table(-3, -2.6, 0x8a5c36).table(0.4, -2.6, 0x8a5c36).table(3.4, -5.4, 0x8a5c36).table(-3, -6, 0x8a5c36).table(-3, -9.6, 0x8a5c36);
  d.cabinet(3.4, 1.9, 0.35, 2.6, -13.6, 0x5a3a26, 0xcfe6f2).lights([-2.6, 2.6], [-3, -8], 3);
  // Shepherd's axes and beams
  for (const x of [-4, -1.4, 1.4, 4]) g.box(0.2, 0.2, 13.8, x, 3, -7, 0x5a3a26);
  for (const z of [-4, -7.5]) g.bar([-4.85, 1.5, z - 0.4], [-4.85, 2.3, z + 0.4], 0.02, 0x6a4326).box(0.04, 0.16, 0.24, -4.84, 2.2, z + 0.4, 0xc9a040);
  d.bar([2.6, -11.7], 0, [[1.2, -9.4, 'beer'], [2.2, -9.4, 'spirit'], [3.2, -9.4, 'soup'], [4.2, -9.4, 'kofola']], ['Halušky máme všade. Aj na jedálnom lístku, aj na strope.', 'We have dumplings everywhere. On the menu and on the ceiling.']);
  d.person(-3.3, -3.3, 0, 7201, { act: 'sit', look: { build: 'm', beard: true }, lines: [['Ja som z východu. Tu sme všetci z východu. Bratislavčan je legenda.', 'I am from the east. We are all from the east here. The native of Bratislava is a legend.']] });
  d.person(0.1, -3.3, 0, 7204, { act: 'sit', look: { build: 'f', glasses: true }, lines: [['Is this… sheep? V hlave aj na tanieri?', 'Is this… sheep? On the wall and on the plate?']] });
  d.errand(-3, -4.4, { r: 1.4, icon: 'pot', sk: 'Bryndzové halušky so slaninou', en: 'Bryndza dumplings with bacon', price: 9, seconds: 6, pose: 'spoon', hp: 80, title: ['NÁRODNÉ JEDLO SPLNENÉ', 'NATIONAL DISH DONE'], text: ['Teraz už len vstať. To je tá ťažšia časť.', 'Now only to get up. That is the harder part.'] });
  d.venue.hours = [10, 24];
}

/** The bronze people of the old town, and the square with the fountain. */
function statues(site: PlaceSite): void {
  const { out, addWall, signs } = site;
  // Čumil looks out of a manhole, with a road sign beside him because drivers used to hit him
  const c = out.at(13633, 36053, 2.9);
  c.cyl(0.62, 0.62, 0.03, 0, 0.1, 0, 0x1c1a17, 16).cyl(0.5, 0.06, 0.5, 0, 0.1, -0.68, 0x4d4a44, 14).ball(0.24, 0, 0.5, 0, BRONZE, 1.1, 9).ball(0.27, 0, 0.58, -0.02, DARK, 0.8, 9).box(0.85, 0.16, 0.2, 0, 0.16, 0.18, BRONZE).box(0.5, 0.2, 0.3, 0, 0.16, 0, BRONZE);
  c.cyl(0.03, 0.03, 2.3, 1.3, 0, -0.5, 0x6b7075, 6);
  lettering(signs, c, ['MAN AT WORK'], 0.95, 0.3, 1.3, 1.9, -0.44, '#ffd23a', '#1c1c1c', 0, false, 200);
  // Napoleonic soldier leaning on a bench
  const n = out.at(13604, 35972, 0.9);
  n.box(2, 0.08, 0.5, 0, 0.45, 0, 0x7a5a38).box(2, 0.5, 0.06, 0, 0.55, -0.24, 0x7a5a38);
  for (const s of [-1, 1]) n.box(0.08, 0.45, 0.45, s * 0.85, 0, 0, 0x33363a);
  n.cyl(0.17, 0.2, 0.85, 0.2, 0, -0.62, BRONZE, 8).cyl(0.22, 0.17, 0.62, 0.2, 0.85, -0.5, BRONZE, 8).ball(0.15, 0.2, 1.62, -0.36, BRONZE, 1.15, 8).box(0.72, 0.24, 0.12, 0.2, 1.72, -0.36, DARK).bar([-0.1, 1.35, -0.45], [-0.15, 1.06, -0.24], 0.06, BRONZE).bar([0.5, 1.35, -0.45], [0.55, 1.06, -0.24], 0.06, BRONZE);
  addWall(...ends(n, 1), 0.5, 1);
  // Schöner Náci lifts his hat
  const k = out.at(13640, 36012, -1.4);
  k.cyl(0.16, 0.2, 0.95, 0, 0.1, 0, SILVER, 8).cyl(0.24, 0.17, 0.62, 0, 1, 0, SILVER, 8).ball(0.15, 0, 1.78, 0, SILVER, 1.15, 8).bar([0.22, 1.5, 0], [0.55, 1.95, 0.2], 0.055, SILVER).cyl(0.13, 0.13, 0.2, 0.56, 1.98, 0.22, SILVER, 9).cyl(0.22, 0.22, 0.03, 0.56, 1.97, 0.22, SILVER, 10).bar([-0.22, 1.5, 0], [-0.3, 0.95, 0.1], 0.055, SILVER);
  addWall(...ends(k, 0.3), 0.4, 1.9);
  // Roland's fountain (Maximilian's, 1572): basin, pillar and knight
  const r = out.at(13596, 35991, 0);
  r.cyl(4.6, 4.6, 0.95, 0, 0, 0, 0xb9b2a2, 20).cyl(4.2, 4.2, 0.03, 0, 0.94, 0, 0x5f9db8, 20).cyl(0.9, 0.7, 2.6, 0, 0.9, 0, 0xb9b2a2, 10).cyl(1.7, 1.9, 0.35, 0, 2.6, 0, 0xc6c0b2, 14).cyl(0.5, 0.4, 3.2, 0, 2.9, 0, 0xb9b2a2, 9).cyl(0.32, 0.28, 1, 0, 6.1, 0, 0x8d8a80, 8).cyl(0.36, 0.3, 0.8, 0, 7, 0, 0x8d8a80, 8).ball(0.22, 0, 8, 0, 0x8d8a80, 1.2, 8).bar([0.5, 6.1, 0.1], [0.5, 9, 0.1], 0.04, 0x8d8a80);
  for (const a of [0, 1.57, 3.14, 4.71]) addWall(13596 + Math.cos(a) * 3, 35991 + Math.sin(a) * 3, 13596 + Math.cos(a + 1.57) * 3, 35991 + Math.sin(a + 1.57) * 3, 3, 1);
  // Stalls on the square
  for (const [x, z, t, col] of [[13622, 35956, 'TRDELNÍK', 0xb8352c], [13627, 35962, 'LANGOŠE', 0x2f6b3a]] as const) {
    const s = out.at(x, z, -2.3);
    s.box(2.6, 1, 1.4, 0, 0, 0, 0x8a5c36).box(2.8, 0.06, 1.6, 0, 1, 0, 0xc99a64).box(3, 0.12, 2.1, 0, 2.45, 0.1, col);
    for (const e of [-1.3, 1.3]) for (const f of [-0.7, 0.7]) s.box(0.08, 2.45, 0.08, e, 0, f, 0x6a4326);
    lettering(signs, s, [t], 2.2, 0.36, 0, 2, 0.78, '#fff6e0', '#3b2a1c', 0, false, 260);
    addWall(...ends(s, 1.3), 1.4, 2.5);
  }
  site.venues.push({ id: 'oldtown', middle: { x: 13618, z: 35985 }, reach: 120, outdoor: true,
    people: [
      { x: 13621.6, z: 35955, yaw: -2.3, seed: 7301, act: 'stand', look: { build: 'f', accent: 0xb8352c }, lines: [['Trdelník je stará bratislavská tradícia. Od minulej stredy.', 'Chimney cake is an old tradition of Bratislava. Since last Wednesday.']] },
      { x: 13628.4, z: 35963.6, yaw: -2.3, seed: 7304, act: 'stand', lines: [['Langoš s cesnakom? Dnes sa bozkávať nebudete, tak čo.', 'Lángos with garlic? You will not be kissing anyone today anyway.']] },
      { x: 13607, z: 35984, yaw: 2.6, seed: 7307, act: 'chat', look: { build: 'f', glasses: true }, lines: [['My plavíme Dunajom. Máme dvadsať minút na celé mesto a ešte obed.', 'We came on a Danube cruise. We have twenty minutes for the whole city, and lunch.']] },
      { x: 13631.2, z: 36055.4, yaw: 2.4, seed: 7310, act: 'chat', lines: [['Kto sa Čumilovi dotkne hlavy, ten sa vraj vráti. Ja sa dotýkam každý piatok. Bývam tu.', 'Whoever touches the Peeper’s head is said to come back. I touch it every Friday. I live here.']] },
    ],
    errands: [
      { x: 13633, z: 36054, r: 1.8, icon: 'hand', sk: 'Pohladkať Čumila po hlave', en: 'Pat the Peeper on the head', seconds: 3, pose: 'kneel', hp: 20, title: ['ČUMIL ČUMÍ', 'THE PEEPER PEEPS'], text: ['Praje sa šťastie. On odtiaľ vidí aj iné veci.', 'It brings luck. From down there he sees other things too.'] },
      { x: 13603.2, z: 35970.8, r: 1.5, icon: 'photo', sk: 'Odfotiť sa s napoleonským vojakom', en: 'Take a photo with the Napoleonic soldier', seconds: 3, pose: 'photo', title: ['NAPOLEON BY PLAKAL', 'NAPOLEON WOULD CRY'], text: ['Zostal tu, lebo sa mu páčilo. A lebo vlak meškal.', 'He stayed because he liked it here. And because the train was late.'] },
      { x: 13638.6, z: 36012, r: 1.5, icon: 'talk', sk: 'Pozdraviť Schöne Náciho', en: 'Greet Schöner Náci', seconds: 3, hp: 10, title: ['MÁ ÚCTA!', 'MY RESPECTS!'], text: ['Cylinder dolu, mladosť hore. Takto sa kedysi chodilo na korzo.', 'Top hat down, spirits up. That is how one used to walk the promenade.'] },
      { x: 13620.4, z: 35957.6, r: 1.5, icon: 'sweet', sk: 'Trdelník s cukrom a orechmi', en: 'Chimney cake with sugar and nuts', price: 6, seconds: 3, hp: 30, title: ['BRATISLAVSKÁ CENA', 'A CAPITAL PRICE'], text: ['Za tie peniaze by v Gajaroch bola svadba.', 'In Gajary they would hold a wedding for that money.'] },
      { x: 13625.4, z: 35963.6, r: 1.4, icon: 'pizza', sk: 'Langoš so syrom a cesnakom', en: 'Lángos with cheese and garlic', price: 5, seconds: 3, hp: 40, title: ['CESNAK VÍŤAZÍ', 'GARLIC WINS'] },
    ] });
}

/** Forecourt of the castle with the king on his horse, and the view. */
function castle(site: PlaceSite): void {
  const { out, addWall } = site, s = out.at(12991.5, 36172, 3.05);
  s.box(2.2, 2, 4.2, 0, 0, 0, 0xb9b2a2).box(2.5, 0.25, 4.5, 0, 2, 0, 0xc6c0b2);
  // Svätopluk on a rearing horse
  s.cyl(0.55, 0.5, 2.2, 0, 4, 0.1, BRONZE, 9);
  for (const e of [-0.3, 0.3]) s.bar([e, 2.2, -0.9], [e, 4.3, -0.3], 0.15, BRONZE, 6).bar([e, 5.4, 0.6], [e * 1.2, 4.9, 1.6], 0.12, BRONZE, 6);
  s.bar([0, 5.6, 0.5], [0, 6.9, 1.2], 0.28, BRONZE, 7).ball(0.3, 0, 7, 1.5, BRONZE, 0.9, 8).cyl(0.3, 0.26, 1, 0, 5.8, -0.1, DARK, 8).ball(0.2, 0, 7.05, -0.05, DARK, 1.2, 8).bar([0.3, 6.5, 0], [0.9, 8.6, 0.5], 0.05, DARK);
  addWall(...ends(s, 1.1), 4, 2.4);
  site.venues.push({ id: 'castle', middle: { x: 12997, z: 36172 }, reach: 90, outdoor: true,
    people: [
      { x: 12998.8, z: 36151, yaw: 0, seed: 7401, act: 'stand', look: { build: 'm', top: 0x1f2a44, hairStyle: 'cap' }, lines: [['Hrad vyhorel v roku 1811. Odvtedy sa tu nefajčí.', 'The castle burned down in 1811. No smoking here ever since.']] },
      { x: 13006, z: 36186, yaw: 0.3, seed: 7404, act: 'chat', lines: [['Tam je Rakúsko, tam Maďarsko. A tamto je môj panelák.', 'Over there is Austria, there Hungary. And that one is my block of flats.']] },
    ],
    errands: [
      { x: 13003, z: 36188, r: 2.2, icon: 'eye', sk: 'Pokochať sa výhľadom na tri štáty', en: 'Enjoy the view of three countries', seconds: 7, hp: 20, title: ['TRI ŠTÁTY NARAZ', 'THREE COUNTRIES AT ONCE'], text: ['A všade lacnejší benzín ako tu.', 'And petrol is cheaper in all of them.'] },
      { x: 12994.6, z: 36174, r: 2, icon: 'news', sk: 'Povesť o stole hore nohami', en: 'The tale of the upside-down table', seconds: 4, title: ['STÔL HORE NOHAMI', 'AN UPSIDE-DOWN TABLE'], text: ['Obor sa nahneval na účet v reštaurácii a prevrátil stôl. Štyri nohy tu trčia dodnes.', 'A giant got angry at his restaurant bill and turned the table over. Its four legs stick up to this day.'] },
    ] });
}

/** Guards before the Presidential Palace. */
function guards(site: PlaceSite): void {
  const look = { build: 'm' as const, top: 0x2f4f8f, bottoms: 0x2f4f8f, accent: 0xd8b04a, hairStyle: 'cap' as const };
  for (const x of [13561, 13571]) {
    const b = site.out.at(x + (x < 13566 ? -1.4 : 1.4), 35358.4, 0);
    b.box(1.2, 2.4, 1.1, 0, 0, 0, 0xf4f1e6).box(0.8, 2, 0.1, 0, 0.1, 0.52, 0x1f2a44).cyl(0.9, 0.05, 0.6, 0, 2.4, 0, 0x2f4f8f, 4);
  }
  site.venues.push({ id: 'guards', middle: { x: 13566, z: 35362 }, reach: 70, outdoor: true,
    people: [13561, 13571].map((x, i) => ({ x, z: 35360, yaw: 0, seed: 7501 + i * 3, act: 'stand' as const, look, lines: [[i ? 'Nemôžem hovoriť. Ani smiať sa. Ani sa poškrabať. Prosím, choďte.' : '…', i ? 'I may not speak. Nor laugh. Nor scratch. Please go.' : '…']] as [string, string][] })),
    errands: [{ x: 13561, z: 35362, r: 1.8, icon: 'party', sk: 'Rozosmiať čestnú stráž', en: 'Make the guard of honour laugh', strokes: 7, pose: 'photo', earn: 10, title: ['STRÁŽ SA USMIALA', 'THE GUARD SMILED'], text: ['Jedným kútikom. Je z toho služobné hlásenie.', 'With one corner of the mouth. There will be a report about it.'] }] });
}

export const STARE_MESTO: TownPlaces = {
  rooms: { ...ROOMS, 'eurovea-mall': mallRoom(EUROVEA), 'nivy-mall': mallRoom(NIVY) },
  // One walks through St Michael's Gate: its walls are made below
  open: new Set([39391573]),
  signed: new Set(['Slovak Pub, Bratislava', 'Bratislava hlavná stanica']),
  build(site) {
    buildMall(site, EUROVEA);
    buildMall(site, NIVY);
    station(site);
    pub(site);
    statues(site);
    castle(site);
    guards(site);
    ufoBridge(site, [36618, 36900]);
    for (const s of [-1, 1]) site.addWall(...ends(site.out.at(13490.49 + Math.cos(-0.33) * 3 * s, 35795.44 - Math.sin(-0.33) * 3 * s, -0.33 + Math.PI / 2), 4.3), 2.6, 24);
  },
};
