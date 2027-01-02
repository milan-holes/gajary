import type { Landmark, Pt } from './Landmark';
import { arch, block, sides } from './Landmark';

/**
 * Calvary chapel of Stupava (1709 to 1713): a tall yellow block with pale pilasters, tall arched windows over an open arcade on its front, and a flat hipped roof with a
 * cross. Outline and height are measured, the front was seen in Street View (pano 2ZqTOnhdFk8rBcLKV5YDEg, 2025-05); the sides away from the street are made like it.
 * The walled yard with its stations is not built.
 */
export const calvary: Landmark = (b, kit) => {
  const WALL = 0xefd9a0, TRIM = 0xf8f0da, ROOF = 0x4c4f54, GLASS = 0x3a4650, SHADE = 0x5d5140, H = b.h;
  const main: Pt[] = [[8167.99, 21564.7], [8180.54, 21568.61], [8183.89, 21557.04], [8171.44, 21553.24]], low: Pt[] = [[8160.77, 21565.03], [8172.24, 21568.54], [8172.95, 21566.17], [8161.48, 21562.67]];
  block(kit, low, 3.1, WALL, ROOF);
  const all = block(kit, main, H, WALL, ROOF), mid: Pt = [(main[0][0] + main[2][0]) / 2, (main[0][1] + main[2][1]) / 2];
  // The front looks west, to the gate of the yard
  const front = all.reduce((m, s) => (Math.sin(s.yaw) < Math.sin(m.yaw) ? s : m));
  for (const s of sides(kit, main)) {
    const { g, length: l } = s, face = s.yaw === front.yaw;
    for (const x of [-l / 2 + 0.45, l / 2 - 0.45]) g.box(0.9, H, 0.16, x, 0, 0.06, TRIM);
    g.box(l + 0.7, 0.3, 0.55, 0, H - 0.3, 0.1, TRIM).box(l + 0.3, 0.25, 0.3, 0, H - 1.1, 0.08, TRIM).box(l + 0.2, 0.28, 0.25, 0, 3.5, 0.06, TRIM).box(l, 0.5, 0.12, 0, 0, 0.05, 0xb5a88c);
    for (const x of [-0.29, 0, 0.29]) {
      arch(kit, g, x * l, 4.3, 0.08, 1.9, 4, TRIM);
      arch(kit, g, x * l, 4.55, 0.12, 1.35, 3.4, GLASS);
      if (!face) continue;
      arch(kit, g, x * l, 0.1, 0.08, 2.9, 3.3, TRIM);
      arch(kit, g, x * l, 0.1, 0.12, 2.3, 2.9, SHADE);
    }
    // One slope of the roof
    const p = (q: Pt, y: number): [number, number, number] => [q[0] + (q[0] - mid[0]) * 0.05, y, q[1] + (q[1] - mid[1]) * 0.05], top: [number, number, number] = [mid[0], H + 2, mid[1]];
    kit.quad(p(s.a, H), p(s.b, H), top, top, ROOF);
  }
  const c = kit.at(mid[0], mid[1], front.yaw);
  c.ball(0.25, 0, H + 2, 0, 0xd8b04a, 1, 8).box(0.1, 1.5, 0.1, 0, H + 2.1, 0, 0xd8b04a).box(0.75, 0.1, 0.1, 0, H + 3, 0, 0xd8b04a);
};
