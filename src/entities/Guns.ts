import type * as THREE from 'three';
import type { GunId } from '../gameplay/RangeRules';
import { Kit } from '../world/Kit';

const STEEL = 0x2a2d31, WOOD = 0x6b4226, BRASS = 0xb08d3e, PALE = 0x8d9298;

/** Gun lying on its left side, barrel along +Z, grip towards -X. Shapes of their kind, not of a make. */
export function gunModel(id: GunId): THREE.Group {
  const kit = new Kit(), g = kit.at(0, 0, 0);
  // Along the barrel, y is the thickness
  const barrel = (z0: number, z1: number, r: number, col: number, x = 0) => g.bar([x, 0.02, z0], [x, 0.02, z1], r, col, 9);
  if (id === 'pistol') {
    g.box(0.032, 0.026, 0.19, 0, 0.007, 0.03, STEEL).box(0.03, 0.024, 0.12, -0.03, 0.008, 0.0, 0x1b1c1e).box(0.1, 0.028, 0.05, -0.085, 0.006, -0.045, 0x1b1c1e, 0, -0.25);
    g.box(0.006, 0.008, 0.05, -0.06, 0.016, 0.012, STEEL);
    barrel(0.12, 0.135, 0.007, PALE);
  } else if (id === 'revolver') {
    barrel(0.03, 0.24, 0.011, STEEL);
    g.bar([0, 0.022, -0.03], [0, 0.022, 0.03], 0.024, PALE, 10).box(0.012, 0.018, 0.17, -0.022, 0.012, 0.13, STEEL).box(0.075, 0.02, 0.09, -0.012, 0.01, -0.05, STEEL);
    g.box(0.11, 0.03, 0.04, -0.075, 0.007, -0.09, WOOD, 0, -0.45).box(0.03, 0.022, 0.012, -0.045, 0.01, -0.03, BRASS);
  } else {
    const long = id === 'musket' ? 0.78 : id === 'rifle' ? 0.56 : 0.5;
    barrel(0, long, id === 'smallbore' ? 0.009 : 0.011, STEEL);
    // Stock: under the barrel, wrist and butt
    g.box(0.034, 0.034, id === 'musket' ? 0.66 : 0.34, -0.024, 0.003, id === 'musket' ? 0.3 : 0.12, WOOD).box(0.04, 0.034, 0.16, -0.035, 0.003, -0.1, WOOD, 0, 0.18).box(0.1, 0.036, 0.26, -0.075, 0.002, -0.29, WOOD, 0, 0.1);
    g.box(0.1, 0.038, 0.012, -0.092, 0.001, -0.42, id === 'musket' ? BRASS : 0x1b1c1e).box(0.022, 0.012, 0.05, -0.05, 0.014, -0.05, id === 'musket' ? BRASS : STEEL);
    if (id === 'musket') {
      for (const z of [0.2, 0.42, 0.6]) g.box(0.05, 0.04, 0.018, -0.012, 0.001, z, BRASS);
      g.box(0.04, 0.012, 0.1, -0.012, 0.038, -0.04, PALE).box(0.045, 0.016, 0.014, 0.022, 0.04, -0.03, PALE, 0, 0.4).bar([-0.034, 0.02, 0.02], [-0.034, 0.02, long - 0.03], 0.004, PALE, 5);
    } else {
      g.bar([0, 0.02, -0.12], [0, 0.02, 0.02], 0.013, STEEL, 8).bar([0, 0.03, -0.09], [-0.03, 0.05, -0.1], 0.005, PALE, 5).ball(0.009, -0.032, 0.052, -0.1, STEEL);
      g.box(0.02, 0.012, 0.006, 0.016, 0.014, long - 0.02, STEEL);
    }
    if (id === 'rifle') g.bar([0.042, 0.02, -0.13], [0.042, 0.02, 0.15], 0.013, 0x17181a, 10).bar([0.042, 0.02, 0.13], [0.042, 0.02, 0.2], 0.022, 0x17181a, 12).bar([0.042, 0.02, -0.17], [0.042, 0.02, -0.12], 0.018, 0x17181a, 12);
  }
  return kit.build(1, true);
}
