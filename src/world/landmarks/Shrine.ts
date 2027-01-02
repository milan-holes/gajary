import { closestOnSegment } from '../Footprint';
import type { Landmark, Pt } from './Landmark';
import { arch, block, sides } from './Landmark';

/**
 * Small baroque chapel with an open arched front, as the shrines on the way to the Holy Well in Marianka. Outline and height are those of the map; the pale front with one
 * big arch and the dark gabled roof are seen in the aerial photo, the painting inside is a guess; `ROOF` where Street View shows another
 * one. `to` is a point on the path it looks at.
 */
export const shrine = (to: Pt, robe = 0x3f6fae, ROOF = 0x54483e): Landmark => (b, kit) => {
  const all = sides(kit, b.pts), d = (i: number) => closestOnSegment(to[0], to[1], all[i].a, all[i].b).d, f = all.reduce((m, _, i) => (d(i) < d(m) ? i : m), 0), front = all[f];
  const WALL = 0xf4ecd8, TRIM = 0xffffff, W = front.length / 2, deep = (b.area || front.length ** 2) / front.length, R = Math.max(4.4, b.h), E = R - W * 0.95, g = front.g;
  block(kit, b.pts, E, WALL, ROOF);
  for (const s of [-1, 1]) kit.quad(g.p(s * (W + 0.3), E - 0.15, 0.3), g.p(s * (W + 0.3), E - 0.15, -deep - 0.3), g.p(0, R, -deep - 0.3), g.p(0, R, 0.3), ROOF);
  for (const z of [0.02, -deep - 0.02]) kit.quad(g.p(-W, E, z), g.p(W, E, z), g.p(0, R - 0.1, z), g.p(0, R - 0.1, z), WALL);
  for (const s of [-1, 1]) g.box(0.34, E, 0.12, s * (W - 0.2), 0, 0.05, TRIM);
  g.box(W * 2 + 0.3, 0.22, 0.3, 0, E - 0.2, 0.08, TRIM).box(0.07, 0.8, 0.07, 0, R, 0, 0xd8b04a).box(0.42, 0.07, 0.07, 0, R + 0.45, 0, 0xd8b04a);
  const w = Math.min(2.2, W * 1.15), h = Math.min(E - 0.35, 3);
  arch(kit, g, 0, 0.15, 0.06, w + 0.4, h + 0.2, TRIM);
  arch(kit, g, 0, 0.25, 0.09, w, h, 0xcdbf9f);
  // Painting of a figure in a robe over a little altar
  arch(kit, g, 0, 1.05, 0.12, w * 0.62, h - 1.1, 0x8fb0c8);
  g.cyl(0.24, 0.1, 0.8, 0, 1.1, 0.14, robe, 8).ball(0.1, 0, 2, 0.16, 0xe3bd9a, 1.15, 7).box(w * 0.8, 0.65, 0.3, 0, 0.25, 0.2, 0xb9b4a6);
  for (const s of [-1, 1]) g.cyl(0.04, 0.04, 0.16, s * 0.35, 0.9, 0.26, 0xc8352c, 6).ball(0.03, s * 0.35, 1.1, 0.26, 0xffcf5a, 1.5, 5);
};
