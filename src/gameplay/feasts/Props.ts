import type { Kit } from '../../world/Kit';

const WOOD = 0xb98a52, STEEL = 0xb4bac0, WHITE = 0xf4f1e8;

/** Folding table with two benches and a green parasol, as in the pictures of the feasts. */
export function beerTable(kit: Kit, x: number, z: number, yaw: number): void {
  const g = kit.at(x, z, yaw);
  g.box(2.2, 0.05, 0.6, 0, 0.72, 0, 0xc99a5c);
  for (const s of [-1, 1]) {
    g.box(2.2, 0.05, 0.26, 0, 0.44, s * 0.75, 0xc99a5c);
    for (const e of [-0.8, 0.8]) g.box(0.05, 0.72, 0.5, e, 0, 0, 0x3f5b44).box(0.05, 0.44, 0.2, e, 0, s * 0.75, 0x3f5b44);
  }
  for (let i = 0; i < 4; i++) g.cyl(0.04, 0.045, 0.15, -0.8 + i * 0.5, 0.77, (i % 2 ? 1 : -1) * 0.15, 0xe2a83a, 8).cyl(0.045, 0.04, 0.03, -0.8 + i * 0.5, 0.92, (i % 2 ? 1 : -1) * 0.15, WHITE, 8);
  g.cyl(0.03, 0.03, 2.5, 0, 0, 0, STEEL, 6).cyl(1.45, 0.05, 0.5, 0, 2.25, 0, 0x2c7a44, 8);
}

/** Tent with four posts, a coloured roof and a table for what is sold or cooked there. */
export function tent(kit: Kit, x: number, z: number, yaw: number, colour: number, goods: number[]): void {
  const g = kit.at(x, z, yaw);
  for (const a of [-1.4, 1.4]) for (const b of [-1.4, 1.4]) g.cyl(0.03, 0.03, 2.15, a, 0, b, STEEL, 6);
  const top = g.p(0, 2.95, 0), c = [[-1.55, -1.55], [1.55, -1.55], [1.55, 1.55], [-1.55, 1.55]].map(([a, b]) => g.p(a, 2.15, b));
  for (let i = 0; i < 4; i++) kit.quad(c[i], c[(i + 1) % 4], top, top, colour);
  for (const s of [-1, 1]) g.box(3.1, 0.24, 0.02, 0, 1.94, s * 1.55, colour).box(0.02, 0.24, 3.1, s * 1.55, 1.94, 0, colour);
  g.box(2.8, 1.9, 0.02, 0, 0.1, -1.5, colour);
  g.box(2.5, 0.05, 0.7, 0, 0.82, 0.95, 0xd9cfb8).box(2.5, 0.8, 0.02, 0, 0.02, 1.29, WHITE);
  goods.forEach((k, i) => g.ball(0.09, -1 + (i * 2) / Math.max(1, goods.length - 1), 0.96, 0.95 + (i % 2) * 0.14, k, 0.9, 6));
}

/** Tent with a gas ring and a big pan: roast meat and goulash. */
export function grill(kit: Kit, x: number, z: number, yaw: number): void {
  tent(kit, x, z, yaw, 0xb8322e, []);
  const g = kit.at(x, z, yaw);
  g.cyl(0.42, 0.45, 0.12, 0.55, 0.87, 0.95, 0x2b2d30, 14).cyl(0.36, 0.36, 0.02, 0.55, 0.985, 0.95, 0x8a4a26, 14).cyl(0.26, 0.28, 0.34, -0.55, 0.87, 0.95, 0x9aa1a7, 14).cyl(0.23, 0.23, 0.02, -0.55, 1.2, 0.95, 0x8f3a1c, 12);
}

/** Little flags on a line between two points `y` metres up. */
export function bunting(kit: Kit, a: [number, number, number], b: [number, number, number]): void {
  const g = kit.at(0, 0, 0), n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.55)), at = (t: number): number[] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.6, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 0.72) / n), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.34, (p[2] + q[2]) / 2], c = [0xc9302c, 0xf4f1e8, 0x2f62ad, 0xf0b92c, 0x3c9a55][i % 5];
    kit.quad(p, q, m, m, c);
    g.bar(p, at((i + 1) / n), 0.008, 0x55595d, 3);
  }
}

/** Open-air stage with steps, loudspeakers and a green and orange canopy. The front looks along +Z. */
export function stage(kit: Kit, x: number, z: number, yaw: number): void {
  const g = kit.at(x, z, yaw), w = 7.4, d = 5;
  g.box(w, 0.9, d, 0, 0, 0, 0x3a3d41).box(w, 0.04, d, 0, 0.9, 0, WOOD);
  for (const a of [-w / 2 + 0.1, w / 2 - 0.1]) for (const b of [-d / 2 + 0.1, d / 2 - 0.1]) g.cyl(0.07, 0.07, 3.4, a, 0.9, b, STEEL, 8);
  const F = 4.3, B = 3.6;
  for (let i = 0; i < 6; i++) {
    const l = -w / 2 - 0.2 + (i * (w + 0.4)) / 6, r = l + (w + 0.4) / 6;
    kit.quad(g.p(l, F, d / 2 + 0.5), g.p(r, F, d / 2 + 0.5), g.p(r, F + 0.35, 0), g.p(l, F + 0.35, 0), i % 2 ? 0xe5782a : 0x2c7a44);
    kit.quad(g.p(l, F + 0.35, 0), g.p(r, F + 0.35, 0), g.p(r, B, -d / 2 - 0.2), g.p(l, B, -d / 2 - 0.2), i % 2 ? 0xe5782a : 0x2c7a44);
  }
  g.box(w, 2.7, 0.03, 0, 0.94, -d / 2, 0x2b3a30);
  for (const s of [-1, 1]) g.box(0.6, 1.5, 0.55, s * (w / 2 - 0.45), 0.94, d / 2 - 0.4, 0x1b1c1f).box(0.6, 0.6, 0.55, s * (w / 2 - 0.45), 2.46, d / 2 - 0.4, 0x24262a);
  for (let i = 0; i < 3; i++) g.box(1, 0.3 * (3 - i), 0.32, w / 2 + 0.18 + 0, 0, -0.6 + i * 0.32, 0x5b6066);
}
