import { devinCastle, LOOKOUT, WELL } from '../landmarks/Devin';
import { lettering } from '../Lettering';
import { ends } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Devín. Outlines are measured. Published (see the wiki): retreating troops of Napoleon blew up the castle in 1809, the well of the middle castle is 55 m deep,
 * currant wine has been made here for a hundred years, and the lookout tower stands in a former missile base. Insides, prices and everybody one meets are invented. That the Iron Curtain ran along
 * the river below is left out on purpose: people died there, and this game has no joke about that.
 */
const ROOMS = {
  museum: { sk: 'Hrad Devín – výstava', en: 'Devín Castle – exhibition', b: 60846887, door: [4021, 32604], x0: -2.9, x1: 1, deep: 13, top: 3.2, oak: true, floor: 0x8a8272, wall: 0xcfc4a8, ceiling: 0x6a5140 },
  inn: { sk: 'Reštaurácia Devín', en: 'Restaurant Devín', b: 59423535, door: [4142.5, 32431.2], x0: -2.9, x1: 3.5, deep: 7.7, top: 2.9, floor: 0x7a5636, wall: 0xf0e6cf, frame: 0x5c3a20 },
} satisfies Record<string, RoomPlan>;

const OAK = 0x6a4326, CURRANT = 0x9c1f35;

function museum(site: PlaceSite): void {
  const d = openRoom(site, 'museum', ROOMS.museum);
  if (!d) return;
  const { g } = d;
  d.board('VÝSTAVA', 2.2, 0.5, 0, 2.9, '#5c3a20', '#f4f1e6');
  d.cabinet(1.6, 1.9, 0.45, -0.7, -12.7, 0x3a2a1c, 0xcfe6f2).lights([-0.7], [-2.4, -6.4, -10.4], 3);
  // Plaster model of the castle as it was, and the hat of somebody who left in a hurry
  g.box(0.9, 0.8, 1.5, -2.4, 0, -6.2, OAK).box(0.6, 0.16, 1, -2.4, 0.8, -6.2, 0xe9e2cf).cyl(0.2, 0.12, 0.3, -2.45, 0.96, -6.4, 0xe9e2cf, 9).box(0.2, 0.36, 0.2, -2.35, 0.96, -5.95, 0xe9e2cf).cyl(0.06, 0.06, 0.4, -2.3, 0.96, -6.6, 0xe9e2cf, 8);
  g.cyl(0.2, 0.16, 0.2, -0.7, 1.15, -12.62, 0x1c1f24, 12).box(0.62, 0.16, 0.14, -0.7, 1.16, -12.52, 0x1c1f24).ball(0.045, -0.7, 1.36, -12.42, 0xc8352c, 1, 6);
  const model = g.p(-2.4, 0, -6.2);
  site.addWall(model[0] - 0.3, model[2], model[0] + 0.3, model[2], 1, 1);
  d.sign(['NAPOLEON TU NEBOL.', 'POSLAL VÝBUŠNINY.'], 2, 0.6, -0.7, 2.3, -12.92, '#f4f1e6', '#5c3a20').sign(['VEĽKÁ MORAVA', 'NEDOTÝKAŤ SA ANI OČAMI'], 1.9, 0.6, -2.84, 1.7, -3.4, '#f4f1e6', '#5c3a20', Math.PI / 2);
  d.person(0.7, -4.2, -0.6, 10101, { act: 'chat', look: { build: 'f', glasses: true, hairStyle: 'bun', top: 0x5c3a20 }, lines: [['Tisíc rokov dejín a všetci sa pýtajú, kde je záchod.', 'A thousand years of history and everybody asks where the toilet is.'], ['V roku 1809 hrad vyhodili do vzduchu Francúzi. Kúsky zbierame dodnes.', 'In 1809 the French blew up the castle. We are still picking up the pieces.']] });
  d.errand(-1, -6.2, { r: 1.5, icon: 'castle', sk: 'Zložiť hrad z kociek podľa plánu', en: 'Rebuild the castle from toy bricks', strokes: 8, pose: 'spoon', earn: 14, title: ['HRAD STOJÍ!', 'THE CASTLE STANDS!'], text: ['Tri dieliky ti zvýšili. Archeológovia hovoria, že im tiež.', 'You have three bricks left over. So do the archaeologists, they say.'] });
  d.venue.hours = [9, 18];
}

function inn(site: PlaceSite): void {
  const d = openRoom(site, 'inn', ROOMS.inn);
  if (!d) return;
  const { g } = d;
  d.board('REŠTAURÁCIA DEVÍN', 4, 0.6, 0, 3.05, '#5c3a20', '#f6e6b8');
  d.desk(0.4, 3.3, -5, OAK, 0x8a5c36).table(-1.9, -2.2, OAK, 0xb8443a).table(-1.9, -5.4, OAK, 0xb8443a).table(2.5, -1.9, OAK, 0xb8443a).lights([-1.6, 1.8], [-2.2, -5.6], 2.8);
  // Small barrels of red and black currant wine behind the bar
  for (const [i, c] of [0x8a5c36, 0x6a4326].entries()) g.bar([1.2 + i * 1.15, 0.95, -7.5], [1.2 + i * 1.15, 0.95, -6.8], 0.42, c, 12).bar([1.2 + i * 1.15, 0.95, -7.2], [1.2 + i * 1.15, 0.95, -7.1], 0.44, 0x3a3f45, 12).box(0.5, 0.5, 0.6, 1.2 + i * 1.15, 0, -7.2, OAK);
  d.sign(['RÍBEZLÁK', 'po prvom poháriku spievaš', 'po druhom si hradný pán'], 2.2, 0.9, -1.6, 1.6, -7.62, '#3a2418', '#f2c9cf');
  d.bar([1.9, -6], 0, [[0.8, -4, 'wine'], [1.6, -4, 'schnitzel'], [2.4, -4, 'kofola'], [3.1, -4, 'soup']], ['Ríbezlák je zdravý. Samé ovocie. To povedz zajtra svojej hlave.', 'Currant wine is healthy. Nothing but fruit. Tell that to your head tomorrow.'], { build: 'f', girth: 1.15, hairStyle: 'scarf', top: CURRANT, accent: 0xf4f5f5 });
  d.person(-1.6, -2.9, 0, 10111, { act: 'sit', look: { build: 'm', beard: true, girth: 1.2, hairStyle: 'cap' }, lines: [['Robíme tu víno z ríbezlí. Hrozno nám závidí.', 'We make wine from currants here. The grapes are jealous.']] });
  d.person(-1.6, -6.1, 0, 10114, { act: 'sit', look: { build: 'm', hairStyle: 'cap', top: 0x2f6fae }, lines: [['Prišiel som na bicykli. Domov pôjde bicykel sám, on cestu pozná.', 'I came by bicycle. It will go home alone, it knows the way.']] });
  d.errand(-0.3, -3.8, { r: 1.4, icon: 'wine', sk: 'Ochutnať ríbezlák naslepo', en: 'Taste currant wine blindfold', price: 3, seconds: 6, hp: 20, title: ['ROČNÍK 1996. ALEBO PIATOK.', 'VINTAGE 1996. OR FRIDAY.'], text: ['Červené od čiernych rozoznáš. Ľavú nohu od pravej horšie.', 'You can tell red from black. Your left foot from your right, less so.'] });
  d.venue.hours = [11, 23];
}

/** Courtyard of the middle castle, and the terrace on top. */
function castle(site: PlaceSite): void {
  devinCastle(site);
  const c = site.out.at(4009, 32590, 2.6), IRON = 0x3a3f45;
  // Cannon that came too late
  for (const s of [-1, 1]) c.bar([s * 0.5, 0.5, 0], [s * 0.6, 0.5, 0], 0.5, OAK, 12);
  c.bar([0, 0.7, -0.8], [0, 1, 1.3], 0.17, IRON, 10).bar([0, 0.5, 0], [0, 0.1, -1.6], 0.09, OAK, 6).ball(0.14, 0.9, 0.14, 0.6, IRON, 1, 8).ball(0.14, 1.15, 0.14, 0.4, IRON, 1, 8).ball(0.14, 1, 0.36, 0.5, IRON, 1, 8);
  site.addWall(...ends(c, 0.7), 1.2, 1);
  const p = c.p(-1.6, 0, 0), q = c.p(-2.6, 0, -1.6);
  site.venues.push({ id: 'castle', middle: { x: 4003, z: 32586 }, reach: 110, hours: [8, 20], outdoor: true,
    people: [
      { x: q[0], z: q[2], yaw: 2, seed: 10121, act: 'stand', look: { build: 'm', top: 0x2f4a7a, accent: 0xf4f5f5, beard: true, hairStyle: 'cap' }, lines: [['Som posledný vojak Napoleona. Čakám na rozkaz na ústup už od roku 1809.', 'I am the last soldier of Napoleon. I have been waiting for the order to retreat since 1809.']] },
      { x: WELL.x + 2.6, z: WELL.z + 1.8, yaw: -2.2, seed: 10124, act: 'chat', look: { build: 'f', hairStyle: 'cap' }, lines: [['Studňa má päťdesiatpäť metrov. Môj mobil to potvrdil.', 'The well is fifty-five metres deep. My phone confirmed it.']] },
    ],
    errands: [
      { x: p[0], z: p[2], r: 1.5, icon: 'target', sk: 'Vypáliť z dela na počesť Napoleona', en: 'Fire the cannon in honour of Napoleon', strokes: 6, pose: 'throw', earn: 10, title: ['BUM!', 'BOOM!'], text: ['Guľa z plastelíny doletela k rieke. Rakúsko neodpovedalo.', 'The ball of modelling clay reached the river. Austria did not respond.'] },
      { x: WELL.x + 0.4, z: WELL.z + 2.5, r: 1.3, icon: 'water', sk: 'Hodiť mincu do studne', en: 'Throw a coin into the well', price: 1, seconds: 5, hp: 15, title: ['...ŽBLNK', '...PLOP'], text: ['Trvalo to tak dlho, že si stihol zabudnúť želanie.', 'It took so long that you forgot your wish.'] },
    ] });
  site.venues.push({ id: 'terrace', middle: { x: 3940, z: 32546 }, reach: 60, hours: [8, 20], outdoor: true,
    people: [{ x: 3937, z: 32541.6, yaw: 2.4, seed: 10127, act: 'chat', look: { build: 'f', glasses: true, hairStyle: 'scarf' }, lines: [['Naľavo Dunaj, napravo Morava, oproti Rakúsko. A za chrbtom manžel, ktorý chce ísť na obed.', 'The Danube on the left, the Morava on the right, Austria opposite. And behind me a husband who wants his lunch.']] }],
    errands: [{ x: 3934, z: 32544.5, r: 1.8, icon: 'eye', sk: 'Hľadať miesto, kde sa Morava vlieva do Dunaja', en: 'Look for where the Morava flows into the Danube', seconds: 7, pose: 'photo', hp: 25, title: ['DVE RIEKY, JEDNA SELFIE', 'TWO RIVERS, ONE SELFIE'], text: ['Hnedá voda je Morava. Cestou obtiekla aj Gajary.', 'The brown water is the Morava. It passed Gajary on the way.'] }] });
  // Below the Maiden Tower, on the path along the river
  site.venues.push({ id: 'maiden', middle: { x: 3857, z: 32566 }, reach: 70, hours: [8, 21], outdoor: true,
    people: [{ x: 3855.4, z: 32563, yaw: 1.2, seed: 10131, act: 'stand', look: { build: 'm', hairStyle: 'cap', lower: 'shorts' }, lines: [['Povesť o Panenskej veži? Smutná. Láska, strážca, skala. Dnes by to riešili v správach.', 'The legend of the Maiden Tower? Sad. Love, a guardian, a rock. Nowadays they would sort it out by text message.']] }],
    errands: [{ x: 3856.6, z: 32568.4, r: 1.6, icon: 'flower', sk: 'Nechať kvet pod Panenskou vežou', en: 'Leave a flower below the Maiden Tower', seconds: 5, pose: 'kneel', hp: 20, title: ['ROMANTIK', 'A ROMANTIC'], text: ['Panna z povesti sa usmiala. Alebo to bola čajka.', 'The maiden of the legend smiled. Or it was a seagull.'] }] });
}

/** Stall with currant wine on the square; the festival of it is in September (published), the stall is a guess. */
function square(site: PlaceSite): void {
  const g = site.out.at(4632.4, 32651.6, 1.2);
  g.box(2.8, 1, 0.7, 0, 0, 0, OAK);
  for (const s of [-1, 1]) for (const v of [0.3, -1.6]) g.box(0.07, 2.5, 0.07, s * 1.35, 0, v, 0x5b6166);
  for (let i = 0; i < 7; i++) g.box(0.42, 0.06, 2.5, -1.26 + i * 0.42, 2.5, -0.65, i % 2 ? 0xf4f1e6 : CURRANT);
  for (let i = 0; i < 5; i++) g.cyl(0.05, 0.05, 0.24, -1 + i * 0.28, 1, 0.05, CURRANT, 8).cyl(0.02, 0.02, 0.1, -1 + i * 0.28, 1.24, 0.05, 0x1c1f24, 6);
  g.box(0.6, 0.14, 0.44, 0.9, 1, 0, 0x9a6a3a);
  for (let i = 0; i < 9; i++) g.ball(0.07, 0.68 + (i % 3) * 0.2, 1.17, -0.13 + Math.floor(i / 3) * 0.13, i % 2 ? 0xc8352c : 0x2a1a2e, 1, 6);
  lettering(site.signs, g, ['DEVÍNSKY RÍBEZLÁK'], 2.6, 0.42, 0, 2.25, 0.62, '#9c1f35', '#ffffff', 0, false, 320);
  site.addWall(...ends(g, 1.4), 0.7, 1);
  const on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  site.venues.push({ id: 'currants', middle: on(0, 1.4), reach: 80, hours: [9, 20], outdoor: true,
    people: [{ ...on(0, -0.9), yaw: 1.2, seed: 10141, act: 'chat', look: { build: 'f', girth: 1.15, hairStyle: 'scarf', top: 0xf4f1e6, accent: CURRANT }, lines: [['Z ríbezlí sa dá robiť všetko. Víno, džem aj rodinná hádka.', 'You can make anything from currants. Wine, jam and a family row.']] }],
    errands: [
      { ...on(-0.8, 1.3), r: 1.3, icon: 'basket', sk: 'Oberať ríbezle', en: 'Pick currants', strokes: 9, pose: 'spoon', earn: 12, title: ['PLNÉ VEDIERKO', 'A FULL BUCKET'], text: ['Do vedierka jedna, do úst dve. Mzda tomu zodpovedá.', 'One for the bucket, two for the mouth. The pay is in keeping.'] },
      { ...on(0.9, 1.3), r: 1.3, icon: 'wine', sk: 'Kúpiť fľašu ríbezláka', en: 'Buy a bottle of currant wine', price: 7, seconds: 4, hp: 25, title: ['DARČEK PRE SVOKRU', 'A PRESENT FOR MOTHER-IN-LAW'], text: ['Domov doniesla len zátka.', 'Only the cork made it home.'] },
    ] });
}

/** Former missile base with the lookout tower. */
function base(site: PlaceSite): void {
  const g = site.out.at(5256, 30868, 0.9), GREEN = 0x5a6444;
  // Launcher of the S-125, four rockets on a turntable; what stands there today was not to be found out, this one is of plywood
  g.cyl(1.5, 1.3, 0.7, 0, 0, 0, 0x6b705c, 12).box(1.4, 1.2, 1.2, 0, 0.7, 0, GREEN);
  for (const x of [-1.5, -0.55, 0.55, 1.5]) g.bar([x, 1.5, -1.7], [x, 3.1, 2.1], 0.19, 0xd5d8cf, 9).bar([x, 3.1, 2.1], [x, 3.42, 2.85], 0.1, 0xb8443a, 8).box(0.9, 0.04, 0.5, x, 1.65, -1.4, GREEN, -0.4);
  g.box(3.6, 0.2, 0.3, 0, 1.85, 0, GREEN);
  lettering(site.signs, g, ['RAKETA. FUNKČNÁ.', '(preglejka)'], 1.7, 0.6, 0, 0.75, 0.66, '#f4f1e6', '#26292d', 0, false, 320);
  site.addWall(...ends(g, 1.5), 2.6, 2.2);
  const on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  const top = { x: 5277.2, z: 30878.2 };
  site.venues.push({ id: 'base', middle: { x: 5266, z: 30870 }, reach: 90, hours: [6, 22], outdoor: true,
    people: [
      { ...on(2.6, 1.6), yaw: -0.6, seed: 10151, act: 'stand', look: { build: 'm', top: GREEN, hairStyle: 'cap', girth: 1.15 }, lines: [['Slúžil som tu na vojne. Hlavne sme strážili guláš.', 'I did my military service here. Mostly we guarded the goulash.']] },
      { x: 5270, z: 30868, yaw: 2.4, seed: 10154, act: 'chat', look: { build: 'f', lower: 'shorts', hairStyle: 'long' }, lines: [['Stodvanásť schodov. Na stotom som si spomenula, že mám strach z výšok.', 'A hundred and twelve steps. On the hundredth I remembered I am afraid of heights.']] },
    ],
    errands: [
      { ...on(0, 4), r: 1.6, icon: 'rocket', sk: 'Odpáliť preglejkovú raketu', en: 'Launch the plywood rocket', strokes: 7, pose: 'press', earn: 10, title: ['TRI, DVA, JEDEN... NIČ', 'THREE, TWO, ONE... NOTHING'], text: ['Raketa ostala, odletela čiapka veliteľa.', 'The rocket stayed. The commander’s cap took off.'] },
      { x: 5272, z: 30871, r: 1.8, icon: 'eye', sk: 'Vybehnúť 112 schodov na rozhľadňu', en: 'Run up the 112 steps of the tower', seconds: 14, pose: 'photo', at: { ...top, y: LOOKOUT, yaw: -2.4 }, hp: 25, title: ['VIEDEŇ, ALPY A TVOJ PULZ', 'VIENNA, THE ALPS AND YOUR PULSE'], text: ['Vidno tri krajiny a jedno srdce búšiť.', 'You can see three countries and one heart pounding.'] },
    ] });
}

export const DEVIN: TownPlaces = {
  rooms: ROOMS,
  open: new Set(),
  bare: new Set(),
  signed: new Set(['Reštaurácia Devín']),
  build(site) {
    museum(site);
    inn(site);
    castle(site);
    square(site);
    base(site);
  },
};
