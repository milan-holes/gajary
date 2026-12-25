import type { GraveData } from '../types';
import type { AddWall } from './Fences';
import type { Kit, Plant } from './Kit';

const FLOWERS: Plant[] = ['red', 'yellow', 'pink', 'white', 'red', 'white'];
const STONES = [0x3a3d42, 0x5a5550, 0x8d8a86, 0xb9b4aa, 0x6d3f38, 0x2a2c30, 0xd3cfc6];

/**
 * Every grave measured on the orthophoto, at its place, size and shade: kerb, slab and headstone,
 * with lanterns and flowers. No names: the stones stay blank on purpose.
 */
export function buildCemetery(graves: GraveData, kit: Kit, addWall: AddWall): void {
  const { yaw, slabs } = graves;
  slabs.forEach(([x, z, w, tone], i) => {
    const n = (i * 7919) % 1000;
    // Local +Z points from the headstone to the foot
    const g = kit.at(x, z, yaw + Math.PI);
    const len = 2.1;
    g.box(w, 0.16, len, 0, 0, 0, 0x9c9890);
    const top = 0.2 + (n % 5) * 0.03;
    if (n % 9 === 0) g.box(w - 0.24, 0.1, len - 0.3, 0, 0.1, 0, 0x5c4a35); // planted grave
    else g.box(w - 0.12, top - 0.1, len - 0.14, 0, 0.14, 0, tone);
    const stone = STONES[n % STONES.length];
    const h = 0.78 + (n % 7) * 0.07;
    const wide = w > 1.5 ? (n % 3 ? 1.25 : 0.85) : 0.72;
    const zs = -len / 2 + 0.16;
    if (n % 11 === 3) {
      // Old stone or iron cross on a base
      g.box(0.46, 0.4, 0.3, 0, 0.16, zs, 0x9a958b).box(0.11, 1.15, 0.09, 0, 0.56, zs, stone).box(0.58, 0.11, 0.09, 0, 1.28, zs, stone);
    } else {
      g.box(wide + 0.14, 0.12, 0.26, 0, top + 0.02, zs, stone).box(wide, h, 0.14, 0, top + 0.12, zs, stone);
      if (n % 4 === 0) g.box(0.05, 0.3, 0.02, wide * 0.3, top + h * 0.45, zs + 0.08, 0xc8a85a).box(0.18, 0.05, 0.02, wide * 0.3, top + h * 0.45 + 0.18, zs + 0.08, 0xc8a85a);
    }
    if (n % 3 !== 1) {
      const lx = ((n % 13) / 13 - 0.5) * w * 0.6;
      g.cyl(0.055, 0.055, 0.17, lx, top + 0.04, zs + 0.42, n % 2 ? 0xb3191f : 0xe9dfc8, 6).cyl(0.06, 0.02, 0.05, lx, top + 0.21, zs + 0.42, 0xc8a85a, 6);
    }
    if (n % 5 < 3) g.plant(FLOWERS[n % 6], ((n % 7) / 7 - 0.5) * w * 0.5, top, zs + 0.5 + (n % 4) * 0.12, 0.42, 0.4, n);
    if (n % 9 === 0) for (const o of [-0.1, 0.4]) g.plant(FLOWERS[(n + 2) % 6], 0, 0.18, o, w * 0.55, 0.36, n + o);
    const [a, b] = [g.p(-wide / 2, 0, zs), g.p(wide / 2, 0, zs)];
    addWall(a[0], a[2], b[0], b[2], 0.16, 1.1);
  });

  // Main cross at the end of the central path, benches, water tap and containers by the gate
  const cross = kit.at(343.6, -443, yaw + Math.PI);
  cross.box(1.9, 0.3, 1.9, 0, 0, 0, 0xa8a49a).box(1.2, 0.5, 1.2, 0, 0.3, 0, 0xb8b4aa).box(0.28, 3.6, 0.24, 0, 0.8, 0, 0xc9c5bb).box(1.7, 0.28, 0.24, 0, 3.2, 0, 0xc9c5bb);
  const [c, d] = [cross.p(-0.95, 0, 0), cross.p(0.95, 0, 0)];
  addWall(c[0], c[2], d[0], d[2], 1.8, 4);
  for (const [x, z, y] of [[278.6, -358.6, -0.93], [300.2, -388.4, -0.93], [321.2, -416.6, -0.93]]) bench(kit, x, z, y);
  kit.at(258.6, -350.2, 2.4).box(0.7, 0.5, 0.5, 0, 0, 0, 0xb4b0a6).box(0.12, 1.1, 0.12, 0, 0, -0.2, 0x4d5a52).bar([0, 0.95, -0.2], [0, 0.95, 0.12], 0.025, 0xb9bdc3);
  for (let i = 0; i < 2; i++) kit.at(246.4 + i * 1.7, -347.6 - i * 0.6, 0.35).box(1.35, 1.15, 1, 0, 0.12, 0, i ? 0x3e6b45 : 0x3c4046).box(1.42, 0.08, 1.08, 0, 1.27, 0, 0x2c2f33);
}

/** Park bench as in the municipal photos: brown planks on dark steel. */
export function bench(kit: Kit, x: number, z: number, yaw: number): void {
  const b = kit.at(x, z, yaw);
  for (let i = 0; i < 3; i++) b.box(1.7, 0.04, 0.12, 0, 0.44, -0.12 + i * 0.14, 0x8a5b36);
  for (let i = 0; i < 2; i++) b.box(1.7, 0.12, 0.035, 0, 0.6 + i * 0.16, -0.24 - i * 0.035, 0x8a5b36, -0.2);
  for (const s of [-0.65, 0.65]) b.box(0.05, 0.44, 0.05, s, 0, 0.12, 0x33363a).box(0.05, 0.86, 0.05, s, 0, -0.26, 0x33363a, -0.1).box(0.05, 0.04, 0.42, s, 0.4, -0.06, 0x33363a);
}
