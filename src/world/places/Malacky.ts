import { hockeyGoal, type Rink } from '../Ice';
import { paintSign } from '../Lettering';
import { station } from './Fuel';
import { basket, benchPress, dumbbells, grandstand, treadmill } from './Fittings';
import { ends, shopFront, shopText } from './Fronts';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import type { Person } from './Venue';

/**
 * Rooms and grounds of Malacky. Outlines and heights of the houses are measured; what each place offers is from its own pages and the news (see the wiki). Where the doors
 * are and how the rooms are divided is a guess wherever the wiki does not say otherwise. Everybody one meets is invented.
 */
const ROOMS = {
  malina: { sk: 'Športová hala Malina', en: 'Malina sports hall', b: 8000005960, door: [7152.4, 3132.5], w: 3, x0: -2.9, x1: 19.5, deep: 44, top: 8.6, floor: 0xc9ccca },
  arena: { sk: 'Šport aréna Malacky', en: 'Malacky sports arena', b: 1263542215, door: [7384.1, 3432.7], w: 3.4, x0: -66.6, x1: 25.7, deep: 44.4, top: 6.9, wall: 0x2b3a5c, floor: 0x5b6472, ceiling: 0xdfe3e6 },
  hospital: { sk: 'Nemocnica Malacky, poliklinika', en: 'Malacky hospital, outpatients', b: 9000010245628, door: [8071.2, 2888.8], w: 2.4, thick: 1.1, porch: 4.4, x0: -7.6, x1: 17.5, deep: 15.8, top: 3.2, floor: 0xcfd8d6, wall: 0xe9f0ec },
  station: { sk: 'Železničná stanica Malacky', en: 'Malacky railway station', b: 61519981, door: [7301.4, 3729.8], x0: -10.6, x1: 10.2, deep: 9.1, top: 3.6, more: [{ side: 'back', at: 0 }], floor: 0xb9b2a4, wall: 0xefe6cf },
  billa: { sk: 'Billa', en: 'Billa supermarket', b: 8000005933, door: [7275.1, 3140.4], w: 3, x0: -7, x1: 7.8, deep: 34, top: 4.2, floor: 0xd9d9d4, wall: 0xf4f0e2, frame: 0xc4161c },
  lidl: { sk: 'Lidl', en: 'Lidl supermarket', b: 8000005917, door: [7165.4, 3222], w: 3, x0: -19.2, x1: 7.4, deep: 33, top: 4.4, floor: 0xdedfdc, wall: 0xf3f4f4, frame: 0x0050aa },
  atrium: { sk: 'Hotel Atrium', en: 'Hotel Atrium', b: 61518563, door: [7121.6, 3282.4], w: 2.6, x0: -14.5, x1: 13.5, deep: 11.5, top: 3.4, floor: 0xb58d68, wall: 0xf0e4cc },
  suite: { sk: 'Izba v hoteli Atrium', en: 'Room in Hotel Atrium', b: 61518563, door: [7123.4, 3304.8], y: 6.2, x0: -3.2, x1: 3.2, deep: 6, top: 2.7, floor: 0x8a5a4a, wall: 0xeedfc6 },
  police: { sk: 'Okresné riaditeľstvo Policajného zboru', en: 'District police headquarters', b: 166275000, door: [7191, 3268.5], w: 1.8, x0: -5.2, x1: 4.2, deep: 13, top: 3.1, floor: 0xb7bcbc, wall: 0xe7ece9 },
  fashion: { sk: 'New Yorker, Pezinská', en: 'New Yorker, Pezinská', b: 724808769, door: [7787.4, 3763.2], w: 3.2, x0: -8, x1: 8, deep: 16, top: 4, floor: 0xa9a59c, wall: 0xf4f4f2, frame: 0x16181b },
  icecafe: { sk: 'Delikana Eiscafe, OC Malavia', en: 'Delikana ice-cream café, Malavia', b: 282546958, door: [7698.5, 3705.8], w: 2.4, x0: -5, x1: 5, deep: 11, top: 3.6, floor: 0xcbb18c, wall: 0xf7e6d2, frame: 0x8a3f5c },
  bargain: { sk: 'Pepco, Pezinská', en: 'Pepco, Pezinská', b: 724808771, door: [7752.4, 3701.2], w: 3, x0: -7.4, x1: 7.4, deep: 15.5, top: 4, floor: 0xd9dadb, wall: 0xf4f6f8, frame: 0x1f5fae },
} satisfies Record<string, RoomPlan>;

const BENZINA: RoomPlan = { sk: 'Benzina Orlen', en: 'Benzina Orlen petrol station', b: 61520563, door: [6506.5, 2627.2], x0: -6.4, x1: 6.4, deep: 13.5, top: 3.4 };
const SLOVNAFT: RoomPlan = { sk: 'Slovnaft Pezinská', en: 'Slovnaft petrol station', b: 365925267, door: [7985.8, 3949.9], x0: -4.9, x1: 4.9, deep: 5.8, top: 3.4 };
const STOP: RoomPlan = { sk: 'Orlen Stop Cafe', en: 'Orlen Stop Cafe', b: 61519726, door: [8046.2, 4092.2], x0: -4.4, x1: 4.4, deep: 7, top: 3 };
const SHELL: RoomPlan = { sk: 'Shell Malacky', en: 'Shell petrol station', b: 335170734, door: [8321.7, 4192.1], thick: 0.55, x0: -8.8, x1: 3.8, deep: 7.8, top: 3.4 };
const TAM: RoomPlan = { sk: 'TAM Autohof', en: 'TAM Autohof truck stop', b: 61520081, door: [8409.7, 4173.3], x0: -6, x1: 6, deep: 10, top: 3.4 };

/** The rink in the arena, in the world: along the long side of the hall. */
export const ARENA_RINK: Rink = (() => {
  // Same frame as the room: door at (7384.1, 3432.7), the wall looks west
  const yaw = Math.atan2(-0.9933, -0.1155), at = (x: number, z: number): [number, number] => [7384.45 + x * Math.cos(yaw) + z * Math.sin(yaw), 3432.74 - x * Math.sin(yaw) + z * Math.cos(yaw)];
  const [x, z] = at(-36, -19.6);
  return { id: 'arena', x, z, yaw: yaw + Math.PI / 2, halfLength: 28, halfWidth: 13.4, indoor: true };
})();

/** Round and round an oval, for skaters and runners; `s` metres a second. */
const oval = (at: (x: number, z: number) => { x: number; z: number }, turn: number, cx: number, cz: number, rx: number, rz: number, s: number): NonNullable<Person['move']> => (t) => {
  const a = (t * s) / ((rx + rz) / 2), dx = -Math.sin(a) * rx, dz = Math.cos(a) * rz;
  return { ...at(cx + Math.cos(a) * rx, cz + Math.sin(a) * rz), yaw: turn + Math.atan2(dx, dz), pace: s };
};

function malina(site: PlaceSite): void {
  const d = openRoom(site, 'malina', ROOMS.malina);
  if (!d) return;
  const { g } = d, SKY = 0x3f9fd0;
  // Street View (2026-07, pano CFFrHfytpQpj2eolf1kP0g & 2022-10, 14im8PHQ1wA2x8usXd_fNQ):
  // 1) Tall off-white hall with deep high-contrast vertical fluted ribs (alternating bright ribs & shaded grey troughs), dark-framed lower glass band, shrubs
  for (let i = 0; i < 20; i++) {
    const x = -2.2 + i * 1.12;
    d.street.box(0.54, 17.2, 0.36, x, 0.4, 0.34, 0xf0f2ee);
    if (i < 19) d.street.box(0.58, 17.2, 0.14, x + 0.56, 0.4, 0.18, 0xb4bac0);
  }
  d.street.box(22.4, 0.32, 0.46, 8.6, 17.35, 0.36, 0x8a9096);
  // Wide dark-framed glass band on the lower right of the fluted hall
  d.street.box(13.8, 3.8, 0.14, 11.8, 1.4, 0.48, 0x2c3c44);
  for (let x = 5.1; x <= 18.6; x += 1.35) d.street.box(0.08, 3.8, 0.18, x, 1.4, 0.52, 0xcfd4d8);
  d.street.box(13.8, 0.1, 0.18, 11.8, 3.3, 0.52, 0xcfd4d8);
  // 2) Smooth cool slate-grey west wing (14.4 m) with warmer beige-taupe lower band, 5-panel EMS poster strip, 3-pane ground window, borderless two-line "malina / ŠPORTOVÁ HALA" lettering
  d.street.box(12.6, 9.8, 0.24, -9.2, 4.6, 0.36, 0x9aa4ac).box(12.6, 4.6, 0.24, -9.2, 0, 0.36, 0xbab5a8).box(12.7, 0.24, 0.34, -9.2, 14.3, 0.38, 0x565c62);
  d.street.box(8.8, 1.55, 0.12, -9.2, 4.75, 0.5, 0xe8eae6);
  for (let i = 0; i < 5; i++) d.street.box(1.55, 1.3, 0.14, -12.6 + i * 1.7, 4.88, 0.52, i % 2 ? 0x3b2a2a : 0x2d3236);
  // 3-pane white-framed ground window
  d.street.box(7.8, 2.35, 0.12, -9.6, 1.15, 0.5, 0xebedea).box(7.5, 2.1, 0.14, -9.6, 1.27, 0.52, 0xa8b4bc);
  for (const x of [-12.1, -9.6, -7.1]) d.street.box(0.08, 2.2, 0.16, x, 1.22, 0.54, 0xebedea);
  // Two horizontal ribbon-window bands on the west side wall of the slate-grey wing
  for (const y of [7.4, 10.6]) {
    d.street.box(0.14, 1.5, 13.5, -15.55, y, -7.2, 0x5a4c44);
    for (let z = -13.5; z <= -0.8; z += 1.6) d.street.box(0.18, 1.5, 0.08, -15.58, y, z, 0xd8dcd8);
  }
  // Borderless two-line "malina / ŠPORTOVÁ HALA" lettering directly on the slate-grey wall
  paintSign(site.signs, d.street, 7.6, 3.0, -9.2, 9.5, 0.56, (ctx, cw, ch) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 132px Arial, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#d4dcd8';
    ctx.strokeText('malina', cw / 2, ch * 0.38);
    ctx.fillStyle = '#33403a';
    ctx.fillText('malina', cw / 2, ch * 0.38);
    ctx.font = '900 44px Arial, sans-serif';
    ctx.fillStyle = '#202624';
    ctx.fillText('ŠPORTOVÁ HALA', cw / 2, ch * 0.78);
  }, 0, true, 512);
  // Free-standing dark-steel & glass bicycle shelter on the forecourt (just like Street View)
  for (let i = 0; i < 4; i++) {
    const x = -4.2 + i * 3.1;
    d.street.box(0.08, 2.25, 0.08, x, 0, 3.2, 0x262c30).box(0.08, 1.85, 0.08, x, 0, 5.0, 0x262c30);
  }
  d.street.box(9.8, 0.08, 2.0, 0.45, 2.1, 4.1, 0x3b4d52, 0.2);
  d.partition([-2.9, -9], [19.5, -9], 0xf2f0e6, [[2.5, 1.6], [15, 2.4]]).partition([6.6, -9], [6.6, -44], 0xf2f0e6, [[27.5, 1.6]]).partition([-2.9, -33.5], [6.6, -33.5], 0xf2f0e6, [[7.6, 1.6]]).partition([6.6, -34.4], [19.5, -34.4], 0xf2f0e6, [[3, 2]]);
  // Lobby: reception, buffet, table with leaflets
  d.desk(5.4, 8.6, -5.6, 0xc4322b).sign('RECEPCIA', 1.8, 0.35, 7, 2.6, -8.9, '#c4322b').green(-2.3, -8.2).green(18.8, -0.8);
  d.desk(12.4, 16.4, -5.4, 0x8d5a34).sign('BUFET', 1.4, 0.35, 14.4, 2.6, -8.9, '#4a2c1c').table(12.2, -2.4).table(15.4, -2.4).cabinet(0.9, 1.9, 0.7, 18.9, -8.4, 0xc8352c, 0x2f3438);
  d.window(12.6, 0, 11, 2.6, 0.9, Math.PI);
  d.sign('PLAVÁREŇ', 1.7, 0.34, -0.4, 2.5, -8.9, '#1f6fa5').sign('HALA', 1.1, 0.34, 12, 2.5, -8.9, '#2b3f55').lights([2, 8, 14], [-3, -6.5], 4.2);
  d.bar([14.4, -6.1], 0, [[14.4, -4.6, 'coffee'], [13.2, -4.6, 'kofola'], [15.6, -4.6, 'hotdog']], ['Plávanie, posilka, alebo rovno káva?', 'A swim, the gym, or straight to the coffee?'], { top: 0xc4322b, accent: 0xffffff });
  d.person(7, -6.3, 0, 1401, { act: 'chat', look: { build: 'f', top: 0xc4322b, accent: 0xffffff }, lines: [['Bazén je rovno, hala vpravo. Behať po dlaždiciach je zakázané!', 'Pool straight ahead, hall on the right. No running on the tiles!'], ['Plavky máš? V trenírkach nie!', 'Got trunks? Not in your underpants!']] });
  // Pool with four lanes; its rim is raised, so nobody falls in by mistake
  const [x0, x1, z0, z1] = [-1.4, 5.2, -11.6, -32];
  g.box(x1 - x0 + 0.8, 0.42, 0.4, (x0 + x1) / 2, 0, z0 + 0.2, 0xe9f3f6).box(x1 - x0 + 0.8, 0.42, 0.4, (x0 + x1) / 2, 0, z1 - 0.2, 0xe9f3f6);
  for (const x of [x0 - 0.2, x1 + 0.2]) g.box(0.4, 0.42, z0 - z1, x, 0, (z0 + z1) / 2, 0xe9f3f6);
  g.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.33, SKY);
  for (let k = 0; k < 4; k++) {
    const x = x0 + (k + 0.5) * 1.65;
    g.box(0.18, 0.005, 17, x, 0.332, (z0 + z1) / 2, 0x2b6f9c).box(0.55, 0.55, 0.5, x, 0, z0 + 0.65, 0xf4f5f5).box(0.4, 0.3, 0.02, x, 0.15, z0 + 0.91, 0x1f6fa5);
    if (k) for (let z = z1 + 0.3; z < z0; z += 0.5) g.box(0.09, 0.07, 0.32, x0 + k * 1.65, 0.31, z, Math.round(z * 2) % 4 ? 0xf4f5f5 : 0xd8433a);
  }
  d.fit.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.8, z0 - z1 + 0.8, 0.45);
  d.g.box(9.4, 0.01, 24, 1.85, 0.004, -21.3, 0xbfdbe4);
  for (const z of [-14, -20, -26, -31]) d.window(-2.9, z, 3.6, 3, 2, Math.PI / 2);
  d.sign('NEBEHAŤ! NESKÁKAŤ!', 2.6, 0.4, 1.8, 3, -33.35, '#f2f0e6', '#c8352c').bench(6, -13.5, 2.2, 'z', 0xe9f3f6).bench(6, -29, 2.2, 'z', 0xe9f3f6).lights([1.8], [-13, -19, -25, -31], 7.5);
  const lane = (k: number) => x0 + (k + 0.5) * 1.65;
  for (const k of [0, 3]) d.person(lane(k), z0 - 2, Math.PI, 1410 + k, { act: 'stand', y: d.F + 0.05, look: { tank: true, bottoms: 0x1f3f7a, lower: 'shorts', hairStyle: k ? 'cap' : 'bald' }, pose: (b, t) => { b.swim(t * 3, 0); b.crouch(0.6); }, move: (t) => {
    const s = (t * 0.9 + k * 5) % 34, away = s < 17;
    return { ...d.at(lane(k), z0 - 1.6 - (away ? s : 34 - s)), yaw: d.yaw + (away ? Math.PI : 0), y: d.F - 0.75, pace: 0 };
  } });
  d.person(6, -21, -Math.PI / 2, 1414, { act: 'stand', look: { top: 0xf2c229, accent: 0xc8352c, sleeves: 'short', lower: 'shorts', bottoms: 0xc8352c }, lines: [['Plavčík som! Kto skočí bombu, ten umýva dlážku.', 'I am the lifeguard! Whoever does a bomb mops the floor.']] });
  d.errand(lane(1), z0 + 1.5, { r: 1.5, icon: 'swim', sk: 'Preplávať bazén', en: 'Swim a length', price: 3, strokes: 8, pose: 'swim', at: { x: lane(1), z: z0 - 1, y: 0.16, yaw: Math.PI }, to: { x: lane(1), z: z1 + 1.2, y: 0.16 }, hp: 40, title: ['ODPLÁVANÉ', 'SWUM'], text: ['Phelps by plakal. Smiechom.', 'Phelps would cry. With laughter.'] });
  // Sports hall: wooden floor, lines, baskets and goals
  const [cx, cz] = [13.05, -21.8];
  g.box(12.6, 0.01, 25, cx, 0.002, cz, 0xc68f52);
  d.frameLine(cx, cz, 11, 22.6, 0xf4f5f5, 0.06).circle(cx, cz, 1.8, 0xf4f5f5).frameLine(cx, cz, 11, 0.06, 0xf4f5f5, 0.03);
  for (const s of [-1, 1] as const) {
    d.circle(cx, cz + s * 11.3, 4.6, 0xe8c83a, 0.06, 0.013, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2 : Math.PI).frameLine(cx, cz + s * 9, 3.4, 4.6, 0x2b5aa0, 0.06);
    basket(d, cx, cz + s * 12.35, -s as 1 | -1);
    for (const e of [-1, 1]) g.box(0.08, 2, 0.08, cx + e * 1.5, 0, cz + s * 11.6, e > 0 ? 0xd8433a : 0xf4f5f5);
    g.box(3.08, 0.08, 0.08, cx, 1.95, cz + s * 11.6, 0xd8433a);
  }
  d.lights([9.5, 13, 16.5], [-14, -20, -26, -32], 8.2).bench(18.9, -21, 8, 'z').window(19.5, -21, 14, 1.6, 5.6, -Math.PI / 2);
  for (let i = 0; i < 4; i++) d.person(11 + i * 1.4, -20 - i, i, 1420 + i, { act: 'stand', child: 1.5, move: oval((x, z) => d.at(x, z), d.yaw, cx, cz, 3.6 - i * 0.4, 7 - i, 2.6 + i * 0.2), lines: i ? [] : [['Hráme hádzanú! Kto stratí, robí kliky.', 'We are playing handball! Whoever loses the ball does push-ups.']] });
  d.errand(cx, cz - 7.2, { r: 1.8, icon: 'ball', sk: 'Šestky na kôš', en: 'Free throws', strokes: 5, pose: 'throw', at: { x: cx, z: cz - 7.2, yaw: Math.PI }, earn: 10, title: ['PÄŤ Z PIATICH', 'FIVE OUT OF FIVE'], text: ['NBA už volá, ale nedvíhaj, je to z cudziny', 'The NBA is calling, but do not pick up, it costs a fortune'] });
  // Gym
  benchPress(d, -0.6, -40.6);
  benchPress(d, 2.4, -40.6);
  dumbbells(d, 4.8, -43.5, 2.6);
  treadmill(d, -1.9, -36);
  treadmill(d, -0.7, -36);
  g.box(9.4, 0.01, 10.4, 1.85, 0.004, -38.7, 0x3a3d42).box(6, 2.4, 0.04, 1, 0.5, -43.95, 0xc9d9e2);
  d.sign('POSILŇOVŇA', 2.4, 0.4, 1.2, 3.1, -43.9, '#26282b', '#f2c229').lights([0, 4], [-37, -41], 4.4);
  d.person(-1.9, -35.9, Math.PI, 1430, { y: d.F + 0.17, pose: (b, t) => b.walk(t, 2.4, 0.016), look: { tank: true, lower: 'shorts' } });
  d.person(4.6, -42.3, Math.PI, 1433, { look: { build: 'm', girth: 1.35, tank: true, top: 0x26282b, lower: 'shorts', hairStyle: 'bald' }, pose: (b, t) => { b.walk(t, 0, 0.016); b.flex(t); }, lines: [['Nohy? Tie sa nevojdú do zrkadla.', 'Legs? They do not fit in the mirror.'], ['Bez bravčového nie sú svaly.', 'No pork, no muscles.']] });
  d.errand(2.4, -39.4, { icon: 'muscle', sk: 'Tlaky na lavičke', en: 'Bench press', strokes: 6, pose: 'press', at: { x: 2.4, z: -39.35, yaw: 0 }, hp: 30, title: ['ŠESŤ OPAKOVANÍ', 'SIX REPS'], text: ['A tričko ti je hneď malé', 'And your T-shirt is suddenly too small'] });
  // Climbing wall
  g.box(12.6, 8.2, 0.24, 13.05, 0, -43.8, 0x9aa7ad).box(12.6, 0.3, 2.6, 13.05, 0, -42.4, 0x2b5aa0);
  for (let i = 0; i < 110; i++) g.ball(0.07 + (i % 4) * 0.02, 7.2 + ((i * 7.31) % 11.8), 0.5 + ((i * 3.77) % 7.4), -43.66, [0xd8433a, 0xf2c229, 0x3f9a4d, 0x2b5aa0, 0xe07a2c][i % 5], 0.8, 5);
  for (const x of [9.5, 13, 16.5]) g.bar([x, 8.2, -43.3], [x + 0.05, 0.4, -42.9], 0.012, 0xe07a2c, 4);
  d.sign('LEZECKÁ STENA', 2.6, 0.4, 13, 2.8, -34.5, '#2b5aa0', '#ffffff', Math.PI).lights([10, 16], [-38, -41], 8.2);
  d.person(10.6, -40.6, Math.PI, 1440, { act: 'stand', look: { build: 'f', tank: true, lower: 'trousers' }, lines: [['Istím ťa! Teda, keď dopíšem túto správu.', 'I have got your rope! Well, once I finish this text.']] });
  d.errand(13, -41, { r: 1.7, icon: 'climb', sk: 'Vyliezť stenu', en: 'Climb the wall', price: 4, strokes: 8, pose: 'climb', at: { x: 13, z: -43.2, y: 0.4, yaw: Math.PI }, to: { x: 13, z: -43.2, y: 6 }, hp: 25, title: ['AŽ HORE!', 'ALL THE WAY UP!'], text: ['Odtiaľto vidno aj Gajary. Skoro.', 'You can see Gajary from here. Almost.'] });
  d.venue.hours = [6, 22];
}

function arena(site: PlaceSite): void {
  const d = openRoom(site, 'arena', ROOMS.arena);
  if (!d) return;
  const { g } = d, NAVY = 0x22314f, YELLOW = 0xf2c229, [L, W, cx, cz] = [28, 13.4, -36, -19.6];
  // Street View (2026-07, panos YBZ41CfOGsLWDfW_MoyByw & OEZ79KnFw5OpPpcojhro5w):
  // crisp off-white architectural concrete lower facade & central core, warm rust-copper/corten vertical slats along upper half of both wings, dark anthracite portal
  d.street.box(58, 3.4, 0.12, -37.2, 4.0, 0.34, 0x5c341a).box(20.5, 3.4, 0.12, 15.6, 4.0, 0.34, 0x5c341a);
  for (let x = -66; x <= -8.6; x += 0.75) d.street.box(0.18, 3.45, 0.22, x, 4.0, 0.42, 0x9e5a2b);
  for (let x = 5.6; x <= 25.6; x += 0.75) d.street.box(0.18, 3.45, 0.22, x, 4.0, 0.42, 0x9e5a2b);
  d.street.box(12.2, 7.5, 0.28, -1.2, 0, 0.26, 0xdfe1de).box(5.4, 3.1, 0.18, -1.2, 3.9, 0.42, 0x354954);
  d.board('ŠPORT ARÉNA MALACKY', 11.4, 1.0, -1.2, 3.3, '#2c3035', '#f2f3f0').canopy(7, 3, 2.95, 0x2c3035);
  d.partition([-5.4, 0], [-5.4, -44.4], NAVY, [[8, 3]]).partition([6, 0], [6, -44.4], NAVY, [[8, 2.4]]).partition([-5.4, -14], [6, -14], NAVY, [[9.8, 1.6]]);
  // Vestibule: reception that also rents out skates, tables, a hockey simulator
  d.desk(-3.4, 1.2, -9.8, 0xf2c229, 0x26282b).sign('RECEPCIA · POŽIČOVŇA KORČÚĽ', 4.4, 0.4, -1.1, 2.9, -13.9, '#f2c229', '#1d2c4a');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) g.box(0.12, 0.2, 0.28, -3.1 + i * 0.5, 0.75 + r * 0.45, -13.6, 0x16181b).box(0.02, 0.05, 0.3, -3.1 + i * 0.5, 0.7 + r * 0.45, -13.6, 0xd9dcde);
  g.box(4.8, 1.8, 0.36, -1.1, 0.3, -13.74, 0x3a4664).box(2, 0.7, 0.05, 3.6, 1.6, -13.88, 0x4fb3d9);
  d.sign('ĽAD', 1.1, 0.4, -5.3, 2.6, -8, '#4fb3d9', '#ffffff', Math.PI / 2).sign('HALA', 1.1, 0.4, 5.9, 2.6, -8, '#e07a2c', '#ffffff', -Math.PI / 2).table(3.8, -3).cabinet(0.9, 1.9, 0.7, 5.4, -12.6, 0x1f5fae, 0x2f3438).lights([-2, 3], [-4, -10], 4).green(-4.7, -0.8);
  d.person(-1.1, -10.6, 0, 1501, { act: 'chat', look: { build: 'f', top: 0x1d2c4a, accent: 0xf2c229 }, lines: [['Korčule máme od tridsaťdvojky po štyridsaťosmičku. Pravé aj ľavé!', 'We have skates from size 32 to 48. Left ones and right ones!'], ['Rolba je po pol hodine. Neprekážať, vyhráva vždy ona.', 'The Zamboni comes every half hour. Keep clear, it always wins.']] });
  d.errand(-1.1, -8.8, { r: 1.5, icon: 'skate', sk: 'Nabrúsiť korčule', en: 'Have your skates sharpened', price: 3, seconds: 3, hp: 5, title: ['KORČULE AKO BRITVA', 'SKATES LIKE RAZORS'], text: ['Ľad je hneď za dverami vľavo — korčule sa obujú samy', 'The ice is through the door on the left; the skates go on by themselves'] });
  d.errand(3.6, -12.6, { icon: 'puck', sk: 'Hokejový simulátor', en: 'Hockey simulator', price: 2, strokes: 6, pose: 'skid', earn: 8, title: ['PUK V ŠIBENICI', 'TOP SHELF'], text: ['Slovan sa ozve. Alebo nie.', 'Slovan will call you. Or not.'] });
  // Ice, lines, boards with a gate by the vestibule
  const at = (u: number, v: number): [number, number] => [cx + u, cz + v];
  const oval0 = (k: number): [number, number][] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => Array.from({ length: 7 }, (_, i): [number, number] => {
    const a = (q + i / 6) * (Math.PI / 2), r = 7;
    return at(sx * (L - r) + Math.cos(a) * (r + k), sz * (W - r) + Math.sin(a) * (r + k));
  }));
  g.flat(oval0(0), 0.01, 0xeef6fa);
  for (const [u, w, col] of [[0, 0.3, 0xc8352c], [-9, 0.3, 0x2b5aa0], [9, 0.3, 0x2b5aa0], [-L + 3.6, 0.06, 0xc8352c], [L - 3.6, 0.06, 0xc8352c]] as const) g.flat([at(u - w / 2, -W + 0.6), at(u + w / 2, -W + 0.6), at(u + w / 2, W - 0.6), at(u - w / 2, W - 0.6)], 0.016, col);
  d.circle(cx, cz, 4.5, 0x2b5aa0, 0.08, 0.018);
  for (const u of [-18, 18]) for (const v of [-6.5, 6.5]) d.circle(cx + u, cz + v, 3.6, 0xc8352c, 0.07, 0.018).circle(cx + u, cz + v, 0.3, 0xc8352c, 0.3, 0.019);
  const rink = site.inn.at(ARENA_RINK.x, ARENA_RINK.z, ARENA_RINK.yaw, d.F);
  for (const s of [-1, 1]) hockeyGoal(rink, s * (L - 3.6), s);
  const rim = oval0(0.1);
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The gate: a gap in the end by the vestibule
    const gate = a[0] > cx + L - 0.5 && b[0] > cx + L - 0.5 && l > 5;
    const board = (p: [number, number], q: [number, number]) => {
      const n = Math.hypot(q[0] - p[0], q[1] - p[1]), turn = -Math.atan2(q[1] - p[1], q[0] - p[0]), [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      g.box(n + 0.05, 1.1, 0.08, mx, 0, mz, 0xf6f8f9, 0, turn).box(n + 0.05, 0.2, 0.1, mx, 0, mz, YELLOW, 0, turn).box(n + 0.05, 0.07, 0.12, mx, 1.1, mz, 0x2b5aa0, 0, turn);
      if (Math.abs(Math.sin(turn * 2)) < 0.01) g.pane(n, 0.9, mx, 1.17, mz, Math.abs(Math.sin(turn)) > 0.7);
      const [u, v] = [g.p(p[0], 0, p[1]), g.p(q[0], 0, q[1])];
      site.addWall(u[0], u[2], v[0], v[2], 0.14, 1.4);
    };
    if (!gate) board(a, b);
    else {
      const k = (z: number): [number, number] => [a[0], z], s = Math.sign(b[1] - a[1]);
      board(a, k(-8 - s * 1.3));
      board(k(-8 + s * 1.3), b);
    }
  });
  // Orange seats on a gallery along the far wall
  for (let r = 0; r < 4; r++) {
    const y = 0.4 * (r + 1), z = -36.8 - r * 0.95;
    g.box(50, y, 0.95, cx, 0, z, r % 2 ? 0x8d9296 : 0x9aa0a4);
    for (let i = 0; i < 80; i++) if (Math.abs(i - 40) > 1) g.box(0.42, 0.05, 0.4, cx - 24 + i * 0.6, y + 0.36, z, 0xe8772e).box(0.42, 0.34, 0.05, cx - 24 + i * 0.6, y + 0.4, z - 0.2, 0xe8772e);
  }
  site.platforms.push({ ...d.at(cx, -38.2), yaw: d.yaw, hw: 25, hd: 1.9, y0: d.F + 1.6, y1: d.F + 0.4, steps: 4 });
  // Scoreboard, lattice girders, ceiling
  g.box(5, 1.7, 0.2, -66.3, 4.4, cz, 0x111418, 0, Math.PI / 2);
  d.sign(['DOMÁCI', '20:00', 'HOSTIA'], 4.6, 0.6, -66.15, 5.2, cz, '#111418', '#ffd23a', Math.PI / 2).sign(['0', '1.', '0'], 4.6, 0.7, -66.15, 4.5, cz, '#111418', '#ff5a3a', Math.PI / 2);
  for (let x = -64; x < 26; x += 6) {
    if (x > -8 && x < 7) continue;
    g.box(0.12, 0.12, 43.6, x, 6.6, -22.2, 0x8d9296).box(0.12, 0.12, 43.6, x, 5.9, -22.2, 0x8d9296);
    for (let z = -1; z > -43; z -= 1.5) g.bar([x, 5.95, z], [x, 6.65, z - 0.75], 0.03, 0x8d9296, 4).bar([x, 6.65, z - 0.75], [x, 5.95, z - 1.5], 0.03, 0x8d9296, 4);
  }
  d.lights([-58, -46, -34, -22, -11], [-8, -18, -28, -38], 5.8).lights([12, 21], [-8, -18, -28, -38], 5.8);
  for (let i = 0; i < 5; i++) d.person(cx, cz, 0, 1510 + i * 3, { act: 'walk', child: i % 2 ? 1.35 : undefined, look: { sleeves: 'long', hairStyle: i % 2 ? 'cap' : 'short' }, pose: (b, t) => b.skate(t * 1.4, 0.7, 0.016, false), move: oval((x, z) => d.at(x, z), d.yaw, cx, cz, 21 - i * 2.3, 9.4 - i, 3.2 + (i % 3) * 0.7), lines: i === 1 ? [['Pozor! Ešte neviem brzdiť!', 'Look out! I cannot brake yet!']] : [] });
  // Multi-purpose hall: court, baskets, a net that parts it, a stand
  const [mx, mz] = [17, -22];
  g.box(19.4, 0.01, 43.6, 15.9, 0.002, mz, 0xc98f55).box(14.6, 0.012, 27.4, mx, 0.004, mz, 0x3f77b0);
  d.frameLine(mx, mz, 14, 26.6, 0xf4f5f5, 0.07, 0.02).circle(mx, mz, 1.8, 0xf4f5f5, 0.07, 0.02).frameLine(mx, mz, 14, 0.07, 0xf4f5f5, 0.035, 0.02);
  for (const s of [-1, 1] as const) {
    d.frameLine(mx, mz + s * 10.9, 4.9, 5.8, 0xf4f5f5, 0.07, 0.02);
    basket(d, mx, mz + s * 13.6, -s as 1 | -1);
    g.box(0.16, 3, 0.16, mx, 0, mz + s * 14.1, 0x26282b);
    d.fit.solid(mx, mz + s * 14.1, 0.3, 0.3, 3);
  }
  for (let x = 9.4; x < 24.6; x += 0.8) g.bar([x, 6.6, mz], [x, 2.8, mz], 0.008, 0xe9edf0, 3);
  d.seats(7, -1, -41, -14.5, 1, 0x2b5aa0).bench(25.2, -14, 5, 'z').bench(25.2, -30, 5, 'z');
  for (let i = 0; i < 4; i++) d.person(mx, mz, 0, 1530 + i, { act: 'walk', child: 1.62, move: oval((x, z) => d.at(x, z), d.yaw, mx, mz, 5.4 - i * 0.7, 10 - i * 1.6, 3 + i * 0.25) });
  d.errand(mx, mz - 8, { r: 1.8, icon: 'ball', sk: 'Strieľať na kôš', en: 'Shoot baskets', strokes: 6, pose: 'throw', at: { x: mx, z: mz - 8, yaw: Math.PI }, earn: 12, title: ['ŠESŤ KOŠOV', 'SIX BASKETS'], text: ['Tréner si zapisuje. Asi nákup.', 'The coach is taking notes. Probably a shopping list.'] });
  // Changing room
  d.lockers(-4.6, 24, -43.9, [0x2b5aa0, 0xe8772e, 0xf4f5f5]).bench(0.4, -41.6, 8).bench(0.4, -38, 8).lights([0], [-18, -26, -34, -41], 4).sign('ŠATŇA', 1.2, 0.35, 0.4, 2.7, -43.6, '#22314f');
  d.errand(0.4, -40.8, { r: 1.6, icon: 'muscle', sk: 'Regenerácia: vírivka a masáž', en: 'Recovery: whirlpool and massage', price: 8, seconds: 6, pose: 'sit', hp: 60, title: ['AKO ZNOVUZRODENÝ', 'LIKE NEW'], text: ['Zatiaľ ti šatňou prešlo celé družstvo žiakov', 'Meanwhile a whole team of schoolboys has walked through'] });
  d.venue.hours = [6, 23];
}

function hospital(site: PlaceSite): void {
  const d = openRoom(site, 'hospital', ROOMS.hospital);
  if (!d) return;
  const { g } = d, GREEN = 0x3f9a7a;
  // Street View (2020-02, pano CAoSFkNJSE0wb2dLRUlDQWdJRHNndWplSnc.): sky-blue bays, crisp white pilasters & eaves overhang, grey-beige flat canopy with red POLIKLINIKA sign
  d.street.box(26, 0.5, 0.45, 5, 8.2, 0.25, 0xf2f4f6);
  for (let x = -7; x <= 17; x += 4.8) d.street.box(0.5, 8.2, 0.16, x, 0.2, 0.32, 0xf2f4f6);
  d.canopy(7.4, 3.2, 3.2, 0xc8c5bc);
  d.board('POLIKLINIKA', 4.6, 0.65, 0, 3.0, '#a82428', '#ffffff');
  d.partition([-7.6, -8.4], [17.5, -8.4], 0xe9f0ec, [[4, 1.3], [12, 1.3], [20, 1.3]]).partition([0.2, -8.4], [0.2, -16.5], 0xe9f0ec).partition([8.6, -8.4], [8.6, -16.5], 0xe9f0ec);
  d.desk(-4.4, -1.6, -5.6, GREEN, 0xf4f5f5).sign('INFORMÁCIE', 2, 0.35, -3, 2.6, -8.3, '#1f7a5c').desk(12.4, 15.8, -6.4, 0x8d5a34).sign('BUFET', 1.4, 0.35, 14.1, 2.6, -8.3, '#4a2c1c');
  d.chairs(2, 6, -7.7, 0, GREEN).chairs(2.6, 6, -1, Math.PI, GREEN).chairs(8.4, 4, -1, Math.PI, GREEN).green(1.6, -0.8).table(13.4, -2.6);
  d.sign('CHIRURGIA', 1.3, 0.28, -3.6, 2.35, -8.3, '#ffffff', '#1f7a5c').sign('INTERNÁ', 1.2, 0.28, 4.4, 2.35, -8.3, '#ffffff', '#1f7a5c').sign('RTG', 0.8, 0.28, 11, 2.35, -8.3, '#ffffff', '#1f7a5c');
  d.window(9, 0, 13, 1.5, 1, Math.PI).lights([-4, 2, 8, 14], [-4], 3.1).lights([-4, 4, 13], [-12], 3.1);
  // Surgery, internal medicine, X-ray
  d.bed(-5.9, -15.2, 0xbfe0d2, 0xe6e8e8, 0.9).cabinet(1.2, 1.9, 0.45, -1, -16, 0xf4f5f5, 0xcfe6f2).desk(-3.2, -1.2, -11.6, 0xf4f5f5);
  d.bed(2.2, -15.2, 0xbfe0d2, 0xe6e8e8, 0.9).desk(4.6, 6.8, -12.4, 0xf4f5f5).cabinet(1, 1.9, 0.45, 8, -16, 0xf4f5f5, 0xcfe6f2);
  g.box(2.4, 0.75, 0.8, 13, 0, -14.4, 0xe6e8e8).box(0.5, 2.4, 0.5, 13, 0, -15.9, 0xd9dcde).box(0.7, 0.4, 1.2, 13, 1.9, -14.9, 0xf4f5f5).box(1.6, 1.1, 0.05, 9.6, 1.3, -16.3, 0x1c2a33);
  for (let i = 0; i < 5; i++) g.bar([9.1 + i * 0.05, 1.5 + i * 0.16, -16.25], [10.1 - i * 0.05, 1.5 + i * 0.16, -16.25], 0.02, 0xcfe0e8, 4);
  d.fit.solid(13, -14.8, 2.4, 1.6, 0.9);
  d.bar([14.1, -7.2], 0, [[13.4, -5.6, 'coffee'], [14.8, -5.6, 'soup']], ['Vývar pomáha na všetko. Aj na čakanie.', 'Broth helps with everything. Even with waiting.'], { build: 'f', hairStyle: 'scarf', top: 0xf4f5f5 });
  const white: Person['look'] = { top: 0xf4f5f5, accent: 0x3f9a7a, bottoms: 0xf4f5f5, lower: 'trousers', sleeves: 'long' };
  d.person(-3, -6.4, 0, 1601, { act: 'chat', look: { ...white, build: 'f', glasses: true }, lines: [['Lístok, preukaz a trpezlivosť. V tomto poradí.', 'Ticket, insurance card and patience. In that order.'], ['Zlomené? Čo ste robili? … Aha, z Gajár.', 'Broken? What were you doing? … Ah, from Gajary.']] });
  d.person(-2.2, -12.6, 0, 1604, { act: 'chat', look: { ...white, build: 'm', hairStyle: 'short', hair: 0x8d8d88 }, lines: [['Vyzlečte sa do pol pása. Nie, stačí rukáv.', 'Strip to the waist. No, the sleeve will do.']] });
  [[2, 0], [3.2, 0], [5, 0]].forEach(([x], i) => d.person(x, -7.6, 0, 1610 + i * 4, { act: 'sit', look: { hairStyle: i ? 'scarf' : 'cap', hair: 0xb9b2a4 }, lines: i ? [['Ja som tu bola prvá! Od piatej ráno!', 'I was here first! Since five in the morning!']] : [['Ja sa len spýtam…', 'I only have one question…']] }));
  d.errand(-3, -4.7, { r: 1.5, icon: 'talk', sk: 'Vypýtať si poradové číslo', en: 'Get a queue number', seconds: 2, title: ['MÁTE ČÍSLO 187', 'YOU ARE NUMBER 187'], text: ['Práve volajú sedemnástku', 'They are just calling number seventeen'] });
  d.errand(-4.6, -14.2, { r: 1.7, icon: 'heart', sk: 'Dať sa ošetriť', en: 'Get treated', price: 5, seconds: 5, pose: 'lie', at: { x: -5.9, z: -15.2, y: 0.62, yaw: 0 }, hp: 100, title: ['OŠETRENÉ', 'PATCHED UP'], text: ['Tri dni pokoja. Vydržíš tri minúty?', 'Three days of rest. Can you manage three minutes?'] });
  d.errand(4.4, -7.6, { r: 1.1, icon: 'heart', sk: 'Sadnúť si a čakať', en: 'Sit down and wait', seconds: 8, pose: 'sit', at: { x: 4.4, z: -7.6, yaw: 0 }, hp: 10, title: ['STÁLE ČAKÁTE', 'STILL WAITING'], text: ['Aspoň vieš, koho čo bolí', 'At least you know what hurts whom'] });
  d.venue.hours = [6, 18];
}

function railway(site: PlaceSite): void {
  const d = openRoom(site, 'station', ROOMS.station);
  if (!d) return;
  const { g } = d, BLUE = 0x1f4f8f;
  d.partition([-4.6, 0], [-4.6, -9.1], 0xefe6cf, [[6.4, 1.4]]).partition([4.6, 0], [4.6, -9.1], 0xefe6cf, [[2.4, 1.4]]);
  d.board('MALACKY', 5, 0.8, 0, 2.9, '#1f4f8f', '#ffffff');
  // Ticket window left, waiting room, buffet on the right
  g.box(0.1, 1, 3, -4.45, 0, -3, BLUE).box(0.08, 1.2, 2.6, -4.44, 1.05, -3, 0xcfe6f2).box(0.4, 0.06, 3, -4.3, 1.02, -3, 0x9a6a3c);
  d.sign('POKLADNICA', 1.9, 0.34, -4.4, 2.5, -3, '#1f4f8f', '#ffffff', Math.PI / 2).sign(['ODCHODY', 'SMER', 'NÁST.'], 3.4, 0.36, 2.6, 2.75, -9, '#111418', '#ffd23a', 0);
  [['14:02', 'BRATISLAVA', '1'], ['14:26', 'KÚTY', '2'], ['15:02', 'BRATISLAVA', '1'], ['15:26', 'BŘECLAV', '2']].forEach((r, i) => d.sign(r, 3.4, 0.24, 2.6, 2.45 - i * 0.26, -9, '#111418', '#ffb43a'));
  d.chairs(-3.4, 5, -8.5, 0, BLUE).chairsZ(4, -8, 4, -Math.PI / 2, BLUE).bench(-2.7, -1, 2.2).cabinet(0.9, 1.9, 0.7, 4, -0.7, 0xc8352c, 0x2f3438, Math.PI).lights([0], [-2.6, -6.6], 3.5).lights([-7.6, 7.6], [-4.5], 3.5);
  // What the dispatcher has: desk with a panel of the tracks
  g.box(3, 1.3, 0.08, -7.8, 1.1, -8.9, 0x2f4a3c);
  for (let i = 0; i < 4; i++) g.box(2.7, 0.03, 0.02, -7.8, 1.35 + i * 0.27, -8.84, 0xe9e4da).box(0.07, 0.07, 0.03, -8.6 + i * 0.5, 1.33 + i * 0.27, -8.83, i % 2 ? 0x3fd05a : 0xff4a3a);
  d.desk(-9.2, -6.4, -7.4, 0x7a5232).cabinet(1.1, 2, 0.5, -9.9, -1, 0x7a5232).window(-7.6, 0, 4, 1.4, 1, Math.PI);
  d.desk(6.2, 9.4, -6, 0x8d5a34).sign('BUFET', 1.3, 0.34, 7.8, 2.6, -9, '#7a1f1a').table(7.4, -2.2).window(7.8, 0, 3.4, 1.4, 1, Math.PI);
  d.bar([7.8, -6.8], 0, [[7, -5.2, 'coffee'], [7.8, -5.2, 'hotdog'], [8.6, -5.2, 'beer']], ['Vlak mešká? Tak ešte jedno!', 'Train late? One more, then!'], { build: 'f', top: 0x7a1f1a, accent: 0xf4f1e6 });
  d.person(-5.4, -3, Math.PI / 2, 1701, { act: 'chat', look: { build: 'f', top: BLUE, accent: 0xd8a31f, glasses: true, hairStyle: 'bun' }, lines: [['Kam to bude? Do Kútov, alebo do sveta?', 'Where to? Kúty, or out into the world?'], ['Meškanie päť minút. Teda, dnes len päť.', 'Five minutes late. Well, only five today.']] });
  d.person(-2.2, -8.4, 0, 1704, { act: 'sit', lines: [['Do Bratislavy je to polhodina. Nájsť tam parkovanie trvá hodinu.', 'Bratislava is half an hour away. Finding a parking space there takes an hour.']] });
  d.person(3.9, -7.4, -Math.PI / 2, 1709, { act: 'sit', look: { hairStyle: 'cap' } });
  d.errand(-3.6, -3, { r: 1.4, icon: 'train', sk: 'Kúpiť lístok na vlak', en: 'Buy a train ticket', price: 2, seconds: 2, does: 'ticket', title: ['LÍSTOK MÁŠ', 'YOU HAVE A TICKET'], text: ['Najbližšia jazda vlakom je zaplatená. Nástupište je za zadnými dverami', 'Your next ride by train is paid. The platform is behind the back door'] });
  d.errand(-1, -7.7, { icon: 'train', sk: 'Počkať na vlak', en: 'Wait for the train', seconds: 7, pose: 'sit', at: { x: -1, z: -8.4, yaw: 0 }, hp: 10, title: ['VLAK MEŠKÁ', 'THE TRAIN IS LATE'], text: ['Predpokladané meškanie sa môže zmeniť', 'The expected delay is subject to change'] });
  d.venue.hours = [4, 24];
}

function markets(site: PlaceSite): void {
  const b = openRoom(site, 'billa', ROOMS.billa), RED = 0xc4161c, YELLOW = 0xffd200;
  if (b) {
    const { fit } = b;
    // Street View (2026-07, panos OjYUwViaKTIY8P2htxKeug, GeQgIt_nDET6CiakboZJjg & Sasinkova front):
    // 1) East service/entrance side (ROOMS.billa)
    b.street.box(5.6, 2.4, 0.1, 4.6, 0.5, 0.36, 0x38464e).box(15.2, 0.35, 0.22, 0.4, 5.7, 0.24, 0x565c62);
    b.board('BILLA', 4.6, 1.2, 0, 4.7, '#ffd200', '#c4161c');
    // 2) Real west front entrance facing Sasinkova & Malina (61519584 + 61517219 west wall):
    // full-width dark charcoal cantilevered canopy, dark steel columns, full-width dark glass storefront, freestanding yellow BILLA rooftop letters
    const wf = site.out.at(7220.2, 3148.2, Math.atan2(-0.991, 0.135));
    wf.box(27.2, 0.85, 3.6, 0, 4.65, 1.8, 0x343a40).box(27.4, 0.14, 3.8, 0, 5.45, 1.8, 0x22262a);
    for (let x = -12.6; x <= 12.6; x += 4.2) wf.box(0.18, 4.7, 0.18, x, 0, 3.3, 0x343a40);
    wf.box(25.4, 4.5, 0.16, 0, 0, 0.2, 0x28343c);
    for (let x = -12.4; x <= 12.4; x += 2.25) wf.box(0.08, 4.5, 0.2, x, 0, 0.24, 0x545c64);
    wf.box(25.4, 0.1, 0.2, 0, 2.75, 0.24, 0x545c64);
    paintSign(site.signs, wf, 6.8, 1.65, 0, 5.5, 3.55, (ctx, cw, ch) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 132px Arial, sans-serif';
      ctx.fillStyle = '#ffd200';
      ctx.fillText('BILLA', cw / 2, ch * 0.58);
      // Iconic small yellow leaf accent above the 'A'
      ctx.beginPath();
      ctx.ellipse(cw * 0.77, ch * 0.16, 16, 9, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }, 0, true, 512);
    paintSign(site.signs, wf, 3.6, 0.9, 0, 3.0, 0.42, (ctx, cw, ch) => {
      ctx.fillStyle = '#ffd200';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#c4161c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 90px Arial, sans-serif';
      ctx.fillText('BILLA', cw / 2, ch * 0.54);
    }, 0, false, 384);
    // 3) South overpass wall: wide, non-squished dark-green BILLA · ČERSTVOSŤ billboard
    paintSign(site.signs, b.street, 14.5, 3.0, -13.45, 2.4, -41.5, (ctx, cw, ch) => {
      ctx.fillStyle = '#173228';
      ctx.fillRect(0, 0, cw, ch);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd200';
      ctx.font = '900 66px Arial, sans-serif';
      ctx.fillText('BILLA', cw / 2, ch * 0.3);
      ctx.fillStyle = '#f4f6f4';
      ctx.font = '800 58px Arial, sans-serif';
      ctx.fillText('ČERSTVOSŤ', cw / 2, ch * 0.72);
    }, -Math.PI / 2, false, 768);
    for (let x = -5; x < 7; x += 2.6) for (const [z0, z1] of [[-17, -8.4], [-28.6, -19.2]]) fit.gondola(x, z0, z1, Math.round(x * 5 + z0) + 90);
    fit.fridge(-6.6, 1.4, -33.9, 4);
    fit.bread(2, 7.4, -33.9);
    fit.produce(3.6, -31, 6);
    for (const [i, x] of [-4.4, -1.6].entries()) fit.till(x, -4.4, i + 1);
    b.sign('ČERSTVÉ KAŽDÝ DEŇ', 5, 0.5, 0, 3.5, -33.8, '#ffd200', '#c4161c').lights([-4, 0, 4], [-3, -9, -15, -21, -27, -32]).window(5.2, 0, 3.6, 2, 0.8, Math.PI);
    b.shop([-4.4, -2.7], [-3.6, -4.6], -Math.PI / 2, [[4.6, -32.9, 'roll'], [3.6, -29.6, 'apples'], [-3, -32.8, 'milk'], [0, -32.8, 'kofola'], [-3.7, -12, 'wafer'], [1.5, -23, 'beans']], { top: RED, accent: YELLOW });
    b.person(1.6, -18, 0, 1801, { act: 'chat', lines: [['Dve za cenu dvoch! Akcia!', 'Two for the price of two! Special offer!']] });
    b.person(-2.4, -13, Math.PI, 1805, { look: { hairStyle: 'scarf', build: 'f' }, lines: [['Maslo zase zdraželo. Už ho len ukazujem hosťom.', 'Butter has gone up again. Now I only show it to guests.']] });
    b.venue.hours = [7, 21];
  }
  const l = openRoom(site, 'lidl', ROOMS.lidl), BLUE = 0x0050aa;
  if (!l) return;
  const { fit } = l;
  // Street View (2022-10 pano U5OQkxmVld3dmjZX0NRIYw & 2026-07 uAqvkSkp-lNFko_nBJ0ivg):
  // modern grey Lidl with gently sloped silver-grey metallic fascia rising toward the north/left entrance corner (6.9 m -> 4.9 m),
  // full-width canopy overhang on slim steel columns, recessed glazed storefront, and blue/yellow/red LIDL cube logos ON FRONT of the fascia
  const [xL, xR, yBot, yL, yR, zF] = [-24.2, 8.3, 3.65, 6.9, 4.9, 2.35];
  // Sloped silver metallic front fascia + soffit + top cap + north/south returns
  const sq = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, col: number) =>
    site.out.quad(l.street.p(ax, ay, az), l.street.p(bx, by, bz), l.street.p(cx, cy, cz), l.street.p(dx, dy, dz), col);
  sq(xL, yBot, zF, xR, yBot, zF, xR, yR, zF, xL, yL, zF, 0xa8b0b8);
  sq(xL, yL, 0.05, xR, yR, 0.05, xR, yR, zF, xL, yL, zF, 0x8a929a);
  sq(xL, yBot, zF, xR, yBot, zF, xR, yBot, 0.05, xL, yBot, 0.05, 0x5c646c);
  sq(xL, yBot, 0.05, xL, yBot, zF, xL, yL, zF, xL, yL, 0.05, 0x9aa2aa);
  sq(xR, yBot, zF, xR, yBot, 0.05, xR, yR, 0.05, xR, yR, zF, 0x9aa2aa);
  // Crisp vertical panel seams along the silver fascia
  for (let x = xL + 2.5; x < xR - 0.5; x += 2.5) {
    const t = (x - xL) / (xR - xL), top = yL + (yR - yL) * t;
    l.street.box(0.05, top - yBot, 0.05, x, yBot, zF + 0.02, 0x767e86);
  }
  // Slim steel canopy posts along the front overhang
  for (const x of [-23.4, -18.2, -13.0, -7.8, -2.6, 2.2]) l.street.box(0.14, yBot, 0.14, x, 0, zF - 0.16, 0x5a626a);
  // Recessed dark glass storefront with mullions & promotional red/yellow posters (cleanly in front of outer wall at z = 0.35)
  l.street.box(22.2, 3.55, 0.16, -11.4, 0.05, 0.42, 0x26323a);
  for (let x = -22.2; x <= -0.4; x += 2.2) l.street.box(0.07, 3.55, 0.2, x, 0.05, 0.46, 0x626a72);
  l.street.box(22.2, 0.09, 0.2, -11.4, 2.55, 0.46, 0x626a72);
  for (const [px, col] of [[-18.8, 0xd8232a], [-15.2, 0xffd200], [-11.0, 0xd8232a]] as const) l.street.box(1.1, 1.5, 0.04, px, 0.85, 0.54, col);
  // Authentic LIDL logo (blue square, yellow circle with red rim, blue/red lettering) cleanly IN FRONT of the fascia
  const drawLidl = (ctx: CanvasRenderingContext2D, cw: number, ch: number) => {
    ctx.fillStyle = '#0050aa';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#ffd200';
    ctx.strokeStyle = '#e30613';
    ctx.lineWidth = cw * 0.045;
    ctx.beginPath();
    ctx.arc(cw / 2, ch / 2, cw * 0.41, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(cw * 0.31)}px Arial, sans-serif`;
    ctx.fillStyle = '#0050aa';
    ctx.fillText('L', cw * 0.25, ch * 0.54);
    ctx.fillText('D', cw * 0.58, ch * 0.54);
    ctx.fillText('L', cw * 0.78, ch * 0.54);
    ctx.fillStyle = '#e30613';
    ctx.fillText('i', cw * 0.41, ch * 0.52);
  };
  paintSign(site.signs, l.street, 2.35, 2.35, -18.4, 4.05, zF + 0.08, drawLidl, 0, false, 256);
  paintSign(site.signs, l.street, 1.65, 1.65, xL - 0.08, 4.45, 1.15, drawLidl, -Math.PI / 2, false, 256);
  for (let x = -17.4; x < 3; x += 2.9) for (const [z0, z1] of [[-17.5, -9], [-29, -20]]) fit.gondola(x, z0, z1, Math.round(x * 3 + z0) + 120);
  fit.fridge(-18.8, -8, -32.9, 8);
  fit.fridge(-7.4, 3.4, -32.9, 9);
  l.partition([4.6, -8], [4.6, -20], 0xf3f4f4, [[4, 2.4]]);
  l.g.box(0.7, 1.8, 7, 7, 0, -14, 0x8a5d3a).box(0.72, 0.06, 7.1, 6.9, 0.9, -14, 0xb98a55);
  for (let i = 0; i < 16; i++) l.g.ball(0.09, 6.7, 1.02, -10.8 - i * 0.42, i % 3 ? 0xd9a05a : 0xa8682f, 0.7, 6);
  l.fit.solid(7, -14, 0.8, 7, 1.8);
  l.sign('PEKÁREŇ', 2.2, 0.45, 7.25, 2.6, -14, '#0050aa', '#ffffff', -Math.PI / 2);
  fit.produce(5.9, -24.5, 3);
  fit.produce(5.9, -28.5, 3);
  for (const [i, x] of [-13, -9.8, -6.6].entries()) fit.till(x, -4.6, i + 1);
  // The famous middle aisle
  for (let x = -17; x < 1; x += 2.2) {
    l.g.box(1.7, 0.75, 1, x, 0, -18.7, 0xd9dcde);
    for (let i = 0; i < 6; i++) l.g.box(0.24, 0.16 + (i % 3) * 0.06, 0.4, x - 0.65 + i * 0.26, 0.75, -18.7, [0x2f8a3c, 0xe07a2c, 0x26282b, 0xc8352c, 0x4fb3d9][(i + Math.round(x)) % 5 < 0 ? 0 : (i + Math.round(x + 20)) % 5]);
    l.fit.solid(x, -18.7, 1.7, 1, 0.9);
  }
  l.sign('AKCIA TÝŽDŇA: VŔTAČKY A PYŽAMÁ', 7, 0.5, -9, 3.6, -32.8, '#fff000', '#0050aa').lights([-17, -12, -8, -2, 4], [-3, -9, -15, -21, -27, -32]).window(-10.6, 0, 14, 2.2, 0.8, Math.PI);
  l.shop([-13, -2.9], [-12.2, -4.8], -Math.PI / 2, [[6, -12, 'roll'], [6, -16, 'baguette'], [4.4, -26.5, 'apples'], [-15, -31.8, 'milk'], [-3, -31.8, 'sausage'], [-16, -13, 'beans'], [-10.8, -24, 'wafer']], { top: BLUE, accent: 0xfff000 });
  l.person(-8, -19.9, 0, 1811, { act: 'chat', look: { build: 'm' }, lines: [['Prišiel som po rožky. Odchádzam s motorovou pílou.', 'I came for rolls. I am leaving with a chainsaw.']] });
  l.person(-11.6, -10, Math.PI, 1814, { lines: [['Druhá pokladňa! Otvorte druhú pokladňu!', 'Second till! Open a second till!']] });
  l.errand(-9, -17.4, { r: 1.5, icon: 'basket', sk: 'Prehrabať sa uličkou zľavnených vecí', en: 'Rummage in the middle aisle', price: 9, seconds: 4, pose: 'throw', hp: 5, title: ['POTÁPAČSKÉ OKULIARE!', 'DIVING GOGGLES!'], text: ['Presne tie si nepotreboval', 'Exactly the ones you did not need'] });
  l.venue.hours = [7, 21];
}

function hotel(site: PlaceSite): void {
  const d = openRoom(site, 'atrium', ROOMS.atrium), up = openRoom(site, 'suite', ROOMS.suite), WINE = 0x7a1f2a;
  if (!d || !up) return;
  const { g } = d;
  // Street View (2026-07 pano uAj0yiXHsLw5MqDzxh1__w): warm tan-ochre ground podium (#9e7b56), continuous light-grey balcony bands & dark bronze mullions, blue/white Hotel ATRIUM rooftop sign
  d.street.box(28, 3.4, 0.24, -0.5, 0, 0.2, 0x9e7b56);
  for (const y of [6.4, 9.6, 12.8]) d.street.box(28.4, 1.05, 0.55, -0.5, y, 0.42, 0xd4d2ca);
  for (let x = -14; x <= 13; x += 3.4) d.street.box(0.14, 9.6, 0.6, x, 6.2, 0.44, 0x584c3e);
  d.board('Hotel ATRIUM', 6.4, 1.1, 8.6, 16.2, '#e8f1f8', '#0e5aa7').canopy(5.4, 2.2, 3.1, 0x9e7b56);
  d.partition([4.4, 0], [4.4, -11.5], 0xf0e4cc, [[3, 2]]);
  d.desk(-3, 1.4, -8.6, 0x5a3a26).sign('RECEPCIA 24 h', 2.4, 0.36, -0.8, 2.75, -11.4, '#5a1a22', '#e9c877');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) g.box(0.3, 0.3, 0.05, -2.7 + i * 0.42, 1.2 + r * 0.42, -11.35, 0x8a5c36).box(0.05, 0.12, 0.03, -2.7 + i * 0.42, 1.24 + r * 0.42, -11.3, 0xd2a748);
  // Lift beside the desk, sofas on the left
  g.box(1.5, 2.3, 0.12, 3.2, 0, -11.4, 0xb4b9bd).box(0.02, 2.2, 0.14, 3.2, 0, -11.38, 0x3d4348);
  d.sign('VÝŤAH', 0.9, 0.26, 3.2, 2.45, -11.35, '#3d4348').g.box(2.4, 0.42, 0.9, -11.6, 0, -9.8, WINE).box(2.4, 0.5, 0.25, -11.6, 0.4, -10.2, WINE).box(0.9, 0.42, 2.4, -13.6, 0, -6.6, WINE).box(0.25, 0.5, 2.4, -14.1, 0.4, -6.6, WINE).box(1.1, 0.4, 0.7, -11.6, 0, -7, 0x7a5232).box(4.6, 0.01, 4, -11.8, 0.004, -7.4, 0x9a4a3a);
  d.fit.solid(-11.6, -9.9, 2.4, 1, 0.8);
  d.fit.solid(-13.7, -6.6, 1, 2.4, 0.8);
  d.green(-14, -10.9).green(-5, -11).green(2.8, -0.7).window(-8, 0, 9, 1.8, 0.8, Math.PI).lights([-10, -4, 1], [-4, -9], 3.3);
  // Restaurant with a bar
  for (const x of [6.4, 9.2, 12]) for (const z of [-2, -4.9]) d.table(x, z, 0x7a5232, 0xf4f1e6);
  d.desk(6.6, 12, -9.2, 0x5a3a26, 0x3d2616);
  g.box(5.6, 2.2, 0.3, 9.3, 0, -11.3, 0x5a3a26);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) g.cyl(0.04, 0.035, 0.26, 6.8 + i * 0.33, 0.8 + r * 0.45, -11.1, [0x3f6b3a, 0x7a1f2a, 0xc98a3a, 0xcfe0e8][(i + r) % 4], 6);
  d.sign('REŠTAURÁCIA', 2.4, 0.36, 9.3, 2.75, -11.4, '#5a1a22', '#e9c877').window(9, 0, 7, 1.8, 0.8, Math.PI).lights([7, 11], [-3, -8], 3.3);
  d.bar([9.3, -10], 0, [[7.4, -8.4, 'beer'], [8.4, -8.4, 'coffee'], [9.4, -8.4, 'schnitzel'], [10.4, -8.4, 'soup'], [11.4, -8.4, 'pizza']], ['Slovenské či talianske? Rezeň je na obe strany.', 'Slovak or Italian? The schnitzel goes both ways.'], { top: 0xf4f5f5, accent: 0x1c1c20, sleeves: 'long' });
  d.person(-0.8, -9.5, 0, 1901, { act: 'chat', look: { build: 'f', top: WINE, accent: 0xe9c877, hairStyle: 'bun' }, lines: [['Ubytovanie od štrnástej. Raňajky formou bufetu, nie formou batoha!', 'Check-in from two. The breakfast buffet is for eating, not for backpacks!'], ['Päťdesiatosem izieb a každý chce tú s výhľadom na Lidl.', 'Fifty-eight rooms and everybody wants the one with a view of Lidl.']] });
  d.person(9.2, -5.6, 0, 1906, { act: 'sit', lines: [['Na svadbe tu bolo dvesto ľudí. Osemdesiat z nich poznali.', 'There were two hundred people at the wedding here. They knew eighty of them.']] });
  d.errand(-0.8, -7.6, { r: 1.5, icon: 'key', sk: 'Ubytovať sa', en: 'Take a room', price: 45, seconds: 2, away: { x: 0, z: -4, yaw: 0 }, title: ['IZBA 214', 'ROOM 214'], text: ['Druhé poschodie. Výťah hrá Karla Gotta', 'Second floor. The lift plays Karel Gott'] });
  // Where the errand leads is in the frame of the room upstairs
  const stay = d.venue.errands[d.venue.errands.length - 1], landing = up.at(0, -1.4);
  stay.away = { ...landing, yaw: up.yaw + Math.PI };

  up.bed(-1.9, -4.8, WINE, 0x6a4326, 1.6).cabinet(1.2, 2, 0.6, 2.5, -5.6, 0x7a5232, 0x8a5c36).window(0.6, -6, 2, 1.4, 0.9).lights([0], [-3], 2.6).green(-2.8, -0.6, 1.2);
  up.g.box(1.3, 0.5, 0.4, 2.4, 0, -2.6, 0x7a5232, 0, Math.PI / 2).box(0.05, 0.6, 1, 2.75, 0.75, -2.6, 0x111418);
  up.fit.solid(2.4, -2.6, 0.4, 1.3, 1.4);
  up.g.box(0.95, 2.05, 0.06, 0, 0, -0.03, 0x7a5232).box(0.06, 0.14, 0.1, 0.36, 0.95, -0.08, 0xd2a748);
  up.venue.hours = [0, 24];
  up.errand(-1.6, -3.4, { r: 1.5, icon: 'moon', sk: 'Vyspať sa do rána', en: 'Sleep until morning', seconds: 5, pose: 'lie', at: { x: -1.9, z: -4.8, y: 0.62, yaw: 0 }, hp: 100, does: 'morning', title: ['DOBRÉ RÁNO', 'GOOD MORNING'], text: ['Raňajky do desiatej, vajíčka do deviatej', 'Breakfast until ten, eggs until nine'] });
  up.errand(1.6, -2.6, { icon: 'tv', sk: 'Pozerať hotelovú televíziu', en: 'Watch hotel television', seconds: 5, pose: 'sit', at: { x: 0.9, z: -2.6, yaw: Math.PI / 2 }, hp: 10, title: ['47 PROGRAMOV', '47 CHANNELS'], text: ['A na všetkých varia', 'And they are cooking on every one of them'] });
  up.errand(0, -0.9, { icon: 'exit', sk: 'Dole na recepciu', en: 'Down to the reception', away: { x: 0, z: 0, yaw: 0 } });
  const down = up.venue.errands[up.venue.errands.length - 1];
  down.away = { ...d.at(2.6, -9.6), yaw: d.yaw };
}

function police(site: PlaceSite): void {
  const d = openRoom(site, 'police', ROOMS.police);
  if (!d) return;
  const { g } = d, GREEN = 0x2f6b4a;
  // Street View (2022-10 pano oy0H_kL0veM-qObiVcO6Ng & 2026-07 uAqvkSkp-lNFko_nBJ0ivg):
  // 5-storey sage-green plaster block (17.2 m) with maroon-burgundy mansard top, rooftop lattice radio mast, maroon entrance porch canopy on dark grey pillars + white POLÍCIA sign
  d.street.box(5.4, 0.85, 3.2, 0, 3.15, 1.6, 0x752d2a).box(0.45, 3.2, 0.45, -2.3, 0, 2.8, 0x4b5154).box(0.45, 3.2, 0.45, 2.3, 0, 2.8, 0x4b5154);
  d.board('POLÍCIA', 2.8, 0.65, 0, 4.35, '#f4f5f5', '#1d242a');
  // Rooftop maroon mansard rim & silver lattice radio mast (seen behind Lidl in Street View)
  const mast = site.out.at(7192.5, 3256.5, Math.atan2(0.41, 0.91));
  mast.box(14, 1.5, 11, 0, 17.2, 0, 0x752d2a);
  for (const [mx, mz] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) mast.bar([mx, 18.8, mz], [mx * 0.45, 29.5, mz * 0.45], 0.05, 0xb4bac0, 4);
  for (const y of [21, 24, 27, 29.2]) mast.box(1.6, 0.08, 1.6, 0, y, 0, 0xb4bac0);
  d.partition([-5.2, -7], [4.2, -7], 0xe7ece9, [[7.6, 1.2]]).partition([-0.4, -7], [-0.4, -13], 0xe7ece9, [[1.6, 1.2]]);
  d.desk(-3.4, 0.6, -4.4, GREEN, 0xb98a55).sign('STÁLA SLUŽBA', 2.2, 0.34, -1.4, 2.6, -6.9, '#1f5a3c').chairs(-4.6, 4, -0.7, Math.PI, 0x3d4348).chairsZ(3.8, -4.4, 4, -Math.PI / 2, 0x3d4348);
  // Wanted posters: nobody real
  g.box(1.7, 1.2, 0.06, 2.4, 1.1, -6.9, 0x9a6a3c);
  for (let i = 0; i < 3; i++) g.box(0.42, 0.6, 0.02, 1.9 + i * 0.5, 1.4, -6.85, 0xf4f1e6).ball(0.1, 1.9 + i * 0.5, 1.72, -6.83, 0xd9a884, 1.3, 7).box(0.24, 0.07, 0.02, 1.9 + i * 0.5, 1.82, -6.72, [0x3a2a1c, 0x8d8d88, 0xc98a3a][i]);
  d.sign('HĽADAJÚ SA', 1.4, 0.24, 2.4, 2.35, -6.88, '#c8352c').lights([-2, 2.4], [-3.4], 3).lights([-3, 2], [-10], 3).window(-3.2, 0, 3, 1.4, 1, Math.PI);
  // Cell with bars on the left, office on the right
  for (let z = -7.3; z > -12.9; z -= 0.16) if (z > -8 || z < -9.4) g.bar([-1, 0, z], [-1, 2.4, z], 0.018, 0x5b6166, 5);
  g.box(0.06, 0.08, 5.9, -1, 2.4, -10, 0x5b6166);
  d.bed(-4, -12.3, 0x6b7075, 0x5b6166, 0.8).g.box(0.4, 0.42, 0.5, -4.8, 0, -8, 0xe6e8e8);
  d.desk(1, 3.4, -10.4, 0x7a5232).cabinet(1.2, 2, 0.5, 3.4, -12.7, 0x6b7a72, 0x7d8c84).sign('CELA', 0.8, 0.26, -0.3, 2.45, -9.2, '#3d4348', '#ffffff', Math.PI / 2);
  const uniform: Person['look'] = { build: 'm', top: 0x26402f, accent: 0xf4f5f5, bottoms: 0x1d2a22, lower: 'trousers', sleeves: 'long', hairStyle: 'cap', hair: 0x1d2a22 };
  d.person(-1.4, -5.3, 0, 2001, { act: 'chat', look: uniform, lines: [['Doklady! A kde máte dve svietidlá na bicykli?', 'Papers! And where are the two lights on your bicycle?'], ['Fúkneme si? Len tak, zo zvyku.', 'Shall we do a breath test? Just out of habit.']] });
  d.person(2.2, -11.3, 0, 2004, { act: 'stand', look: { ...uniform, hairStyle: 'short', beard: true, girth: 1.3 }, lines: [['Šišky sú dôkazový materiál. Preto ich ničím.', 'The doughnuts are evidence. That is why I am destroying them.']] });
  d.person(-3.6, -9.6, Math.PI / 2, 2008, { act: 'stand', look: { build: 'm', beard: true }, lines: [['Ja som len odfotil plot. Štyrikrát. Autom.', 'I only photographed the fence. Four times. With my car.']] });
  d.errand(-1.4, -3.4, { r: 1.5, icon: 'lock', sk: 'Zaplatiť pokutu a vybaviť si pokoj', en: 'Pay the fine and be left alone', price: 60, seconds: 3, does: 'forgive', title: ['VYBAVENÉ', 'SETTLED'], text: ['Pečiatka, podpis, kópia. Už ťa nikto nehľadá', 'Stamp, signature, copy. Nobody is after you any more'] });
  d.errand(2.4, -5.9, { icon: 'news', sk: 'Pozrieť si nástenku hľadaných', en: 'Look at the wanted posters', seconds: 2, title: ['TEN VĽAVO JE ZNÁMY', 'THE ONE ON THE LEFT LOOKS FAMILIAR'], text: ['Nie je to strýko z Leváru?', 'Is that not your uncle from Leváre?'] });
  d.errand(-2.7, -11.2, { r: 1.3, icon: 'lock', sk: 'Vyspať sa v cele', en: 'Sleep it off in the cell', seconds: 5, pose: 'lie', at: { x: -4, z: -12.3, y: 0.62, yaw: 0 }, hp: 60, does: 'morning', title: ['RÁNO V CELE', 'MORNING IN THE CELL'], text: ['Zadarmo a s raňajkami. Lepšie než hotel', 'Free, breakfast included. Better than the hotel'] });
}

function malavia(site: PlaceSite): void {
  const shops: [string, string, string, number, number][] = [
    // Street View (2026-07 panos gxf1Pqny7S_d0TlKjftLhw, 69_WCo7Qh7A7WlPgD2Nx7Q): silver-grey fascia, dark charcoal canopy, white/green Deichmann, royal-blue JYSK, dark Gate
    ['JYSK', '#1a438a', '#ffffff', 7703.5, 3701], ['TAKKO', '#e4002b', '#ffffff', 7711.8, 3692.9], ['DEICHMANN', '#f4f6f4', '#0a7a4b', 7731, 3673.7], ['DRÁČIK', '#f2c229', '#1f5fae', 7740, 3664.7],
    ['OKAY ELEKTRO', '#1f5fae', '#ffffff', 7695.5, 3732.6], ['dm', '#ffffff', '#7a1f6a', 7703.5, 3741], ['GATE', '#16181b', '#ffffff', 7713.5, 3751.4], ['LIBRI', '#c8772e', '#ffffff', 7735.6, 3774.4],
  ];
  const plan = (door: [number, number]): RoomPlan => ({ sk: '', en: '', b: 282546958, door, x0: -1, x1: 1, deep: 1, top: 2 });
  for (const [name, paper, ink, x, z] of shops) front(site, plan([x, z]), name, paper, ink);

  const f = openRoom(site, 'fashion', ROOMS.fashion), COLS = [0x26282b, 0xf4f5f5, 0xc8352c, 0x2b5aa0, 0xd8a86a, 0x5f7a4a, 0xe07a9a];
  if (f) {
    f.board('NEW YORKER', 6, 0.9, 0, 4.3, '#16181b', '#ffffff');
    for (const z of [-4, -7, -10]) for (const x of [-5, -1.6, 4.6]) f.clothes(x, z, 2.4, COLS);
    f.desk(3.4, 6.4, -13.4, 0x16181b, 0x3d4348).lights([-5, 0, 5], [-3, -8, -13]).window(-4.8, 0, 4.4, 2.6, 0.4, Math.PI).window(4.8, 0, 4.4, 2.6, 0.4, Math.PI);
    for (let i = 0; i < 3; i++) f.g.box(1.1, 2.1, 0.06, -6.6 + i * 1.6, 0, -14.2, 0x8a3f5c).box(0.06, 2.3, 1.7, -7.3 + i * 1.6, 0, -15.1, 0xf4f4f2);
    f.fit.solid(-5, -14.8, 5, 1.7, 2.2);
    f.sign('SKÚŠOBNÉ KABÍNKY', 3, 0.36, -5, 2.5, -14.1, '#16181b');
    f.person(4.9, -14.3, 0, 2101, { act: 'chat', look: { build: 'f', top: 0x16181b, accent: 0xf4f5f5 }, lines: [['To ti veľmi pristane! To hovorím každému.', 'That suits you so well! I say that to everybody.']] });
    f.person(-2.6, -12.8, Math.PI, 2104, { act: 'stand', look: { build: 'm' }, lines: [['Už hodinu držím kabelku.', 'I have been holding this handbag for an hour.']] });
    f.errand(-5, -13.2, { r: 2, icon: 'bag', sk: 'Vyskúšať si nové oblečenie', en: 'Try on new clothes', price: 25, does: 'dress' });
    f.venue.hours = [9, 20];
  }
  const c = openRoom(site, 'icecafe', ROOMS.icecafe);
  if (c) {
    c.board('DELIKANA EISCAFE', 4.4, 0.7, 0, 3.9, '#8a3f5c', '#ffe9d2');
    c.desk(-2.6, 2.6, -8, 0x8a3f5c, 0xf4e6d2);
    c.g.pane(3, 0.4, -0.8, 1.08, -7.7);
    for (let i = 0; i < 8; i++) c.g.box(0.32, 0.1, 0.4, -2.1 + i * 0.37, 1.08, -7.95, [0xf6e7b8, 0x6a3f28, 0xe58aa0, 0xbfe0a8, 0xf4f1e6, 0xd8a86a, 0x9a5fb0, 0xf2a03a][i]);
    c.table(-3.2, -2.4, 0xe9d3b4).table(3, -2.4, 0xe9d3b4).table(-3.2, -5.2, 0xe9d3b4).lights([-2.5, 2.5], [-3, -8]).window(-3.2, 0, 2.6, 2, 0.6, Math.PI).window(3.2, 0, 2.6, 2, 0.6, Math.PI).sign('ZMRZLINA · KÁVA · ZÁKUSKY', 4.6, 0.4, 0, 2.7, -10.9, '#8a3f5c', '#ffe9d2');
    c.bar([0, -9], 0, [[-1.6, -7.1, 'icecream'], [0, -7.1, 'coffee'], [1.6, -7.1, 'kofola']], ['Kopček alebo rovno celú vaničku?', 'A scoop, or the whole tub?'], { build: 'f', top: 0x8a3f5c, accent: 0xffe9d2 });
    c.person(3.3, -3.1, 0, 2111, { act: 'sit', child: 1.2, lines: [['Mama povedala len jeden. Toto je jeden. Veľký.', 'Mum said only one. This is one. A big one.']] });
    c.venue.hours = [9, 20];
  }
  const p = openRoom(site, 'bargain', ROOMS.bargain);
  if (p) {
    // Street View (2026-07 pano 2JtNrF-Mm_yUuG5cdbYPxg): light silver-grey panel fascia, dark charcoal overhanging canopy, sky-blue pepco sign
    p.street.box(16, 1.5, 0.35, 0, 4.1, 0.35, 0xd4d8dc);
    p.board('pepco', 4.2, 1.25, 0, 4.8, '#3a7fd5', '#ffffff').canopy(15.6, 2.2, 3.6, 0x383d42);
    for (const x of [-5.6, -2.8, 0, 2.8]) p.fit.gondola(x, -13, -5.6, Math.round(x * 9) + 200);
    p.clothes(6, -5, 2.6, COLS).clothes(6, -8, 2.6, COLS).lights([-5, 0, 5], [-3, -8, -13]).window(-4.8, 0, 4, 2.4, 0.5, Math.PI);
    p.fit.till(4.6, -2.8, 1);
    p.shop([3.4, -2], [5.4, -3], -Math.PI / 2, [[-4.2, -14.2, 'wafer'], [-1.4, -14.2, 'coffee']], { build: 'f', top: 0x1f5fae, accent: 0xffffff });
    p.person(1.4, -4.4, Math.PI, 2121, { look: { build: 'f' }, lines: [['Ďalšia sviečka a manžel ma vyhodí. Tak dve.', 'One more candle and my husband throws me out. So, two.']] });
    p.venue.hours = [9, 20];
  }
}

/** Shop window, awning and sign of a shop one cannot enter. */
function front(site: PlaceSite, r: RoomPlan, name: string, paper: string, ink: string): void {
  const b = site.map.buildings.find((q) => q.id === r.b);
  if (b) shopFront(site, b, r.door, name, paper, ink);
}

function stadium(site: PlaceSite): void {
  // Two blocks of blue seats, a tunnel between them, a dark roof with a white edge: as in the pictures the town published after the rebuilding of 2025/26
  const yaw = 0.3015 + Math.PI / 2, x = 7672.2, z = 3190.8, g = grandstand(site, x, z, yaw, { half: 23.6, deep: 8.4, rows: 5, h: 6.4, seat: 0x2359b0, wall: 0xe4e8ec, edge: 0xf6f8f9, roof: 0x3a4046, tunnel: true });
  const spot = (u: number, v: number) => { const p = g.p(u, 0, v); return { x: p[0], z: p[2] }; };
  // Buffet window beside the stand
  g.box(4.2, 2.7, 3, 27.4, 0, -4, 0xe4e8ec).box(4.6, 0.14, 4.4, 27.4, 2.7, -3.6, 0x3a4046).box(2.4, 1, 0.08, 27.4, 1.1, -2.47, 0x35505e).box(2.8, 0.06, 0.5, 27.4, 1.05, -2.3, 0x9a6a3c);
  const [p, q] = [g.p(25.3, 0, -4), g.p(29.5, 0, -4)];
  site.addWall(p[0], p[2], q[0], q[2], 3, 2.7);
  const plan = { id: 'stadium', middle: spot(0, 0), reach: 95, hours: [9, 22] as [number, number], outdoor: true, people: [] as Person[], errands: [] as typeof site.venues[number]['errands'] };
  site.venues.push(plan);
  for (let i = 0; i < 14; i++) {
    const row = i % 5, u = -20 + ((i * 7.3) % 40) + (Math.abs(-20 + ((i * 7.3) % 40)) < 1.6 ? 3 : 0);
    plan.people.push({ ...spot(u, -(row + 0.5) * 1.4 - 0.1), yaw, seed: 2200 + i * 3, act: 'sit', y: 0.4 * (row + 1), look: i % 3 ? {} : { top: 0xd8232a, accent: 0xe8772e }, lines: i === 3 ? [['Rozhodca! Okuliare!', 'Referee! Get glasses!']] : i === 7 ? [['Za mojich čias sa hralo v kopačkách po dedovi.', 'In my day we played in grandad’s boots.']] : [] });
  }
  plan.people.push({ ...spot(27.4, -3.2), yaw, seed: 2260, act: 'chat', y: 0.1, look: { build: 'f', hairStyle: 'scarf' }, lines: [['Párky, kofola, slnečnica! Šupky na zem nehádzať!', 'Hot dogs, kofola, sunflower seeds! No shells on the ground!']] });
  plan.errands.push(
    { ...spot(27.4, -1.4), r: 1.6, icon: 'basket', sk: 'Párok a slnečnica z bufetu', en: 'Hot dog and sunflower seeds', price: 4, seconds: 3, hp: 30, title: ['MNÁÁM', 'YUM'], text: ['Horčica je na tričku, tak ako má byť', 'The mustard is on your shirt, as it should be'] },
    { ...spot(8, -0.6), r: 2.4, icon: 'ball', sk: 'Sadnúť si na tribúnu a fandiť', en: 'Take a seat and cheer', seconds: 8, pose: 'sit', at: { ...spot(8, -2.2), y: 0.8, yaw }, hp: 15, title: ['ŽOLÍK DO TOHO!', 'COME ON, ŽOLÍK!'] },
    { ...spot(-24, 7), r: 2.2, icon: 'trophy', sk: 'Beh na 100 metrov', en: 'Run the 100 metres', strokes: 10, pose: 'skid', at: { ...spot(-24, 7), yaw: yaw + Math.PI / 2 }, to: spot(24, 7), away: { ...spot(24, 7), yaw: yaw + Math.PI / 2 }, earn: 15, title: ['V CIELI!', 'ACROSS THE LINE!'], text: ['Čas nemeral nikto, takže rekord', 'Nobody timed it, so it is a record'] },
  );
}

/** The château park: benches, runners, a notice board and the spring of the legend. The legend is told by the town; the place of the spring is invented. */
function park(site: PlaceSite): void {
  const { out, addWall, signs } = site, x = 7852, z = 3090;
  const w = out.at(x, z, 0.6);
  w.cyl(1.1, 1.2, 0.6, 0, 0, 0, 0x9a978e, 12).cyl(0.9, 0.9, 0.02, 0, 0.6, 0, 0x4f93b0, 12).box(1, 2.2, 0.4, 0, 0, -1.1, 0xa9a59a).box(0.6, 0.9, 0.04, 0, 1.1, -0.88, 0x2f5a94).ball(0.12, 0, 1.75, -0.86, 0xe0b792, 1.2, 7).box(1.3, 0.12, 0.7, 0, 2.2, -1.1, 0x7a4a34).bar([0, 0.9, -0.9], [0, 0.85, -0.35], 0.04, 0x8d9296, 6);
  addWall(x - 1, z, x + 1, z, 2, 1);
  const b = out.at(x + 7, z + 5, 0.4);
  b.box(2.2, 1.4, 0.08, 0, 0.8, 0, 0x6a4326).box(2.5, 0.1, 0.5, 0, 2.3, 0, 0x7a4a34);
  for (const s of [-1, 1]) b.box(0.1, 2.3, 0.1, s * 1.1, 0, 0, 0x5d3b24);
  b.box(1.9, 0.02, 0.02, 0, 1.9, 0.05, 0xe9e4da);
  shopText(signs, b, 'ZÁMOCKÝ PARK');
  addWall(...ends(b, 1.1), 0.2, 2);
  for (const [dx, dz, yaw] of [[-5, 4, 2.4], [5, -5, -0.9]] as const) {
    const q = out.at(x + dx, z + dz, yaw);
    q.box(1.8, 0.06, 0.42, 0, 0.44, 0, 0x8a5c36).box(1.8, 0.4, 0.05, 0, 0.55, -0.22, 0x8a5c36);
    for (const s of [-1, 1]) q.box(0.08, 0.46, 0.4, s * 0.75, 0, 0, 0x3d4348);
    addWall(...ends(q, 0.9), 0.4, 0.5);
  }
  const run = (r: number, s: number): NonNullable<Person['move']> => (t) => { const a = (t * s) / r; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, yaw: Math.atan2(-Math.sin(a), Math.cos(a)), pace: s }; };
  site.venues.push({
    id: 'park', middle: { x, z }, reach: 80, hours: [6, 21], outdoor: true,
    people: [
      { x, z, yaw: 0, seed: 2301, act: 'walk', move: run(9.5, 2.9), look: { tank: true, lower: 'shorts' } },
      { x: x - 4.9, z: z + 3.9, yaw: 2.4, seed: 2304, act: 'sit', look: { hairStyle: 'scarf', build: 'f' }, lines: [['V tomto strome sa vraj deťom zjavila Panna Mária. Odvtedy sa sem chodí po vodu.', 'They say the Virgin Mary appeared to children in a tree here. People have come for the water ever since.'], ['Park založili Pálffyovci. My sme zatiaľ založili len diétu.', 'The Pálffys laid out this park. All we have laid out so far is a diet.']] },
      { x: x + 8, z: z + 7, yaw: 3.4, seed: 2307, act: 'chat', lines: [['Tridsať hektárov a môj pes si vyberie moju topánku.', 'Thirty hectares, and my dog picks my shoe.']] },
    ],
    errands: [
      { x: x + 0.9, z: z + 1.4, r: 1.6, icon: 'water', sk: 'Napiť sa z prameňa', en: 'Drink from the spring', seconds: 3, hp: 35, title: ['ZÁZRAČNÁ VODA', 'MIRACULOUS WATER'], text: ['Podľa legendy lieči. Podľa hygieny na vlastné riziko', 'The legend says it heals. The health office says at your own risk'] },
      { x: x + 7.4, z: z + 6.2, r: 1.6, icon: 'news', sk: 'Prečítať tabuľu o parku', en: 'Read the board about the park', seconds: 3, title: ['ZÁMOCKÝ PARK', 'THE CHÂTEAU PARK'], text: ['Anglický park od roku 1808, založený s kaštieľom Pálffyovcov v 17. storočí, asi 30 ha', 'An English park since 1808, laid out with the Pálffy château in the 17th century, about 30 ha'] },
      { x: x + 4.3, z: z - 4.3, r: 1.7, icon: 'sun', sk: 'Oddýchnuť si na lavičke', en: 'Rest on the bench', seconds: 7, pose: 'sit', at: { x: x + 5, z: z - 5, yaw: -0.9, y: 0 }, hp: 20, title: ['TICHO A STROMY', 'QUIET AND TREES'] },
    ],
  });
}

function fuel(site: PlaceSite): void {
  station(site, { id: 'benzina', shop: BENZINA, canopy: [[6500.1, 2628.2], [6500.8, 2633.5], [6499.2, 2633.7], [6500.4, 2643.7], [6527.1, 2640.4], [6525.9, 2630.4], [6514, 2631.9], [6513.6, 2626.5]], h: 5.6, pumps: [[6505.3, 2639], [6513, 2638], [6520.7, 2637.1]], yaw: 0.12, totem: [6499.5, 2656], totemYaw: 1.45, brand: 'ORLEN', main: 0xd8232a, second: 0xf4f5f5, ink: '#ffffff', hello: ['Kaufland je oproti, ale hot dog máme lepší my.', 'Kaufland is across the road, but our hot dog is better.'] });
  station(site, { id: 'slovnaft', shop: SLOVNAFT, canopy: [[7981.4, 3954.1], [7979.2, 3974.5], [7985.8, 3975.3], [8002.8, 3958.9], [8002.9, 3947.8], [7990.4, 3946]], h: 7.2, pumps: [[7987.2, 3965], [7995, 3957.6]], yaw: 2.32, totem: [7976.5, 3972.5], totemYaw: 0.3, brand: 'SLOVNAFT', main: 0x1f8a4c, second: 0xffd200, ink: '#ffffff', hello: ['Kávu? Bodíky? Horčicu? Kofolu? Bodíky?', 'Coffee? Points? Mustard? Kofola? Points?'] });
  station(site, { id: 'stopcafe', shop: STOP, canopy: [[8050.6, 4089.2], [8056.3, 4083.6], [8066, 4093.4], [8060.6, 4099.7]], h: 5.6, pumps: [[8055.3, 4088.6], [8061.4, 4094.8]], yaw: 0.78, totem: [8052, 4104.5], totemYaw: 0.1, brand: 'ORLEN', main: 0xd8232a, second: 0xf4f5f5, ink: '#ffffff', hello: ['Stop Cafe: zastaviť, vypiť, pokračovať. V tomto poradí.', 'Stop Cafe: stop, drink, go on. In that order.'] });
  station(site, { id: 'shell', shop: SHELL, canopy: [[8309.2, 4178.6], [8317.8, 4181.6], [8310.8, 4201.3], [8302.4, 4198.4]], h: 6.4, pumps: [[8312, 4185.4], [8308.6, 4195]], yaw: -0.34, totem: [8300, 4180], totemYaw: 1.2, brand: 'SHELL', main: 0xffd200, second: 0xd8232a, ink: '#d8232a', hello: ['V-Power? Do tejto šunky? No, vaše peniaze.', 'V-Power? Into that old banger? Well, it is your money.'] });
  station(site, { id: 'tam', shop: TAM, canopy: [[8407.4, 4179.8], [8420.7, 4185.7], [8426, 4171.8], [8412.1, 4167.2]], h: 5.2, pumps: [[8418.8, 4177]], yaw: 2.77, totem: [8428, 4189], totemYaw: 0.35, brand: 'TAM', main: 0x1f4f8f, second: 0xe8772e, ink: '#ffffff', hello: ['Sprcha je vzadu, guláš vpredu. Neplietol by som si to.', 'The shower is at the back, the goulash in front. Do not mix them up.'] });
}

export const MALACKY: TownPlaces = {
  rooms: { ...ROOMS, benzina: BENZINA, slovnaft: SLOVNAFT, stopcafe: STOP, shell: SHELL, tam: TAM },
  // 8200012169: the narrow roof across the way into the churchyard; as a solid block it locked everybody in
  open: new Set([8200012169, 61516599, 8000004441, 8000004442, 8000007566, 8000007529, 8000009160, 8000009163, 8000009164, 8000009809, 8000009812, 8000005932, 8000005934]),
  signed: new Set(['Hotel Atrium', 'Lidl', 'Billa', 'Malina', 'New Yorker', 'Pepco', 'Takko Fashion', 'Deichmann', 'JYSK Malacky']),
  bare: new Set([61516599, 8000004441, 8000004442, 8000007566, 8000007529, 8000009160, 8000009163, 8000009164]),
  skins: {
    // Street View verified (2026-07 / 2022-10): Malina, Šport aréna, Lidl, Billa, OC Malavia, Pepco, New Yorker, Hospital, Petrol stations
    171005572: { wall: 0xe6e8e4, roof: 0x888c90, blank: true }, 8000005960: { wall: 0xe6e8e4, roof: 0x888c90, blank: true },
    8000005954: { wall: 0x9aa4ac, roof: 0x7c848a, blank: true }, 8000005956: { wall: 0x9aa4ac, roof: 0x7c848a, blank: true },
    8000005957: { wall: 0x9aa4ac, roof: 0x7c848a, blank: true }, 8000005959: { wall: 0x9aa4ac, roof: 0x7c848a, blank: true },
    8000005955: { wall: 0x9aa4ac, roof: 0x7c848a, blank: true }, 380671953: { wall: 0xdfe1de, roof: 0x888c90, blank: true },
    1263542215: { wall: 0xdfe1de, roof: 0x7a7e82, blank: true },
    8000005917: { wall: 0xd8dad8, roof: 0x8c9094, blank: true }, 38910344: { wall: 0xd8dad8, roof: 0x8c9094, blank: true },
    8000005919: { wall: 0xd8dad8, roof: 0x8c9094, blank: true }, 8000005916: { wall: 0xd8dad8, roof: 0x8c9094, blank: true },
    61519584: { wall: 0x949aa0, roof: 0x767c82, blank: true }, 8000005933: { wall: 0x949aa0, roof: 0x767c82, blank: true },
    8000005935: { wall: 0x949aa0, roof: 0x767c82, blank: true }, 61517219: { wall: 0x949aa0, roof: 0x767c82, blank: true },
    8000005932: { wall: 0x949aa0, roof: 0xc53d34 }, 8000005934: { wall: 0x949aa0, roof: 0xc53d34 },
    282546958: { wall: 0xc6cacd, roof: 0x787c80, blank: true }, 9000010245628: { wall: 0x9ec0dc, roof: 0x9aa0a6 },
    61520563: { wall: 0xe9ebeb, blank: true }, 365925267: { wall: 0xe9ebeb, blank: true }, 61519726: { wall: 0xe9ebeb, blank: true },
    724808769: { wall: 0xd4d8dc, roof: 0x868b90, blank: true }, 724808771: { wall: 0xd4d8dc, roof: 0x868b90, blank: true },
    335170734: { wall: 0xe9ebeb, blank: true },
    61517533: { wall: 0x5b6269, roof: 0x72777c, blank: true }, 8000001511: { wall: 0xcdd2d6, roof: 0x72777c, blank: true },
    61518415: { wall: 0xd6d7d2, roof: 0x8e9296, blank: true }, 501796542: { wall: 0xd8dcde, roof: 0x8e9296, blank: true },
  },
  build(site) {
    malina(site);
    arena(site);
    hospital(site);
    railway(site);
    markets(site);
    hotel(site);
    police(site);
    malavia(site);
    stadium(site);
    park(site);
    fuel(site);
  },
};
