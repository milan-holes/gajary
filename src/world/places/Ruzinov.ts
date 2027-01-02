import type { Rink } from '../Ice';
import type { GroundPlan } from '../Stadium';
import { lettering } from '../Lettering';
import { ends } from './Fronts';
import { iceSheet } from './IceHall';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

type Pt = [number, number];

/**
 * Rooms and grounds of Bratislava – Ružinov. Outlines are measured, pools and pitch after the map and the aerial photo. Published (see the wiki): the ice hall of 1979 or 1980 carries the name
 * of goalkeeper Vladimír Dzurilla, Delfín opened in 1966, Prievoz was a village of its own until 1946, and on Saturdays one eats langoš at the Miletičova market. On which side one enters the hall,
 * insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  dzurilla: { sk: 'Zimný štadión Vladimíra Dzurillu', en: 'Vladimír Dzurilla ice arena', b: 15104547, door: [16723.6, 34635], w: 3.2, x0: -34, x1: 33, deep: 54, top: 10.5, wall: 0xd9dde0, floor: 0x5b6472, ceiling: 0xb9bfc4, frame: 0xb8342c },
  komin: { sk: 'Ružinovský pivovar Komín', en: 'Komín brewery', b: 61397837, door: [15691, 34839.4], x0: -4.4, x1: 4.4, deep: 8.4, top: 3.2, oak: true, floor: 0x7a5636, wall: 0xb5654a, ceiling: 0x6a5140 },
} satisfies Record<string, RoomPlan>;

/** Main pitch of FK Rapid: its outline is in the map. */
export const RAPID: GroundPlan = { x: 18692.2, z: 35682, yaw: -0.402, halfLength: 51.5, halfWidth: 33.5, shelters: [[18663.4, 35654.7, 5], [18652.5, 35680.5, 5]] };

/** Middle of the ice in the room, which lies along the wall with the door. */
const ICE: Pt = [-2, -27];
export const DZURILLA_RINK: Rink = (() => {
  // Same frame as the room: the wall looks east
  const [x, z] = ROOMS.dzurilla.door, l = Math.hypot(9, 79.9), nx = 79.9 / l, nz = -9 / l, back = ICE[1] - 0.35;
  return { id: 'dzurilla', x: x + nx * back + nz * ICE[0], z: z + nz * back - nx * ICE[0], yaw: Math.atan2(nx, nz) + Math.PI / 2, halfLength: 28, halfWidth: 13.4, indoor: true };
})();

const WHITE = 0xf4f6f8, RED = 0xb8342c, OAK = 0x6a4326;

function arena(site: PlaceSite): void {
  const d = openRoom(site, 'dzurilla', ROOMS.dzurilla);
  if (!d) return;
  const { g } = d;
  const [CX, CZ] = ICE;
  d.board('ZIMNÝ ŠTADIÓN VLADIMÍRA DZURILLU', 22, 1.5, 0, 6.6, '#b8342c', '#ffffff').canopy(8, 3, 3.2, 0x3a3f45);
  // Foyer along the front; the way to the ice is at its right-hand end
  d.partition([-34, -9], [33, -9], WHITE, [[62.5, 4]], 4.2).desk(-13, -7, -6, RED, 0x26282b).sign('ŠATNE', 2, 0.55, -10, 2.9, -8.85, '#26292d', '#ffffff').sign('ĽAD', 1.6, 0.55, 28.5, 2.8, -8.85, '#4fb3d9', '#ffffff').sign('NA ĽAD VPRAVO', 3.4, 0.5, 2, 2.6, -8.85, '#4fb3d9', '#ffffff');
  // Masks of a goalkeeper of those days in a cabinet, copies both of them
  d.cabinet(3.4, 2, 0.6, 9, -8.4, 0x26292d, 0xcfe6f2).sign(['VLADIMÍR DZURILLA', 'JEDNOTKA V BRÁNE'], 3.4, 0.75, 9, 2.9, -8.85, '#26292d', '#f2c229');
  for (const s of [-1, 1]) g.box(0.34, 0.5, 0.16, 9 + s * 0.24, 2, -8.4, 0xa06a3c).box(0.3, 0.05, 0.18, 9 + s * 0.24, 2.3, -8.4, 0x5c3a20);
  d.table(16, -4).table(20, -6).table(-20, -4).lights([-26, -13, 0, 13, 26], [-4.5], 6);
  iceSheet(site, d, DZURILLA_RINK, CX, CZ, { across: 0, band: RED });
  // Benches along the far side
  for (let r = 0; r < 6; r++) {
    const z = CZ - 16.2 - r, y = 0.45 * (r + 1);
    g.box(54, y, 1, CX, 0, z, r % 2 ? 0x8d9296 : 0x9aa0a4).box(53, 0.06, 0.34, CX, y + 0.36, z, r % 2 ? RED : 0xc98a3c);
    for (let x = -24; x <= 24; x += 6) g.box(0.08, 0.36, 0.3, CX + x, y, z, 0x5b6166);
  }
  const m = d.at(CX, CZ - 18.7);
  site.platforms.push({ x: m.x, z: m.z, yaw: d.yaw, hw: 27, hd: 3, y0: d.F + 0.45, y1: d.F + 2.7, steps: 6 });
  for (let x = -30; x < 33; x += 8) g.box(0.3, 0.3, 44.6, x, 9.9, -31.4, 0x8d9296);
  g.box(0.3, 1.6, 5, -33.5, 6, CZ, 0x111418);
  d.sign(['RUŽINOV 3 : 3 HOSTIA', 'TRETIA TRETINA, TRETIE PIVO'], 4.8, 1.4, -33.3, 6.8, CZ, '#111418', '#ffd23a', Math.PI / 2).lights([-24, -13, -2, 9, 20], [-15, -27, -39], 9.4);
  d.person(-10, -7.2, 0, 9801, { act: 'chat', look: { build: 'f', hairStyle: 'scarf', top: RED, accent: 0xffffff }, lines: [['Ľad je v najlepšej forme. Hala je o pár rokov staršia než tvoj tréner.', 'The ice is in top shape. The hall is a few years older than your coach.']] });
  d.person(30, -12, -1.2, 9804, { act: 'stand', look: { build: 'm', girth: 1.15, hairStyle: 'cap', top: 0x26292d }, lines: [['Chytal som dorast. Teda väčšinou som nechytal.', 'I kept goal for the juniors. Well, mostly I did not keep it.']] });
  for (let i = 0; i < 5; i++) d.person(CX, CZ, 0, 9810 + i * 3, { act: 'walk', child: i % 2 ? 1.35 : undefined, look: { sleeves: 'long', hairStyle: i % 2 ? 'cap' : 'short' }, pose: (b, t) => b.skate(t * 1.4, 0.7, 0.016, false),
    move: (t) => { const a = (t * (3.1 + (i % 3) * 0.6)) / 15 + i * 1.2, rx = 21 - i * 2.3, rz = 9.4 - i; return { ...d.at(CX + Math.cos(a) * rx, CZ + Math.sin(a) * rz), yaw: d.yaw + Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), pace: 3.4 }; },
    lines: i === 2 ? [['Trénujeme o piatej ráno. Kto prežije, ide do extraligy.', 'We train at five in the morning. Whoever survives goes to the top league.']] : [] });
  d.errand(-10, -4.6, { r: 1.6, icon: 'skate', sk: 'Postaviť sa do brány v starej výstroji', en: 'Stand in goal in the old gear', strokes: 9, pose: 'throw', hp: 10, title: ['ČISTÉ KONTO', 'A CLEAN SHEET'], text: ['Dorast vystrelil deväťkrát. Trafili teba, čo sa počíta ako zákrok.', 'The juniors shot nine times. They hit you, which counts as a save.'] });
  d.venue.hours = [6, 23];
}

function brewery(site: PlaceSite): void {
  const d = openRoom(site, 'komin', ROOMS.komin);
  if (!d) return;
  const { g } = d, COPPER = 0xb87343;
  d.board('PIVOVAR KOMÍN', 3.6, 0.6, 0, 3.2, '#26292d', '#f2c229');
  d.desk(0.4, 4, -5.4, OAK, 0x8a5c36).table(-2.8, -1.9, OAK).table(-2.8, -4.6, OAK).lights([-2.4, 2.4], [-2.2, -6], 3);
  // Two coppers behind the bar and the tall glass of fresh beer over it
  for (const x of [1.2, 3.1]) g.cyl(0.7, 0.7, 1.2, x, 0, -7.6, COPPER, 16).cyl(0.7, 0.12, 0.5, x, 1.2, -7.6, COPPER, 16).cyl(0.08, 0.08, 1.4, x, 1.7, -7.6, COPPER, 8);
  d.bar([2.2, -6.3], 0, [[1, -4.3, 'beer'], [2.1, -4.3, 'sausage'], [3.2, -4.3, 'kofola']], ['Varíme hneď vedľa. Kratšiu cestu má už len sladovník.', 'We brew right next door. Only the brewer has a shorter way.'], { build: 'm', beard: true, girth: 1.15, top: 0x26292d, accent: 0xf2c229 });
  d.person(-2.5, -2.6, 0, 9841, { act: 'sit', look: { build: 'm', glasses: true, beard: true }, lines: [['Cítim citrus, borovicu a trochu výfuku z Miletičovej.', 'I taste citrus, pine and a little exhaust from Miletičova.']] });
  d.person(-2.5, -5.3, 0, 9844, { act: 'sit', look: { build: 'm', girth: 1.3, hairStyle: 'bald' }, lines: [['Ja chcem obyčajné pivo. Ponúkli mi jedenásť druhov a slovo ejl.', 'I want an ordinary beer. They offered me eleven kinds and the word ale.']] });
  d.errand(-1, -6.9, { r: 1.4, icon: 'beer', sk: 'Miešať várku piva', en: 'Stir a batch of beer', strokes: 8, pose: 'spoon', earn: 18, title: ['DVANÁSŤ STUPŇOV', 'TWELVE DEGREES'], text: ['Sládek ochutnal, mľaskol a zapísal si tvoju vareškovú ruku.', 'The brewer tasted, smacked his lips and noted down your stirring arm.'] });
  d.venue.hours = [11, 24];
}

/** Stalls before the halls of Miletička: where they stand is free ground in the aerial photo, they themselves are a guess. */
function market(site: PlaceSite): void {
  const [x, z] = [15732, 34951.5], yaw = 0.72, g = site.out.at(x, z, yaw);
  const booth = (at: number, stripe: number, text: string) => {
    const b = { box: (w: number, h: number, l: number, u: number, y: number, v: number, c: number) => g.box(w, h, l, at + u, y, v, c) };
    b.box(2.6, 1, 0.7, 0, 0, 0, 0xc98a3c);
    for (const s of [-1, 1]) for (const v of [0.3, -1.7]) b.box(0.07, 2.5, 0.07, s * 1.25, 0, v, 0x5b6166);
    for (let i = 0; i < 7; i++) b.box(0.4, 0.06, 2.6, -1.2 + i * 0.4, 2.5, -0.7, i % 2 ? WHITE : stripe);
    lettering(site.signs, g, [text], 2.4, 0.42, at, 2.25, 0.62, '#' + stripe.toString(16).padStart(6, '0'), '#ffffff', 0, false, 320);
    const [p, q] = [g.p(at - 1.3, 0, 0), g.p(at + 1.3, 0, 0)];
    site.addWall(p[0], p[2], q[0], q[2], 0.4, 1.1);
  };
  booth(-3.4, 0xb8342c, 'LANGOŠE');
  booth(0, 0x3f7d3a, 'ZELENINA');
  booth(3.4, 0x2f6fae, 'KOFOLA');
  // Langoše, crates of tomatoes and paprika, a barrel on the counter
  for (let i = 0; i < 3; i++) g.cyl(0.24, 0.24, 0.05, -4.2 + i * 0.7, 1, 0, 0xd9a04a, 12);
  for (let i = 0; i < 4; i++) g.box(0.5, 0.16, 0.5, -0.9 + i * 0.6, 1, 0, 0x9a6a3a).ball(0.13, -1 + i * 0.6, 1.22, 0.05, [0xc8352c, 0xf2c229, 0x5a8f3a, 0xe07a2c][i], 1, 8).ball(0.13, -0.78 + i * 0.6, 1.22, -0.08, [0xc8352c, 0xf2c229, 0x5a8f3a, 0xe07a2c][i], 1, 8);
  g.cyl(0.26, 0.26, 0.6, 3, 1, -0.05, 0x3a2418, 12).cyl(0.27, 0.27, 0.05, 3, 1.3, -0.05, 0xc9ced2, 12);
  const on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'miletic', middle: on(0, 1.5), reach: 90, hours: [6, 18], outdoor: true,
    people: [
      { ...on(-3.4, -0.9), yaw, seed: 9821, act: 'chat', look: { build: 'f', girth: 1.2, hairStyle: 'scarf', top: WHITE, accent: RED }, lines: [['Cesnak, syr, smotana? Kto sa pýta na kalórie, nech ide na rannú omšu.', 'Garlic, cheese, cream? Whoever asks about calories can go to morning mass.']] },
      { ...on(0, -0.9), yaw, seed: 9824, act: 'chat', look: { build: 'm', hairStyle: 'cap', top: 0x3f7d3a }, lines: [['Paradajky sú domáce. Len sa ešte nerozhodli, z ktorého domu.', 'The tomatoes are home-grown. They just have not decided whose home.']] },
      { ...on(3.4, -0.9), yaw, seed: 9827, act: 'stand', look: { build: 'm', beard: true, top: 0x2f6fae }, lines: [['Malá, veľká, a na cestu. Poradie neodporúčam meniť.', 'A small one, a large one, one for the road. I advise against changing the order.']] },
      { ...on(-5.4, 2), yaw: yaw + 2, seed: 9830, act: 'sip', look: { build: 'm', girth: 1.25 }, lines: [['Na Miletičku chodím po zeleninu už dvadsať rokov. Doma ešte žiadnu nevideli.', 'I have been coming to Miletička for vegetables for twenty years. At home they have yet to see any.']] },
    ],
    errands: [
      { ...on(-3.4, 1.3), r: 1.4, icon: 'pot', sk: 'Zjesť langoš s cesnakom', en: 'Eat a langoš with garlic', price: 4, seconds: 6, hp: 45, title: ['LANGOŠ Z MILETIČKY', 'LANGOŠ FROM MILETIČKA'], text: ['Mastný si až po lakte. Najbližšie tri dni ťa nikto nepobozká.', 'You are greasy up to the elbows. Nobody will kiss you for the next three days.'] },
      { ...on(0, 1.3), r: 1.4, icon: 'basket', sk: 'Zjednávať cenu paradajok', en: 'Haggle over tomatoes', strokes: 7, pose: 'throw', earn: 6, title: ['ZJEDNANÉ!', 'DEAL!'], text: ['Predavač plakal, že ho ožobračíš. Zaplatil ti, len aby si šiel ďalej.', 'The seller wept that you would ruin him. He paid you just to move on.'] },
      { ...on(3.4, 1.3), r: 1.4, icon: 'beer', sk: 'Dať si čapovanú Kofolu', en: 'Have a draught Kofola', price: 2, seconds: 4, hp: 15, title: ['PENA AŽ POD NOS', 'FOAM UP TO THE NOSE'], text: ['Chutí ako detstvo. Ako detstvo niekoho, kto nesmel colu.', 'It tastes like childhood. The childhood of somebody who was not allowed cola.'] },
    ] });
}

/** Both pools of Delfín: corners after the aerial photo. */
const POOLS: Pt[][] = [[[16068.9, 35254], [16091, 35249], [16095.5, 35264], [16073, 35271.5]], [[16076.6, 35272.4], [16098.4, 35264], [16108.8, 35296.3], [16089.5, 35304.8]]];

function pools(site: PlaceSite): void {
  const o: Pt = [16090, 35278], g = site.out.at(o[0], o[1], 0), on = (p: Pt): Pt => [p[0] - o[0], p[1] - o[1]];
  for (const pool of POOLS) {
    const c: Pt = [pool.reduce((s, p) => s + p[0], 0) / 4, pool.reduce((s, p) => s + p[1], 0) / 4];
    const wide = pool.map((p): Pt => { const dx = p[0] - c[0], dz = p[1] - c[1], l = Math.hypot(dx, dz); return [p[0] + (dx / l) * 3, p[1] + (dz / l) * 3]; });
    g.flat(wide.map(on), 0.13, 0xd9cba8).flat(pool.map(on), 0.15, 0x3f9fd6);
    pool.forEach((p, i) => {
      const q = pool[(i + 1) % 4], [a, b] = [on(p), on(q)], n = Math.hypot(b[0] - a[0], b[1] - a[1]);
      g.box(n, 0.14, 0.35, (a[0] + b[0]) / 2, 0.13, (a[1] + b[1]) / 2, WHITE, 0, -Math.atan2(b[1] - a[1], b[0] - a[0]));
      site.addWall(p[0], p[1], q[0], q[1], 0.2, 0.6);
    });
    // Lanes
    const [a, b, e, f] = pool.map(on);
    for (let k = 1; k < 5; k++) { const m = (u: Pt, v: Pt): [number, number, number] => [u[0] + ((v[0] - u[0]) * k) / 5, 0.17, u[1] + ((v[1] - u[1]) * k) / 5]; if (pool === POOLS[1]) g.bar(m(a, b), m(f, e), 0.05, k % 2 ? RED : WHITE, 4); }
  }
  // Starting block to jump from
  const s: Pt = [16083.5, 35307.5];
  const [u, v] = on(s);
  g.box(1, 0.5, 1, u, 0.13, v, WHITE);
  site.venues.push({ id: 'delfin', middle: { x: 16085, z: 35308 }, reach: 100, hours: [9, 20], outdoor: true,
    people: [
      { x: 16080.5, z: 35307, yaw: 0.9, seed: 9851, act: 'stand', look: { build: 'm', tank: true, lower: 'shorts', top: RED, hairStyle: 'cap' }, lines: [['Nebehať, neskákať, neplakať. Od roku 1966 to hovorím každý deň. Teda ja až od minulého leta.', 'No running, no jumping, no crying. That has been said here every day since 1966. By me only since last summer.']] },
      { x: 16077, z: 35300, yaw: 1.4, seed: 9854, act: 'chat', look: { build: 'f', lower: 'shorts', hairStyle: 'bun', top: 0xe58bb0 }, lines: [['Deku som si rozložila o siedmej ráno. O desiatej by som sa bila o meter štvorcový.', 'I spread my blanket at seven in the morning. At ten I would have to fight for a square metre.']] },
    ],
    errands: [{ x: 16085.4, z: 35309.4, r: 1.8, icon: 'water', sk: 'Skočiť na Delfíne bombu', en: 'Do a cannonball at Delfín', price: 5, seconds: 8, pose: 'swim', at: { x: 16092, z: 35297, yaw: 2.7 }, to: { x: 16087, z: 35277 }, hp: 30, title: ['BOMBA!', 'CANNONBALL!'], text: ['Plavčík hvízdal, babky tlieskali, v bazéne ubudlo desať centimetrov vody.', 'The lifeguard whistled, the grannies applauded, and the pool is ten centimetres lower.'] }] });
}

function outdoors(site: PlaceSite): void {
  const b = site.out.at(18321, 35262.6, 0);
  for (const s of [-1, 1]) b.box(0.1, 2, 0.1, s * 0.9, 0, 0, OAK);
  lettering(site.signs, b, ['PRIEVOZ', 'samostatná obec', 'do roku 1946'], 1.9, 1, 0, 1, 0.07, '#f4f1e6', '#5c3a20', 0, false, 320);
  site.addWall(...ends(b, 0.95), 0.15, 2);
  site.venues.push({ id: 'prievoz', middle: { x: 18323, z: 35264 }, reach: 80, hours: [8, 20], outdoor: true,
    people: [
      { x: 18324.4, z: 35263.2, yaw: 0.4, seed: 9861, act: 'chat', look: { build: 'm', hairStyle: 'cap', hair: 0xb9bcc0 }, lines: [['My nie sme Bratislava. My sme Prievoz. Bratislava sa k nám pripojila v štyridsiatom šiestom.', 'We are not Bratislava. We are Prievoz. Bratislava joined us in forty-six.']] },
      { x: 18326, z: 35264.6, yaw: -2, seed: 9864, act: 'chat', look: { build: 'f', hairStyle: 'scarf', hair: 0xb9bcc0 }, lines: [['Aj erb má Ružinov po nás. Nájom nám zaň neplatí.', 'Even the coat of arms of Ružinov is ours. They pay us no rent for it.']] },
    ],
    errands: [{ x: 18321, z: 35264, r: 1.6, icon: 'flag', sk: 'Podpísať petíciu za samostatný Prievoz', en: 'Sign the petition for an independent Prievoz', seconds: 5, pose: 'write', title: ['TRETÍ PODPIS!', 'THIRD SIGNATURE!'], text: ['Prvé dva sú od toho istého deda. Jeden ľavou rukou.', 'The first two are by the same grandpa. One with his left hand.'] }] });
  site.venues.push({ id: 'hospital', middle: { x: 16833, z: 34783 }, reach: 90, hours: [7, 20], outdoor: true,
    people: [{ x: 16835, z: 34781.6, yaw: -0.6, seed: 9871, act: 'stand', look: { build: 'm', hair: 0xb9bcc0, top: 0x9fb7c9, lower: 'shorts' }, lines: [['Išiel som si len zafajčiť. Hľadajú ma na troch oddeleniach.', 'I only went out for a smoke. Three wards are looking for me.']] }],
    errands: [{ x: 16831, z: 34783, r: 1.7, icon: 'heart', sk: 'Priniesť chorému mandarínky', en: 'Bring tangerines to a patient', price: 3, seconds: 7, hp: 20, title: ['NÁVŠTEVNÉ HODINY', 'VISITING HOURS'], text: ['Zjedol si ich sám po ceste. Pacient sa aspoň zasmial.', 'You ate them yourself on the way. At least it made the patient laugh.'] }] });
  site.venues.push({ id: 'rapid', middle: { x: 18671, z: 35671 }, reach: 100, hours: [8, 21], outdoor: true,
    people: [{ x: 18668, z: 35668, yaw: 1.2, seed: 9881, act: 'stand', look: { build: 'm', girth: 1.2, top: 0x26292d, hairStyle: 'cap' }, lines: [['U nás sa hrá pre radosť. Radosť majú zatiaľ súperi.', 'We play for joy here. So far the joy has been with the other teams.']] }],
    errands: [{ x: 18671, z: 35671, r: 2, icon: 'ball', sk: 'Trénovať s Rapidom', en: 'Train with Rapid', strokes: 9, pose: 'throw', hp: 20, title: ['BERIEME ŤA!', 'YOU ARE IN!'], text: ['Na lavičku. Tá je vraj najťažší post.', 'On the bench. That is said to be the hardest position.'] }] });
  site.venues.push({ id: 'harbour', middle: { x: 16243, z: 36331 }, reach: 100, outdoor: true,
    people: [{ x: 16245, z: 36332.4, yaw: -0.4, seed: 9891, act: 'sip', look: { build: 'm', beard: true, hairStyle: 'cap', top: 0x22304a }, lines: [['Plavil som sa do Čierneho mora. Teraz sa plavím od baru k stolu a more je stále čierne.', 'I used to sail to the Black Sea. Now I sail from the bar to the table, and things still go black.']] }],
    errands: [{ x: 16241, z: 36331, r: 1.8, icon: 'boat', sk: 'Vyložiť čln v Zimnom prístave', en: 'Unload a barge in the Winter Harbour', strokes: 10, pose: 'press', earn: 28, title: ['PRÁZDNY ČLN', 'BARGE EMPTY'], text: ['Štyridsať vriec cementu. Štyridsiate prvé bol spiaci lodník.', 'Forty sacks of cement. The forty-first was a sleeping boatman.'] }] });
}

export const RUZINOV: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  bare: new Set(),
  signed: new Set(['Zimný štadión Vladimíra Dzurillu', 'Ružinovský pivovar Komín']),
  build(site) {
    arena(site);
    brewery(site);
    market(site);
    pools(site);
    outdoors(site);
  },
};
