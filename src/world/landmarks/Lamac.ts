import type { Landmark } from './Landmark';
import { arch, block } from './Landmark';

/**
 * Chapel of St Rosalia above the old road of Lamač (1680 to 1682, published), where the last battle of the war of 1866 was fought around. Outline of the map; 19.5 m to the top of the little
 * tower from the lidar; its shape, eaves and windows are estimated.
 */
export const rosalia: Landmark = (b, kit) => {
  const WALL = 0xf4ead0, TRIM = 0xffffff, ROOF = 0x8f4a36, GLASS = 0x2b3640, GOLD = 0xd8b04a;
  block(kit, b.pts, 6.2, WALL, ROOF);
  // Front to the west
  const g = kit.at(9279.6, 30917.9, -1.248), L = 10.4, W = 4.3;
  g.box(W * 2, 6.6, L * 2, 0, 0, 0, WALL);
  for (const s of [-1, 1]) {
    kit.quad(g.p(s * (W + 0.35), 6.4, L + 0.2), g.p(s * (W + 0.35), 6.4, -L - 0.2), g.p(0, 11.6, -L - 0.2), g.p(0, 11.6, L + 0.2), ROOF);
    kit.quad(g.p(-W, 6.6, s * L), g.p(W, 6.6, s * L), g.p(0, 11.5, s * L), g.p(0, 11.5, s * L), WALL);
    g.box(0.5, 6.6, 0.16, s * (W - 0.3), 0, L + 0.05, TRIM);
  }
  g.box(W * 2 + 0.4, 0.35, 0.3, 0, 6.3, L + 0.08, TRIM);
  arch(kit, g, 0, 0, L + 0.06, 2, 3.2, TRIM);
  arch(kit, g, 0, 0, L + 0.1, 1.5, 2.8, 0x4c3222);
  arch(kit, g, 0, 4, L + 0.06, 1.2, 1.8, GLASS);
  g.box(2.5, 3.1, 2.5, 0, 10.4, L - 2, WALL).box(2.8, 0.25, 2.8, 0, 13.4, L - 2, TRIM).cyl(1.75, 1.35, 0.9, 0, 13.6, L - 2, 0x7fb09a, 8).cyl(1.35, 0.3, 2.2, 0, 14.5, L - 2, 0x7fb09a, 8).cyl(0.3, 0.05, 1.6, 0, 16.7, L - 2, 0x7fb09a, 8).box(0.08, 1.2, 0.08, 0, 18.3, L - 2, GOLD).box(0.6, 0.08, 0.08, 0, 18.95, L - 2, GOLD);
  for (let i = 0; i < 4; i++) { const p = g.p(0, 0, L - 2); arch(kit, kit.at(p[0], p[2], -1.248 + (i * Math.PI) / 2), 0, 11.6, 1.28, 0.8, 1.4, GLASS); }
};
