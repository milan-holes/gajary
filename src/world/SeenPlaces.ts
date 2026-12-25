import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../types';
import type { TextureBundle } from '../textures';
import type { AddWall } from './Fences';
import { pointInPolygon, type MapIndex } from './Footprint';
import { solarOnFlat, solarOnRoof } from './HouseDetails';
import type { Kit, Place } from './Kit';

type Pt = [number, number];

/** Outer wall of a building that looks most towards a point: its middle, direction and length. */
function wallTowards(b: BuildingData, to: Pt): { x: number; z: number; yaw: number; len: number } {
  let best = { x: b.cx, z: b.cz, yaw: 0, len: 0 };
  let score = -Infinity;
  b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 2) return;
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    let nx = -(q[1] - p[1]) / len, nz = (q[0] - p[0]) / len;
    if (pointInPolygon(mx + nx * 0.2, mz + nz * 0.2, b.pts)) [nx, nz] = [-nx, -nz];
    const d = Math.hypot(to[0] - mx, to[1] - mz) || 1;
    const s = (((to[0] - mx) * nx + (to[1] - mz) * nz) / d) * Math.min(len, 8) - d * 0.05;
    if (s > score) { score = s; best = { x: mx, z: mz, yaw: Math.atan2(nx, nz), len }; }
  });
  return best;
}

function bicycle(g: Place, x: number, z: number, ry: number, frame: number): void {
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  const at = (u: number, y: number, v = 0) => [x + u * c + v * s, y, z - u * s + v * c];
  for (const u of [-0.52, 0.52]) for (let k = 0; k < 12; k++) {
    const [a, b] = [(k / 12) * 6.283, ((k + 1) / 12) * 6.283];
    g.bar(at(u + Math.cos(a) * 0.33, 0.34 + Math.sin(a) * 0.33), at(u + Math.cos(b) * 0.33, 0.34 + Math.sin(b) * 0.33), 0.018, frame, 4);
  }
  for (const [a, b] of [[[-0.52, 0.34], [-0.1, 0.32]], [[-0.1, 0.32], [-0.22, 0.86]], [[-0.22, 0.8], [0.36, 0.84]], [[-0.1, 0.32], [0.38, 0.76]], [[-0.52, 0.34], [-0.2, 0.74]], [[0.52, 0.34], [0.36, 1]]]) {
    g.bar(at(a[0], a[1]), at(b[0], b[1]), 0.02, frame, 4);
  }
  g.bar(at(0.34, 1, -0.26), at(0.34, 1, 0.26), 0.016, frame, 4);
  // Flower baskets before and behind
  for (const u of [-0.55, 0.58]) {
    const p = at(u, 0.72);
    g.box(0.3, 0.18, 0.3, p[0], p[1], p[2], 0x8a6a45).plant('red', p[0], p[1] + 0.1, p[2], 0.6, 0.45, u, 1).plant('pink', p[0], p[1] + 0.05, p[2], 0.5, 0.34, u + 0.8, 1);
  }
}

/**
 * Single places known from the street photos, the aerial photo or the village's own description. Where each stands is known; sizes and the
 * exact look are estimated unless a comment says otherwise.
 */
export function buildSeenPlaces(map: GajaryMapData, kit: Kit, small: Kit, textures: TextureBundle, index: MapIndex, addWall: AddWall, group: THREE.Group): void {
  const byId = new Map(map.buildings.map((b) => [b.id, b]));
  const block = (g: Place, a: Pt, b: Pt, thick: number, top: number) => {
    const [p, q] = [g.p(a[0], 0, a[1]), g.p(b[0], 0, b[1])];
    addWall(p[0], p[2], q[0], q[2], thick, top);
  };
  const sign = (g: Place, yaw: number, w: number, h: number, x: number, y: number, z: number, title: string, sub: string, bg: string, fg: string, edge = bg) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: textures.createSignTexture(title, sub, bg, fg, edge) }));
    const p = g.p(x, y, z);
    m.position.set(p[0], p[1], p[2]);
    m.rotation.y = yaw;
    m.userData.level = 1;
    group.add(m);
  };
  const front = (id: number, to: Pt): { g: Place; yaw: number; len: number; b: BuildingData } | null => {
    const b = byId.get(id);
    if (!b) return null;
    const w = wallTowards(b, to);
    return { g: kit.at(w.x, w.z, w.yaw), yaw: w.yaw, len: w.len, b };
  };

  // Building supplies: the store on Levárska 94, the shop across the road where OpenStreetMap has it
  const store = front(904706072, [452, -389]);
  if (store) {
    const y = Math.min(2.1, store.b.h - 0.75);
    sign(store.g, store.yaw, 4.6, 0.85, -1.2, y + 0.3, 0.05, 'STAVEBNINY – SKLAD', '', '#ece7da', '#c4232b');
    sign(store.g, store.yaw, 1.7, 0.5, 2.9, 1.5, 0.05, 'PREDAJŇA', 'JE OPROTI CEZ CESTU', '#ffffff', '#1f2428', '#c4232b');
  }
  const shop = front(69870857, [446, -390]);
  if (shop) sign(shop.g, shop.yaw, 3.6, 0.8, 0, shop.b.h - 0.65, 0.05, 'STAVEBNINY', '', '#c4232b', '#ffffff');

  // Beekeeper's board on Pivovar 31. The photo shows a family name on it, which stays out.
  const bee = front(69870860, [-660, 50]);
  if (bee) sign(bee.g, bee.yaw, 1.5, 0.5, -bee.len / 2 + 1.5, 2, 0.05, 'VČELÁRSTVO', 'MED', '#f2c53d', '#3a2a16', '#3a2a16');

  // Gate of the football ground, on the blue panels of the wall
  {
    const g = kit.at(-179.9, -608.2, -Math.PI / 2);
    sign(g, -Math.PI / 2, 2.9, 0.75, 0, 1.2, 0.03, 'ŠK GAJARY 1932', '', '#3f6fb5', '#ffffff');
    g.box(0.05, 1.9, 0.06, 0, 0.05, 0.02, 0x2c4f86).box(0.16, 2.35, 0.2, -1.66, 0, 0, 0xe6e6e2).box(0.16, 2.35, 0.2, 1.66, 0, 0, 0xe6e6e2);
  }

  // Bay with two sectional doors in red, white and blue and a crest between them, on Záhradná 47
  const bay = front(69871378, [434, -160]);
  if (bay) {
    const { g, len } = bay;
    const top = Math.min(2.7, bay.b.h - 0.3);
    for (const x of [-len / 2 + 2.1, -len / 2 + 5.7]) {
      g.box(3.1, top + 0.1, 0.06, x, 0, 0.03, 0xf4f3ee);
      for (let k = 0; k < 6; k++) g.box(2.9, top / 6 - 0.02, 0.04, x, 0.03 + (k * top) / 6, 0.07, k < 2 ? 0x2f5fa8 : k < 4 ? 0xf1f1ee : 0xc4303a);
    }
    const x = -len / 2 + 3.9;
    g.box(0.36, 0.34, 0.05, x, 2, 0.05, 0xc4303a).box(0.36, 0.1, 0.055, x, 2.12, 0.05, 0xf1f1ee).box(0.26, 0.12, 0.05, x, 1.9, 0.05, 0xc4303a);
  }

  // Transformer Ts-1: the small tower the map lists under number 1063
  const ts = front(69871518, [241, -212]);
  if (ts) {
    const { g, b } = ts;
    g.box(1.1, 2.1, 0.05, 0, 0.1, 0.03, 0x6c7478).box(0.3, 0.22, 0.02, 0, 1.4, 0.07, 0xf2c53d);
    g.box(0.7, 0.5, 0.04, 0, b.h - 1.5, 0.03, 0x3d4347);
    sign(g, ts.yaw, 0.7, 0.24, 0.95, 1.9, 0.04, 'TS-1', '', '#ffffff', '#1f2428');
    for (const s of [-0.7, 0, 0.7]) g.bar([s, b.h - 0.5, 0], [s, b.h - 0.3, 0.45], 0.03, 0x7a4a34, 5).ball(0.07, s, b.h - 0.28, 0.48, 0x8a5a40, 1, 6);
  }

  // Yard of a company on Továrenská 15: baskets of stone, grey slat gate, digger, collectors on the roof
  const zeda = byId.get(69871504);
  if (zeda) {
    solarOnRoof(small, zeda, [-1, 0], 9, 2);
    const wire = 0x9aa0a4;
    const run: Pt[] = [[366.6, 445.2], [368.6, 453.2], [371.2, 459.8]];
    for (let i = 0; i + 1 < run.length; i++) {
      const [a, b] = [run[i], run[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 1.5));
      const g = kit.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]));
      for (let k = 0; k < n; k++) {
        const x = ((k + 0.5) / n - 0.5) * len;
        g.box(len / n - 0.05, 1.5, 0.55, x, 0, 0, k % 2 ? 0x8f8c84 : 0x99958b);
        for (let q = 0; q < 8; q++) g.box(0.24 + (q % 3) * 0.07, 0.2, 0.6, x + ((q * 37) % 10) * 0.12 - 0.54, 0.12 + ((q * 53) % 11) * 0.115, 0, [0xa9a59a, 0x7d7a73, 0xb5b1a6][q % 3]);
        g.box(len / n, 0.03, 0.6, x, 1.48, 0, wire);
      }
      addWall(a[0], a[1], b[0], b[1], 0.55, 1.5);
    }
    // Digger, parked in the yard: yellow, on tracks
    const g = kit.at(369.6, 434, 0.5);
    for (const s of [-0.85, 0.85]) g.box(0.45, 0.62, 2.7, s, 0, 0, 0x26282a);
    g.box(1.9, 0.75, 2.2, 0, 0.75, -0.35, 0xf2b705).box(0.95, 1.15, 1.15, -0.45, 1.5, 0.3, 0xf2b705).pane(0.8, 0.8, -0.45, 1.7, 0.885, false, 0x2d3a44);
    g.box(0.9, 0.06, 1.2, -0.45, 2.64, 0.3, 0x26282a).box(1.8, 0.5, 0.5, 0, 1.45, -1.2, 0x33363a);
    g.bar([0.4, 1.3, 0.7], [0.4, 3, 2.3], 0.13, 0xf2b705, 6).bar([0.4, 3, 2.3], [0.4, 1.6, 3.6], 0.11, 0xf2b705, 6).bar([0.4, 1.7, 1.3], [0.4, 2.8, 1.9], 0.06, 0xc9ccce, 6);
    g.box(0.7, 0.5, 0.55, 0.4, 1, 3.65, 0x3a3d40, 0.4);
    block(g, [0, -1.4], [0, 1.4], 2, 2.6);
  }

  // Rails where streets cross water: the canal by Továrenská 15 (street photo) and the canal at the west end of Pivovar (aerial photo)
  for (const [x, z, half, beam] of [[362.6, 461.5, 5, true], [-1255.5, 134.5, 8, false]] as const) {
    const road = index.nearestRoad(x, z, 20, (r) => r.drivable);
    if (!road) continue;
    let dir: Pt = [1, 0], best = Infinity;
    road.road.pts.forEach((p, i, l) => {
      const q = l[i + 1];
      if (!q) return;
      const d = Math.hypot((p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - z);
      if (d < best) { best = d; const k = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; dir = [(q[0] - p[0]) / k, (q[1] - p[1]) / k]; }
    });
    const g = kit.at(road.x, road.z, -Math.atan2(dir[1], dir[0]));
    for (const s of [-1, 1]) {
      const o = s * (road.road.width / 2 + 0.9);
      const world = g.p(0, 0, o);
      // Steel beam on the west side, blue railing for people on the east side
      const steel = beam && world[0] < road.x;
      const col = beam ? 0x2f62ad : 0x8c4a3a;
      if (steel) {
        for (const y of [0.52, 0.68]) g.box(half * 2, 0.13, 0.07, 0, y, o, 0xb3b9bd);
        for (let k = -2; k <= 2; k++) g.box(0.12, 0.8, 0.12, (k * half) / 2.2, 0, o, 0x9aa0a4);
      } else {
        for (const y of [0.55, 1.05]) g.bar([-half, y, o], [half, y, o], 0.03, col, 5);
        for (let k = -3; k <= 3; k++) g.bar([(k * half) / 3, 0, o], [(k * half) / 3, 1.05, o], 0.03, col, 5);
        if (beam) g.bar([-half, 0.3, o + s * 0.35], [half, 0.3, o + s * 0.35], 0.11, 0xd9772b, 7);
      }
      block(g, [-half, o], [half, o], 0.12, 1.05);
    }
  }

  // Flowers and two decorated bicycles on the low wall where Pivovar begins
  {
    const [a, b]: Pt[] = [[-631.3, -160.2], [-637, -155.3]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = small.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]));
    // The street lies on the far side from the garden
    const p = g.p(0, 0, 1);
    const out = Math.hypot(p[0] + 625, p[2] + 152) > Math.hypot((a[0] + b[0]) / 2 + 625, (a[1] + b[1]) / 2 + 152) ? 1 : -1;
    for (let x = -len / 2 + 0.3; x < len / 2; x += 0.42) g.plant(Math.round(x * 5) % 4 ? 'red' : 'pink', x, 0.44, 0, 0.55, 0.5, x * 3, 1);
    bicycle(g, -1.6, out * 0.55, 0.05, 0xf4f4f0);
    bicycle(g, 1.7, out * 0.55, -0.06, 0xc4303a);
  }

  // Collectors the village had put on the gym and the municipal office in 2024. Number and layout are guessed.
  const gym = byId.get(69871189);
  if (gym) solarOnFlat(small, gym, (x, z) => pointInPolygon(x, z, gym.pts));
  const office = byId.get(69871598);
  if (office) solarOnRoof(small, office, [0.2, 1], 12, 2);

  // By the larger pond: shelter and signpost where OpenStreetMap has them
  {
    const g = kit.at(-875.8, 44.9, 0.62);
    for (const [x, z] of [[-1.8, -1.4], [1.8, -1.4], [1.8, 1.4], [-1.8, 1.4]]) { g.box(0.14, 2.3, 0.14, x, 0, z, 0x7a5232); block(g, [x - 0.05, z], [x + 0.05, z], 0.14, 2.3); }
    g.cyl(3.1, 0.05, 1.3, 0, 2.3, 0, 0x7d4a38, 4).box(3.8, 0.08, 3, 0, 0, 0, 0xa8a397);
    g.box(1.7, 0.06, 0.75, 0, 0.72, 0, 0x8a6240).box(0.1, 0.7, 0.6, -0.6, 0.05, 0, 0x6b4a30).box(0.1, 0.7, 0.6, 0.6, 0.05, 0, 0x6b4a30);
    for (const s of [-1, 1]) g.box(1.7, 0.05, 0.28, 0, 0.44, s * 0.68, 0x8a6240).box(0.08, 0.42, 0.24, -0.6, 0.04, s * 0.68, 0x6b4a30).box(0.08, 0.42, 0.24, 0.6, 0.04, s * 0.68, 0x6b4a30);
    block(g, [-0.85, 0], [0.85, 0], 1.5, 0.75);
  }
  {
    const near = index.nearestRoad(-997.6, 140, 20, () => true);
    const g = kit.at(-997.6, 140, near ? Math.atan2(near.x + 997.6, near.z - 140) : 0);
    g.cyl(0.05, 0.05, 2.7, 0, 0, 0, 0x8d9296, 7);
    for (const [y, s] of [[2.3, 1], [2.05, -1], [1.8, 1]]) g.box(0.75, 0.18, 0.03, s * 0.3, y, 0.06, 0xf2d13d);
  }
}
