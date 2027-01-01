import * as THREE from 'three';
import type { PlaceSite } from '../places/Rooms';
import { arch, block, type Landmark, type Pt, sides } from './Landmark';

const WHITE = 0xf3f1ea, GLASS = 0x2b3640, GOLD = 0xd8b04a, BLUE = 0x2f6fb5, STEEL = 0x6b7378, WOOD = 0x9a6b3f, DARK = 0x6a4630;

/** From the pointed end of the new church to its broad one, next to the old chapel. */
const TIP: Pt = [20904, 35566.2], BROAD: Pt = [20935, 35560];

/**
 * The new church of Vrakuňa, built on to the chapel of 1879 and consecrated in 1995 (published). That it is shaped like a boat, white, with a long dark strip of glass and a small dome of glass in
 * its roof, is seen in the aerial photo; outline from the map, the highest point of 18.4 m and the middle height of 14.1 m from the lidar. How the roof rises and the windows are estimated.
 */
export const boatChurch: Landmark = (b, kit) => {
  // The map has church and chapel in one outline: its first thirteen corners are the new one
  const pts = b.pts.slice(0, 13), old = b.pts.slice(13);
  const [dx, dz] = [BROAD[0] - TIP[0], BROAD[1] - TIP[1]], l = dx * dx + dz * dz;
  const top = (x: number, z: number) => 10 + 6.2 * Math.max(0, Math.min(1.05, ((x - TIP[0]) * dx + (z - TIP[1]) * dz) / l));
  for (const { a, b: c, g, length } of sides(kit, pts)) {
    kit.quad([a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], top(...c), c[1]], [a[0], top(...a), a[1]], WHITE);
    const n = Math.floor(length / 2.6);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * length, p = g.p(u, 0, 0);
      g.box(0.55, top(p[0], p[2]) * 0.62, 0.06, u, 1.6, 0.03, GLASS);
    }
    g.box(length, 0.45, 0.1, 0, 0, 0.04, 0xa9a396);
  }
  const v = pts.map((p) => new THREE.Vector2(p[0], -p[1])), white = new THREE.Color(0xe9e9e6), glass = new THREE.Color(0x39454d);
  for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
    const [i, j, k] = f.map((n) => [pts[n][0], top(...pts[n]), pts[n][1]]);
    kit.tri(i, j, k, white);
  }
  // Strip and dome of glass over the nave
  const [s, e]: Pt[] = [[20912.8, 35566.4], [20931, 35557.2]], long = Math.hypot(e[0] - s[0], e[1] - s[1]), nx = (-(e[1] - s[1]) / long) * 0.6, nz = ((e[0] - s[0]) / long) * 0.6;
  const at = (p: Pt, k: number) => [p[0] + nx * k, top(...p) + 0.25, p[1] + nz * k];
  kit.quad(at(s, -1), at(e, -1), at(e, 1), at(s, 1), glass);
  const d = kit.at(20920.7, 35558.6, 0, top(20920.7, 35558.6));
  d.cyl(2.2, 2.2, 0.5, 0, -0.2, 0, 0xc9ced0, 16).cyl(2.1, 0.5, 1, 0, 0.3, 0, 0x8fa6b2, 16);
  const c = kit.at(20929, 35558.5, Math.atan2(dx, dz), top(20929, 35558.5));
  c.box(0.16, 2.4, 0.16, 0, 0, 0, GOLD).box(0.16, 0.16, 1.2, 0, 1.55, 0, GOLD);
  // Doors towards the path south of the church
  const all = sides(kit, pts), door = all.reduce((m, q) => (Math.hypot(q.g.p(0, 0, 0)[0] - 20920, q.g.p(0, 0, 0)[2] - 35572) < Math.hypot(m.g.p(0, 0, 0)[0] - 20920, m.g.p(0, 0, 0)[2] - 35572) ? q : m), all[0]);
  door.g.box(3, 2.7, 0.14, 0, 0, 0.05, 0x5c3a26).box(3.8, 0.16, 1.5, 0, 2.9, 0.7, 0x8d959a);
  // The chapel of 1879: cream front to the south, red-orange tiles, a little turret with a cross; its top of 11.5 m is measured
  const E = 6.2, R = 9.4, ROOF = 0xc8683c, CREAM = 0xf5ecd2, front: Pt = [20932.65, 35573.5], altar: Pt = [20939.6, 35558.4], L = Math.hypot(altar[0] - front[0], altar[1] - front[1]), W = 2.65;
  block(kit, old, E - 1.4, CREAM, ROOF);
  const h = kit.at(...front, Math.atan2(front[0] - altar[0], front[1] - altar[1]));
  h.box(W * 2 - 0.1, E, L - 0.6, 0, 0, -L / 2, CREAM);
  for (const q of [-1, 1]) kit.quad(h.p(q * (W + 0.25), E - 0.15, 0.2), h.p(q * (W + 0.25), E - 0.15, -L), h.p(0, R, -L), h.p(0, R, 0.2), ROOF);
  for (const z of [0.02, -L + 0.2]) {
    kit.quad(h.p(-W, 0, z), h.p(W, 0, z), h.p(W, E, z), h.p(-W, E, z), CREAM);
    kit.quad(h.p(-W, E, z), h.p(W, E, z), h.p(0, R - 0.1, z), h.p(0, R - 0.1, z), CREAM);
  }
  arch(kit, h, 0, 0, 0.06, 1.7, 2.9, 0xffffff);
  arch(kit, h, 0, 0, 0.09, 1.3, 2.6, 0x5c3a26);
  arch(kit, h, 0, 4.1, 0.06, 0.9, 1.5, GLASS);
  h.box(1.1, 1.4, 1.1, 0, R - 0.6, -1, CREAM).cyl(0.85, 0.001, 1.2, 0, R + 0.8, -1, ROOF, 4).box(0.07, 0.7, 0.07, 0, R + 1.9, -1, GOLD).box(0.4, 0.07, 0.07, 0, R + 2.3, -1, GOLD);
};

/** Foot of the lookout tower, and its top floor over the ground. */
export const TOWER = { x: 20276, z: 35675 } as const, TOWER_TOP = 14;

/**
 * Lookout tower in the forest park of Vrakuňa: wooden, six floors, 16.7 m, opened at the end of 2018 (published). The crowns hide it in the aerial photo; it stands here where a grey square shows
 * beside the path, which is an estimate, and so are its posts and stairs.
 */
export function lookoutTower(site: PlaceSite): void {
  const g = site.out.at(TOWER.x, TOWER.z, 0.02), R = 2.1, step = TOWER_TOP / 5;
  for (const x of [-R, R]) for (const z of [-R, R]) g.box(0.28, 16, 0.28, x, 0, z, DARK);
  for (let f = 0; f < 5; f++) {
    const y = (f + 1) * step, way = f % 2 ? -1 : 1;
    g.box(R * 2 + 0.9, 0.12, R * 2 + 0.9, 0, y - 0.12, 0, WOOD);
    for (const h of [0.45, 0.95]) for (const s of [-1, 1]) g.box(R * 2 + 0.9, 0.1, 0.06, 0, y + h, s * (R + 0.4), WOOD).box(0.06, 0.1, R * 2 + 0.9, s * (R + 0.4), y + h, 0, WOOD);
    for (const s of [-1, 1]) g.bar([s * R, y - step, -R], [s * R, y, R], 0.07, DARK, 4).bar([-R, y - step, s * R], [R, y, s * R], 0.07, DARK, 4);
    for (let i = 0; i < 12; i++) g.box(0.9, 0.05, 0.26, way * 1, y - step + ((i + 1) / 12) * step - 0.05, way * (1.4 - (i / 11) * 2.8), 0xb08652);
  }
  for (const s of [-1, 1]) site.out.quad(g.p(s * (R + 0.8), 15.7, -R - 0.8), g.p(s * (R + 0.8), 15.7, R + 0.8), g.p(0, 16.7, R + 0.8), g.p(0, 16.7, -R - 0.8), 0x5a4a3c);
  for (const z of [-R, R]) site.addWall(TOWER.x - R, TOWER.z + z, TOWER.x + R, TOWER.z + z, 0.3, 16);
  for (const x of [-R, R]) site.addWall(TOWER.x + x, TOWER.z - R, TOWER.x + x, TOWER.z + R, 0.3, 16);
}

/** Deck of the blue footbridge from the forest park to the south bank, after the map. */
export const BLUE_BRIDGE: [Pt, Pt] = [[20320.5, 35847.4], [20338.9, 35880.3]];

/** "Modrý most", a footbridge hung on cables over the Little Danube. Name and course are mapped and the narrow deck is seen in the aerial photo; gates and cables are estimated. */
export function blueBridge(site: PlaceSite): void {
  const [a, b] = BLUE_BRIDGE, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), long = Math.hypot(b[0] - a[0], b[1] - a[1]), H = 5.2, half = 1.35;
  const ends = [a, b].map((p) => site.out.at(p[0], p[1], yaw));
  for (const g of ends) {
    const y = Math.max(0, site.deck(g.p(0, 0, 0)[0], g.p(0, 0, 0)[2]));
    for (const s of [-1, 1]) g.box(0.24, H, 0.24, s * half, y, 0, BLUE);
    g.box(half * 2 + 0.3, 0.2, 0.2, 0, y + H - 0.4, 0, BLUE);
  }
  // Two cables in an arc from gate to gate, with hangers down to the railing
  const n = 14;
  for (const s of [-1, 1]) {
    let last: number[] | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, low = site.deck(x, z), y = low + H - 4 * (H - 1.5) * t * (1 - t), g = site.out.at(x, z, yaw);
      const p = [s * half, y, 0];
      if (last) g.bar([last[0], last[1], -long / n], [p[0], p[1], 0], 0.045, BLUE, 5);
      if (i && i < n) g.bar([s * half, low + 0.9, 0], [p[0], p[1], 0], 0.02, 0xb8c6d2, 4);
      last = p;
    }
  }
}

/** Ends of the weir over the Little Danube beside the bridge of Hradská, read off the aerial photo. */
const WEIR: [Pt, Pt] = [[20785.5, 35465.5], [20815.5, 35483]];

/** Weir with seven gates in steel frames on a walkway. Place, number of gates and the white huts at both ends are seen in the aerial photo, heights are estimated. */
export function weir(site: PlaceSite): void {
  const [a, b] = WEIR, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2, n = 7, l = Math.hypot(b[0] - a[0], b[1] - a[1]) / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, g = site.out.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, yaw);
    g.box(l, 0.25, 1.6, 0, 3, 0, 0xa7a89f).box(l - 0.5, 2.6, 0.16, 0, 0, 0.5, 0x4a5a52).box(l, 0.06, 0.06, 0, 4.2, 0.75, STEEL).box(l, 0.06, 0.06, 0, 4.2, -0.75, STEEL);
    for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) g.box(0.24, 5.4, 0.24, (s * l) / 2, 0, z, STEEL);
    g.box(l, 0.24, 0.3, 0, 5.3, 0.5, STEEL).box(0.7, 0.5, 0.5, 0, 5.4, 0.5, BLUE).cyl(0.07, 0.07, 2.7, 0, 2.6, 0.5, 0xb8bec2, 6);
  }
  for (const [x, z] of [[20782.5, 35463.8], [20818.8, 35485]]) site.out.at(x, z, yaw).box(2.6, 2.6, 3, 0, 0, 0, 0xe6e4dc).box(3, 0.18, 3.4, 0, 2.6, 0, 0x8d8f8c);
}
