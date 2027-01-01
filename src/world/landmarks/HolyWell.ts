import type { Landmark } from './Landmark';
import { arch } from './Landmark';

/**
 * Chapel of the Holy Well in Marianka (1696): a rotunda on a plan like a rose, built over the spring. Centre and breadth are those of the map, the round plan is published
 * and seen in the aerial photo, as is the dark roof; the heights are estimated, because the trees over it hide it from the lidar.
 */
export const holyWell: Landmark = (b, kit) => {
  const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
  // The door looks west, to the path that comes up the valley
  const g = kit.at(x, z, -Math.PI / 2), WALL = 0xf3ead6, TRIM = 0xffffff, ROOF = 0x4a4038, H = 5.6;
  // Round core with four shallow chapels
  g.cyl(6.4, 6.4, H + 0.6, 0, 0, 0, WALL, 24);
  for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) g.cyl(4.2, 4.2, H - 0.9, dx * 3.9, 0, dz * 3.9, WALL, 18).cyl(4.45, 4.45, 0.3, dx * 3.9, H - 1.1, dz * 3.9, TRIM, 18).cyl(4.5, 1.2, 1.5, dx * 3.9, H - 0.8, dz * 3.9, ROOF, 18);
  g.cyl(6.7, 6.7, 0.35, 0, H + 0.4, 0, TRIM, 24).cyl(6.8, 5.6, 1.3, 0, H + 0.75, 0, ROOF, 24).cyl(5.6, 3.4, 1.7, 0, H + 2.05, 0, ROOF, 24).cyl(3.4, 1.3, 1, 0, H + 3.75, 0, ROOF, 24);
  // Lantern
  g.cyl(1.2, 1.2, 1.5, 0, H + 4.7, 0, WALL, 10).cyl(1.45, 0.25, 1.1, 0, H + 6.2, 0, ROOF, 10).ball(0.22, 0, H + 7.4, 0, 0xd8b04a, 1, 8).box(0.1, 1.2, 0.1, 0, H + 7.5, 0, 0xd8b04a).box(0.6, 0.1, 0.1, 0, H + 8.2, 0, 0xd8b04a);
  arch(kit, g, 0, 0, 8.14, 2.5, 3.9, TRIM);
  arch(kit, g, 0, 0, 8.2, 1.8, 3.4, 0x4c3222);
  for (const s of [-1, 1]) {
    const w = kit.at(...(([a, , c]) => [a, c] as const)(g.p(s * 8.12, 0, 0) as [number, number, number]), -Math.PI / 2 + (s * Math.PI) / 2);
    arch(kit, w, 0, 1.7, 0.04, 1.5, 2.4, TRIM);
    arch(kit, w, 0, 1.85, 0.08, 1.1, 2, 0x2b3640);
  }
};
