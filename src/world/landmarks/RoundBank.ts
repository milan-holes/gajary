import type { Landmark, Pt } from './Landmark';
import { arch, block } from './Landmark';

const STONE = 0xc6b9a8, JOINT = 0xb3a594, LID = 0xb9b3a8, GLASS = 0x2b3640;

/**
 * The bank in Eisnerova in Devínska Nová Ves: one floor clad in pale stone under a shallow dome, with a bent canopy on round columns before the door. Outline from the map, top of 9.9 m from the
 * lidar, shape, columns and colours from one Street View picture of May 2025 (q_c9R7A7e_eds_0-QU_78Q); the sides away from the street are a guess.
 */
export const roundBank: Landmark = (b, kit) => {
  // The body without the part under the canopy, which the map draws as a second rectangle of 17 by 6.5 m towards the street
  const body: Pt[] = b.pts.slice(0, 4), [a, , , c] = body;
  const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, W = Math.hypot(a[0] - c[0], a[1] - c[1]) / 2;
  const E = 5, g = kit.at(mx, mz, Math.atan2((b.pts[5][0] + b.pts[6][0]) / 2 - mx, (b.pts[5][1] + b.pts[6][1]) / 2 - mz));
  for (const { g: w, length } of block(kit, body, E, STONE, LID)) {
    for (const y of [1, 2, 3, 4]) w.box(length, 0.04, 0.03, 0, y, 0.02, JOINT);
    w.box(length + 0.2, 0.35, 0.3, 0, E - 0.3, 0.05, STONE);
  }
  // Canopy: an arc from corner to corner, 6.5 m deep in the middle
  const half = W - 1.8, deep = 6.5, N = 14, at = (i: number): [number, number] => { const t = (i / N) * 2 - 1; return [t * half, 2.2 + (deep - 2.2) * Math.sqrt(1 - t * t * 0.96)]; };
  const low = 3.5, top = 5.9;
  for (let i = 0; i < N; i++) {
    const [x, z] = at(i), [u, v] = at(i + 1);
    kit.quad(g.p(x, low, z), g.p(u, low, v), g.p(u, top, v), g.p(x, top, z), STONE);
    kit.quad(g.p(x, top, 0), g.p(u, top, 0), g.p(u, top, v), g.p(x, top, z), LID);
    kit.quad(g.p(x, low, 0), g.p(u, low, 0), g.p(u, low, v), g.p(x, low, z), JOINT);
    for (const y of [4.1, 4.7, 5.3]) kit.quad(g.p(x, y, z + 0.02), g.p(u, y, v + 0.02), g.p(u, y + 0.04, v + 0.02), g.p(x, y + 0.04, z + 0.02), JOINT);
  }
  for (const i of [0, N]) { const [x, z] = at(i); kit.quad(g.p(x, low, 0), g.p(x, low, z), g.p(x, top, z), g.p(x, top, 0), STONE); }
  for (const i of [1, 5, 9, 13]) { const [x, z] = at(i); g.cyl(0.3, 0.3, low, x, 0, z - 0.5, STONE, 12); }
  // Recessed wall: two windows and a door with a round top
  for (const x of [-4.6, 4.6]) g.box(2.6, 2.1, 0.06, x, 0.8, 0.04, 0x4a4f52).box(2.4, 1.9, 0.06, x, 0.9, 0.06, GLASS);
  arch(kit, g, 0, 0, 0.05, 2.6, 3.1, 0x4a4f52);
  arch(kit, g, 0, 0, 0.09, 2.3, 2.9, GLASS);
  g.box(0.08, 2.1, 0.06, 0, 0, 0.12, 0x4a4f52).box(2.6, 0.7, 1.1, -5.6, 0, deep - 2.2, JOINT);
  // Dome, as rings
  const R = 7.4, rise = b.h - E - 0.3, ring = (k: number) => R * Math.sqrt(1 - (k / 6) ** 2 * 0.998);
  for (let k = 0; k < 6; k++) g.cyl(ring(k), ring(k + 1), rise / 6, 0, E + 0.3 + (k * rise) / 6, -W * 0.92, LID, 24);
  g.cyl(R + 0.3, R + 0.3, 0.35, 0, E, -W * 0.92, STONE, 24);
};
