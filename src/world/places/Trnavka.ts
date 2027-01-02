import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import { buildMall, mallRoom } from './Mall';
import { AVION } from './Malls';

/**
 * Rooms and grounds of Bratislava – Trnávka with the airport and the lake Zlaté piesky. Outlines are measured; where aeroplanes park, where the slides and the beach lie is seen in the aerial
 * photo. Published (see the wiki): the airport has carried the name of M. R. Štefánik since 1993, its new terminal was finished in 2012, the lake is an old gravel pit. Doors, insides, prices
 * and everybody one meets are invented.
 */
const ROOMS = {
  terminal: { sk: 'Letisko M. R. Štefánika', en: 'M. R. Štefánik Airport', b: 429000017460906, door: [20336.5, 33021.3], w: 3.4, x0: -19, x1: 19, deep: 10.4, top: 7, floor: 0xb9bdc0, wall: 0xe6eaec, ceiling: 0xcfd4d8 },
  ikea: { sk: 'IKEA', en: 'IKEA', b: 4962541, door: [19120.5, 33289.2], w: 3.2, x0: -12.9, x1: 12.9, deep: 27, top: 4, floor: 0xc9b894, wall: 0xf4f1e6, ceiling: 0xdfe3e6, frame: 0x1f4f9a },
  k2: { sk: 'Lezecká stena K2', en: 'K2 climbing wall', b: 69035830, door: [18754, 32862.8], x0: -11, x1: 11, deep: 15, top: 12.5, floor: 0x3a5a8a, wall: 0xc9ccd0, ceiling: 0x8d9296 },
} satisfies Record<string, RoomPlan>;

const WHITE = 0xf4f6f8, GLASS = 0x2b3640, BLUE = 0x1f4f9a, YELLOW = 0xf2c229, STEEL = 0x8d9296;

function terminal(site: PlaceSite): void {
  const d = openRoom(site, 'terminal', ROOMS.terminal);
  if (!d) return;
  const { g } = d;
  d.board('LETISKO M. R. ŠTEFÁNIKA', 22, 1.6, 0, 9.4, '#24445f', '#ffffff').canopy(12, 3.4, 4, 0x7d878e);
  for (let x = -18; x <= 18; x += 2.4) if (Math.abs(x) > 2.4) d.street.box(2.2, 7.4, 0.06, x, 0.3, 0.38, 0x6f97ad).box(0.12, 8, 0.16, x + 1.2, 0, 0.42, WHITE);
  // Counters with belts and a board of departures over them
  for (const [i, x] of [-15, -11, -7, -3].entries()) {
    d.desk(x - 1.2, x + 0.5, -7.2, 0x24445f, 0xdfe3e6).sign(String(i + 1), 0.7, 0.6, x, 3.2, -9.9, '#f2c229', '#26292d');
    g.box(0.9, 0.35, 2.4, x + 1.2, 0, -7.6, 0x26292d).box(0.5, 0.6, 0.34, x + 1.2, 0.35, -7.3, [0xb8342c, 0x2f6fae, 0x3f7d3a, 0x6a4326][i]);
  }
  d.sign(['ODLETY', 'BURGAS        14:05   MEŠKÁ', 'ANTALYA       14:20   MEŠKÁ', 'LONDÝN        15:10   ASI AJ PÔJDE', 'GAJARY        ––––   BUS 260'], 7.4, 2.4, -9, 5.3, -9.9, '#15181b', '#ffd23a');
  // Gate of the security check
  for (const s of [-1, 1]) g.box(0.25, 2.3, 0.7, 4.6 + s * 0.6, 0, -7.6, 0xdfe3e6);
  g.box(1.45, 0.25, 0.7, 4.6, 2.3, -7.6, 0xdfe3e6);
  d.sign('BEZPEČNOSTNÁ KONTROLA', 4, 0.5, 4.6, 3.1, -9.9, '#b8342c', '#ffffff').chairs(8, 7, -8.6, 0, 0x2f6fae).chairs(8, 7, -6.2, Math.PI, 0x2f6fae).chairs(-16, 6, -1.4, Math.PI, 0x2f6fae);
  d.desk(13.4, 18, -3.4, 0x26292d, 0xc98a3c).lights([-15, -7.5, 0, 7.5, 15], [-3.5, -8], 6.9);
  // Bust of the man whose name it carries
  g.box(0.7, 1.3, 0.7, 7, 0, -1.3, 0xb6b5af).cyl(0.24, 0.3, 0.4, 7, 1.3, -1.3, 0x5c4a33, 10).ball(0.2, 7, 1.9, -1.3, 0x5c4a33, 1.15, 10).cyl(0.22, 0.22, 0.14, 7, 2, -1.3, 0x5c4a33, 10);
  d.bar([15.6, -4.4], 0, [[14, -2.3, 'coffee'], [15.4, -2.3, 'sausage'], [16.8, -2.3, 'beer']], ['Kto letí, pije. Kto neletí, pije tiež, len pomalšie.', 'Whoever flies, drinks. Whoever does not, drinks too, only more slowly.'], { build: 'f', top: 0x24445f, accent: YELLOW });
  d.person(-11.4, -8.4, 0, 9901, { act: 'stand', look: { build: 'f', hairStyle: 'bun', top: 0x24445f, accent: YELLOW }, lines: [['Kufor má dvadsaťtri kíl a pol. To pol je bryndza, však?', 'The suitcase weighs twenty-three and a half kilos. The half is sheep cheese, right?']] });
  d.person(-3.4, -8.4, 0, 9904, { act: 'stand', look: { build: 'm', top: 0x24445f }, lines: [['Okienko, ulička, alebo vedľa pána, ktorý už od rána oslavuje?', 'Window, aisle, or next to the gentleman who has been celebrating since morning?']] });
  d.person(6.4, -7.4, 0.3, 9907, { act: 'stand', look: { build: 'm', girth: 1.25, top: WHITE, accent: 0x26292d }, lines: [['Domáca nad sto mililitrov ide dnu len v žalúdku.', 'Home-made spirit over a hundred millilitres may only board in the stomach.']] });
  d.person(2.6, -3, 2.6, 9910, { act: 'stand', look: { build: 'm', glasses: true, hairStyle: 'cap' }, lines: [['Čakám brata z Anglicka. Pred troma rokmi povedal, že príde zajtra.', 'I am waiting for my brother from England. Three years ago he said he would come tomorrow.']] });
  d.person(-14, -2.4, 0.2, 9913, { act: 'chat', look: { build: 'f', hairStyle: 'scarf', girth: 1.2 }, lines: [['Letíme k moru. Rezne mám v príručnej, v kufri už je len zemiakový šalát.', 'We are flying to the sea. The schnitzels are in my hand luggage, the suitcase only holds potato salad.']] });
  d.errand(-11, -5.6, { r: 1.5, icon: 'bag', sk: 'Podať kufor plný rezňov', en: 'Check in a suitcase full of schnitzels', price: 8, seconds: 6, pose: 'press', title: ['NADVÁHA: REZNE', 'OVERWEIGHT: SCHNITZELS'], text: ['Štyri si zjedol pri okienku. Teraz si o dve kilá ťažší ty.', 'You ate four at the counter. Now it is you who is two kilos heavier.'] });
  d.errand(4.6, -5.8, { r: 1.5, icon: 'eye', sk: 'Prejsť bezpečnostnou kontrolou', en: 'Go through security', seconds: 7, pose: 'photo', title: ['PÍPA TO!', 'IT BEEPS!'], text: ['Opasok, kľúče, otvárač, druhý otvárač, rybársky háčik. Vraciaš sa o tri hodiny.', 'Belt, keys, opener, second opener, fish hook. You may come back in three hours.'] });
}

function ikea(site: PlaceSite): void {
  const d = openRoom(site, 'ikea', ROOMS.ikea);
  if (!d) return;
  const { g } = d;
  d.board('IKEA', 9, 2.6, 0, 8.4, '#1f4f9a', '#f2c229').canopy(8, 2.6, 3.4, BLUE);
  // One way through it all: gaps on alternating sides, arrows on the floor
  d.partition([-12.9, -7], [12.9, -7], WHITE, [[24.3, 2.7]], 3.2).partition([-12.9, -14], [12.9, -14], WHITE, [[1.5, 2.7]], 3.2).partition([-12.9, -20.5], [12.9, -20.5], WHITE, [[24.3, 2.7]], 3.2);
  const arrow = (x: number, z: number, dx: number, dz: number) => g.flat([[x + dx * 0.9, z + dz * 0.9], [x - dz * 0.45, z + dx * 0.45], [x + dz * 0.45, z - dx * 0.45]], 0.02, BLUE);
  for (const [x, z, dx, dz] of [[2, -3.4, 1, 0], [7, -3.4, 1, 0], [11.5, -6, 0, -1], [6, -10.4, -1, 0], [0, -10.4, -1, 0], [-6, -10.4, -1, 0], [-11.5, -13, 0, -1], [-5, -17, 1, 0], [1, -17, 1, 0], [7, -17, 1, 0], [11.5, -19.6, 0, -1]] as const) arrow(x, z, dx, dz);
  // Living rooms
  for (const [x, col] of [[-11, 0x6f8fa0], [-5.5, 0xb8604a]] as const) {
    g.box(2.4, 0.42, 0.95, x, 0, -5.9, col).box(2.4, 0.5, 0.25, x, 0.42, -6.3, col).box(1, 0.4, 0.55, x, 0, -4.3, 0xe9e2d2).box(1.9, 0.01, 1.5, x, 0.02, -4.6, 0xd9cba8);
    d.sign('KRÄSLÖ  129,–', 1.5, 0.36, x, 2.2, -6.85, '#f2c229', '#26292d');
  }
  // Bedrooms
  d.bed(-3, -12.6, 0x6f8fa0).bed(3, -12.6, 0xb8604a).cabinet(2, 2.1, 0.5, 7, -13.6, WHITE, 0xe9e2d2).sign('SPÁLNE', 1.9, 0.5, 0, 2.6, -13.85, '#1f4f9a', '#ffffff').sign('VÝCHOD JE INDE', 2.6, 0.5, -11, 2.5, -7.15, '#b8342c', '#ffffff', Math.PI);
  // Kitchens, flat boxes
  for (let i = 0; i < 5; i++) g.box(0.8, 0.9, 0.6, -6 + i * 0.85, 0, -20.1, WHITE).box(0.82, 0.05, 0.64, -6 + i * 0.85, 0.9, -20.1, 0x9a7a52);
  for (let i = 0; i < 9; i++) g.box(1.1, 0.16, 0.55, 4 + (i % 3) * 1.25, Math.floor(i / 3) * 0.17, -19.9, i % 2 ? 0xc9a36a : 0xb98f58);
  // Bistro
  d.desk(-12.6, -4, -25, BLUE, YELLOW).table(2, -22.4, WHITE, YELLOW).table(6, -24.6, WHITE, YELLOW).sign('ŠVÉDSKE GUĽKY', 3.6, 0.6, -8.5, 2.9, -26.85, '#1f4f9a', '#f2c229');
  d.lights([-10, 0, 10], [-3.5, -10.5, -17, -24], 3.9);
  d.bar([-8.5, -25.9], 0, [[-11.5, -23.9, 'hotdog'], [-9.5, -23.9, 'schnitzel'], [-7.5, -23.9, 'coffee'], [-5.5, -23.9, 'icecream']], ['Guľky s brusnicami. Brusnice berte ako ospravedlnenie.', 'Meatballs with cranberries. Think of the cranberries as an apology.'], { build: 'f', top: YELLOW, accent: BLUE });
  d.person(-8.3, -4.6, 1.8, 9921, { act: 'chat', look: { build: 'f', glasses: true }, lines: [['Prišli sme po jednu sviečku. Nakladáme druhý vozík.', 'We came for one candle. We are on our second trolley.']] });
  d.person(0, -11.3, 2.6, 9924, { act: 'stand', look: { build: 'm', girth: 1.1, beard: true }, lines: [['Som tu od utorka. Dobre sa tu spí a raňajky sú za dve eurá.', 'I have been here since Tuesday. The beds are good and breakfast is two euros.']] });
  d.person(2, -21.6, Math.PI, 9927, { act: 'sit', look: { build: 'm', hairStyle: 'bald' }, lines: [['Manželka vyberá skriňu. Ja som si vybral stoličku. Túto.', 'My wife is choosing a wardrobe. I have chosen a chair. This one.']] });
  d.person(-12.2, -17, 1.4, 9930, { act: 'stand', look: { build: 'f', hairStyle: 'bun', top: YELLOW, accent: BLUE }, lines: [['Východ? Stále po šípkach. Keď uvidíte tie isté šípky tretíkrát, zamávajte.', 'The exit? Keep following the arrows. When you see the same arrows for the third time, wave.']] });
  d.errand(6, -18, { r: 1.6, icon: 'wrench', sk: 'Zložiť skriňu podľa návodu', en: 'Assemble a wardrobe by the manual', strokes: 10, pose: 'throw', earn: 22, title: ['STOJÍ! ZATIAĽ.', 'IT STANDS! FOR NOW.'], text: ['Zvýšili ti tri skrutky a jedny dvere.', 'You have three screws and one door left over.'] });
  d.errand(3, -11, { r: 1.4, icon: 'moon', sk: 'Vyskúšať posteľ', en: 'Try out a bed', seconds: 9, pose: 'lie', hp: 30, title: ['DOBRÉ RÁNO', 'GOOD MORNING'], text: ['Okolo stoja dve rodiny a hodnotia matrac.', 'Two families are standing around you, judging the mattress.'] });
  d.venue.hours = [10, 21];
}

function climbing(site: PlaceSite): void {
  const d = openRoom(site, 'k2', ROOMS.k2);
  if (!d) return;
  const { g } = d, W = -14.4, HOLDS = [0xc8352c, 0xf2c229, 0x3f9f5a, 0x2f6fae, 0xe07a2c, 0xd05a9a];
  d.board('LEZECKÁ STENA K2', 7, 0.9, 0, 4, '#24445f', '#ffffff');
  // Panels leaning into the room a little, with holds in the order of routes
  for (let i = 0; i < 5; i++) {
    const x = -8.8 + i * 4.4, lean = [0, 0.5, 1.1, 0.5, 0][i];
    g.box(4.3, 12, 0.3, x, 0, W - 0.3 + lean * 0.1, i % 2 ? 0xa7adb3 : 0xb9bfc4);
    if (lean > 0.4) g.box(4.3, 5, 0.5 + lean * 0.5, x, 7, W + 0.1, i % 2 ? 0x9aa0a6 : 0xaab0b6);
    for (let k = 0; k < 26; k++) {
      const y = 0.5 + k * 0.44, front = lean > 0.4 && y > 7 ? W + 0.4 + lean * 0.25 : W - 0.1 + lean * 0.1;
      g.ball(0.1 + ((k * 7 + i) % 3) * 0.03, x + Math.sin(k * 2.3 + i) * 1.5, y, front, HOLDS[(i + (k % 2) * 3) % 6], 0.8, 6);
    }
    g.bar([x + 0.4, 11.9, W + 1.4], [x + 0.4, 1, W + 1.6], 0.02, HOLDS[(i + 2) % 6], 4);
  }
  g.box(21.6, 0.3, 3, 0, 0, W + 1.9, 0x24445f);
  d.desk(4, 9, -3.4, 0x24445f, 0xc98a3c).bench(-7, -2, 4, 'x').lights([-7, 0, 7], [-4, -10], 12.3).sign(['KTO SPADNE, UPRACE', 'MAGNÉZIUM'], 3.4, 0.9, -6, 2.2, -0.12, '#24445f', '#ffffff', Math.PI);
  d.person(6.4, -4.4, 0, 9941, { act: 'chat', look: { build: 'f', tank: true, hairStyle: 'bun', top: 0xe07a2c }, lines: [['Skutočná K2 má osemtisíc metrov. Naša má dvanásť, ale lepšie parkovanie.', 'The real K2 has eight thousand metres. Ours has twelve, but better parking.']] });
  d.person(2.2, -10.6, Math.PI, 9944, { act: 'stand', look: { build: 'm', tank: true, lower: 'shorts', beard: true }, lines: [['Istím ťa. Keby som náhodou telefonoval, krični.', 'I have got you on the rope. Should I be on the phone, just shout.']] });
  const a = d.at(0, W + 1.1);
  d.errand(0, -10.8, { r: 1.7, icon: 'flag', sk: 'Vyliezť na K2', en: 'Climb K2', price: 7, seconds: 16, pose: 'climb', at: { ...a, y: d.F + 0.3, yaw: d.yaw + Math.PI }, to: { ...a, y: d.F + 9.6 }, hp: 20, title: ['VRCHOL K2!', 'SUMMIT OF K2!'], text: ['Bez kyslíka, bez šerpu a bez dôstojnosti.', 'Without oxygen, without a sherpa and without dignity.'] });
  d.venue.hours = [8, 23];
}

/** Airliner of 38 m, white and without an airline: fuselage along +Z with the nose in front. */
function airliner(site: PlaceSite, x: number, z: number, yaw: number, tail: number): void {
  const g = site.out.at(x, z, yaw), R = 1.95, Y = 3.1;
  g.bar([0, Y, -12], [0, Y, 15], R, WHITE, 12).bar([0, Y + 0.05, 15], [0, Y - 0.25, 17.6], 1.5, WHITE, 12).ball(1.5, 0, Y - 0.3, 17.5, WHITE, 1, 10).bar([0, Y + 0.3, -12], [0, Y + 1, -19], 1.25, WHITE, 10);
  // Windscreen, cabin windows, doors
  g.box(1.9, 0.55, 0.5, 0, Y + 0.7, 17.1, GLASS);
  for (const s of [-1, 1]) {
    for (let k = -10; k < 14; k += 1.1) g.box(0.05, 0.36, 0.28, s * (R - 0.02), Y + 0.35, k, GLASS);
    g.box(0.06, 1.8, 0.9, s * (R - 0.01), Y - 0.7, 14.4, 0xc9ced2);
    // Wing swept back, engine under it, tailplane
    for (let k = 0; k < 6; k++) g.box(2.7, 0.34 - k * 0.04, 5 - k * 0.66, s * (2.6 + k * 2.6), Y - 1.2 + k * 0.2, 1.2 - k * 1.25, 0xdfe3e6);
    g.bar([s * 5.6, Y - 1.9, 0.2], [s * 5.6, Y - 1.9, 4], 0.95, 0xc9ced2, 12).bar([s * 5.6, Y - 1.9, 3.95], [s * 5.6, Y - 1.9, 4.1], 0.8, 0x26292d, 12);
    for (let k = 0; k < 3; k++) g.box(1.9, 0.2, 2.4 - k * 0.5, s * (1.6 + k * 1.8), Y + 1, -17 - k * 0.8, 0xdfe3e6);
    g.box(0.5, 1, 1, s * 2.6, 0, -1, 0x26292d).cyl(0.14, 0.14, 1.2, s * 2.6, 0.9, -1, STEEL, 6);
  }
  for (let k = 0; k < 5; k++) g.box(0.3, 1.3, 4.6 - k * 0.55, 0, Y + 1.4 + k * 1.25, -16.4 - k * 0.95, tail);
  const [a, b] = [g.p(0, 0, -18), g.p(0, 0, 17)];
  site.addWall(a[0], a[2], b[0], b[2], 3.6, 5);
  g.box(0.4, 0.8, 0.8, 0, 0, 13, 0x26292d).cyl(0.12, 0.12, 1, 0, 0.7, 13, STEEL, 6);
}

/** Small aeroplane with the wing on top. */
function sport(site: PlaceSite, x: number, z: number, yaw: number, col: number): void {
  const g = site.out.at(x, z, yaw);
  g.bar([0, 1.25, -1.6], [0, 1.25, 1.9], 0.55, WHITE, 8).bar([0, 1.3, -1.6], [0, 1.55, -4.6], 0.24, WHITE, 6).box(10.6, 0.14, 1.5, 0, 2.05, 0.5, col).box(3, 0.08, 0.8, 0, 1.55, -4.4, col).box(0.1, 1.2, 0.9, 0, 1.6, -4.5, col)
    .box(0.9, 0.6, 1, 0, 1.45, 1, GLASS).box(1.9, 0.16, 0.05, 0, 1.2, 2.5, 0x26292d);
  for (const s of [-1, 1]) g.bar([s * 0.3, 1, 0.4], [s * 1.1, 0.25, 0.4], 0.05, STEEL, 5).bar([s * 1.05, 0.25, 0.4], [s * 1.2, 0.25, 0.4], 0.25, 0x26292d, 9).bar([s * 0.5, 1.2, 0.5], [s * 2.8, 2.05, 0.5], 0.04, STEEL, 4);
  site.addWall(...ends(g, 0.9), 1.6, 2);
}

function apron(site: PlaceSite): void {
  airliner(site, 20451, 33115, -2.41, 0x24445f);
  airliner(site, 20418, 33147, -2.41, YELLOW);
  airliner(site, 20441.5, 33391, Math.PI, 0xb8342c);
  airliner(site, 20479, 33391, Math.PI, 0x3f7d3a);
  // Where the stolen helicopter waits; invented like the machine itself, see `helicopters` in towns/trnavka.ts
  const pad = site.out.at(20486, 33108, 0.8), line = 0xe2b72e;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, b = ((i + 1) / 48) * Math.PI * 2;
    pad.bar([Math.sin(a) * 6.6, 0.1, Math.cos(a) * 6.6], [Math.sin(b) * 6.6, 0.1, Math.cos(b) * 6.6], 0.06, line, 4);
  }
  sport(site, 20045, 33284, 2.8, 0xb8342c);
  sport(site, 19944, 33372, 0.5, 0x2f6fae);
  sport(site, 19958, 33379, 0.9, YELLOW);
}

/** Beach, slides into the water and pedal boats on Zlaté piesky. */
function lake(site: PlaceSite): void {
  const RED = 0xc8352c;
  const s = site.out.at(19235, 31487.3, 1.45);
  s.box(3.2, 0.2, 3, 0, 6, 0, 0x6a4326);
  for (const u of [-1, 1]) for (const v of [-1, 1]) s.cyl(0.12, 0.12, 6, u * 1.4, 0, v * 1.3, STEEL, 6);
  for (const u of [-1, 1]) {
    s.bar([u * 1.5, 7, -1.4], [u * 1.5, 7, 1.4], 0.04, STEEL, 4);
    for (const [k, w, col] of [[0, 1.1, RED], [-0.55, 0.12, 0xe8b53c], [0.55, 0.12, 0xe8b53c]] as const) s.bar([u * 0.75 + k, 6.1 + (k ? 0.15 : 0), 1.5], [u * 0.75 + k, 0.4 + (k ? 0.15 : 0), 32], w / 2, col, k ? 5 : 8);
  }
  // The blue tube winds down on the side away from the red slides
  const turn = (i: number): [number, number, number] => { const a = i * 0.42, r = 5 + Math.sin(a * 0.37) * 2; return [8 + Math.cos(a) * r - 3, 6.6 - i * 0.15, Math.sin(a) * r - 1 - i * 0.1]; };
  for (let i = 0; i < 40; i++) {
    s.bar(turn(i), turn(i + 1), 0.6, 0x2f6fae, 8);
    if (i % 6 === 2) { const [u, y, v] = turn(i); s.cyl(0.1, 0.1, y, u, 0, v, STEEL, 6); }
  }
  for (let i = 0; i < 15; i++) s.box(1.2, 0.08, 0.34, 0, 0.35 + i * 0.4, -7.6 + i * 0.42, 0x9a6a3a);
  for (const u of [-1, 1]) s.bar([u * 0.62, 0.2, -7.8], [u * 0.62, 6.1, -1.5], 0.06, STEEL, 5);
  const [p, q] = [s.p(0, 0, -1.3), s.p(0, 0, 18)];
  site.addWall(p[0], p[2], q[0], q[2], 1.3, 6);
  // Towel and parasol on the beach
  const t = site.out.at(19443, 31298, 0.9);
  t.box(0.9, 0.03, 1.9, 1.6, 0.02, 0, 0x2f6fae).cyl(0.03, 0.03, 2.1, 2.6, 0, 0.3, WHITE, 6).cyl(1.3, 0.05, 0.5, 2.6, 1.9, 0.3, RED, 10);
  site.venues.push({ id: 'piesky', middle: { x: 19440, z: 31298 }, reach: 110, hours: [7, 21], outdoor: true,
    people: [
      { x: 19437.6, z: 31299.6, yaw: 0.6, seed: 9961, act: 'sip', look: { build: 'm', tank: true, lower: 'shorts', girth: 1.3, hairStyle: 'bald' }, lines: [['Chorvátsko? Načo. Tu mám more, pivo aj električku domov.', 'Croatia? What for? Here I have the sea, beer and a tram home.']] },
      { x: 19444, z: 31294, yaw: -0.5, seed: 9964, act: 'chat', look: { build: 'f', lower: 'shorts', glasses: true, top: YELLOW }, lines: [['Volá sa to Zlaté piesky. Piesok je dovezený a zlatý je len cenník v bufete.', 'It is called Golden Sands. The sand was brought in and the only golden thing is the price list of the buffet.']] },
    ],
    errands: [{ x: 19440, z: 31296.6, r: 1.8, icon: 'sun', sk: 'Opaľovať sa na Zlatých pieskoch', en: 'Sunbathe at Zlaté piesky', seconds: 9, pose: 'lie', hp: 30, title: ['CHRUMKAVÝ DO RUŽOVA', 'CRISPY PINK'], text: ['Zabudol si otočiť. Si ako rezeň z jednej strany.', 'You forgot to turn over. You are like a schnitzel done on one side.'] }] });
  const from = s.p(0.75, 0, 2), to = s.p(0.75, 0, 31), foot = s.p(0, 0, -9);
  site.venues.push({ id: 'slide', middle: { x: foot[0], z: foot[2] }, reach: 90, hours: [9, 20], outdoor: true,
    people: [{ x: foot[0] - 1.6, z: foot[2] + 1, yaw: 1.2, seed: 9971, act: 'stand', look: { build: 'm', lower: 'shorts', hairStyle: 'cap', top: RED }, lines: [['Ruky skrížiť, nohy natiahnuť, plavky držať. To posledné myslím vážne.', 'Cross your arms, stretch your legs, hold on to your trunks. I mean the last one.']] }],
    errands: [{ x: foot[0], z: foot[2], r: 1.8, icon: 'ride', sk: 'Zviezť sa na tobogane do jazera', en: 'Take the slide into the lake', price: 2, seconds: 5, pose: 'sit', at: { x: from[0], z: from[2], y: 6.3, yaw: 1.45 }, to: { x: to[0], z: to[2], y: 0.7 }, hp: 20, title: ['ČĽUP!', 'SPLASH!'], text: ['Plavky doplávali o chvíľu po tebe.', 'Your trunks arrived a moment after you did.'] }] });
}

function outdoors(site: PlaceSite): void {
  site.venues.push({ id: 'dk', middle: { x: 17751, z: 34577 }, reach: 90, hours: [9, 22], outdoor: true,
    people: [
      { x: 17753, z: 34576, yaw: 0.8, seed: 9981, act: 'chat', look: { build: 'f', hair: 0xb9bcc0, lower: 'skirt', top: 0x8a3a6a }, lines: [['Čaj o piatej začína o štvrtej a tancuje sa bez čaju.', 'Tea at five starts at four, and we dance without the tea.']] },
      { x: 17754.6, z: 34577.4, yaw: -1.9, seed: 9984, act: 'chat', look: { build: 'm', hair: 0xb9bcc0, glasses: true, top: 0x3a3f45 }, lines: [['Dom kultúry pamätá diskotéky, schôdze aj filatelistov. Najhlučnejší boli filatelisti.', 'The house of culture remembers discos, meetings and stamp collectors. The stamp collectors were the loudest.']] },
    ],
    errands: [{ x: 17751, z: 34576, r: 1.8, icon: 'party', sk: 'Zatancovať si čardáš pred Domom kultúry', en: 'Dance a csárdás in front of the House of Culture', strokes: 10, pose: 'throw', hp: 15, title: ['ČAJ O PIATEJ', 'TEA AT FIVE'], text: ['Pani Irenka si ťa zapísala na celý budúci mesiac.', 'Mrs Irenka has booked you for the whole of next month.'] }] });
  site.venues.push({ id: 'avion', middle: { x: 18800, z: 33395 }, reach: 90, hours: [9, 21], outdoor: true,
    people: [{ x: 18802, z: 33394, yaw: -1.4, seed: 9991, act: 'stand', look: { build: 'm', girth: 1.1 }, lines: [['Žena povedala: päť minút. To bolo ráno. Mám už tri kluby vernostných zákazníkov.', 'My wife said five minutes. That was this morning. I have joined three loyalty clubs since.']] }],
    errands: [{ x: 18799, z: 33395, r: 1.8, icon: 'bag', sk: 'Nosiť tašky z výpredaja', en: 'Carry bags from the sale', strokes: 8, pose: 'press', earn: 15, title: ['ZĽAVA 70 %', '70 % OFF'], text: ['Ušetrili dvesto eur tým, že minuli tristo. Tebe dali drobné.', 'They saved two hundred euros by spending three hundred. You got the change.'] }] });
}

export const TRNAVKA: TownPlaces = {
  rooms: { ...ROOMS, 'avion-mall': mallRoom(AVION) },
  open: new Set(),
  bare: new Set(),
  signed: new Set(['IKEA']),
  skins: { 4962541: { wall: BLUE, blank: true }, 429000017460906: { wall: 0xc9d3da, blank: true } },
  build(site) {
    buildMall(site, AVION);
    terminal(site);
    ikea(site);
    climbing(site);
    apron(site);
    lake(site);
    outdoors(site);
  },
};
