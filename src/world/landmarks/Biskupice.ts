import type { Decor } from '../places/Decor';
import { lettering } from '../Lettering';
import { ends } from '../places/Fronts';
import type { PlaceSite } from '../places/Rooms';

/** Middle of the fenced green square on the plaza, out of the aerial photo. */
export const COLUMN = { x: 21174.3, z: 38032 } as const;

const STONE = 0xd9d0b8, SHADE = 0xbcb197, GOLD = 0xd8b04a, IRON = 0x2f3438;

/**
 * Column of the Virgin Mary and the Holy Trinity of 1730 (published). That it is the pale monument behind a square fence on the plaza is concluded from the aerial photo; its height and figures
 * are a guess after other columns of that time.
 */
export function trinityColumn(site: PlaceSite): void {
  const g = site.out.at(COLUMN.x, COLUMN.z, 0.86), R = 4.1;
  for (const turn of [0, 1, 2, 3]) {
    const s = site.out.at(...(([x, , z]) => [x, z] as [number, number])(g.p(Math.sin((turn * Math.PI) / 2) * R, 0, Math.cos((turn * Math.PI) / 2) * R) as [number, number, number]), 0.86 + (turn * Math.PI) / 2);
    s.box(R * 2, 0.25, 0.3, 0, 0, 0, SHADE).box(R * 2, 0.05, 0.05, 0, 1.05, 0, IRON);
    for (let i = 0; i <= 18; i++) s.box(0.04, i % 6 ? 0.85 : 1, 0.04, -R + (i / 18) * R * 2, 0.25, 0, IRON);
    site.addWall(...ends(s, R), 0.25, 1.1);
  }
  g.box(R * 2 - 0.4, 0.06, R * 2 - 0.4, 0, 0.02, 0, 0x6f8a4a);
  for (const [w, y, h] of [[2.9, 0, 0.35], [2.3, 0.35, 0.3], [1.5, 0.65, 1.7], [1.8, 2.35, 0.2]]) g.box(w, h, w, 0, y, 0, h > 1 ? STONE : SHADE);
  lettering(site.signs, g, ['1730'], 0.9, 0.4, 0, 1.2, 0.77, '#d9d0b8', '#4a4030', 0, false, 160);
  g.cyl(0.42, 0.34, 3.6, 0, 2.55, 0, STONE, 12).box(1, 0.3, 1, 0, 6.15, 0, SHADE);
  // Clouds, father and son on them, the dove in a golden wreath of rays; Mary lower down before the shaft
  for (const [x, z] of [[-0.3, 0.1], [0.3, 0.1], [0, -0.2]]) g.ball(0.34, x, 6.6, z, 0xe6dfcc, 1, 8);
  for (const s of [-1, 1]) g.cyl(0.24, 0.12, 0.8, s * 0.32, 6.75, 0, STONE, 8).ball(0.14, s * 0.32, 7.68, 0, STONE, 1.1, 8);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.bar([0, 8.2, 0], [Math.cos(a) * 0.5, 8.2 + Math.sin(a) * 0.5, 0], 0.03, GOLD, 4); }
  g.ball(0.13, 0, 8.2, 0.04, 0xffffff, 0.8, 8);
  g.cyl(0.26, 0.13, 1.1, 0, 2.55, 0.66, STONE, 8).ball(0.14, 0, 3.8, 0.66, STONE, 1.1, 8);
  for (const s of [-1, 1]) g.cyl(0.13, 0.1, 0.35, s * 1, 0.65, 1, 0xb8342c, 7).plant('shrub', s * 2.9, 0, 2.9, 0.9, 0.8);
  site.addWall(...ends(g, 1.1), 2.2, 8);
}

/** Shelves, drawers and scales of a general store of old, along the back wall at `z`. */
export function oldStore(d: Decor, x0: number, x1: number, z: number): void {
  const { g } = d, l = x1 - x0, m = (x0 + x1) / 2, OAK = 0x6a4326, LIGHT = 0x8a5c36;
  g.box(l, 2.5, 0.4, m, 0, z, OAK);
  for (let r = 0; r < 4; r++) for (let i = 0, n = Math.floor(l / 0.42); i < n; i++) g.box(0.36, 0.22, 0.05, x0 + 0.25 + i * 0.42, 0.08 + r * 0.27, z + 0.21, LIGHT).ball(0.025, x0 + 0.25 + i * 0.42, 0.19 + r * 0.27, z + 0.26, GOLD, 1, 5);
  for (let r = 0; r < 3; r++) {
    g.box(l, 0.04, 0.34, m, 1.2 + r * 0.42, z + 0.3, LIGHT);
    for (let i = 0, n = Math.floor(l / 0.3); i < n; i++) {
      const x = x0 + 0.2 + i * 0.3, k = (i * 7 + r * 3) % 5;
      if (k < 3) g.cyl(0.09, 0.09, 0.24, x, 1.24 + r * 0.42, z + 0.34, [0xb8342c, 0x2f5a4a, 0xc9a24a][k], 8);
      else g.box(0.2, 0.26, 0.14, x, 1.24 + r * 0.42, z + 0.34, k > 3 ? 0xe6dcc0 : 0x2f4a7a);
    }
  }
  d.fit.solid(m, z, l, 0.6, 2.5);
}
