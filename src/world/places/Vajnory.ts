import { lettering } from '../Lettering';
import type { Place } from '../Kit';
import { beerTable } from './Fittings';
import { ends, pumpRoof } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Vajnory. Outlines are measured. Published (see the wiki): the folk house of the early nineteenth century at Roľnícka 181 has a kitchen with an open hearth, a front
 * room with two windows to the street and a press room with painted walls; the airfield opened in 1923 was the first of Slovakia; Hangair is a hall of trampolines. What the painted birds look like
 * here, insides of the other houses, prices and everybody one meets are invented.
 */
const ROOMS = {
  dom: { sk: 'Vajnorský ľudový dom', en: 'Vajnory folk house', b: 60735700, door: [21018.5, 29068.5], w: 1.6, x0: -4.6, x1: 4.6, deep: 7.4, top: 2.4, oak: true, floor: 0x8a6440, wall: 0xf7f4ea, ceiling: 0x6a4a30 },
  hangair: { sk: 'Hangair', en: 'Hangair trampoline hall', b: 739682255, door: [19934.2, 29874.6], w: 3, x0: -11, x1: 11, deep: 24, top: 9.5, floor: 0x2b3036, wall: 0xd9dde0, ceiling: 0x4a5056, frame: 0xe8642a },
  bakchus: { sk: 'Bakchus Vila', en: 'Bakchus Vila', b: 26503825, door: [20870, 29046.2], x0: -5.5, x1: 5.5, deep: 10, top: 3, floor: 0x9a6a48, wall: 0xf3e3c3, frame: 0x6a4326 },
} satisfies Record<string, RoomPlan>;

const OAK = 0x6a4326, BLUE = 0x2f5aa0, RED = 0xb8342c, GREEN = 0x3f7a46, BROWN = 0x6a4630;

/** Ornament between two points of a wall that looks along +Z: tendrils with flowers and grapes, and a bird in the middle. Flat on the wall at `z`. */
function ornament(g: Place, x: number, y: number, z: number, w: number, leaf: number, flower: number, bird: number): void {
  const n = Math.max(6, Math.round(w / 0.22)), at = (i: number) => [x - w / 2 + (w * i) / n, y + Math.sin(i * 1.1) * 0.07, z];
  for (let i = 0; i < n; i++) {
    if (Math.abs(at(i)[0] - x) < 0.26) continue;
    g.bar(at(i), at(i + 1), 0.012, leaf, 4);
    const [u, v] = at(i);
    if (i % 3 === 1) { g.ball(0.055, u, v + 0.09, z, flower, 1, 7).ball(0.022, u, v + 0.09, z + 0.045, 0xe8c23a, 1, 5); } else g.ball(0.045, u, v + (i % 2 ? 0.07 : -0.07), z, leaf, 0.6, 6);
    if (i % 4 === 2) for (const [a, b] of [[0, 0], [0.04, 0.05], [-0.04, 0.05], [0, 0.1]]) g.ball(0.03, u + a, v - 0.17 + b, z, bird, 1, 5);
  }
  g.ball(0.11, x, y, z, bird, 0.75, 9).ball(0.06, x + 0.12, y + 0.09, z, bird, 1, 7).bar([x + 0.17, y + 0.09, z], [x + 0.23, y + 0.07, z], 0.012, 0xe8c23a, 4);
  for (const k of [-0.05, 0, 0.05]) g.bar([x - 0.08, y, z], [x - 0.25, y + 0.08 + k, z], 0.016, flower, 4);
}

function folkHouse(site: PlaceSite): void {
  const d = openRoom(site, 'dom', ROOMS.dom);
  if (!d) return;
  const { g } = d, D = -7.4;
  // Kitchen in the middle, where one comes in; front room towards the street on the left, press room on the right
  d.partition([-1.5, D], [-1.5, 0], 0xf7f4ea, [[4.6, 1.3]]).partition([1.5, D], [1.5, 0], 0xf7f4ea, [[4.6, 1.3]]);
  for (const z of [-1.5, -3.6, -5.8]) g.box(9.2, 0.16, 0.16, 0, 2.22, z, 0x4a3222);
  // Open hearth with its brown breast and the white ornament over it
  g.box(2.2, 0.75, 1.1, 0, 0, -6.8, 0xe4dccb).box(0.8, 0.04, 0.6, 0, 0.75, -6.75, 0x2a1c16).box(2.6, 0.55, 0.9, 0, 1.75, -6.9, BROWN);
  ornament(g, 0, 2.02, -6.43, 2.3, 0xf7f4ea, 0xf7f4ea, 0xf7f4ea);
  for (const [i, c] of [0xff7a2a, 0xffc23a, 0xe8442a].entries()) g.cyl(0.08, 0, 0.24, -0.12 + i * 0.12, 0.79, -6.7, c, 6);
  g.cyl(0.14, 0.18, 0.2, 0.45, 0.77, -6.7, 0x26292d, 10);
  d.fit.solid(0, -6.8, 2.2, 1.1, 1.2);
  // Front room: bed piled with pillows, table in the corner, painted plates and two windows
  d.bed(-3.6, -6.4, 0xf4f1e6).window(-4.55, -3.2, 0.7, 0.8, 0.95, Math.PI / 2).window(-4.55, -1.4, 0.7, 0.8, 0.95, Math.PI / 2);
  for (let i = 0; i < 4; i++) g.box(0.75 - i * 0.05, 0.2, 0.55, -4, 0.62 + i * 0.2, -6.4, i % 2 ? 0xf4f1e6 : RED);
  g.box(0.9, 0.06, 0.9, -3.7, 0.72, -2.2, OAK).box(0.94, 0.02, 0.94, -3.7, 0.78, -2.2, 0xf4f1e6);
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.07, 0.72, 0.07, -3.7 + s * 0.38, 0, -2.2 + q * 0.38, OAK);
  d.fit.solid(-3.7, -2.2, 0.9, 0.9, 0.8);
  for (let i = 0; i < 5; i++) g.bar([-2.8 + i * 0.28, 1.9, -7.36], [-2.8 + i * 0.28, 1.9, -7.33], 0.12, 0xf7f4ea, 12).bar([-2.8 + i * 0.28, 1.9, -7.34], [-2.8 + i * 0.28, 1.9, -7.32], 0.06, [BLUE, RED, GREEN][i % 3], 10);
  // Press room: spindle press, tub and the half-round fields with their painting
  const P = 3.1;
  for (const s of [-1, 1]) g.box(0.18, 1.9, 0.18, P + s * 0.75, 0, -6.4, OAK);
  g.box(1.9, 0.24, 0.3, P, 1.8, -6.4, OAK).cyl(0.09, 0.09, 1, P, 0.95, -6.4, 0x8a5c36, 8).cyl(0.5, 0.5, 0.65, P, 0.2, -6.4, 0x8a5c36, 14).box(1.5, 0.2, 1, P, 0, -6.4, OAK).box(1.2, 0.06, 0.08, P, 1.5, -6.4, OAK);
  d.fit.solid(P, -6.4, 1.8, 1.1, 1.9);
  const wall = site.inn.at(...(([x, , z]) => [x, z] as [number, number])(g.p(4.52, 0, -3)), d.yaw - Math.PI / 2, d.F);
  for (const x of [-1.4, 0.8]) {
    for (let i = 0; i < 12; i++) { const [a, b] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI]; wall.bar([x + Math.cos(a) * 0.85, 1.25 + Math.sin(a) * 0.75, 0], [x + Math.cos(b) * 0.85, 1.25 + Math.sin(b) * 0.75, 0], 0.018, BLUE, 4); }
    wall.bar([x - 0.85, 1.25, 0], [x + 0.85, 1.25, 0], 0.018, BLUE, 4);
    ornament(wall, x, 1.55, 0.01, 1.2, GREEN, RED, BLUE);
  }
  d.lights([-3.1, 0, 3.1], [-3.6], 2.2);
  d.person(-0.6, -5, 0.3, 10401, { act: 'chat', look: { build: 'f', hairStyle: 'scarf', lower: 'skirt', top: 0xf4f1e6, accent: RED }, lines: [['Múry sú šesťdesiat centimetrov hrubé. V zime teplo, v lete chládok, signál nikdy.', 'The walls are sixty centimetres thick. Warm in winter, cool in summer, no signal ever.'], ['Výpustok je spevnený vchod do domu. Kto oň zakopol, ten bol hosť.', 'The výpustok is the fortified way into the house. Whoever tripped over it was a guest.']] });
  d.person(-2.4, -3.9, 0.4, 10404, { act: 'chat', look: { build: 'f', hairStyle: 'bun', glasses: true, lower: 'skirt', top: 0x3f7a46 }, lines: [['Vtáčik má dve krídla, chvost a tvoju trpezlivosť.', 'The bird has two wings, a tail and all your patience.']] });
  d.errand(3.1, -3.4, { r: 1.4, icon: 'pencil', sk: 'Maľovať vajnorský ornament', en: 'Paint a Vajnory ornament', strokes: 11, pose: 'write', earn: 16, title: ['VTÁČIK SEDÍ', 'THE BIRD IS PERCHED'], text: ['Pripomína sliepku. Babka povedala, že aj sliepka je vták.', 'It looks like a hen. Grandma said a hen is a bird too.'] });
  d.errand(0.7, -5.3, { r: 1.3, icon: 'pot', sk: 'Prikladať do pece', en: 'Feed the hearth', strokes: 7, pose: 'kneel', earn: 10, title: ['HORÍ', 'IT BURNS'], text: ['Dym ide síňou, izbou aj tebou.', 'The smoke passes through the kitchen, the room and you.'] });
  d.venue.hours = [9, 18];
}

/** What the trampolines of a real hall of this kind are like is published (5.6 by 5.6 m, pit with foam, ramp); where they stand is a guess. */
function hangair(site: PlaceSite): void {
  const d = openRoom(site, 'hangair', ROOMS.hangair);
  if (!d) return;
  const { g } = d, ORANGE = 0xe8642a;
  d.board('HANGAIR', 7, 1.3, 0, 4.2, '#26292d', '#ff7a2a').canopy(5, 1.8, 3, ORANGE);
  d.desk(-10, -6, -3, ORANGE, 0x26292d).lockers(5, 8, -0.4, [0x3a4046, ORANGE], Math.PI).lights([-7, 0, 7], [-4, -11, -19], 9.2).sign(['SKÁČ', 'PRISTÁVAJ', 'PLAŤ PRI POKLADNI'], 3.4, 1.3, -10.85, 3, -8, '#26292d', '#ff7a2a', Math.PI / 2);
  // Six sprung beds level with a walkway; springs are drawn as a paler edge
  for (const x of [-7.4, -1.9]) for (const z of [-8.6, -14]) {
    g.box(5.2, 0.12, 5.2, x, 0, z, 0x6a7077).box(4.5, 0.02, 4.5, x, 0.12, z, 0x15181b).box(0.5, 0.015, 0.06, x, 0.145, z, 0xe8e6df).box(0.06, 0.015, 0.5, x, 0.145, z, 0xe8e6df);
    for (const s of [-1, 1]) g.box(5.2, 0.03, 0.34, x, 0.12, z + s * 2.43, ORANGE).box(0.34, 0.03, 5.2, x + s * 2.43, 0.12, z, ORANGE);
  }
  // Pit full of foam cubes
  g.box(9.6, 0.5, 0.2, -4.6, 0, -17.8, ORANGE).box(9.6, 0.25, 5.6, -4.6, 0, -20.9, 0x2f5aa0);
  for (let i = 0; i < 90; i++) { const a = (i * 0.618) % 1, b = (i * 0.383) % 1; g.box(0.55, 0.4, 0.55, -9 + a * 8.8, 0.15 + (i % 3) * 0.08, -23.4 + b * 5, [0x2f5aa0, ORANGE, 0xe8c23a, 0x3f7a46][i % 4], (i % 5) * 0.2 - 0.4, i); }
  d.fit.solid(-4.6, -20.9, 9.6, 5.8, 0.55);
  // Ramp for skateboards on the right
  for (let i = 0; i < 9; i++) { const t = (i / 9) * 1.3, y = 2.6 * (1 - Math.cos(t)), z = 2.6 * Math.sin(t); for (const s of [-1, 1]) g.box(4.4, 0.5, 0.06, 7.8, y, -15 + s * (2 + z), 0xb58a5a, s * -(Math.PI / 2 - t)); }
  for (const s of [-1, 1]) g.box(4.4, 1.95, 1, 7.8, 0, -15 + s * 5.1, 0x8a6440);
  for (const z of [-20.1, -9.9]) d.fit.solid(7.8, z, 4.4, 1, 2);
  d.person(-8, -4.2, 0, 10411, { act: 'chat', look: { build: 'f', hairStyle: 'bun', top: ORANGE, accent: 0x26292d, lower: 'shorts' }, lines: [['Salto dozadu len s trénerom. Salto na chrbát zvládne každý sám.', 'A backflip only with the coach. A flop on your back anybody can do alone.'], ['Rodičia skáču najvyššie. Keď uvidia účet.', 'Parents jump the highest. When they see the bill.']] });
  // Three who jump, each in their own time
  for (const [i, [x, z]] of [[-7.4, -14], [-1.9, -8.6], [-1.9, -14]].entries()) d.person(x, z, i * 1.9, 10414 + i * 3, { act: 'up', child: i === 1 ? 1.25 : undefined, look: { build: i % 2 ? 'f' : 'm', lower: 'shorts', top: [0xe8c23a, 0x2f5aa0, 0x3f7a46][i] }, move: (t) => ({ ...d.at(x, z), yaw: d.yaw + i * 1.9 + t * 0.7, y: d.F + 0.14 + Math.abs(Math.sin(t * (1.9 + i * 0.17) + i)) * (1.7 - i * 0.25) }) });
  const bed = { x: -7.4, z: -8.6 };
  d.errand(-4.65, -6.2, { r: 2, icon: 'jump', sk: 'Skákať na trampolíne', en: 'Jump on the trampoline', price: 8, strokes: 12, hp: 25, pose: 'throw', at: { ...bed, y: 0.14, yaw: 0 }, title: ['SALTO!', 'A FLIP!'], text: ['Dopadol si na všetky štyri. Porota to považuje za tanec.', 'You landed on all fours. The jury takes it for a dance.'] });
  d.errand(1, -17.6, { r: 2, icon: 'climb', sk: 'Hodiť sa do molitanu', en: 'Dive into the foam', seconds: 5, hp: 15, title: ['ZMIZOL SI', 'YOU ARE GONE'], text: ['Našiel si dve ponožky, mobil a jedného otca.', 'You found two socks, a phone and a father.'] });
  d.errand(4.6, -15, { r: 1.8, icon: 'board', sk: 'Prejsť si rampu', en: 'Ride the ramp', strokes: 9, earn: 12, pose: 'skid', title: ['DROP IN', 'DROP IN'], text: ['Doska išla hore. Ty si zostal dole. Štýl je štýl.', 'The board went up. You stayed down. Style is style.'] });
  d.venue.hours = [9, 21];
}

function bakchus(site: PlaceSite): void {
  const d = openRoom(site, 'bakchus', ROOMS.bakchus);
  if (!d) return;
  const { g } = d;
  d.board('BAKCHUS VILA', 3.8, 0.65, 0, 3, '#6a1f30', '#f6e6b8');
  d.desk(-5, -0.8, -7, OAK, 0x8a5c36).table(-3.6, -2.4, OAK, 0xf4f1e6).table(3.4, -2.4, OAK, 0xf4f1e6).table(3.4, -5.6, OAK, 0xf4f1e6).lights([-3.4, 0, 3.4], [-2.4, -7], 2.8).green(5, -0.7).green(-5, -0.7);
  // Oven for pizza and thin lokše, and a roast goose on the counter
  g.cyl(0.95, 0.95, 0.9, 3.6, 0, -9, 0xb5654a, 14).ball(0.95, 3.6, 0.9, -9, 0xc97a58, 0.8, 12).box(0.7, 0.45, 0.1, 3.6, 0.95, -8.08, 0x1c1713).ball(0.14, 3.5, 1.05, -8.05, 0xff8a2a, 1, 6);
  d.fit.solid(3.6, -9, 1.9, 1.9, 1.7);
  g.cyl(0.36, 0.36, 0.03, -4.2, 1.12, -7, 0xf4f1e6, 14).ball(0.2, -4.2, 1.26, -7, 0xa85a26, 0.75, 9);
  for (const s of [-1, 1]) g.bar([-4.2 + s * 0.1, 1.24, -6.9], [-4.2 + s * 0.24, 1.34, -6.75], 0.04, 0xa85a26, 6);
  d.sign(['HUSACINA S LOKŠAMI', 'DIÉTA OD PONDELKA'], 2.6, 0.7, -3, 2.05, -9.9, '#26292d', '#f6e6b8');
  d.bar([-2.8, -8.2], 0, [[-4, -6, 'pizza'], [-2.8, -6, 'wine'], [-1.6, -6, 'schnitzel']], ['Hus je z pece, lokše z platne a výčitky z domu.', 'The goose is from the oven, the lokše from the hob, and the guilt from home.'], { build: 'm', girth: 1.3, top: 0xffffff, accent: 0x6a1f30 });
  d.person(-3.2, -3.1, 0, 10421, { act: 'sit', look: { build: 'm', girth: 1.25, hairStyle: 'cap' }, lines: [['Objednal som si husacinu pre štyroch. Ostatní traja neprídu. Nevedia o tom.', 'I ordered goose for four. The other three are not coming. They do not know.']] });
  d.person(3.8, -6.3, 0, 10424, { act: 'sit', look: { build: 'f', hairStyle: 'long', top: 0x6a1f30 }, lines: [['Slovenský Grob má husi, Vajnory majú dychovku. Husi sú tichšie.', 'Slovenský Grob has geese, Vajnory has a brass band. The geese are quieter.']] });
  d.errand(1.6, -8, { r: 1.5, icon: 'pizza', sk: 'Váľať lokše', en: 'Roll out lokše', strokes: 10, pose: 'press', earn: 14, title: ['TENKÉ AKO NOVINY', 'THIN AS A NEWSPAPER'], text: ['A prečítané boli rovnako rýchlo.', 'And they were gone just as quickly.'] });
  d.venue.hours = [10, 23];
}

/** Statue of Saint Florian, sandstone, 2.3 m on a plinth of 1.4 m, 1832 (published); its place is read off the aerial photo. */
export const FLORIAN = { x: 20995, z: 29132.5 } as const;

function florian(site: PlaceSite): void {
  const g = site.out.at(FLORIAN.x, FLORIAN.z, -2.4), STONE = 0xc9bfa8;
  g.cyl(2.1, 2.1, 0.12, 0, 0, 0, 0xa9a297, 18).box(1.1, 0.3, 1.1, 0, 0.1, 0, STONE).box(0.63, 1, 0.5, 0, 0.4, 0, STONE).box(0.9, 0.12, 0.75, 0, 1.4, 0, STONE);
  g.cyl(0.32, 0.2, 1, 0, 1.52, 0, STONE, 10).cyl(0.24, 0.26, 0.6, 0, 2.5, 0, 0xbfb49c, 10).ball(0.15, 0, 3.3, 0, STONE, 1.15, 9).cyl(0.2, 0.05, 0.18, 0, 3.4, 0, 0xa9a08c, 9);
  // He pours water from a bucket over a burning house; a banner in the other hand
  g.bar([0.24, 2.95, 0], [0.5, 2.7, 0.25], 0.07, STONE, 6).cyl(0.09, 0.13, 0.2, 0.55, 2.5, 0.3, 0xa9a08c, 9).box(0.3, 0.3, 0.3, 0.5, 1.52, 0.2, 0xbfb49c).bar([-0.24, 2.95, 0], [-0.42, 2.7, 0.1], 0.07, STONE, 6).bar([-0.45, 1.5, 0.1], [-0.45, 3.9, 0.1], 0.025, 0x8a7f6a, 5).box(0.45, 0.3, 0.02, -0.68, 3.5, 0.1, STONE);
  site.addWall(g.p(-0.3, 0, 0)[0], g.p(-0.3, 0, 0)[2], g.p(0.3, 0, 0)[0], g.p(0.3, 0, 0)[2], 1, 3);
  const at = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'florian', middle: FLORIAN, reach: 90, hours: [7, 22], outdoor: true,
    people: [
      { ...at(2.6, 1.8), yaw: -0.6, seed: 10431, act: 'chat', look: { build: 'm', hairStyle: 'cap', top: 0x8a2f26, accent: 0xe8c23a }, lines: [['Svätý Florián hasí od roku 1832. Bez striekačky, bez dotácie.', 'Saint Florian has been putting out fires since 1832. Without a pump, and without a grant.']] },
      { ...at(-2.8, 2.2), yaw: 1, seed: 10434, act: 'chat', look: { build: 'f', hairStyle: 'scarf', lower: 'skirt', top: 0xf4f1e6, accent: BLUE }, lines: [['Sme mestská časť. Ale povedz to sliepkam.', 'We are a borough of the capital. But tell that to the hens.'], ['Na dožinky ide celá dedina v kroji. Ten môj sa od minulého roka zrazil.', 'For the harvest feast the whole village wears costume. Mine has shrunk since last year.']] },
    ],
    errands: [{ ...at(0, 2.9), r: 1.5, icon: 'basket', sk: 'Viť dožinkový veniec', en: 'Weave the harvest wreath', strokes: 10, pose: 'press', earn: 15, title: ['VENIEC JE HOTOVÝ', 'THE WREATH IS READY'], text: ['Pšenica, raž, mak a jedna tvoja šnúrka.', 'Wheat, rye, poppies and one of your laces.'] }] });
}

function parkAndBand(site: PlaceSite): void {
  const c = { x: 20902, z: 29003 }, g = site.out.at(c.x, c.z, 2.2);
  for (const x of [-2.2, 0.4]) beerTable(site, g, x, 3.4);
  const at = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'lipy', middle: c, reach: 80, hours: [9, 22], outdoor: true,
    people: [
      { ...at(-1.6, -1), yaw: 2.2, seed: 10441, act: 'play', look: { build: 'm', girth: 1.2, hairStyle: 'cap', top: 0x24445f, accent: RED }, lines: [['Dychovka hrá od štvrtej. Kto býva pri parku, je hudobne vzdelaný.', 'The brass band plays from four. Whoever lives by the park has had a musical education.']] },
      { ...at(0, -1.4), yaw: 2.2, seed: 10444, act: 'bass', look: { build: 'm', hairStyle: 'cap', top: 0x24445f, accent: RED } },
      { ...at(1.6, -1), yaw: 2.2, seed: 10447, act: 'drum', look: { build: 'm', beard: true, hairStyle: 'cap', top: 0x24445f, accent: RED } },
    ],
    errands: [{ ...at(0, 1), r: 1.6, icon: 'dance', sk: 'Tancovať pod lipami', en: 'Dance under the lime trees', seconds: 7, hp: 15, title: ['POLKA', 'POLKA'], text: ['Jeden, dva, tri... to bol valčík. Nikto si to nevšimol.', 'One, two, three... that was a waltz. Nobody noticed.'] }] });
}

/** Meadow of the old airfield: kites over it, and the models of the club by its strip. */
export const MEADOW = { x: 19720, z: 29560 } as const, CLUB = { x: 19494, z: 29895 } as const;

function airfield(site: PlaceSite): void {
  const { x: X, z: Z } = MEADOW, g = site.out.at(X - 3, Z - 5, 0.4);
  for (const e of [-1, 1]) g.box(0.1, 2, 0.1, e * 1.25, 0, 0, OAK);
  lettering(site.signs, g, ['LETISKO VAJNORY 1923', 'PRVÉ NA SLOVENSKU', 'ODLETY: LEN ŠARKANY'], 2.6, 1.15, 0, 1.25, 0.07, '#24445f', '#ffffff', 0, false, 384);
  site.addWall(...ends(g, 1.3), 0.15, 2);
  // Kites stand in the wind, each with its tail
  const w = site.out.at(X, Z, 0.3);
  for (const [i, [u, v, h]] of [[6, 14, 15], [-9, 20, 19], [14, 24, 23]].entries()) {
    const col = [RED, 0xe8c23a, BLUE][i];
    w.box(1, 1, 0.04, u, h, v, col, 0.5, Math.PI / 4).bar([u - 0.7, h + 0.5, v], [u + 0.7, h + 0.5, v], 0.02, OAK, 4);
    for (let k = 0; k < 6; k++) w.box(0.22, 0.1, 0.03, u + Math.sin(k) * 0.3, h - 0.6 - k * 0.45, v + k * 0.12, k % 2 ? 0xf4f1e6 : col).bar([u + Math.sin(k) * 0.3, h - 0.3 - k * 0.45, v + k * 0.12], [u + Math.sin(k + 1) * 0.3, h - 0.75 - k * 0.45, v + k * 0.12], 0.012, 0x4a4640, 3);
    w.bar([u, h, v], [[1.6, -2.4, 4][i], 1.1, 1], 0.008, 0xd9dde0, 3);
  }
  const at = (u: number, v: number) => { const p = w.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'letisko', middle: MEADOW, reach: 120, hours: [8, 20], outdoor: true,
    people: [
      { ...at(1.6, 0.6), yaw: 0.3, seed: 10451, act: 'up', child: 1.3, look: { build: 'm', top: RED }, lines: [['Ocko povedal, že ho pustí len na chvíľu. To bolo pred hodinou.', 'Dad said he would hold it for a moment. That was an hour ago.']] },
      { ...at(-2.4, 0.6), yaw: 0.3, seed: 10454, act: 'up', look: { build: 'm', top: 0xe8c23a, glasses: true }, lines: [['Odtiaľto sa lietalo do Prahy. Dnes odtiaľto lieta len syn. Aj to z bicykla.', 'They used to fly to Prague from here. Now only my son flies. Off his bicycle.']] },
      { ...at(4, 0.6), yaw: 0.3, seed: 10457, act: 'up', look: { build: 'f', top: BLUE, hairStyle: 'long' }, lines: [['Na celej Petržalke je drát. Tu je len nebo a krtince.', 'Petržalka is all wires. Here there is only sky and molehills.']] },
    ],
    errands: [{ ...at(0, -1.6), r: 2, icon: 'sun', sk: 'Púšťať šarkana', en: 'Fly a kite', strokes: 11, pose: 'throw', hp: 20, earn: 8, title: ['LETÍ!', 'IT FLIES!'], text: ['Vietor je z Rače. Trochu vonia po víne.', 'The wind is from Rača. It smells a little of wine.'] }] });
  // Table of the model fliers with an aeroplane on it
  const m = site.out.at(CLUB.x, CLUB.z, 0.9);
  beerTable(site, m, 0, 0);
  m.bar([-0.55, 0.95, 0], [0.6, 0.95, 0], 0.08, RED, 8).box(0.24, 0.03, 1.5, 0.15, 1.02, 0, 0xf4f1e6).box(0.16, 0.2, 0.02, -0.52, 0.98, 0, 0xf4f1e6).box(0.14, 0.02, 0.5, -0.5, 0.97, 0, 0xf4f1e6).box(0.02, 0.4, 0.04, 0.62, 0.75, 0, OAK);
  const on = (u: number, v: number) => { const p = m.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'modelari', middle: CLUB, reach: 90, hours: [8, 20], outdoor: true,
    people: [
      { ...on(-2, 1.4), yaw: 2.2, seed: 10461, act: 'chat', look: { build: 'm', hairStyle: 'cap', glasses: true, girth: 1.15 }, lines: [['Dva roky som ho staval. Letel štyri sekundy. Boli to pekné štyri sekundy.', 'I built it for two years. It flew for four seconds. They were four fine seconds.']] },
    ],
    errands: [{ ...on(1.6, 1.8), r: 1.8, icon: 'rocket', sk: 'Pristáť s modelom lietadla', en: 'Land the model plane', strokes: 10, pose: 'press', earn: 14, title: ['PRISTÁL!', 'LANDED!'], text: ['Na strome. Ale vodorovne.', 'In a tree. But level.'] }] });
}

/** Before the station building. */
export const STATION = { x: 20802, z: 30220 } as const;

function station(site: PlaceSite): void {
  const { x, z } = STATION;
  site.venues.push({ id: 'station', middle: STATION, reach: 80, hours: [4, 24], outdoor: true,
    people: [
      { x: x - 2.2, z: z + 0.6, yaw: 1.2, seed: 10471, act: 'stand', look: { build: 'f', top: 0x3a5a7a, hairStyle: 'bun' }, lines: [['Do Galanty ide vlak. Prečo by niekto šiel do Galanty, to už v poriadku nepíšu.', 'The train goes to Galanta. Why anybody would go to Galanta the timetable does not say.']] },
    ],
    errands: [{ x: x + 1, z, r: 1.5, icon: 'train', sk: 'Čítať cestovný poriadok', en: 'Read the timetable', seconds: 4, title: ['BRATISLAVA-VAJNORY', 'BRATISLAVA-VAJNORY'], text: ['Stanica je v poli. Dedina prišla po čase, ale zastala skôr.', 'The station is out in the fields. The village set out towards it, but stopped earlier.'] }] });
}

export const VAJNORY: TownPlaces = {
  rooms: ROOMS,
  open: new Set([8000001789]),
  bare: new Set(),
  signed: new Set(['Hangair', 'Bakchus Vila']),
  build(site) {
    folkHouse(site);
    hangair(site);
    bakchus(site);
    florian(site);
    parkAndBand(site);
    airfield(site);
    station(site);
    pumpRoof(site, 8000001789, 0x1f5fb0);
  },
};
