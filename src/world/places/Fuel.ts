import type { Pt, PlaceSite, RoomPlan } from './Rooms';
import { openRoom } from './Rooms';
import type { Look } from '../../entities/Humanoid';
import { lettering } from '../Lettering';

/** A petrol station: where it stands and how large its roof is comes from the map and the lidar, colours and signs from the brand; pumps and shop are estimated. */
export interface Station {
  id: string;
  shop: RoomPlan;
  /** Outline and height of the roof over the pumps. Its post is each pump island. */
  canopy: Pt[];
  h: number;
  /** Middle of each pump island, and the way it runs. */
  pumps: Pt[];
  yaw: number;
  /** Board with the prices. */
  totem: Pt;
  totemYaw: number;
  brand: string;
  /** Colours: brand, second colour, writing. */
  main: number;
  second: number;
  ink: string;
  hello: [string, string];
}

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function station(site: PlaceSite, s: Station): void {
  const { out, addWall, signs } = site, w = out.at(0, 0, 0), under = s.h - 0.9;
  // Roof with a lit edge in the colours of the brand
  w.flat(s.canopy, under, 0xf1f3f3).flat(s.canopy, s.h, 0xb9bdc0);
  s.canopy.forEach((a, i) => {
    const b = s.canopy[(i + 1) % s.canopy.length];
    out.quad([a[0], under, a[1]], [b[0], under, b[1]], [b[0], s.h - 0.28, b[1]], [a[0], s.h - 0.28, a[1]], s.main);
    out.quad([a[0], s.h - 0.28, a[1]], [b[0], s.h - 0.28, b[1]], [b[0], s.h, b[1]], [a[0], s.h, a[1]], s.second);
  });
  for (const [x, z] of s.pumps) {
    const g = out.at(x, z, s.yaw);
    g.box(1.1, 0.16, 5, 0, 0, 0, 0xc9c8c2).box(0.36, under, 0.36, 0, 0, 0, 0xe4e6e6);
    for (const e of [-1.5, 1.5]) {
      g.box(0.55, 1.75, 0.95, 0, 0.16, e, 0xf0f1f1).box(0.57, 0.5, 0.97, 0, 1.4, e, s.main).box(0.58, 0.3, 0.6, 0, 1, e, 0x1d2b22).box(0.57, 0.12, 0.97, 0, 0.16, e, 0x3a3f44);
      for (const side of [-1, 1]) for (const [k, col] of [[-0.25, 0x2f8a3c], [0, 0x1d2024], [0.25, 0xd8a31f]]) g.box(0.07, 0.24, 0.1, side * 0.31, 0.72, e + k, col).bar([side * 0.32, 0.75, e + k], [side * 0.42, 0.35, e + k + 0.05], 0.015, 0x1d2024, 4);
    }
    g.cyl(0.2, 0.17, 0.6, 0, 0.16, 0.6, s.main, 9);
    const [a, b] = [g.p(0, 0, -2.3), g.p(0, 0, 2.3)];
    addWall(a[0], a[2], b[0], b[2], 0.7, 2);
  }
  // Prices of a day in 2026, invented
  const t = out.at(s.totem[0], s.totem[1], s.totemYaw);
  t.box(1.9, 6.4, 0.34, 0, 0, 0, s.main).box(1.7, 2.7, 0.36, 0, 1.5, 0, 0x16191c).box(1.9, 0.3, 0.36, 0, 0, 0, 0x5b6166);
  for (const turn of [0, Math.PI]) {
    const z = turn ? -0.2 : 0.2;
    lettering(signs, t, [s.brand], 1.7, 0.6, 0, 5.2, z, css(s.main), s.ink, turn, true, 256);
    [['95', '1.529'], ['NAFTA', '1.469'], ['LPG', '0.739']].forEach((row, i) => lettering(signs, t, row, 1.6, 0.6, 0, 3.4 - i * 0.8, z, '#16191c', '#ffd23a', turn, true, 224));
  }
  const [a, b] = [t.p(-0.95, 0, 0), t.p(0.95, 0, 0)];
  addWall(a[0], a[2], b[0], b[2], 0.4, 6);

  const d = openRoom(site, s.id, { frame: s.main, floor: 0xd3d5d4, ...s.shop });
  if (!d) return;
  const { x0, x1, deep: D, top } = s.shop, look: Partial<Look> = { top: s.main, accent: s.second, sleeves: 'short' };
  d.board(s.brand, Math.min(4.2, x1 - x0 - 1), 0.8, 0, 2.95, css(s.main), s.ink);
  d.lights([x0 / 2, x1 / 2], [-D * 0.3, -D * 0.7]);
  // Counter on the right, shelves on the left, fridges along the back wall
  const cx = x1 - 2.1;
  d.desk(cx - 1.1, cx + 1.1, -2.1, s.main, 0xe6e8e8);
  d.g.box(2.6, 1.9, 0.3, cx, 0, -3.7, 0x8d5a34);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) d.g.box(0.16, 0.3, 0.1, cx - 1.1 + i * 0.2, 0.35 + r * 0.4, -3.52, [0xc8352c, 0xe8e6df, 0x2b5aa0, 0xd8a31f, 0x3a3f44][(i * 3 + r) % 5]);
  d.sign('KÁVA', 1.1, 0.3, cx, 2.15, -3.5, '#4a2c1c');
  d.fit.fridge(x0 + 0.5, Math.min(x0 + 3.9, cx - 1.6), -D + 0.1, 5);
  for (let x = x0 + 1.4; x < cx - 2.2; x += 2.3) d.fit.gondola(x, -D + 2.2, -2.2, Math.round(x * 7) + 40);
  d.cabinet(0.8, 1.7, 0.6, x1 - 0.5, -D + 0.45, 0x26282b, 0x6a3f28);
  d.window(x0 / 2 - 0.4, 0, Math.max(1, -x0 - 2.2), top - 1.6, 0.7, Math.PI);
  d.shop([cx, -1.4], [cx, -2.9], 0, [[x1 - 0.7, -D + 1.4, 'coffee'], [x0 + 2.2, -D + 1.6, 'kofola'], [x0 + 0.7, -1.6, 'baguette']], look);
  d.g.box(0.9, 1.2, 0.5, x0 + 0.55, 0, -0.75, 0xe6e8e8).box(0.8, 0.35, 0.4, x0 + 0.55, 1.2, -0.75, 0xc9a36c);
  d.fit.solid(x0 + 0.55, -0.75, 0.9, 0.5, 1.5);
  d.venue.hours = [0, 24];
  d.person(cx - 2.2, -1.2, Math.PI * 0.8, 1300 + s.id.length * 17, { act: 'chat', lines: [s.hello, ['Za mlada som natankoval za sto korún a ešte zvýšilo na horčicu.', 'When I was young I filled up for a hundred crowns and had change for a hot dog.']] });
}
