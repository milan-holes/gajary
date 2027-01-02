import type { GroundPlan } from '../Stadium';
import type { Rink } from '../Ice';
import { iceSheet } from './IceHall';
import { lettering } from '../Lettering';
import { openRoom, type PlaceSite, type RoomPlan, type TownPlaces } from './Rooms';
import { buildMall, mallRoom } from './Mall';
import { VIVO } from './Malls';

type Pt = [number, number];

/**
 * Rooms and grounds of Bratislava – Nové Mesto. Outlines are measured, the pitch and the ring of the national stadium after the aerial photo. Published (see the wiki): the stadium was opened in
 * March 2019 and holds 22,500, the arena was built in 1940 and rebuilt for the world championship of 2011, Kuchajda used to be a gravel pit. Insides, prices and everybody one meets are invented.
 */
const ROOMS = {
  arena: { sk: 'Zimný štadión Ondreja Nepelu', en: 'Ondrej Nepela ice arena', b: 22723269, door: [15588.9, 34164.8], w: 3.6, x0: -24, x1: 24, deep: 84, top: 11, wall: 0x24385c, floor: 0x5b6472, ceiling: 0xcfd4d8 },
  belasi: { sk: 'Šport Pub U Belasých', en: 'U Belasých sports pub', b: 22751861, door: [15815.6, 33403.6], x0: -6, x1: 6, deep: 9, top: 3, floor: 0x6f543c, wall: 0xbcdcf0, frame: 0x2f6fae },
} satisfies Record<string, RoomPlan>;

/** The national stadium: middle of the pitch and way of play from the aerial photo, a metre or two exact. */
export const TEHELNE_POLE: GroundPlan = { x: 15705, z: 33770.7, yaw: 1.026, halfLength: 52.5, halfWidth: 34, shelters: [[15734.2, 33745.6, 6], [15713.7, 33733.2, 6]] };

/** The rink of the arena: it lies from the door into the hall. */
const ICE_Z = -43;
export const NEPELA_RINK: Rink = (() => {
  // Same frame as the room: the wall looks south-west
  const l = Math.hypot(45.65, 75.81), nx = -75.81 / l, nz = 45.65 / l;
  return { id: 'arena', x: 15588.9 + nx * (ICE_Z - 0.35), z: 34164.8 + nz * (ICE_Z - 0.35), yaw: Math.atan2(nx, nz), halfLength: 28, halfWidth: 13.4, indoor: true };
})();

/** Swept on the lake when it freezes. */
export const KUCHAJDA_RINK: Rink = { id: 'kuchajda', x: 16240, z: 33005, yaw: 1, halfLength: 20, halfWidth: 10 };

const SKY = 0x7fb9e6, WHITE = 0xf4f6f8, CONCRETE = 0xb6b5af, GLASS = 0x2b3640;

/** Inner edge of the stands from the middle of the pitch, their depth, and half the width of the four ways in: after the aerial photo. The roof is 30 m high (survey from the air). */
const BOWL = { across: 39.6, along: 57.5, rows: 21, tread: 1.15, rise: 0.6, first: 0.4, gate: 2.6, outer: 26.5, roof: 30 };

/** Outline `t` metres outside the front row: a rectangle with round corners, cut open at the middle of every side. */
function ringAt(t: number): { at: Pt; side: number }[] {
  const { across: A, along: B, gate } = BOWL, r = 7, out: { at: Pt; side: number }[] = [];
  const corner = (sx: number, sz: number, from: number, side: number) => {
    for (let i = 0; i <= 5; i++) {
      const a = from + (i / 5) * (Math.PI / 2);
      out.push({ at: [sx * (A - r) + Math.cos(a) * (r + t), sz * (B - r) + Math.sin(a) * (r + t)], side });
    }
  };
  // Four pieces, each from one gate round a corner to the next
  const pieces: [number, number, Pt, Pt][] = [[1, 1, [A + t, gate], [gate, B + t]], [-1, 1, [-gate, B + t], [-A - t, gate]], [-1, -1, [-A - t, -gate], [-gate, -B - t]], [1, -1, [gate, -B - t], [A + t, -gate]]];
  pieces.forEach(([sx, sz, a, b], q) => {
    out.push({ at: a, side: q });
    corner(sx, sz, q * (Math.PI / 2), q);
    out.push({ at: b, side: q });
  });
  return out;
}

function stadium(site: PlaceSite): void {
  const { out, addWall, platforms } = site, { x, z, yaw } = TEHELNE_POLE, g = out.at(x, z, yaw), { across: A, along: B, rows, tread, rise, first, gate, outer, roof } = BOWL;
  const solid = (a: Pt, b: Pt, h: number) => { const [p, q] = [g.p(a[0], 0, a[1]), g.p(b[0], 0, b[1])]; addWall(p[0], p[2], q[0], q[2], 0.25, h); };
  /** Something between two heights along the whole ring. */
  const band = (t0: number, y0: number, t1: number, y1: number, col: (i: number, side: number) => number) => {
    const [a, b] = [ringAt(t0), ringAt(t1)];
    for (let i = 1; i < a.length; i++) if (a[i].side === a[i - 1].side) out.quad(g.p(a[i - 1].at[0], y0, a[i - 1].at[1]), g.p(a[i].at[0], y0, a[i].at[1]), g.p(b[i].at[0], y1, b[i].at[1]), g.p(b[i - 1].at[0], y1, b[i - 1].at[1]), col(i, a[i].side));
  };
  for (let r = 0; r < rows; r++) {
    const t = r * tread, y = first + r * rise, seat = (r >> 2) % 2 ? WHITE : SKY;
    band(t, r ? y - rise : 0, t, y, () => 0x9a9993);
    band(t, y, t + tread, y, () => CONCRETE);
    band(t + 0.5, y + 0.02, t + 0.5, y + 0.44, () => seat);
    band(t + 0.5, y + 0.44, t + 0.9, y + 0.5, () => seat);
  }
  const top = first + (rows - 1) * rise, deep = rows * tread;
  band(deep, top, outer, top, () => 0x8f8e89);
  // Cheeks of the ways in
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const t = r * tread, y = first + r * rise;
      g.box(0.1, y, tread, s * gate, 0, e * (B + t + tread / 2), CONCRETE).box(tread, y, 0.1, e * (A + t + tread / 2), 0, s * gate, CONCRETE);
    }
    solid([s * (gate + 0.05), e * B], [s * (gate + 0.05), e * (B + outer)], roof);
    solid([e * A, s * (gate + 0.05)], [e * (A + outer), s * (gate + 0.05)], roof);
    g.box(0.12, top, outer - deep, s * gate, 0, e * (B + (deep + outer) / 2), CONCRETE).box(outer - deep, top, 0.12, e * (A + (deep + outer) / 2), 0, s * gate, CONCRETE);
  }
  // Front: glass below, white fins above it
  const shell = ringAt(outer);
  band(outer, 0, outer, 4.2, () => GLASS);
  band(outer, 4.2, outer, 5, () => WHITE);
  band(outer, 5, outer, roof - 1.5, () => 0x59646c);
  band(outer, roof - 1.5, outer, roof, () => WHITE);
  for (let i = 1; i < shell.length; i++) if (shell[i].side === shell[i - 1].side) {
    const [[ax, az], [bx, bz]] = [shell[i - 1].at, shell[i].at], l = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax);
    solid([ax, az], [bx, bz], roof);
    for (let k = 0, n = Math.max(1, Math.round(l / 3.4)); k < n; k++) g.box(0.35, roof - 1.5, 0.9, ax + ((bx - ax) * (k + 0.5)) / n, 0, az + ((bz - az) * (k + 0.5)) / n, 0xdfe3e6, 0, turn);
  }
  // Lintels over the ways in
  for (const e of [-1, 1]) {
    g.box(gate * 2 + 0.6, roof - 4.2, 0.4, 0, 4.2, e * (B + outer), WHITE).box(0.4, roof - 4.2, gate * 2 + 0.6, e * (A + outer), 4.2, 0, WHITE);
    lettering(site.signs, g, ['VSTUP'], 3.4, 0.9, 0, 4.9, e * (B + outer + 0.28), '#f4f6f8', '#1f4f8a', e > 0 ? 0 : Math.PI, false, 256);
    lettering(site.signs, g, ['NÁRODNÝ FUTBALOVÝ ŠTADIÓN'], 30, 2.1, e * (A + outer + 0.95), 12, 0, '#59646c', '#ffffff', (e * Math.PI) / 2, false, 1024);
  }
  // Roof: white ring, grey in the north-west, clear at its inner edge; the gates are under it as well
  const lid = (a: Pt[], y: [number, number, number, number], col: number) => out.quad(g.p(a[0][0], y[0], a[0][1]), g.p(a[1][0], y[1], a[1][1]), g.p(a[2][0], y[2], a[2][1]), g.p(a[3][0], y[3], a[3][1]), col);
  for (const [t0, t1, y0, y1, clear] of [[1.5, 9, roof - 1.6, roof - 0.9, true], [9, outer + 1, roof - 0.9, roof + 0.4, false]] as const) {
    const [a, b] = [ringAt(t0), ringAt(t1)];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length, mid = (a[i].at[1] + a[j].at[1]) / 2;
      lid([a[i].at, a[j].at, b[j].at, b[i].at], [y0, y0, y1, y1], clear ? 0x93a5b0 : mid < -B + 6 ? 0x7d878e : WHITE);
      if (i % 2) g.bar([a[i].at[0], y0 - 0.25, a[i].at[1]], [b[i].at[0], y1 - 0.25, b[i].at[1]], 0.14, 0x8d9296, 5);
    }
  }
  // One walks on the straight parts, the corners are closed
  const straight = (px: number, pz: number, turn: number, hw: number) => {
    const at = g.p(px, 0, pz);
    platforms.push({ x: at[0], z: at[2], yaw: yaw + turn, hw, hd: deep / 2, y0: first, y1: top, steps: rows });
  };
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    const long = (B - 7 - gate) / 2, short = (A - 7 - gate) / 2;
    straight(e * (A + deep / 2), s * (gate + long), (-e * Math.PI) / 2, long);
    straight(s * (gate + short), e * (B + deep / 2), e > 0 ? Math.PI : 0, short);
    solid([e * (A - 7), s * B], [e * (A - 7), s * (B + outer)], roof);
    solid([e * A, s * (B - 7)], [e * (A + outer), s * (B - 7)], roof);
    solid([e * (A - 7), s * B], [e * (A - 2), s * (B - 2)], 2);
    solid([e * (A - 2), s * (B - 2)], [e * A, s * (B - 7)], 2);
  }
  const p = g.p(0, 0, B + outer + 7), q = g.p(-2.4, 0, B + outer + 6), r = g.p(2.2, 0, B + outer + 6.4);
  site.venues.push({ id: 'stadium', middle: { x: p[0], z: p[2] }, reach: 110, hours: [9, 23], outdoor: true,
    people: [
      { x: q[0], z: q[2], yaw: yaw + 1, seed: 9401, act: 'chat', look: { build: 'm', top: SKY, accent: WHITE, girth: 1.15 }, lines: [['Starý štadión zbúrali, nový stavali roky. My sme medzitým fandili v duchu.', 'They pulled down the old stadium and took years to build the new one. Meanwhile we supported in spirit.']] },
      { x: r[0], z: r[2], yaw: yaw - 1.2, seed: 9404, act: 'stand', look: { build: 'm', hairStyle: 'cap', top: 0xe8b53c, accent: 0x26292d }, lines: [['Dáždnik nie, fľaša nie, svokra áno. Vraj je to zbraň, ale v predpise nie je.', 'No umbrella, no bottle, mother-in-law allowed. Some say she is a weapon, but the rules do not mention her.']] },
    ],
    errands: [{ x: p[0], z: p[2], r: 1.9, icon: 'ball', sk: 'Skandovať s belasými', en: 'Chant with the Sky Blues', strokes: 8, pose: 'throw', hp: 15, title: ['HLAS V TRAPE', 'VOICE GONE'], text: ['Gól nepadol, ale susedia z Troch veží ťa počuli.', 'No goal was scored, but the neighbours in the Three Towers heard you.'] }] });
}

function arena(site: PlaceSite): void {
  const d = openRoom(site, 'arena', ROOMS.arena);
  if (!d) return;
  const { g } = d, NAVY = 0x22314f;
  d.board('ZIMNÝ ŠTADIÓN ONDREJA NEPELU', 22, 1.7, 0, 7.6, '#1d2c4a', '#ffffff').canopy(9, 3.4, 3.3, 0x2c3035);
  for (let x = -30; x <= 30; x += 2.4) if (Math.abs(x) > 2.6) d.street.box(2.2, 3, 0.06, x, 0.3, 0.38, GLASS).box(0.1, 3.4, 0.14, x + 1.2, 0, 0.4, 0xb4b9bd);
  // Foyer
  d.partition([-24, -11], [24, -11], NAVY, [[24, 3.4]], 4.4).desk(-13, -6, -7, 0x2f6fae, 0x26282b).sign('POŽIČOVŇA KORČÚĽ', 4.6, 0.6, -9.5, 2.9, -10.85, '#f2c229', '#1d2c4a').sign('ĽAD', 1.6, 0.6, 0, 2.5, -10.85, '#4fb3d9', '#ffffff');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) g.box(0.12, 0.2, 0.28, -12.6 + i * 0.55, 0.75 + r * 0.45, -10.6, 0x16181b).box(0.02, 0.05, 0.3, -12.6 + i * 0.55, 0.7 + r * 0.45, -10.6, 0xd9dcde);
  // Cabinet with the cup, which is a copy
  d.cabinet(2.6, 2, 0.5, 9, -10.5, 0x26292d, 0xcfe6f2);
  g.cyl(0.16, 0.24, 0.3, 9, 2, -10.5, 0xe0b646, 10).cyl(0.24, 0.1, 0.5, 9, 2.3, -10.5, 0xe0b646, 10).ball(0.2, 9, 2.95, -10.5, 0xe0b646, 1, 9);
  d.sign(['MAJSTRI SVETA 2002', '(KÓPIA. ORIGINÁL JE LEPŠÍ.)'], 3.4, 0.7, 13.4, 1.6, -10.85, '#1d2c4a', '#f2c229').lights([-18, -6, 6, 18], [-5], 6).table(16, -4).table(19.4, -6.4);
  iceSheet(site, d, NEPELA_RINK, 0, ICE_Z, { across: 0, band: 0x2f6fae, deep: true });
  // Stands on both long sides
  for (const s of [-1, 1] as const) {
    for (let r = 0; r < 7; r++) {
      const x = s * (16.2 + r), y = 0.45 * (r + 1);
      g.box(1, y, 52, x, 0, ICE_Z, r % 2 ? 0x8d9296 : 0x9aa0a4);
      for (let i = 0; i < 88; i++) if (Math.abs(i - 43.5) > 2) g.box(0.4, 0.05, 0.44, x - s * 0.1, y + 0.36, ICE_Z - 25.4 + i * 0.584, (r + (i >> 3)) % 2 ? 0x2f6fae : WHITE).box(0.05, 0.34, 0.44, x + s * 0.1, y + 0.4, ICE_Z - 25.4 + i * 0.584, (r + (i >> 3)) % 2 ? 0x2f6fae : WHITE);
    }
    const m = d.at(s * 19.2, ICE_Z);
    site.platforms.push({ x: m.x, z: m.z, yaw: d.yaw - (s * Math.PI) / 2, hw: 26, hd: 3.5, y0: d.F + 0.45, y1: d.F + 3.15, steps: 7 });
  }
  // Cube over the middle, girders, lamps
  g.box(4, 2.4, 4, 0, 7.2, ICE_Z, 0x111418);
  for (let q = 0; q < 4; q++) d.sign(['DOMÁCI 2 : 2 HOSTIA'], 3.7, 0.7, Math.round(Math.sin((q * Math.PI) / 2)) * 2.06, 8.3, ICE_Z + Math.round(Math.cos((q * Math.PI) / 2)) * 2.06, '#111418', '#ffd23a', (q * Math.PI) / 2);
  for (let z = -16; z > -82; z -= 8) {
    g.box(47.6, 0.16, 0.16, 0, 10.6, z, 0x8d9296).box(47.6, 0.16, 0.16, 0, 9.6, z, 0x8d9296);
    for (let x = -23; x < 23; x += 2.3) g.bar([x, 9.7, z], [x + 1.15, 10.6, z], 0.04, 0x8d9296, 4);
  }
  d.lights([-18, -9, 0, 9, 18], [-20, -32, -54, -66, -78], 9.5);
  d.person(-9.5, -8.2, 0, 9421, { act: 'chat', look: { build: 'f', top: 0x1d2c4a, accent: 0xf2c229 }, lines: [['Číslo štyridsaťtri? Máme jednu ľavú a jednu hokejovú. Spolu je to pár.', 'Size forty-three? We have a left one and a hockey one. Together they make a pair.']] });
  d.person(1.2, -13, Math.PI, 9424, { act: 'stand', look: { build: 'm', beard: true, girth: 1.2, top: 0x2f6fae }, lines: [['V dvetisícdruhom sme boli majstri sveta. Hovorím to každý deň, aby sa nezabudlo.', 'In two thousand and two we were world champions. I say it every day so that nobody forgets.']] });
  for (let i = 0; i < 5; i++) d.person(0, ICE_Z, 0, 9430 + i * 3, { act: 'walk', child: i % 2 ? 1.35 : undefined, look: { sleeves: 'long', hairStyle: i % 2 ? 'cap' : 'short' }, pose: (b, t) => b.skate(t * 1.4, 0.7, 0.016, false),
    move: (t) => { const a = (t * (3.2 + (i % 3) * 0.6)) / 15 + i, rx = 9.4 - i, rz = 21 - i * 2.3; return { ...d.at(Math.cos(a) * rx, ICE_Z + Math.sin(a) * rz), yaw: d.yaw + Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), pace: 3.4 }; },
    lines: i === 1 ? [['Nepela bol olympijský víťaz. Ja som dnes spadol len sedemkrát!', 'Nepela was an Olympic champion. I have fallen only seven times today!']] : [] });
  d.errand(-9.5, -5.6, { r: 1.6, icon: 'skate', sk: 'Nabrúsiť korčule', en: 'Have your skates sharpened', price: 3, seconds: 3, hp: 5, title: ['KORČULE AKO BRITVA', 'SKATES LIKE RAZORS'], text: ['Ľad je rovno pred tebou — korčule sa obujú samy', 'The ice is straight ahead; the skates go on by themselves'] });
  d.errand(9, -8.8, { r: 1.5, icon: 'trophy', sk: 'Odfotiť sa s pohárom', en: 'Have your picture taken with the cup', price: 2, seconds: 4, pose: 'photo', title: ['BONDRA STRIEĽA, GÓL!', 'BONDRA SHOOTS, GOAL!'], text: ['Zase ti behá mráz po chrbte. Alebo je to klimatizácia.', 'Shivers down your spine again. Or it is the air conditioning.'] });
  d.venue.hours = [6, 23];
}

function pub(site: PlaceSite): void {
  const d = openRoom(site, 'belasi', ROOMS.belasi);
  if (!d) return;
  const { g } = d;
  d.board('ŠPORT PUB U BELASÝCH', 5, 0.7, 0, 3.1, '#2f6fae', '#ffffff');
  d.desk(1, 5.4, -6, 0x2f6fae, 0x8a5c36).table(-3.8, -2.4).table(-3.8, -6).lights([-3, 3], [-2.6, -6.4], 2.9).cabinet(3, 1.9, 0.35, 3.2, -8.7, 0x2f6fae, 0xcfe6f2);
  // Television and scarves
  g.box(1.7, 1, 0.08, -3.8, 1.7, -8.9, 0x15181b).box(1.55, 0.85, 0.02, -3.8, 1.78, -8.85, 0x4f8a4a);
  for (let i = 0; i < 6; i++) g.box(0.05, 0.2, 1, -5.92, 2.2, -1.6 - i * 1.15, i % 2 ? WHITE : SKY);
  d.bar([3.2, -7.3], 0, [[1.8, -4.9, 'beer'], [2.9, -4.9, 'kofola'], [4, -4.9, 'spirit'], [5, -4.9, 'coffee']], ['Dnes pivo za výhru. Zajtra za prehru. Dôvod sa nájde vždy.', 'Beer for a win today. For a defeat tomorrow. There is always a reason.'], { build: 'm', top: SKY, accent: WHITE });
  d.person(-3.5, -3.1, 0, 9441, { act: 'sit', look: { build: 'm', girth: 1.25, top: SKY }, lines: [['Keby ma tréner počúvol, sme v Lige majstrov. Volám mu každý pondelok.', 'If the coach listened to me, we would be in the Champions League. I ring him every Monday.']] });
  d.person(-3.5, -6.7, 0, 9444, { act: 'sit', look: { build: 'm', glasses: true }, lines: [['Ja som z Trnavy. Pst.', 'I am from Trnava. Shh.']] });
  d.errand(-2, -7.6, { r: 1.4, icon: 'ball', sk: 'Hádať sa o ofsajd', en: 'Argue about an offside', seconds: 6, pose: 'throw', hp: 5, title: ['BOL TO OFSAJD!', 'IT WAS OFFSIDE!'], text: ['V telke išla reklama na prací prášok. Nikomu to neprekážalo.', 'The television was showing a washing powder advert. Nobody minded.'] });
  d.venue.hours = [10, 24];
}

/** Shopping centre, office, lake and station. */
function outdoors(site: PlaceSite): void {
  site.venues.push({ id: 'vivo', middle: { x: 15846, z: 33282 }, reach: 80, hours: [9, 21], outdoor: true,
    people: [{ x: 15848, z: 33284.5, yaw: -2, seed: 9501, act: 'stand', look: { build: 'm', girth: 1.1 }, lines: [['Pre mňa je to navždy Polus. A moje auto je navždy na druhom podzemnom.', 'To me it will always be Polus. And my car will always be on level minus two.']] }],
    errands: [{ x: 15845, z: 33281, r: 1.8, icon: 'car', sk: 'Hľadať auto v podzemnej garáži', en: 'Look for a car in the underground garage', seconds: 9, earn: 14, title: ['NAŠIEL SI SA!', 'FOUND IT!'], text: ['Stálo vonku. Majiteľ dal desať eur a prisahu mlčanlivosti.', 'It was parked outside. The owner paid and made you swear silence.'] }] });
  site.venues.push({ id: 'office', middle: { x: 15800, z: 33331 }, reach: 80, hours: [7, 17], outdoor: true,
    people: [
      { x: 15802.4, z: 33332, yaw: 2.6, seed: 9511, act: 'stand', look: { build: 'f', hairStyle: 'scarf', glasses: true }, lines: [['Lístok číslo dvestoštyri. Volajú dvanástku. Prišla som v pondelok.', 'Ticket two hundred and four. They are calling number twelve. I came on Monday.']] },
      { x: 15804.2, z: 33333.2, yaw: 2.7, seed: 9514, act: 'stand', look: { build: 'm', beard: true }, lines: [['Ja čakám na tlačivo, na ktorom sa žiada o tlačivo.', 'I am waiting for the form with which one applies for the form.']] },
    ],
    errands: [{ x: 15800, z: 33331.4, r: 1.7, icon: 'office', sk: 'Vybaviť pečiatku na miestnom úrade', en: 'Get a stamp at the borough office', price: 1, seconds: 9, title: ['OBEDŇAJŠIA PRESTÁVKA', 'LUNCH BREAK'], text: ['Pečiatku máš. Na papieri, že si tu nebol.', 'You have your stamp. On a paper saying you were never here.'] }] });
  const t = site.out.at(16183, 32925, 0.6);
  // Towel, parasol and a sign of the lifeguard
  t.box(0.9, 0.03, 1.9, 1.6, 0.02, 0, 0xd8433a).cyl(0.03, 0.03, 2.1, 2.5, 0, 0.3, 0xf4f1e6, 6).cyl(1.3, 0.05, 0.5, 2.5, 1.9, 0.3, 0xf2c229, 10);
  site.venues.push({ id: 'kuchajda', middle: { x: 16183, z: 32925 }, reach: 90, hours: [7, 21], outdoor: true,
    people: [
      { x: 16186.4, z: 32924.4, yaw: 0.3, seed: 9521, act: 'chat', look: { build: 'f', glasses: true }, lines: [['Kuchajda je vraj z nemeckého Kuhheide, kravská pastva. Podľa deky vedľa sa veľa nezmenilo.', 'Kuchajda is said to come from German Kuhheide, a cow pasture. Judging by the blanket next to ours, little has changed.']] },
      { x: 16179.6, z: 32926.4, yaw: 0.8, seed: 9524, act: 'sip', look: { build: 'm', tank: true, lower: 'shorts' }, lines: [['V lete sa kúpem, v zime korčuľujem. Na tom istom mieste. Stačí trafiť mesiac.', 'In summer I swim, in winter I skate. In the same spot. You only have to get the month right.']] },
    ],
    errands: [{ x: 16182, z: 32923, r: 1.8, icon: 'sun', sk: 'Rozložiť si deku na Kuchajde', en: 'Spread a blanket at Kuchajda', seconds: 8, pose: 'lie', hp: 30, title: ['MORE NA TRNAVSKEJ', 'THE SEA ON A TRAM LINE'], text: ['Električka hučí ako príboj, keď zavrieš oči. A uši.', 'The tram sounds like the surf if you close your eyes. And your ears.'] }] });
  site.venues.push({ id: 'platform', middle: { x: 16384, z: 32878 }, reach: 80, hours: [4, 24], outdoor: true,
    people: [{ x: 16386, z: 32880, yaw: -2, seed: 9531, act: 'stand', look: { build: 'm', hairStyle: 'cap', top: 0x22304a }, lines: [['Dunajská Streda nastupovať! Kto chcel Trenčín, je na zlej stanici a asi aj v zlom živote.', 'All aboard for Dunajská Streda! Whoever wanted Trenčín is at the wrong station and maybe in the wrong life.']] }],
    errands: [{ x: 16383, z: 32881, r: 1.6, icon: 'train', sk: 'Zistiť, kedy ide vlak', en: 'Find out when the train leaves', seconds: 4, title: ['BRATISLAVA-NOVÉ MESTO', 'BRATISLAVA-NOVÉ MESTO'], text: ['Mešká päť minút. To je tu presne.', 'Five minutes late. That counts as on time here.'] }] });
}

export const NOVE_MESTO: TownPlaces = {
  rooms: { ...ROOMS, 'vivo-mall': mallRoom(VIVO) },
  open: new Set(),
  bare: new Set(),
  signed: new Set(['Šport Pub U Belasých', 'Plzenská Piváreň na Zimáku']),
  build(site) {
    buildMall(site, VIVO);
    stadium(site);
    arena(site);
    pub(site);
    outdoors(site);
  },
};
