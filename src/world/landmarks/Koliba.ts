import type { Landmark } from './Landmark';

/** From the ground to the tip: height over the ground and half the width of the shaft. */
const SHAFT: [number, number][] = [[0, 7.2], [10, 6.8], [72, 12.4], [84, 12.4], [90, 11.4], [140, 3.2], [150, 2.6]];
/** Floor of the gallery, metres over the ground. */
export const GALLERY = 76;

const half = (y: number): number => {
  const i = Math.max(1, SHAFT.findIndex(([h]) => h >= y)), [[a, p], [b, q]] = [SHAFT[i - 1], SHAFT[i]];
  return p + ((q - p) * (y - a)) / (b - a);
};

/**
 * Television tower on Kamzík (1967 to 1975, published), the mark of Bratislava over the vineyards. Foot and direction after the map, 194 m to the tip as in OpenStreetMap. That it widens from
 * the foot to the middle and narrows again, with floors seen between its steel ribs, is observed in the aerial photo; the heights of the single parts are estimated.
 */
export const kamzik: Landmark = (b, kit) => {
  const g = kit.at(b.cx, b.cz, 0.429), RIB = 0xd5dbdf, FLOOR = 0xaab4bb, CORE = 0x77838b, GLASS = 0x2c3c48, RED = 0xc8352c;
  const corner = (y: number, sx: number, sz: number, k = 1): [number, number, number] => [sx * half(y) * k, y, sz * half(y) * k];
  const round: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let i = 1; i < SHAFT.length; i++) {
    const [[a], [c]] = [SHAFT[i - 1], SHAFT[i]];
    round.forEach(([sx, sz], q) => {
      const [tx, tz] = round[(q + 1) % 4], p = (y: number, x: number, z: number, k: number) => g.p(...corner(y, x, z, k));
      // Shaft inside, ribs outside
      kit.quad(p(a, sx, sz, 0.72), p(a, tx, tz, 0.72), p(c, tx, tz, 0.72), p(c, sx, sz, 0.72), CORE);
      g.bar(corner(a, sx, sz), corner(c, sx, sz), 0.55, RIB, 6);
      for (let k = 1; k < 4; k++) {
        const m = (y: number): [number, number, number] => { const u = corner(y, sx, sz), v = corner(y, tx, tz); return [u[0] + ((v[0] - u[0]) * k) / 4, y, u[2] + ((v[2] - u[2]) * k) / 4]; };
        g.bar(m(a), m(c), 0.18, RIB, 4);
      }
    });
  }
  for (let y = 12; y < 148; y += y < 72 || y > 90 ? 4.3 : 4) {
    const h = half(y);
    g.box(h * 2, 0.5, h * 2, 0, y, 0, FLOOR);
  }
  // Hall at the foot, restaurant that turned once, gallery with a railing
  g.box(14.6, 10, 14.6, 0, 0, 0, 0xc7cdd0).box(14.8, 2.4, 14.8, 0, 3, 0, GLASS);
  g.box(25.2, 3, 25.2, 0, 80, 0, GLASS).box(26, 0.5, 26, 0, 83, 0, RIB).box(28.4, 0.4, 28.4, 0, GALLERY - 0.4, 0, FLOOR);
  for (let q = 0; q < 4; q++) {
    const w = kit.at(b.cx, b.cz, 0.429 + (q * Math.PI) / 2);
    w.box(28.4, 0.08, 0.08, 0, GALLERY + 1.1, 14.1, RIB).box(28.4, 0.06, 0.06, 0, GALLERY + 0.55, 14.1, RIB);
    for (let x = -14; x <= 14; x += 2) w.box(0.08, 1.1, 0.08, x, GALLERY, 14.1, RIB);
  }
  // Aerial in red and white
  for (let y = 150, i = 0; y < 194; y += 5.5, i++) g.cyl(1.5 - i * 0.16, 1.34 - i * 0.16, 5.5, 0, y, 0, i % 2 ? 0xf4f6f8 : RED, 8);
  for (const y of [118, 128, 138]) for (const s of [-1, 1]) g.cyl(1.3, 1.3, 0.5, s * (half(y) + 0.7), y, 0, 0xeef1f3, 12);
};
