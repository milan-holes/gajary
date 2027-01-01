import { CYLINDERS, FIGURE, sculpturePark } from '../landmarks/Cunovo';
import { lettering } from '../Lettering';
import { beerTable } from './Fittings';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Čunovo. Outlines are measured. Published (see the wiki): the gallery Danubiana is open from Tuesday to Sunday between ten and six; the water sports centre has two
 * channels of 460 m, built for races in 1996, with rafts, hydrospeed, paintball and beach volleyball; at the feast of the village people race in drinking beer and cook fish soup, and a tamburitza
 * band of the local Croats plays. Insides, pictures, prices and everybody one meets are invented; no work of a real artist is copied.
 */
const ROOMS = {
  danubiana: { sk: 'Galéria Danubiana', en: 'Danubiana gallery', b: 417844729, door: [22771.5, 48127.5], w: 3, x0: -8.5, x1: 8.5, deep: 14, top: 5, floor: 0xb9b6ae, wall: 0xf6f5f1, frame: 0x3a3f44 },
  voda: { sk: 'Základňa Divoká voda', en: 'Wild water base', b: 1079666978, door: [22586.8, 48482.8], w: 2.4, x0: -5.5, x1: 5.5, deep: 10.5, top: 3, floor: 0x8f9a9c, wall: 0xe6eef0, frame: 0x1f5fa8 },
  santino: { sk: 'Santino', en: 'Santino', b: 510795509, door: [20303, 48662], x0: -4.9, x1: 4.9, deep: 8, top: 2.6, floor: 0x9a7248, wall: 0xf1e2c0, frame: 0x5c3a22 },
  obecny: { sk: 'Obecný dom Čunovo', en: 'Čunovo village house', b: 49997989, door: [20299.4, 48770.1], w: 2.2, x0: -6, x1: 6, deep: 9, top: 3.2, floor: 0xa87a48, wall: 0xf3ead2, frame: 0x2f5fa0 },
} satisfies Record<string, RoomPlan>;

/** Grass above the first rapids of the right-hand channel, kettles of the feast, pumptrack, paintball, marina and the sign of the pitch. */
export const START = { x: 22613, z: 48657 } as const, KETTLE = { x: 20331, z: 48785 } as const, TRACK = { x: 22692, z: 48478 } as const, PAINTBALL = { x: 22662, z: 48392 } as const, MARINA = { x: 22327, z: 48282 } as const, PITCH = { x: 20604, z: 48668 } as const;
/** The stretch of the channel a raft goes down, after the map. */
const RAPIDS = [[22586, 48653], [22672, 48727]] as const;

const OAK = 0x7a4a28, WHITE = 0xf4f4f1, RED = 0xc8281e, GREEN = 0x3f7a46, BLUE = 0x1f5fa8, YELLOW = 0xe8c23a, STEEL = 0x8d959a, DARK = 0x26292d;

function gallery(site: PlaceSite): void {
  const d = openRoom(site, 'danubiana', ROOMS.danubiana);
  if (!d) return;
  const { g } = d;
  d.board('DANUBIANA', 6, 0.9, 0, 3.4, '#f1f0ea', '#26292d').lights([-5, 0, 5], [-3, -7, -11], 4.9);
  d.desk(-7.8, -5, -2.4, WHITE, 0x3a3f44).partition([2.6, -14], [2.6, -6], 0xf6f5f1, [], 3.2);
  // Abstract pictures, every one made up here: blocks and bars of colour
  const hang = (x: number, z: number, w: number, h: number, turn: number, k: number) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, o: number): [number, number] => [x + u * c + o * s, z - u * s + o * c], C = [RED, BLUE, YELLOW, DARK, GREEN, 0xe87a2a, 0x7a3a8a, 0x3b9ab8];
    g.box(w, h, 0.06, x, 1.3, z, k % 2 ? WHITE : C[(k + 3) % 8], 0, turn);
    for (let i = 0; i < 6; i++) { const u = ((((k + 3) * (i + 2) * 37) % 100) / 100 - 0.5) * w * 0.7, v = (((k + 5) * (i + 1) * 53) % 100) / 100, [px, pz] = at(u, 0.04 + i * 0.006); g.box(w * (0.1 + ((i * 3 + k) % 4) * 0.07), h * (0.12 + ((i + k) % 3) * 0.1), 0.02, px, 1.4 + v * h * 0.62, pz, C[(i * 3 + k) % 8], 0, turn); }
  };
  for (const [i, x] of [-6.6, -3.2, 0.4].entries()) hang(x, -13.9, 2.4, 2, 0, i);
  for (const [i, z] of [-5, -8.4, -11.6].entries()) { hang(-8.42, z, 2.2, 2.1, Math.PI / 2, i + 3); hang(8.42, z, 2.2, 2.1, -Math.PI / 2, i + 6); }
  hang(5.5, -13.9, 3.4, 2.4, 0, 9);
  // Sculptures: a red ball on a cube, a bent bar, and a mop with a bucket that may be one too
  g.box(0.9, 0.9, 0.9, -3.4, 0, -6.6, WHITE).ball(0.5, -3.4, 0.9, -6.6, RED, 1, 12).box(1, 0.25, 1, 5.4, 0, -8, WHITE).bar([5, 0.25, -8], [5.6, 1.9, -7.7], 0.09, YELLOW, 8).bar([5.6, 1.9, -7.7], [5.9, 0.6, -8.3], 0.09, YELLOW, 8);
  d.fit.solid(-3.4, -6.6, 1, 1, 1.9);
  d.fit.solid(5.4, -8, 1, 1, 1.9);
  g.cyl(0.17, 0.2, 0.34, 1, 0, -9.4, BLUE, 12).bar([1, 0.1, -9.4], [1.5, 1.5, -9.9], 0.025, 0xc9a877, 6).cyl(0.16, 0.05, 0.16, 1, 0.12, -9.4, 0xd8d8d2, 9);
  d.sign(['NEDOTÝKAŤ SA.', 'ANI VEDRA.'], 1.2, 0.5, 1.2, 1.5, -13.9, '#f1f0ea', '#26292d');
  d.bench(-0.6, -4.6, 2.6, 'x', DARK);
  d.person(-6.4, -3.3, 0, 10861, { act: 'stand', look: { build: 'f', glasses: true, hairStyle: 'bun', top: DARK, bottoms: DARK }, lines: [['Vstupné dvanásť eur. Pochopenie nie je v cene.', 'Admission is twelve euros. Understanding is not included.'], ['Okolo nás tečie Dunaj. Aj to je inštalácia.', 'The Danube flows all round us. That is an installation too.']] });
  d.person(0, -8.2, 2.4, 10864, { act: 'chat', look: { build: 'm', girth: 1.2, hairStyle: 'cap', top: 0x6a7a4a }, lines: [['Stojím pri tom vedre pol hodiny. Cítim samotu, modernú dobu a savo.', 'I have stood by this bucket for half an hour. I feel loneliness, modern times and bleach.'], ['Toto by namaľoval aj môj vnuk. Len by chcel viac peňazí.', 'My grandson could have painted this. He would only want more money.']] });
  d.person(1.9, -10.6, -0.8, 10867, { act: 'swish', look: { build: 'f', hairStyle: 'scarf', top: 0x3b9ab8, accent: WHITE }, lines: [['To vedro je moje! Tretí raz mi ho odfotili do katalógu.', 'That bucket is mine! Third time they have photographed it for the catalogue.']] });
  d.person(6.6, -5.4, 2.6, 10870, { act: 'stand', look: { build: 'm', beard: true, glasses: true, top: 0x7a3a5a }, lines: [['Umelec sa tu pýta: kto som? A kde som nechal auto?', 'The artist is asking here: who am I? And where did I leave the car?']] });
  d.errand(1, -8, { r: 1.3, icon: 'eye', sk: 'Rozjímať nad vedrom', en: 'Contemplate the bucket', seconds: 8, hp: 18, title: ['HLBOKÉ', 'DEEP'], text: ['Asi desať litrov.', 'About ten litres.'] });
  d.errand(-3.4, -5.4, { r: 1.3, icon: 'hand', sk: 'Dotknúť sa exponátu', en: 'Touch the exhibit', seconds: 3, hp: 5, title: ['PÍÍÍP!', 'BEEEP!'], text: ['Alarm, strážnik, babka z Trnavy. V tomto poradí.', 'The alarm, a guard, a grandmother from Trnava. In that order.'] });
  d.errand(-6.6, -12.4, { r: 1.5, icon: 'pencil', sk: 'Namaľovať vlastný obraz', en: 'Paint a picture of your own', strokes: 9, pose: 'write', earn: 22, title: ['PREDANÉ!', 'SOLD!'], text: ['Kúpil ho pán, ktorý si myslel, že je to plán kanalizácie.', 'A man bought it who took it for a plan of the sewers.'] });
  d.errand(6.4, -2.2, { r: 1.5, icon: 'eye', sk: 'Vyjsť na strešnú terasu', en: 'Go up to the roof terrace', seconds: 9, pose: 'photo', at: { x: 0, z: -11, y: 8.85, yaw: 0.6 }, hp: 20, title: ['DUNAJ NA VŠETKY STRANY', 'DANUBE ALL AROUND'], text: ['Vidno Rakúsko, Maďarsko a pokladníčku, ako ti píše pokutu.', 'You can see Austria, Hungary and the parking attendant writing you a ticket.'] });
  d.venue.hours = [10, 18];
}

function base(site: PlaceSite): void {
  const d = openRoom(site, 'voda', ROOMS.voda);
  if (!d) return;
  const { g } = d;
  d.board('DIVOKÁ VODA', 4.4, 0.7, 0, 3.05, '#1f5fa8', '#ffffff').canopy(3.6, 1.4, 2.75, BLUE);
  d.desk(-5, -1.6, -4.6, BLUE, 0xd9c7a2).lockers(-5.1, 9, -10.2, [BLUE, RED, YELLOW]).clothes(3.6, -2, 2.8, [DARK, 0x1d2a3a, DARK, BLUE]).lights([-2.6, 2.6], [-2.4, -7.4], 2.9);
  // Helmets on hooks, paddles against the wall, a raft stood on edge
  for (let i = 0; i < 7; i++) g.ball(0.15, -0.6 + i * 0.5, 1.9, -10.3, [RED, YELLOW, BLUE][i % 3], 0.85, 9).bar([-0.6 + i * 0.5, 0.1, -10.2], [-0.5 + i * 0.5, 1.5, -10.35], 0.02, 0xc9ced0, 5).box(0.18, 0.4, 0.04, -0.6 + i * 0.5, 0.05, -10.2, [YELLOW, RED][i % 2]);
  g.box(0.5, 1.9, 3.6, 5.1, 0.1, -6.6, RED).box(0.52, 1.3, 2.8, 5.05, 0.4, -6.6, DARK);
  d.fit.solid(5.1, -6.6, 0.6, 3.6, 2);
  d.sign(['PRILBA: ÁNO', 'PLAVKY: ÁNO', 'ODVAHA: DOPLATOK 5 €'], 2.3, 0.95, -3.4, 1.7, -4.95 - 5.4, '#1f5fa8', '#ffffff');
  d.person(-3.3, -5.4, 0, 10873, { act: 'chat', look: { build: 'f', hairStyle: 'long', top: BLUE, lower: 'shorts' }, lines: [['Podpíš tu, tu a tu. A sem napíš meno niekoho, kto ťa má rád.', 'Sign here, here and here. And write down the name of somebody who likes you.']] });
  d.person(2.2, -4.2, 2.2, 10876, { act: 'stand', look: { build: 'm', girth: 1.35, top: DARK, bottoms: DARK, accent: RED }, lines: [['Neoprén mi je dobrý. Len dýchať sa v ňom nedá.', 'The wetsuit fits me. I just cannot breathe in it.']] });
  d.errand(3.6, -3, { r: 1.5, icon: 'muscle', sk: 'Navliecť sa do neoprénu', en: 'Squeeze into a wetsuit', strokes: 10, pose: 'climb', hp: 10, title: ['ZAZIPSOVANÉ', 'ZIPPED UP'], text: ['Trvalo to dlhšie než splav. Vyzliekanie radšej nerátaj.', 'It took longer than the ride. Do not even ask about getting out.'] });
  d.venue.hours = [9, 20];
}

function santino(site: PlaceSite): void {
  const d = openRoom(site, 'santino', ROOMS.santino);
  if (!d) return;
  const { g } = d;
  d.desk(0.3, 4.5, -5.2, OAK, 0xd9c7a2).table(-2.7, -2.2, OAK, 0xc8281e).table(-2.7, -5.5, OAK, 0xc8281e).table(2.6, -2.1, OAK, 0xc8281e).lights([-2, 2.4], [-2.2, -6], 2.52);
  g.box(1.5, 1.5, 0.9, 3.8, 0, -7.4, 0xa8503a).box(0.8, 0.45, 0.04, 3.8, 0.8, -6.94, 0x1d1410).box(0.5, 0.16, 0.05, 3.8, 0.82, -6.93, 0xff8a2a);
  d.fit.solid(3.8, -7.4, 1.5, 0.9, 1.5);
  d.sign(['PIZZA · KÁVA · HALÁSZLÉ', 'PÁLIVÉ PÁLI DVA RAZY'], 2.3, 0.7, -1.4, 1.6, -7.85, '#5c3a22', '#f4e6b8');
  d.bar([2, -6.1], 0, [[1, -4.1, 'pizza'], [2.3, -4.1, 'soup'], [3.6, -4.1, 'coffee']], ['Pizza alebo rybacia polievka? V Čunove sa to nevylučuje.', 'Pizza or fish soup? In Čunovo one does not exclude the other.'], { build: 'm', hairStyle: 'cap', top: WHITE, accent: RED });
  d.person(-2.4, -1.5, Math.PI, 10881, { act: 'sit', look: { build: 'm', hairStyle: 'bald', girth: 1.2 }, lines: [['Sme najmenšia mestská časť. Zastupiteľstvo sa zmestí k dvom stolom.', 'We are the smallest borough. The council fits round two tables.'], ['Po slovensky, po chorvátsky, po nemecky aj po maďarsky. Účet rozumiem v každej reči.', 'Slovak, Croatian, German, Hungarian. I understand the bill in any language.']] });
  d.venue.hours = [10, 23];
}

function villageHouse(site: PlaceSite): void {
  const d = openRoom(site, 'obecny', ROOMS.obecny);
  if (!d) return;
  const { g } = d;
  d.board('OBECNÝ DOM ČUNOVO', 4.8, 0.5, 0, 2.95, '#2f5fa0', '#ffffff').lights([-3, 3], [-2.4, -6.6], 3.1);
  for (const x of [-4.2, -1.4]) { g.box(0.9, 0.05, 2.6, x, 0.74, -3, OAK); for (const s of [-1, 1]) g.box(0.1, 0.74, 0.1, x, 0, -3 + s * 1.1, OAK); d.fit.solid(x, -3, 0.9, 2.6, 0.8); for (let i = 0; i < 5; i++) g.cyl(0.06, 0.07, 0.17, x + (i % 2 ? 0.2 : -0.2), 0.79, -4 + i * 0.5, 0xe8b04a, 8).cyl(0.065, 0.065, 0.03, x + (i % 2 ? 0.2 : -0.2), 0.95, -4 + i * 0.5, WHITE, 8); }
  g.box(5, 0.25, 2, 2.6, 0, -7.8, 0x8a5c36);
  d.fit.solid(2.6, -7.8, 5, 2, 0.3);
  d.sign(['ČUNOVSKÉ HODY', 'PITIE PIVA NA ČAS', 'CHLIEB A MASŤ: POROTA JE HLADNÁ'], 3.4, 1, -3.2, 1.7, -8.85, '#2f5fa0', '#f4e6b8');
  // Tamburitza band of the local Croats
  for (let i = 0; i < 4; i++) d.person(0.9 + i * 1.2, -7.8, 0, 10885 + i * 3, { act: i === 3 ? 'bass' : 'strum', y: d.F + 0.25, look: { build: i === 1 ? 'f' : 'm', hairStyle: i === 1 ? 'bun' : 'cap', top: WHITE, accent: [RED, BLUE, RED, BLUE][i], bottoms: DARK }, ...(i === 0 ? { lines: [['Tamburáši hrajú od šestnásteho storočia. Ten vzadu má ešte pôvodné struny.', 'The tamburitza has been played here since the sixteenth century. The one at the back still has the original strings.']] as [string, string][] } : {}) });
  d.person(-2.8, -4.9, 0, 10897, { act: 'sip', look: { build: 'm', girth: 1.4, beard: true, top: GREEN }, lines: [['Minulý rok som vyhral za štyri sekundy. Predvlani za tri, ale to ešte nebola súťaž.', 'Last year I won in four seconds. The year before in three, but that was not a contest yet.']] });
  d.errand(-2.8, -1.4, { r: 1.5, icon: 'beer', sk: 'Súťaž v pití piva', en: 'Beer-drinking race', strokes: 12, pose: 'spoon', hp: 14, earn: 12, title: ['DRUHÉ MIESTO', 'SECOND PLACE'], text: ['Prvý bol pán, ktorý nevedel, že sa súťaží.', 'First was a man who did not know it was a race.'] });
  d.errand(2.6, -5.9, { r: 1.6, icon: 'radio', sk: 'Zahrať si s tamburášmi', en: 'Play with the tamburitza band', seconds: 9, hp: 14, earn: 10, title: ['DO RYTMU', 'IN TIME'], text: ['Trikrát po sebe tá istá pesnička. Nikto si nevšimol, lebo všetci tancovali.', 'The same song three times in a row. Nobody noticed, everyone was dancing.'] });
  d.venue.hours = [10, 22];
}

/** Rapids with gates, rafts on the grass, and who comes down the channel. */
function wildWater(site: PlaceSite): void {
  const [a, b] = RAPIDS, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, yaw = Math.atan2(ux, uz);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, s = i % 2 ? 1.5 : -1.5, g = site.out.at(a[0] + (b[0] - a[0]) * t + uz * s, a[1] + (b[1] - a[1]) * t - ux * s, yaw);
    // White water: low heaps of foam
    for (let k = 0; k < 5; k++) g.ball(0.5 + (k % 3) * 0.18, ((k * 1.7) % 4) - 2, -0.25, ((k * 2.3) % 3) - 1.5, k % 2 ? 0xf2f7f8 : 0xdcebee, 0.6, 7);
    if (i % 2) continue;
    for (const e of [-1, 1]) for (let k = 0; k < 4; k++) g.cyl(0.05, 0.05, 0.35, e * 0.9, 1 + k * 0.35, 0, k % 2 ? WHITE : i % 4 ? RED : 0x2f9a4a, 7);
    g.bar([-7.5, 2.9, 0], [7.5, 2.9, 0], 0.02, DARK, 4).bar([-0.9, 2.3, 0], [-0.9, 2.9, 0], 0.01, DARK, 3).bar([0.9, 2.3, 0], [0.9, 2.9, 0], 0.01, DARK, 3);
  }
  const g = site.out.at(START.x, START.z, 0.75);
  for (const [i, [x, z]] of ([[4.4, -2.2], [7, -3.2]] as const).entries()) {
    const col = [RED, YELLOW][i];
    for (const s of [-1, 1]) g.bar([x + s * 0.8, 0.3, z - 1.5], [x + s * 0.8, 0.3, z + 1.5], 0.27, col, 9).bar([x - 0.8, 0.34, z + s * 1.7], [x + 0.8, 0.34, z + s * 1.7], 0.27, col, 9);
    g.box(1.5, 0.08, 3.2, x, 0.16, z, DARK).bar([x - 0.8, 0.45, z - 0.5], [x + 0.8, 0.45, z - 0.5], 0.16, DARK, 8).bar([x - 0.8, 0.45, z + 0.6], [x + 0.8, 0.45, z + 0.6], 0.16, DARK, 8);
    const [p, q] = [g.p(x, 0, z - 1.4), g.p(x, 0, z + 1.4)];
    site.addWall(p[0], p[2], q[0], q[2], 1, 0.7);
  }
  const at = (t: number) => ({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t });
  site.venues.push({ id: 'rafting', middle: START, reach: 130, hours: [9, 20], outdoor: true,
    people: [
      { x: START.x + 1.6, z: START.z + 1.4, yaw: -0.8, seed: 10901, act: 'chat', look: { build: 'm', beard: true, lower: 'shorts', top: RED, hairStyle: 'cap' }, lines: [['Keď poviem pádluj, pádluj. Keď poviem ajaj, pádluj rýchlejšie.', 'When I say paddle, paddle. When I say oh dear, paddle faster.'], ['Koryto má štyristošesťdesiat metrov. Niektorí ho precestujú v člne, iní popri ňom.', 'The course is four hundred and sixty metres long. Some travel it in the boat, others next to it.']] },
      { x: START.x + 4.6, z: START.z + 3.4, yaw: -1, seed: 10904, act: 'stand', look: { build: 'f', hairStyle: 'long', top: DARK, bottoms: DARK, accent: BLUE }, lines: [['Teambuilding z banky. Po druhom perejnom skoku si už všetci tykáme.', 'A team-building trip of a bank. After the second drop we were all on first-name terms.']] },
      // Two on hydrospeeds, over and over again
      ...[0, 1].map((k) => ({ ...at(k / 2), yaw, seed: 10907 + k * 3, act: 'stand' as const, look: { build: 'm' as const, hairStyle: 'cap' as const, top: DARK, bottoms: DARK, accent: k ? YELLOW : RED }, pose: (body: { swim(t: number, k: number): void }, t: number) => body.swim(t * 3, 0), move: (t: number) => { const s = (t / 34 + k / 2) % 1; return { ...at(s), yaw, y: -0.15 + Math.sin(t * 3 + k) * 0.12, pace: 0 }; } })),
    ],
    errands: [
      { x: START.x, z: START.z, r: 2, icon: 'boat', sk: 'Zísť perejami na rafte', en: 'Ride the rapids on a raft', price: 10, strokes: 11, pose: 'sit', at: { ...at(0.02), y: 0.1, yaw }, to: { ...at(0.97), y: 0.1 }, hp: 30, title: ['ŽIVÝ A MOKRÝ', 'ALIVE AND WET'], text: ['Na začiatku vás bolo šesť. Na konci osem. Nikto sa nepýtal.', 'There were six of you at the start and eight at the end. Nobody asked.'] },
      { x: START.x + 2.6, z: START.z - 2, r: 1.5, icon: 'muscle', sk: 'Odniesť raft na štart', en: 'Carry a raft to the start', strokes: 10, pose: 'climb', earn: 18, title: ['NA HLAVE', 'ON YOUR HEAD'], text: ['Šesť nôh pod raftom, dve z nich tvoje a tie robili.', 'Six legs under the raft, two of them yours, and those did the work.'] },
    ] });
}

/** Feast in the village, pumptrack, paintball, marina, park of the gallery. */
function around(site: PlaceSite): void {
  sculpturePark(site);
  const g = site.out.at(KETTLE.x, KETTLE.z, 0.5), on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  for (const [x, col] of [[-1.4, 0x3a3f44], [1.4, 0x2a2f33]] as const) {
    g.cyl(0.5, 0.4, 0.55, x, 0.55, 0, col, 14).cyl(0.44, 0.44, 0.03, x, 1.05, 0, 0xc83a1e, 14);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; g.bar([x + Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [x, 2.1, 0], 0.035, 0x5b6166, 5).cyl(0.12, 0, 0.45, x + Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2, 0xff8a2a, 6); }
    g.bar([x - 0.2, 1.08, 0], [x + 0.25, 1.1, 0.1], 0.07, 0xb9b3a4, 6).box(0.18, 0.02, 0.2, x - 0.28, 1.08, 0, 0xb9b3a4);
    const [p, q] = [g.p(x - 0.4, 0, 0), g.p(x + 0.4, 0, 0)];
    site.addWall(p[0], p[2], q[0], q[2], 0.7, 1.2);
  }
  site.venues.push({ id: 'hody', middle: KETTLE, reach: 80, hours: [9, 22], outdoor: true,
    people: [
      { ...on(-1.4, -1.5), yaw: 0.5, seed: 10921, act: 'stand', look: { build: 'm', girth: 1.3, hairStyle: 'cap', top: WHITE, accent: BLUE }, lines: [['Halászlé: kapor, cibuľa, paprika a ticho. Kto hovorí, pripáli.', 'Fish soup: carp, onion, paprika and silence. Whoever talks burns it.']] },
      { ...on(1.5, -1.5), yaw: 0.5, seed: 10924, act: 'stand', look: { build: 'f', hairStyle: 'scarf', top: RED, accent: WHITE }, lines: [['Ryba musí plávať trikrát. Vo vode, v polievke a vo víne.', 'A fish has to swim three times. In water, in soup and in wine.'], ['Na hody príde celé Čunovo aj polovica Rajky.', 'All of Čunovo comes to the feast, and half of Rajka.']] },
    ],
    errands: [
      { ...on(-1.4, 1.5), r: 1.4, icon: 'pot', sk: 'Miešať rybaciu polievku', en: 'Stir the fish soup', strokes: 11, pose: 'spoon', earn: 16, title: ['ČERVENÁ A PÁLIVÁ', 'RED AND HOT'], text: ['Porotca plakal. Tvrdí, že od dojatia.', 'The judge wept. He says he was moved.'] },
      { ...on(1.4, 1.5), r: 1.4, icon: 'fist', sk: 'Zjesť najpálivejšiu papriku', en: 'Eat the hottest pepper', price: 1, seconds: 6, pose: 'spoon', hp: 25, title: ['OHEŇ!', 'FIRE!'], text: ['Dunaj je kilometer odtiaľto. Dobehol si ho za tri minúty.', 'The Danube is a kilometre away. You made it in three minutes.'] },
    ] });
  site.venues.push({ id: 'draha', middle: TRACK, reach: 90, hours: [9, 20], outdoor: true,
    people: [{ x: TRACK.x + 2, z: TRACK.z - 1.4, yaw: -2.6, seed: 10931, act: 'cheer', look: { build: 'm', hairStyle: 'cap', lower: 'shorts', top: YELLOW }, lines: [['Dráha má desať zákrut. Ja som vyletel v jedenástej.', 'The track has ten bends. I came off in the eleventh.']] }],
    errands: [{ x: TRACK.x, z: TRACK.z, r: 1.8, icon: 'bicycle', sk: 'Zajazdiť si na dráhe', en: 'Do a lap of the track', strokes: 12, pose: 'climb', hp: 14, earn: 8, title: ['REKORD DRÁHY', 'TRACK RECORD'], text: ['V kategórii ľudí, čo spadli dvakrát.', 'In the class of people who fell twice.'] }] });
  const p = site.out.at(PAINTBALL.x, PAINTBALL.z, 2.4);
  for (const [i, x] of [-4, -1.4, 1.6, 4.4].entries()) { p.cyl(0.55, 0.55, 1.1 + (i % 2) * 0.3, x, 0, 4 + (i % 2) * 2.4, [BLUE, 0x5a6a3a, RED, 0x5a6a3a][i], 10).box(0.2, 0.2, 0.05, x - 0.2, 0.7, 4.5 + (i % 2) * 2.4, YELLOW).box(0.16, 0.24, 0.05, x + 0.2, 0.4, 4.5 + (i % 2) * 2.4, 0xe85aa0); const q = p.p(x, 0, 4 + (i % 2) * 2.4); site.addWall(q[0] - 0.2, q[2], q[0] + 0.2, q[2], 0.5, 1.3); }
  site.venues.push({ id: 'paintball', middle: PAINTBALL, reach: 90, hours: [9, 20], outdoor: true,
    people: [{ x: PAINTBALL.x - 2.2, z: PAINTBALL.z + 1, yaw: 2.2, seed: 10934, act: 'stand', look: { build: 'm', girth: 1.1, top: 0x5a6a3a, bottoms: 0x5a6a3a, hairStyle: 'cap', accent: 0xe85aa0 }, lines: [['Farba sa dá vyprať. Hanba nie.', 'The paint washes out. The shame does not.']] }],
    errands: [{ x: PAINTBALL.x, z: PAINTBALL.z, r: 1.8, icon: 'target', sk: 'Zahrať si paintball', en: 'Play paintball', price: 8, strokes: 12, pose: 'throw', hp: 16, earn: 12, title: ['RUŽOVÝ VÍŤAZ', 'PINK WINNER'], text: ['Trafili ťa trikrát. Dvakrát vlastní.', 'You were hit three times. Twice by your own side.'] }] });
  const m = site.out.at(MARINA.x, MARINA.z, 0.5);
  beerTable(site, m, 3, 1.2);
  site.venues.push({ id: 'marina', middle: MARINA, reach: 90, hours: [9, 23], outdoor: true,
    people: [{ x: MARINA.x - 2, z: MARINA.z + 1, yaw: 0.9, seed: 10937, act: 'sip', look: { build: 'm', beard: true, hairStyle: 'cap', top: WHITE, accent: 0x22304a }, lines: [['Loď má dvanásť metrov, hypotéka tridsať rokov a ja pol dňa voľna.', 'The boat is twelve metres, the mortgage thirty years, and I have half a day off.']] }],
    errands: [{ x: MARINA.x, z: MARINA.z, r: 1.7, icon: 'boat', sk: 'Vydrhnúť palubu jachty', en: 'Scrub the deck of a yacht', strokes: 11, pose: 'press', earn: 19, title: ['LESKNE SA', 'IT SHINES'], text: ['Čajka to videla. A už je to zase ako predtým.', 'A seagull saw it. Now it is as it was before.'] }] });
  site.venues.push({ id: 'park', middle: { x: 22660, z: 48010 }, reach: 130, hours: [8, 20], outdoor: true,
    people: [
      { x: FIGURE.x + 4, z: FIGURE.z + 3, yaw: -2.2, seed: 10941, act: 'chat', look: { build: 'f', glasses: true, hairStyle: 'long', top: DARK, accent: RED }, lines: [['Ona padá, alebo tancuje? Manžel hovorí, že hľadá signál.', 'Is she falling or dancing? My husband says she is looking for a signal.']] },
      { x: 22668, z: 48008, yaw: 1.4, seed: 10944, act: 'stand', look: { build: 'm', hairStyle: 'bald', girth: 1.2, top: 0x3b9ab8 }, lines: [['Polostrov, Dunaj, sochy. A parkovanie zadarmo. To je umenie.', 'A tongue of land, the Danube, sculptures. And free parking. Now that is art.']] },
    ],
    errands: [
      { x: FIGURE.x + 2.6, z: FIGURE.z + 0.6, r: 1.6, icon: 'dance', sk: 'Postaviť sa ako socha', en: 'Pose like the sculpture', seconds: 7, hp: 14, title: ['NEHÝBAL SI SA', 'YOU DID NOT MOVE'], text: ['Jeden turista ti hodil euro. Druhý ťa oprášil.', 'One tourist threw you a euro. Another dusted you.'], earn: 1 },
      { x: CYLINDERS.x - 7.6, z: CYLINDERS.z, r: 1.6, icon: 'photo', sk: 'Odfotiť valce na parkovisku', en: 'Photograph the cylinders in the car park', seconds: 5, pose: 'photo', hp: 8, title: ['SYMBOL MESTA', 'SYMBOL OF THE CITY'], text: ['Alebo zvyšok po stavbe. Katalóg mlčí.', 'Or left over from the building works. The catalogue is silent.'] },
    ] });
  const f = site.out.at(PITCH.x, PITCH.z, 2.66);
  for (const e of [-1, 1]) f.box(0.1, 1.9, 0.1, e * 1.2, 0, 0, 0x4f565c);
  lettering(site.signs, f, ['IHRISKO ČUNOVO', 'AUTOVÝBER S MAĎARSKOM'], 2.5, 0.85, 0, 1.05, 0.07, '#2f5fa0', '#ffffff', 0, false, 384);
  site.addWall(...ends(f, 1.25), 0.15, 2);
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) f.box(0.3, 0.02, 0.3, e * 2 + i * 0.3, 0.02, 1, STEEL);
  site.venues.push({ id: 'futbal', middle: PITCH, reach: 90, hours: [9, 21], outdoor: true,
    people: [{ x: PITCH.x - 2.6, z: PITCH.z - 1, yaw: 2.9, seed: 10947, act: 'cheer', look: { build: 'm', girth: 1.2, hairStyle: 'cap', top: BLUE, accent: WHITE }, lines: [['Keď prekopneš bránu, lopta je v Maďarsku. Vrátia ju cez colnicu.', 'Kick it over the goal and the ball is in Hungary. They send it back through customs.']] }],
    errands: [{ x: 20608, z: 48648, r: 2.2, icon: 'ball', sk: 'Kopať na bránku', en: 'Shoot at goal', strokes: 9, pose: 'press', earn: 13, title: ['GÓL!', 'GOAL!'], text: ['Brankár bol na pive. Gól je gól.', 'The keeper was having a beer. A goal is a goal.'] }] });
}

export const CUNOVO: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  signed: new Set(['Danubiana']),
  build(site) {
    gallery(site);
    base(site);
    santino(site);
    villageHouse(site);
    wildWater(site);
    around(site);
  },
};
