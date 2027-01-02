import type { Place } from '../Kit';
import type { PlaceSite } from '../places/Rooms';

/** Round things lying down have no ends of their own: a disc across Z, looking towards +Z or -Z. */
function disc(g: Place, r: number, x: number, y: number, z: number, col: number, seg = 14): void {
  for (const h of [0.95, 0.6, 0.25]) g.box(Math.sqrt(1 - h * h * 0.9) * 2 * r, r * h * 2, 0.03, x, y - r * h, z, col);
  g.bar([x, y, z - 0.03], [x, y, z + 0.03], r, col, seg);
}

function wheel(g: Place, r: number, z: number, col: number): void {
  for (const s of [-1, 1]) {
    g.bar([s * 0.68, 0.2 + r, z], [s * 0.8, 0.2 + r, z], r, 0x24272a, 14);
    for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI; g.bar([s * 0.82, 0.2 + r - Math.sin(t) * r * 0.9, z - Math.cos(t) * r * 0.9], [s * 0.82, 0.2 + r + Math.sin(t) * r * 0.9, z + Math.cos(t) * r * 0.9], 0.06, col, 4); }
  }
}

interface Engine { long: number; boiler: number; up: number; drivers: number[]; r: number; small: number[]; paint: number; wheels: number; tender: number }

/** Steam engine with its chimney at +Z. Length and wheels are estimated from the class, no drawing was used. */
function engine(site: PlaceSite, x: number, z: number, yaw: number, e: Engine): void {
  const g = site.out.at(x, z, yaw), L = e.long / 2, cab = -L + 1.5, front = L - 0.8, y = e.up, BLACK = 0x24272a;
  g.box(2.3, 0.3, e.long, 0, 1.15, 0, BLACK).box(2.6, 0.4, 0.2, 0, 0.9, L, 0xb8342c);
  for (const s of [-1, 1]) {
    g.bar([s * 0.85, 1.05, L + 0.02], [s * 0.85, 1.05, L + 0.5], 0.2, BLACK, 9).box(0.06, 0.35, 0.06, s * 0.9, 1.3, L - 0.05, BLACK).ball(0.15, s * 0.9, 1.75, L, 0xf2e6b0, 1, 7);
    // Cylinder, and the rod that couples the wheels
    g.bar([s * 1.15, 0.95, front - 1.6], [s * 1.15, 0.95, front - 0.5], 0.3, e.paint, 10);
    g.bar([s * 0.95, 0.25 + e.r * 0.8, e.drivers[0]], [s * 0.95, 0.25 + e.r * 0.8, e.drivers[e.drivers.length - 1]], 0.06, 0xa9afb3, 5).bar([s * 1.02, 0.25 + e.r * 0.8, e.drivers[0]], [s * 1.12, 0.95, front - 1.5], 0.05, 0xa9afb3, 5);
    g.box(0.5, 0.06, e.long - 2.6, s * 1.05, 1.45 + (e.r > 0.7 ? 0.35 : 0), 0.6, e.paint);
  }
  for (const q of e.drivers) wheel(g, e.r, q, e.wheels);
  for (const q of e.small) wheel(g, 0.42, q, e.wheels);
  g.bar([0, y, cab + 1], [0, y, front], e.boiler, e.paint, 16);
  disc(g, e.boiler, 0, y, front, BLACK);
  g.bar([0, y, front], [0, y, front + 0.08], e.boiler * 0.55, 0x3a3f44, 12);
  for (const q of [0.25, 0.5, 0.75]) g.bar([0, y, cab + 1 + (front - cab) * q - 0.03], [0, y, cab + 1 + (front - cab) * q + 0.03], e.boiler + 0.02, 0xc9a24a, 16);
  g.cyl(0.24, 0.3, 0.9, 0, y + e.boiler - 0.1, front - 0.7, BLACK, 12).cyl(0.34, 0.3, 0.12, 0, y + e.boiler + 0.78, front - 0.7, BLACK, 12).ball(0.36, 0, y + e.boiler + 0.1, front - 2.4, e.paint, 1.2, 10).ball(0.3, 0, y + e.boiler + 0.1, cab + 2.2, 0xc9a24a, 1, 9);
  // Driver's cab
  g.box(2.7, 1.1, 2.2, 0, 1.45, cab, e.paint).box(2.9, 0.12, 2.7, 0, 3.55, cab - 0.1, BLACK);
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.1, 1, 0.1, s * 1.3, 2.55, cab + q * 1.05, e.paint);
  g.box(2.6, 1, 0.05, 0, 2.55, cab + 1.08, e.paint);
  if (e.tender) {
    const t = -L - 0.5 - e.tender / 2;
    g.box(2.5, 0.3, e.tender, 0, 0.95, t, BLACK).box(2.8, 1.4, e.tender, 0, 1.25, t, e.paint).box(2.3, 0.35, e.tender * 0.55, 0, 2.65, t + e.tender * 0.15, 0x16181a).box(2.6, 0.4, 0.2, 0, 0.9, t - e.tender / 2, 0xb8342c);
    for (const q of [-0.33, 0, 0.33]) wheel(g, 0.48, t + q * e.tender, e.wheels);
  }
  const [a, b] = [g.p(0, 0, L), g.p(0, 0, -L - (e.tender ? e.tender + 0.5 : 0))];
  site.addWall(a[0], a[2], b[0], b[2], 2.7, 3.5);
}

/** Old coach or goods wagon. */
function wagon(site: PlaceSite, x: number, z: number, yaw: number, long: number, kind: 'coach' | 'box' | 'rail', paint: number): void {
  const g = site.out.at(x, z, yaw), L = long / 2;
  g.box(2.5, 0.25, long, 0, 0.95, 0, 0x24272a);
  for (const s of [-1, 1]) for (const q of long > 11 ? [-L + 1.6, -L + 3.6, L - 3.6, L - 1.6] : [-L + 1.8, L - 1.8]) g.bar([s * 0.68, 0.65, q], [s * 0.82, 0.65, q], 0.45, 0x3a3f44, 12);
  g.box(2.8, 2.3, long - 0.3, 0, 1.2, 0, paint);
  for (const [w, h] of [[2.7, 0.14], [2, 0.14], [1.1, 0.1]]) g.box(w, h, long - 0.1, 0, 3.5 + (2.7 - w) * 0.12, 0, 0x6a6f73);
  for (const s of [-1, 1]) {
    if (kind === 'box') {
      g.box(0.05, 2, 2.2, s * 1.43, 1.3, 0, 0x5c3a26).box(0.06, 0.08, long - 1, s * 1.43, 3.35, 0, 0x24272a);
      for (let q = -L + 0.5; q < L; q += 0.9) g.box(0.03, 2.2, 0.05, s * 1.42, 1.25, q, 0x5c3a26);
    } else {
      for (let q = -L + 1.3; q < L - 0.8; q += 1.35) g.box(0.03, 0.8, 0.9, s * 1.42, 2.3, q, 0x2b3640);
      g.box(0.03, 0.14, long - 0.4, s * 1.42, 1.9, 0, kind === 'rail' ? 0xf1e7c8 : 0xc9a24a);
    }
  }
  if (kind === 'rail') for (const s of [-1, 1]) g.box(2.2, 0.8, 0.03, 0, 2.3, s * (L - 0.13), 0x2b3640).ball(0.14, 0, 3.3, s * (L - 0.1), 0xf2e6b0, 1, 7);
  const [a, b] = [g.p(0, 0, L), g.p(0, 0, -L)];
  site.addWall(a[0], a[2], b[0], b[2], 2.7, 3.5);
}

/** Middle of the turntable, read off the aerial photo like its width of some 25 m. */
export const TABLE = { x: 17456.5, z: 29731.2, r: 12.5 } as const;

/**
 * Open-air part of the railway museum at the eastern depot. Turntable and tracks are measured. That the engines 310.433 of 1896 and 486.007 of 1936 belong to the
 * collection is published; on which track they stand, their colours and the wagons beside them are invented.
 */
export function railMuseum(site: PlaceSite): void {
  const g = site.out.at(TABLE.x, TABLE.z, 1.72), R = TABLE.r;
  g.cyl(R + 0.5, R + 0.5, 0.14, 0, 0, 0, 0x9a948a, 40).cyl(R, R, 0.02, 0, 0.14, 0, 0x6e675d, 40).cyl(1.4, 1.2, 0.2, 0, 0.14, 0, 0x5b6166, 14);
  for (const s of [-1, 1]) g.box(0.45, 0.16, R * 2 - 0.3, s * 1.5, 0.14, 0, 0x4f565c).box(0.08, 0.08, R * 2 - 0.2, s * 0.72, 0.2, 0, 0x8d8f92).box(0.06, 0.06, R * 2 - 1, s * 1.7, 1.1, 0, 0xe8c23a);
  for (const s of [-1, 1]) for (let q = -R + 0.8; q < R; q += 2.9) g.box(0.06, 0.9, 0.06, s * 1.7, 0.25, q, 0xe8c23a);
  g.box(3, 0.04, R * 2 - 0.3, 0, 0.16, 0, 0x7a6048);
  engine(site, 17508, 29738.3, 1.441 + Math.PI, { long: 11.5, boiler: 0.95, up: 2.75, drivers: [-1.9, 0.1, 2.1], r: 0.92, small: [-4.4, 4.3], paint: 0x2f6a46, wheels: 0xb8342c, tender: 7.6 });
  engine(site, 17428.5, 29733.4, 1.596, { long: 8.4, boiler: 0.62, up: 2.15, drivers: [-1.5, 0, 1.5], r: 0.5, small: [3, -3], paint: 0x2b2f33, wheels: 0xb8342c, tender: 0 });
  wagon(site, 17512, 29757.9, 1.155, 13, 'coach', 0x3f5a3a);
  wagon(site, 17422, 29753, 1.104, 9, 'box', 0x7a4630);
  wagon(site, 17536, 29730, 1.45, 13, 'rail', 0xb8342c);
}
