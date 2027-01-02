import { BLUE_BRIDGE, blueBridge, lookoutTower, TOWER, TOWER_TOP, weir } from '../landmarks/Vrakuna';
import { lettering } from '../Lettering';
import { beerTable } from './Fittings';
import { ends, pumpRoof } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';

/**
 * Rooms and grounds of Bratislava – Vrakuňa. Outlines are measured. Published (see the wiki): the library and the children's centre are at Bodvianska 4, the folk ensemble Dopravár rehearses in the
 * dance centre of the school at Železničná 14, the forest park has a wooden lookout tower, grills and a hanging footbridge, ŠK Vrakuňa was founded in 1939. Insides, prices and everybody one meets
 * are invented.
 */
const ROOMS = {
  lipy: { sk: 'Hostinec pod Lipami', en: 'Pub Under the Lime Trees', b: 64974831, door: [20455.2, 35080.5], x0: -5.5, x1: 5.5, deep: 8.6, top: 2.9, floor: 0x7a5636, wall: 0xe9dcc0, frame: 0x3a2418 },
  parohaci: { sk: 'Hostinec U Paroháčov', en: 'Pub At the Antlers', b: 8000005550, door: [20970.4, 36333.7], x0: -3.1, x1: 3.1, deep: 9.6, top: 2.5, floor: 0x6a4a30, wall: 0xdccba4, frame: 0x3f6a46 },
  kniznica: { sk: 'Knižnica a detské centrum', en: 'Library and children’s centre', b: 64979017, door: [20972.5, 36661.1], x0: -8, x1: 8, deep: 11.5, top: 3, floor: 0xb9a27c, wall: 0xf4f1e6, frame: 0x2f7a8f },
  dopravar: { sk: 'Tanečné centrum Železničná', en: 'Dance centre Železničná', b: 45026997, door: [21051.7, 35731], x0: -7, x1: 7, deep: 12, top: 3.9, floor: 0xb98a52, wall: 0xf3ead2, frame: 0xb8342c },
} satisfies Record<string, RoomPlan>;

/** Grills of the forest park by the path, the bank above the weir, the pitch of the club, and the courts at Bodvianska. */
export const GRILL = { x: 20262, z: 35699 } as const, BANK = { x: 20826, z: 35474 } as const, PITCH = { x: 20962, z: 35480 } as const;
/** Platform of the halt Bratislava-Vrakuňa. */
export const HALT = { x: 21350.6, z: 35872 } as const;

const OAK = 0x6a4326, WHITE = 0xf4f1e6, RED = 0xb8342c, GREEN = 0x3f7a46, BLUE = 0x2f6fb5;

function limes(site: PlaceSite): void {
  const d = openRoom(site, 'lipy', ROOMS.lipy);
  if (!d) return;
  const { g } = d;
  d.board('HOSTINEC POD LIPAMI', 5, 0.6, 0, 3.05, '#3f5a34', '#f4e6b8').canopy(3.2, 1.3, 2.85, 0x3a2418);
  d.desk(0.4, 5, -5.8, OAK, 0x8a5c36).table(-3.8, -2.2, OAK, 0xd8e4c4).table(-3.8, -5.4, OAK, 0xd8e4c4).table(3.2, -2.2, OAK, 0xd8e4c4).lights([-3, 2.6], [-2.4, -6.4], 2.8);
  for (let r = 0; r < 3; r++) { g.box(4, 0.05, 0.28, 2.8, 1.1 + r * 0.5, -8.4, OAK); for (let i = 0; i < 12; i++) g.cyl(0.05, 0.05, 0.26, 1.05 + i * 0.32, 1.15 + r * 0.5, -8.4, [0x3a5a34, 0x8a5a2c, 0xc9ced0][(i + r) % 3], 7); }
  // Carp on a board: the Little Danube is a river of anglers
  g.box(1.5, 0.6, 0.06, -3.8, 1.5, -8.55, 0x8a5c36).bar([-4.25, 1.8, -8.48], [-3.5, 1.8, -8.48], 0.16, 0x8f8a5a, 8).box(0.25, 0.32, 0.04, -3.25, 1.64, -8.48, 0x7a7548);
  d.sign(['KAPOR 14 KG', 'CHYTENÝ 1998', 'KAŽDÝ ROK PRIBERIE'], 1.7, 0.6, -3.8, 0.8, -8.5, '#f4e6b8', '#3a2418');
  d.bar([2.6, -6.7], 0, [[1.4, -4.8, 'beer'], [2.7, -4.8, 'kofola'], [4, -4.8, 'schnitzel']], ['Pod lipami sa sedí dobre aj v zime. Len ich nevidno cez okno.', 'It is good to sit under the lime trees in winter too. You just cannot see them through the window.'], { build: 'f', girth: 1.15, hairStyle: 'bun', top: WHITE, accent: GREEN });
  d.person(-3.5, -1.5, Math.PI, 10501, { act: 'sit', look: { build: 'm', hairStyle: 'cap', beard: true }, lines: [['Vrakuňa leží na oboch brehoch. Ja podľa dňa na jednom z nich.', 'Vrakuňa lies on both banks. I lie on one of them, depending on the day.'], ['Kedysi sa volala Verekne. Po treťom pive to vyslovím aj dnes.', 'It used to be called Verekne. After the third beer I can still pronounce it.']] });
  d.person(3.5, -2.9, 0, 10504, { act: 'sit', look: { build: 'm', glasses: true, girth: 1.2 }, lines: [['Mlynári, záhradníci a dnes paneláky. Len krčma sa drží.', 'Millers, market gardeners, and now blocks of flats. Only the pub holds on.']] });
  d.errand(-3.6, -7.2, { r: 1.5, icon: 'hook', sk: 'Vypočuť si, ako sa chytil kapor', en: 'Hear how the carp was caught', seconds: 7, hp: 12, title: ['BOL TAAAKÝTO', 'IT WAS THIIIS BIG'], text: ['Ruky rozpažil tak, že zhodil dve pivá. Kapor za ne nemôže.', 'He spread his arms so wide that two beers fell. The carp is not to blame.'] });
  d.venue.hours = [10, 23];
}

function antlers(site: PlaceSite): void {
  const d = openRoom(site, 'parohaci', ROOMS.parohaci);
  if (!d) return;
  const { g } = d;
  d.board('HOSTINEC U PAROHÁČOV', 4.4, 0.45, 0, 2.55, '#3f6a46', '#f4e6b8');
  d.desk(-2.9, 0.6, -6.6, OAK, 0x8a5c36).table(-2, -2.6).table(2, -4.2).lights([0], [-2.4, -5.4, -8.2], 2.42);
  // Antlers over the counter, each pair larger than the one before
  for (const [i, x] of [-2.3, -1.1, 0.3, 1.9].entries()) {
    const s = 0.55 + i * 0.16;
    g.box(0.22, 0.3, 0.06, x, 1.45, -9.52, 0x8a5c36);
    for (const e of [-1, 1]) g.bar([x + e * 0.05, 1.68, -9.46], [x + e * 0.3 * s, 1.68 + 0.42 * s, -9.4], 0.025, 0xd8c8a0, 5).bar([x + e * 0.18 * s, 1.68 + 0.24 * s, -9.42], [x + e * 0.42 * s, 1.68 + 0.26 * s, -9.34], 0.02, 0xd8c8a0, 5).bar([x + e * 0.3 * s, 1.68 + 0.42 * s, -9.4], [x + e * 0.24 * s, 1.68 + 0.68 * s, -9.38], 0.018, 0xd8c8a0, 5);
  }
  d.sign(['MANŽELKY, KTORÉ VOLAJÚ:', '„NIE JE TU“ 1 €', '„PRÁVE ODIŠIEL“ 2 €'], 1.9, 0.75, 2, 1.25, -7.5, '#f4e6b8', '#3a2418', -Math.PI / 2);
  d.bar([-1.2, -7.6], 0, [[-2.2, -5.6, 'beer'], [-1, -5.6, 'spirit'], [0.2, -5.6, 'sausage']], ['Vitaj medzi svojimi. Čiapku si môžeš zavesiť na parohy. Na ktoré, to už vieš.', 'Welcome among your own kind. Hang your cap on the antlers. You know whose.'], { build: 'm', beard: true, girth: 1.25, top: GREEN, accent: 0xf4e6b8 });
  d.person(-1.7, -1.9, Math.PI, 10511, { act: 'sit', look: { build: 'm', hairStyle: 'bald', girth: 1.2 }, lines: [['Ja sem chodím len kvôli jeleňom. Poľovník nie som, ale majú vo mne oporu.', 'I only come for the stags. I am no hunter, but they have my support.'], ['Žena povedala, že ide k sestre. Nemá sestru.', 'My wife said she was off to her sister’s. She has no sister.']] });
  d.person(2.3, -4.9, 0, 10514, { act: 'sit', look: { build: 'f', hairStyle: 'long', top: 0x7a3a5a }, lines: [['Chodím sem počúvať. Lepšie než seriál a bez reklám.', 'I come to listen. Better than a soap, and no adverts.']] });
  d.errand(1.8, -8.2, { r: 1.4, icon: 'flag', sk: 'Zavesiť nové parohy', en: 'Hang up a new pair of antlers', strokes: 9, pose: 'press', earn: 12, title: ['VISIA ROVNO', 'THEY HANG STRAIGHT'], text: ['Venoval ich anonymný darca. Všetci vedia kto, len on nie.', 'An anonymous donor gave them. Everybody knows who, except him.'] });
  d.venue.hours = [10, 24];
}

function library(site: PlaceSite): void {
  const d = openRoom(site, 'kniznica', ROOMS.kniznica);
  if (!d) return;
  const { g } = d;
  d.board('KNIŽNICA · DETSKÉ CENTRUM', 6, 0.5, 0, 2.95, '#2f7a8f', '#ffffff').canopy(4, 1.6, 2.75, 0x2f7a8f);
  d.partition([1.2, -11.5], [1.2, -3.4], WHITE, [[6.6, 1.5]]).desk(-7.2, -4.4, -3.2, 0x2f7a8f, 0xd9c7a2).lights([-6, -2, 4.6], [-3, -8], 2.9);
  for (const z of [-10.8, -8.8, -6.8]) {
    g.box(5.4, 2, 0.35, -4.6, 0, z, 0xc9a877);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) g.box(0.14, 0.34, 0.2, -7.1 + i * 0.2, 0.12 + r * 0.47, z + 0.1, [RED, 0x2f4a7a, GREEN, 0xc9a24a, 0x5c4a3b, 0x7a3a6a][(i * 5 + r * 3) % 6]);
    d.fit.solid(-4.6, z, 5.4, 0.4, 2);
  }
  // Children: carpet with a road, blocks, a slide
  g.flat([[2.2, -10.6], [7.2, -10.6], [7.2, -5], [2.2, -5]], 0.02, 0x8fc4a8).flat([[2.2, -8.2], [7.2, -8.2], [7.2, -7.2], [2.2, -7.2]], 0.03, 0x6b7378);
  for (const [i, [x, z]] of ([[2.9, -5.8], [3.3, -5.8], [3.1, -5.8], [6.4, -9.8]] as const).entries()) g.box(0.34, 0.34, 0.34, x, i === 2 ? 0.36 : 0.02, z, [RED, 0xe8c23a, BLUE, GREEN][i], 0, i * 0.3);
  g.bar([6.6, 1.1, -5.6], [5.1, 0.15, -5.6], 0.06, 0xe8c23a, 5).bar([6.6, 1.1, -6.1], [5.1, 0.15, -6.1], 0.06, 0xe8c23a, 5).box(0.5, 1.1, 0.6, 6.85, 0, -5.85, BLUE);
  d.fit.solid(6.2, -5.85, 1.6, 0.7, 1);
  d.sign(['TICHO!', 'KNIHY SPIA'], 1.5, 0.6, -6.8, 2.1, -11.35, '#2f7a8f', '#ffffff').window(5, -11.45, 2.6, 1.3).window(-2, -11.45, 2, 0.5, 2.25);
  d.person(-5.8, -4, 0, 10521, { act: 'chat', look: { build: 'f', glasses: true, hairStyle: 'bun', top: 0x2f7a8f }, lines: [['Kto vráti knihu včas, dostane pečiatku. Zatiaľ mám pečiatku stále novú.', 'Whoever returns a book in time gets a stamp. So far the stamp is as good as new.'], ['Kuchárky nám vracajú s ochutnávkou. Na strane 40 býva sviečková.', 'Cookbooks come back with samples. On page 40 there is usually some gravy.']] });
  d.person(4, -6.4, 0.4, 10524, { act: 'sit', child: 1.1, look: { build: 'f', hairStyle: 'long', top: 0xe8c23a } });
  d.person(5.4, -8.9, -2.2, 10527, { act: 'clap', child: 1.05, look: { build: 'm', top: RED }, lines: [['Ja už viem čítať. Len písmenká ešte nie.', 'I can read already. Only not the letters yet.']] });
  d.errand(-3.4, -5.3, { r: 1.6, icon: 'pencil', sk: 'Zaradiť vrátené knihy', en: 'Put returned books away', strokes: 9, pose: 'press', earn: 12, title: ['PODĽA ABECEDY', 'BY THE ALPHABET'], text: ['Skoro. Medzi M a N býva vždy vojna.', 'Almost. Between M and N there is always a war.'] });
  d.errand(3.4, -9.6, { r: 1.5, icon: 'talk', sk: 'Čítať deťom rozprávku', en: 'Read the children a story', seconds: 9, pose: 'sit', hp: 15, earn: 8, title: ['A ŽILI ŠŤASTNE', 'HAPPILY EVER AFTER'], text: ['Draka ti neverili. Vlka im bolo ľúto.', 'They did not believe the dragon. They felt sorry for the wolf.'] });
  d.venue.hours = [9, 18];
}

function dancers(site: PlaceSite): void {
  const d = openRoom(site, 'dopravar', ROOMS.dopravar);
  if (!d) return;
  const { g } = d;
  d.board('TANEČNÉ CENTRUM', 4.6, 0.6, 0, 3.2, '#b8342c', '#ffffff').lights([-4.5, 0, 4.5], [-3, -8.6], 3.8);
  // Mirrors along the back, a bar to hold on to, costumes, and instruments of the band in the corner
  for (let i = 0; i < 6; i++) g.box(1.9, 2.3, 0.04, -5.6 + i * 2, 0.3, -11.92, 0xbcd3dc).box(0.04, 2.3, 0.06, -4.6 + i * 2, 0.3, -11.9, 0x8d959a);
  g.bar([-6.6, 1, -11.6], [5.4, 1, -11.6], 0.035, OAK, 8);
  d.clothes(-5.2, -1.2, 2.6, [RED, WHITE, 0x26292d, GREEN, 0x7a1f35]).bench(4.6, -1, 3.6);
  const B = { x: 5.4, z: -9 };
  g.box(0.5, 0.45, 0.5, B.x, 0, B.z, 0x2a1c14).box(0.5, 0.45, 0.3, B.x, 0.45, B.z, RED).bar([B.x + 0.9, 0, B.z + 0.9], [B.x + 0.9, 1.5, B.z + 0.6], 0.05, 0x8a4a24, 6).cyl(0.34, 0.34, 0.2, B.x + 0.9, 0.3, B.z + 0.8, 0x8a4a24, 14);
  d.fit.solid(B.x + 0.4, B.z + 0.4, 1.6, 1.4, 1);
  d.sign(['FS DOPRAVÁR', 'SKÚŠKA V UTOROK', 'ČIŽMY VZIAŤ, VÝHOVORKY NECHAŤ'], 3, 0.95, -1.4, 2.75, -11.85, '#7a1f35', '#f4e6b8');
  const kroj = { top: WHITE, accent: RED } as const;
  for (const [i, x] of [-3.6, -1.6, 0.4, 2.4].entries()) d.person(x, -5 - (i % 2) * 1.5, i % 2 ? 0.4 : -0.4, 10531 + i * 3, { act: i % 2 ? 'dance' : 'groove', look: i % 2 ? { build: 'f', lower: 'skirt', bottoms: RED, hairStyle: 'scarf', ...kroj } : { build: 'm', hairStyle: 'cap', bottoms: 0x26292d, ...kroj }, ...(i ? {} : { lines: [['Odzemok je jednoduchý: drepni, vyskoč a nedaj na sebe poznať kolená.', 'The odzemok is simple: squat, jump, and let nobody notice your knees.']] as [string, string][] }) });
  d.person(4, -9.6, -0.7, 10543, { act: 'strum', look: { build: 'm', glasses: true, girth: 1.15, top: WHITE, accent: GREEN }, lines: [['Hráme ľudovky z celého Slovenska. Zo Záhoria najradšej, tam sa dá pri tom aj sedieť.', 'We play folk songs from all over Slovakia. Best of all from Záhorie, those you can play sitting down.']] });
  d.errand(-0.6, -8.6, { r: 1.7, icon: 'dance', sk: 'Zatancovať si odzemok', en: 'Dance the odzemok', strokes: 13, pose: 'climb', earn: 16, title: ['HEJ, HOP!', 'HEY, HOP!'], text: ['Kolená protestovali, obecenstvo nie.', 'Your knees protested, the audience did not.'] });
  d.errand(-5.2, -2.3, { r: 1.5, icon: 'flag', sk: 'Obliecť si kroj', en: 'Put on the costume', seconds: 5, hp: 10, title: ['AKO Z OBRÁZKA', 'PRETTY AS A PICTURE'], text: ['Gombíky držia. Nadýchni sa až po vystúpení.', 'The buttons hold. Breathe in after the show.'] });
  d.venue.hours = [14, 21];
}

/** Tower, grills and footbridge of the forest park. */
function forestPark(site: PlaceSite): void {
  lookoutTower(site);
  blueBridge(site);
  const g = site.out.at(GRILL.x, GRILL.z, 0.3);
  // Round fireplace with sausages over it, tables beside
  g.cyl(0.9, 0.95, 0.35, 0, 0, 0, 0x8d8a80, 14).cyl(0.7, 0.7, 0.02, 0, 0.34, 0, 0x2a2420, 14);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.cyl(0.1, 0, 0.4 + (i % 3) * 0.14, Math.cos(a) * 0.35, 0.34, Math.sin(a) * 0.35, [0xff7a2a, 0xffc23a, 0xe8442a][i % 3], 6); }
  g.box(1.5, 0.05, 0.9, 0, 0.95, 0, 0x4d5358).box(0.05, 0.95, 0.05, -0.72, 0, 0, 0x4d5358).box(0.05, 0.95, 0.05, 0.72, 0, 0, 0x4d5358);
  for (let i = 0; i < 6; i++) g.bar([-0.5 + i * 0.2, 1.04, -0.28], [-0.5 + i * 0.2, 1.04, 0.28], 0.045, 0xa8442a, 6);
  site.addWall(...ends(g, 0.7), 1.2, 1);
  beerTable(site, g, 3.6, 0.4, 0.2);
  beerTable(site, g, -3.6, -0.4, -0.2);
  const s = site.out.at(TOWER.x + 3.4, TOWER.z - 3.4, 2.6);
  for (const e of [-1, 1]) s.box(0.1, 2, 0.1, e * 1, 0, 0, 0x6a4630);
  lettering(site.signs, s, ['LESOPARK VRAKUŇA', 'ROZHĽADŇA', 'HORE NAJVIAC TOĽKO, KOĽKO ZNESIE DOLE'], 2.1, 0.95, 0, 1.1, 0.07, '#35552f', '#f4e6b8', 0, false, 384);
  const on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; }, [a, b] = BLUE_BRIDGE;
  site.venues.push({ id: 'lesopark', middle: { x: 20272, z: 35690 }, reach: 95, hours: [6, 22], outdoor: true,
    people: [
      { ...on(-1.8, 1.3), yaw: 2.4, seed: 10551, act: 'chat', look: { build: 'm', girth: 1.35, hairStyle: 'cap', lower: 'shorts', top: RED }, lines: [['Opekáme od desiatej. Uhlie zhorelo, klobásy tiež, nálada drží.', 'We have been grilling since ten. The coal is burnt, so are the sausages, the mood holds.'], ['Ten strom som sadil ja. Alebo ten vedľa. Jeden z nich určite.', 'I planted that tree. Or the one beside it. One of them for sure.']] },
      { ...on(1.9, 1.4), yaw: -2.6, seed: 10554, act: 'sip', look: { build: 'f', hairStyle: 'long', lower: 'shorts', top: 0xe8c23a }, lines: [['Je to jediný park vo Vrakuni. Zato má všetko: vežu, rieku aj komáre.', 'It is the only park in Vrakuňa. But it has everything: a tower, a river and mosquitoes.']] },
      { x: TOWER.x + 3.8, z: TOWER.z + 1.4, yaw: -1.4, seed: 10557, act: 'stand', look: { build: 'm', glasses: true }, lines: [['Šesť poschodí. Na paneláku ich mám osem, ale tam nefúka.', 'Six floors. My block of flats has eight, but there is no wind in it.']] },
    ],
    errands: [
      { x: TOWER.x, z: TOWER.z + 4, r: 2, icon: 'eye', sk: 'Vybehnúť na rozhľadňu', en: 'Run up the lookout tower', seconds: 12, pose: 'photo', at: { x: TOWER.x, z: TOWER.z + 1.2, y: TOWER_TOP, yaw: 0.4 }, hp: 22, title: ['CELÁ VRAKUŇA', 'ALL OF VRAKUŇA'], text: ['Malý Dunaj, paneláky a tvoja žena na lavičke s niekým. Nie, to je lavička.', 'The Little Danube, the estates and your wife on a bench with somebody. No, that is just a bench.'] },
      { ...on(0, 1.9), r: 1.6, icon: 'pot', sk: 'Opekať špekáčky', en: 'Grill sausages', strokes: 9, pose: 'spoon', hp: 30, title: ['ZVONKU UHLIE', 'COAL OUTSIDE'], text: ['Zvnútra zima. Presne ako to robil dedko.', 'Cold inside. Just the way grandfather made them.'] },
      { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r: 2.4, icon: 'jump', sk: 'Rozhojdať visutý most', en: 'Rock the hanging bridge', strokes: 9, pose: 'climb', hp: 8, title: ['HOJDÁ SA', 'IT SWINGS'], text: ['Dôchodkyňa s bicyklom ti povedala tri veci. Dve z nich boli o tvojej mame.', 'A pensioner with a bicycle told you three things. Two were about your mother.'] },
    ] });
}

/** Anglers above the weir, and the club ground across the road. */
function river(site: PlaceSite): void {
  weir(site);
  const g = site.out.at(BANK.x, BANK.z, -2.2), on = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  g.cyl(0.2, 0.17, 0.3, 1.2, 0, 0.2, 0x3f7a8f, 10).box(0.45, 0.04, 0.45, 0, 0.42, 0, GREEN).bar([-0.2, 0, -0.2], [0.2, 0.42, 0.2], 0.02, 0x8d959a, 4).bar([0.2, 0, -0.2], [-0.2, 0.42, 0.2], 0.02, 0x8d959a, 4).bar([0.5, 0.5, 0.3], [0.8, 2, 3.2], 0.02, 0x2a1c14, 5);
  site.venues.push({ id: 'hat', middle: BANK, reach: 90, hours: [4, 22], outdoor: true,
    people: [
      { ...on(-1.3, 0.2), yaw: -2.2, seed: 10561, act: 'rod', look: { build: 'm', hairStyle: 'cap', beard: true, girth: 1.1, top: 0x4a5a3a }, lines: [['Pri hati berie najlepšie. Hlavne čas.', 'By the weir they bite best. Time does, anyway.'], ['Malý Dunaj. Keď ho preplávaš, povieš Dunaj. To malý vynecháš.', 'The Little Danube. When you have swum it you say Danube. You leave out the little.']] },
      { ...on(3, -1.4), yaw: 2.8, seed: 10564, act: 'chat', look: { build: 'm', lower: 'shorts', top: BLUE }, lines: [['Splavujeme až do Kolárova. Zo Zálesia ešte triezvi.', 'We paddle all the way to Kolárovo. As far as Zálesie still sober.']] },
    ],
    errands: [
      { ...on(1, 0.9), r: 1.6, icon: 'rod', sk: 'Nahodiť udicu pod haťou', en: 'Cast a line below the weir', strokes: 9, pose: 'throw', earn: 15, title: ['ZÁBER!', 'A BITE!'], text: ['Topánka, číslo 43. Druhú chytil sused vlani.', 'A shoe, size 43. Your neighbour caught the other one last year.'] },
      { ...on(3.2, 0.2), r: 1.5, icon: 'boat', sk: 'Baliť kanoe na splav', en: 'Pack a canoe for the trip downriver', strokes: 11, pose: 'press', earn: 17, title: ['ZBALENÉ', 'PACKED'], text: ['Pádlo jedno, súdky dva. Priority sú jasné.', 'One paddle, two kegs. The priorities are clear.'] },
    ] });
  const p = site.out.at(PITCH.x, PITCH.z, 0.3);
  for (const e of [-1, 1]) p.box(0.1, 1.9, 0.1, e * 1.2, 0, 0, 0x4f565c);
  lettering(site.signs, p, ['ŠK VRAKUŇA', 'ZALOŽENÝ 1939'], 2.5, 0.85, 0, 1.05, 0.07, '#1f5a8f', '#ffffff', 0, false, 384);
  site.addWall(...ends(p, 1.25), 0.15, 2);
  site.venues.push({ id: 'futbal', middle: PITCH, reach: 90, hours: [9, 21], outdoor: true,
    people: [
      { x: PITCH.x - 3.4, z: PITCH.z - 1.4, yaw: 2.9, seed: 10571, act: 'cheer', look: { build: 'm', girth: 1.3, hairStyle: 'cap', top: BLUE, accent: WHITE }, lines: [['Od roku 1939 hráme a od roku 1939 za to môže rozhodca.', 'We have played since 1939, and since 1939 it has been the referee’s fault.']] },
      { x: PITCH.x + 3.2, z: PITCH.z - 2, yaw: -2.9, seed: 10574, act: 'stand', look: { build: 'f', hairStyle: 'scarf', top: WHITE, accent: BLUE }, lines: [['Syn hrá ľavého obrancu. Väčšinou ľavou a väčšinou sediac.', 'My son plays left back. Mostly with the left, and mostly sitting.']] },
    ],
    errands: [{ x: PITCH.x, z: PITCH.z - 3.4, r: 1.8, icon: 'ball', sk: 'Precvičiť penalty', en: 'Practise penalties', strokes: 9, pose: 'press', earn: 13, title: ['DO ŠIBENICE', 'TOP CORNER'], text: ['Lopta skončila v Malom Dunaji. Do Kolárova dopláva v utorok.', 'The ball ended in the Little Danube. It will reach Kolárovo on Tuesday.'] }] });
}

/** Beach courts at Bodvianska, and the halt. */
function around(site: PlaceSite): void {
  site.venues.push({ id: 'zastavka', middle: HALT, reach: 80, hours: [4, 24], outdoor: true,
    people: [
      { x: HALT.x + 1.4, z: HALT.z + 1.9, yaw: 1.1, seed: 10581, act: 'stand', look: { build: 'f', glasses: true, top: 0x7a3a5a }, lines: [['Vlak do Dunajskej Stredy. Kto zaspí, zobudí sa v Komárne a už rovno aj po maďarsky.', 'The train to Dunajská Streda. Whoever falls asleep wakes up in Komárno, already speaking Hungarian.']] },
    ],
    errands: [{ x: HALT.x - 1.2, z: HALT.z - 1.7, r: 1.5, icon: 'train', sk: 'Čítať cestovný poriadok', en: 'Read the timetable', seconds: 4, title: ['BRATISLAVA-VRAKUŇA', 'BRATISLAVA-VRAKUŇA'], text: ['Jedna koľaj, dva smery. Rozhoduje, na ktorú stranu sa pozeráš.', 'One track, two ways. It depends on which way you look.'] }] });
}

export const VRAKUNA: TownPlaces = {
  rooms: ROOMS,
  open: new Set([8000004046, 8000002828, 8000003051]),
  bare: new Set(),
  signed: new Set(['Hostinec pod Lipami', 'Hostinec U Paroháčov']),
  build(site) {
    limes(site);
    antlers(site);
    library(site);
    dancers(site);
    forestPark(site);
    river(site);
    around(site);
    pumpRoof(site, 8000004046, 0xc8322c);
    pumpRoof(site, 8000002828, 0x1f5fa8);
    pumpRoof(site, 8000003051, 0xe8c23a);
  },
};
