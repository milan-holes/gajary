import * as THREE from 'three';
import type { TextureBundle } from '../textures';
import type { AreaData, GajaryMapData, MapBounds, RoadData, WaterwayData } from '../types';
import { hash } from './Decorations';
import type { AddWall } from './Fences';
import type { Platform } from './Interiors';
import type { Kit, Place } from './Kit';
import type { Lakes } from './Lakes';
import type { Relief, Ridge } from './Relief';

type Pt = [number, number];

/** public/data/morava.json, made by scripts/build_morava.py. */
export interface MoravaData {
  bounds: MapBounds;
  /** Where the Austrian bank ends for the player. */
  border: Pt[][];
  /** Middle of the river, in the direction it flows. */
  flow: Pt[];
  roads: RoadData[];
  areas: AreaData[];
  waterways: WaterwayData[];
  /** Crest of the embankment, and the concrete flood wall that takes its place along the road. */
  levee: Pt[][];
  wall: Pt[][];
  pier: Pt[][];
  gates: Pt[];
  /** Cabins on the banks: middle, width along the river, depth, way the front looks, metres to the water; `far` ones are Austrian. */
  cabins: { x: number; z: number; w: number; d: number; yaw: number; shore: number; far: 0 | 1; open?: 1 }[];
  bunkers: { name: string; x: number; z: number }[];
  trees: [number, number, number, number, number][];
  woods: Pt[][];
}

/** Where one arrives at the harbour: on the car park above the pier. */
export const HARBOUR = { x: -4362, z: 176, yaw: -2.2 };
/** Deck of jetties and boathouses above the ground. */
const DECK = 0.5;

/** Embankment: 2.4 m high, 4 m wide on top, 1 : 3 on both sides. The line is mapped, the profile is a guess. */
export const leveeRidges = (m: MoravaData): Ridge[] => m.levee.map((pts) => ({ pts, half: 2, height: 2.4, slope: 7.2 }));

/** Add the river to the map of the village. It becomes the second part of the playable world, west of the first. */
export function joinMorava(map: GajaryMapData, m: MoravaData): GajaryMapData {
  return {
    ...map,
    meta: { ...map.meta, beyond: [...(map.meta.beyond ?? []), m.bounds] },
    roads: [...map.roads, ...m.roads],
    areas: [...map.areas, ...m.areas],
    waterways: [...map.waterways, ...m.waterways],
    trees: [...(map.trees ?? []), ...m.trees],
    pois: [
      ...map.pois,
      ...m.bunkers.map((b) => ({ name: b.name, kind: 'bunker', x: b.x, z: b.z, lat: 0, lon: 0 })),
      { name: 'Lodenica Gajary', kind: 'harbour', x: HARBOUR.x, z: HARBOUR.z, lat: 0, lon: 0 },
      { name: 'Autokros', kind: 'autocross', x: -1722, z: 520, lat: 0, lon: 0 },
    ],
    morava: m,
  };
}

/** A boat that lies here for anyone to take. */
export interface Mooring {
  x: number;
  z: number;
  yaw: number;
  kind: 'motorboat' | 'skiff';
}

const WOOD = [0x7a5a3c, 0x8c6a45, 0x5f4a35, 0x94785a, 0x6d7a5a, 0x4f6a78, 0x9a4b38, 0xb59a6a];
const ROOFS = [0x6e3b2e, 0x4a4d50, 0x7d4a35, 0x3f5a45, 0x8a8478];

/** Boards from the bank out over the water, on posts. Returns the place frame: +z points out over the water. */
function jetty(kit: Kit, small: Kit, p: Pt, yaw: number, long: number, wide: number, addWall: AddWall, platforms: Platform[]): Place {
  const g = kit.at(p[0], p[1], yaw), s = small.at(p[0], p[1], yaw), at = (x: number, z: number): Pt => { const q = g.p(x, 0, z); return [q[0], q[2]]; };
  for (let z = -1.2; z < long; z += 0.2) s.box(wide, 0.05, 0.18, 0, DECK - 0.05, z + 0.1, [0x8d7a62, 0x7f6d57, 0x97856c][Math.floor(hash(Math.round(z * 10), Math.round(p[0])) * 3)]);
  for (const e of [-1, 1]) {
    g.box(0.1, 0.12, long + 1.2, e * (wide / 2 - 0.08), DECK - 0.17, long / 2 - 0.6, 0x5a4a38);
    for (let z = 0.8; z <= long; z += Math.max(1.6, (long - 0.9) / Math.max(1, Math.round((long - 0.9) / 2.4)))) g.cyl(0.09, 0.09, DECK + 0.42, e * wide / 2, 0, z, 0x54432f, 7);
    addWall(...at((e * wide) / 2, 0), ...at((e * wide) / 2, long), 0.12, 1, 'boat');
  }
  addWall(...at(-wide / 2, long), ...at(wide / 2, long), 0.12, 1, 'boat');
  const [mx, mz] = at(0, long / 2 - 0.6), [rx, rz] = at(0, -2.1);
  platforms.push({ x: mx, z: mz, yaw, hw: wide / 2, hd: long / 2 + 0.6, y0: DECK, y1: DECK });
  // Gangplank up from the bank
  platforms.push({ x: rx, z: rz, yaw, hw: wide / 2, hd: 0.9, y0: DECK, y1: 0 });
  s.box(wide, 0.05, 1.9, 0, DECK / 2 - 0.02, -2.1, 0x86745c, -Math.atan(DECK / 1.8));
  return g;
}

/**
 * Wooden boathouse, half on the bank and half over the water, open towards the river: a boat floats inside between two walkways. The real "Lodenica Gajary" is known by
 * name and as a place for concerts only; no picture of it was found, so its look is invented.
 */
function boathouse(kit: Kit, small: Kit, p: Pt, yaw: number, colour: number, addWall: AddWall, platforms: Platform[]): Place {
  const W = 3.1, back = -3.4, front = 6.6, g = kit.at(p[0], p[1], yaw), s = small.at(p[0], p[1], yaw), top = 3;
  const at = (x: number, z: number): Pt => { const q = g.p(x, 0, z); return [q[0], q[2]]; };
  for (const e of [-1, 1]) {
    // Boarded side with a strip of windows
    for (let z = back; z < front - 0.01; z += 0.5) {
      const shade = new THREE.Color(colour).multiplyScalar(0.88 + hash(Math.round(z * 10), Math.round(p[0] + e)) * 0.2).getHex(), open = Math.abs(z - 1.6) < 1.2;
      g.box(0.07, open ? 1.1 : top - 0.25, 0.49, e * W, 0.25, z + 0.25, shade);
      if (open) g.box(0.07, 0.6, 0.49, e * W, top - 0.6, z + 0.25, shade);
    }
    g.pane(3, 1, e * W, 1.36, 1.85, true);
    for (const z of [back, 1.6, front]) g.box(0.16, top + 0.3, 0.16, e * W, 0, z - Math.sign(z) * 0.08, 0x4b3a29);
    // Walkway beside the boat
    s.box(1.1, 0.06, front - 0.4, e * (W - 0.6), DECK - 0.06, front / 2 + 0.2, 0x8d7a62);
    for (const z of [1.2, 3.8, 6.3]) g.cyl(0.08, 0.08, DECK, e * (W - 1.12), 0, z, 0x54432f, 6);
    const [x, z] = at(e * (W - 0.6), front / 2);
    platforms.push({ x, z, yaw, hw: 0.55, hd: front / 2, y0: DECK, y1: DECK });
    addWall(...at(e * W, back), ...at(e * W, front), 0.14, 4);
    addWall(...at(e * (W - 1.12), 0.4), ...at(e * (W - 1.12), front), 0.1, 1, 'boat');
    // Back wall with a doorway
    const [a, b] = [at(e * 0.65, back), at(e * W, back)];
    addWall(...a, ...b, 0.14, 4);
    g.box(W - 0.65, top - 0.25, 0.07, e * (0.65 + (W - 0.65) / 2), 0.25, back, colour);
    // Roof, with boards that show at the eaves
    const [r0, r1, r2, r3] = [g.p(0, top + 1.5, back - 0.5), g.p(e * (W + 0.55), top - 0.12, back - 0.5), g.p(e * (W + 0.55), top - 0.12, front + 0.7), g.p(0, top + 1.5, front + 0.7)];
    kit.quad(r0, r1, r2, r3, 0x6e3b2e);
    for (const z of [back, front]) kit.tri(g.p(0, top + 1.42, z), g.p(e * W, top, z), g.p(0, top, z), new THREE.Color(colour).multiplyScalar(0.9));
    s.bar([e * (W - 0.6), DECK, 0.9], [e * (W - 0.6), DECK + 0.32, 0.9], 0.05, 0x2f3336);
  }
  g.box(1.3, top - 2.3, 0.07, 0, 2.3, back, colour).box(W * 2, 0.16, 0.14, 0, top - 0.1, front, 0x4b3a29);
  // Floor on the land side
  g.box(W * 2 - 0.1, 0.07, 3.6, 0, DECK - 0.07, back + 1.85, 0x857259);
  const [fx, fz] = at(0, back + 1.85), [rx, rz] = at(0, back - 0.7);
  platforms.push({ x: fx, z: fz, yaw, hw: W, hd: 1.8, y0: DECK, y1: DECK }, { x: rx, z: rz, yaw, hw: 0.65, hd: 0.75, y0: DECK, y1: 0 });
  s.box(1.3, 0.05, 1.6, 0, DECK / 2 - 0.02, back - 0.75, 0x86745c, -Math.atan(DECK / 1.5));
  addWall(...at(-W + 1, 0.35), ...at(W - 1, 0.35), 0.1, 1, 'boat');
  // Oars, life ring, canisters
  s.bar([-2.6, DECK, back + 0.25], [-2.3, DECK + 2, back + 0.15], 0.03, 0xb99463).box(0.16, 0.5, 0.03, -2.3, DECK + 1.9, back + 0.15, 0xb99463).box(0.3, 0.42, 0.2, 2.5, DECK, back + 0.4, 0xc62828).box(0.3, 0.42, 0.2, 2.1, DECK, back + 0.4, 0x2f6fb0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283;
    s.bar([W - 0.1, 1.75 + Math.sin(a) * 0.3, -1.4 + Math.cos(a) * 0.3], [W - 0.1, 1.75 + Math.sin(b) * 0.3, -1.4 + Math.cos(b) * 0.3], 0.055, i % 3 ? 0xe8622c : 0xf4f2ec, 6);
  }
  return g;
}

/** Cabin on stilts, as the floods of the river ask for: place and ground plan are mapped, everything else is a guess. */
function cabin(kit: Kit, small: Kit, c: MoravaData['cabins'][number], y: number, addWall: AddWall): void {
  const k = Math.round(c.x * 3 + c.z), g = kit.at(c.x, c.z, c.yaw, y), s = small.at(c.x, c.z, c.yaw, y);
  const w = Math.max(2.4, c.w), d = Math.max(2.4, c.d), at = (x: number, z: number): Pt => { const q = g.p(x, 0, z); return [q[0], q[2]]; };
  const roof = ROOFS[Math.floor(hash(k, 2) * ROOFS.length)], wall = WOOD[Math.floor(hash(k, 1) * WOOD.length)];
  const slope = (y0: number, rise: number) => {
    for (const e of [-1, 1]) {
      kit.quad(g.p(0, y0 + rise, -d / 2 - 0.3), g.p(e * (w / 2 + 0.35), y0 - 0.1, -d / 2 - 0.3), g.p(e * (w / 2 + 0.35), y0 - 0.1, d / 2 + 0.55), g.p(0, y0 + rise, d / 2 + 0.55), roof);
      if (!c.open) for (const z of [-d / 2, d / 2]) kit.tri(g.p(0, y0 + rise - 0.06, z), g.p((e * w) / 2, y0, z), g.p(0, y0, z), new THREE.Color(wall));
    }
  };
  if (c.open) {
    // Shelter beside the pier: roof on posts, tables below
    for (const a of [-1, 1]) for (const b of [-1, 0, 1]) {
      g.box(0.16, 2.4, 0.16, a * (w / 2 - 0.1), 0, b * (d / 2 - 0.1), 0x6b4f33);
      const p = at(a * (w / 2 - 0.1), b * (d / 2 - 0.1));
      addWall(p[0] - 0.08, p[1], p[0] + 0.08, p[1], 0.16, 3);
    }
    slope(2.4, 1.1);
    for (const z of [-d / 4, d / 4]) s.box(1.7, 0.06, 0.7, 0, 0.74, z, 0xa07c50).box(1.7, 0.05, 0.28, 0, 0.44, z + 0.62, 0xa07c50).box(1.7, 0.05, 0.28, 0, 0.44, z - 0.62, 0xa07c50).box(0.08, 0.74, 0.6, -0.6, 0, z, 0x6b4f33).box(0.08, 0.74, 0.6, 0.6, 0, z, 0x6b4f33);
    return;
  }
  const stilts = c.shore < 45 && hash(k, 3) < 0.75, up = stilts ? 1.5 + hash(k, 4) * 0.7 : 0.15, h = 2.15 + hash(k, 5) * 0.35;
  if (stilts) for (const a of [-1, 1]) for (const b of [-1, 0, 1]) g.box(0.18, up, 0.18, a * (w / 2 - 0.12), 0, b * (d / 2 - 0.12), 0x55483a);
  g.box(w, h, d, 0, up, 0, wall);
  // Lines between the boards, corner posts, plinth of the floor
  for (let q = 0.3; q < h; q += 0.3) for (const e of [-1, 1]) s.box(w + 0.02, 0.02, 0.02, 0, up + q, (e * d) / 2, 0x3b3128).box(0.02, 0.02, d + 0.02, (e * w) / 2, up + q, 0, 0x3b3128);
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.12, h, 0.12, (a * w) / 2, up, (b * d) / 2, 0xe8e2d2);
  slope(up + h, Math.min(1.5, w * 0.3));
  // Terrace towards the water with a railing, door and windows
  const t = 1.4;
  g.box(w, 0.1, t, 0, up - 0.1, d / 2 + t / 2, 0x86745c);
  for (const e of [-1, 1]) {
    if (stilts) g.box(0.14, up, 0.14, e * (w / 2 - 0.1), 0, d / 2 + t - 0.1, 0x55483a);
    s.bar([(e * w) / 2, up + 0.9, d / 2], [(e * w) / 2, up + 0.9, d / 2 + t], 0.035, 0x6b4f33);
  }
  if (stilts) {
    s.bar([-w / 2, up + 0.9, d / 2 + t], [w / 2, up + 0.9, d / 2 + t], 0.035, 0x6b4f33);
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.max(2, Math.round(w / 0.8))) s.bar([x, up, d / 2 + t], [x, up + 0.9, d / 2 + t], 0.025, 0x6b4f33);
    // Steps up the side
    for (let i = 0; i < 6; i++) s.box(0.8, 0.05, 0.26, w / 2 + 0.45, (up * (i + 1)) / 7, d / 2 + t - 0.2 - i * 0.26, 0x7f6d57);
  }
  const lit = hash(k, 6) < 0.5 ? 0x24313a : 0x2d3f4a, door = w > 3.4 ? -w / 4 : 0;
  g.box(0.8, 1.9, 0.05, door, up, d / 2 + 0.02, 0x4a3a2a);
  if (w > 3.4) g.box(1.02, 0.94, 0.04, w / 4, up + 0.88, d / 2 + 0.02, 0xefeae0).box(0.86, 0.78, 0.05, w / 4, up + 0.96, d / 2 + 0.03, lit);
  for (const e of [-1, 1]) g.box(0.04, 0.84, 0.94, (e * w) / 2 + e * 0.02, up + 0.92, 0, 0xefeae0).box(0.05, 0.68, 0.78, (e * w) / 2 + e * 0.03, up + 1, 0, lit);
  if (hash(k, 7) < 0.5) g.cyl(0.09, 0.09, 1.3, w * 0.28, up + h + 0.4, -d * 0.2, 0x54585b, 7);
  addWall(...at(0, -d / 2), ...at(0, d / 2 + (stilts ? t : 0)), w, y + up + h);
}

/** Lift net of the Austrian fishing huts, a "Daubel": known from the region, which hut has one is a guess. */
function liftNet(g: Place, out: number): void {
  g.bar([0, 2.2, 1.5], [0, 4.2, out], 0.06, 0x6b5a45);
  const net = 0x3c4a44;
  for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) g.bar([0, 4.1, out], [a, 2.3, out + b], 0.018, net, 4);
  for (let i = -3; i <= 3; i++) g.bar([i * 0.46, 2.3, out - 1.4], [i * 0.46, 2.3, out + 1.4], 0.008, net, 3).bar([-1.4, 2.3, out + i * 0.46], [1.4, 2.3, out + i * 0.46], 0.008, net, 3);
}

/** Everything along the river except water, roads and trees. Returns where boats lie. */
export function buildMorava(m: MoravaData, lakes: Lakes, relief: Relief, kit: Kit, small: Kit, addWall: AddWall, platforms: Platform[], textures: TextureBundle, group: THREE.Group): Mooring[] {
  const moorings: Mooring[] = [];
  const sign = (title: string, sub: string, w: number, h: number, p: number[], yaw: number, bg = '#1e3a5f', fg = '#ffffff') => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: textures.createSignTexture(title, sub, bg, fg, fg), side: THREE.DoubleSide }));
    b.position.set(p[0], p[1], p[2]);
    b.rotation.y = yaw;
    b.userData.level = 1;
    group.add(b);
  };

  // Harbour: the mapped pier, and downstream of it three boathouses
  const pier = lakes.bank(m.pier[0][1][0], m.pier[0][1][1])!, yaw = Math.atan2(pier.nx, pier.nz);
  const first = jetty(kit, small, [pier.x, pier.z], yaw, 7, 1.7, addWall, platforms);
  for (const [side, kind] of [[1, 'motorboat'], [-1, 'skiff']] as const) {
    const p = first.p(side * 2.2, 0, 4);
    moorings.push({ x: p[0], z: p[2], yaw, kind });
  }
  for (const [i, off] of [17, 27, 37].entries()) {
    // The bank bends: every house looks for its own place on it
    const b = lakes.bank(pier.x - pier.nz * off, pier.z + pier.nx * off)!, turn = Math.atan2(b.nx, b.nz);
    const g = boathouse(kit, small, [b.x, b.z], turn, [0x8c6a45, 0x9a4b38, 0x4f6a78][i], addWall, platforms), p = g.p(0, 0, 3.6);
    moorings.push({ x: p[0], z: p[2], yaw: turn, kind: i === 1 ? 'skiff' : 'motorboat' });
    if (i === 1) sign('LODENICA GAJARY', 'PRÍSTAVISKO MORAVA', 3.6, 0.9, g.p(0, 3.45, -3.48), turn + Math.PI);
    sign(['L1', 'L2', 'L3'][i], '', 0.8, 0.5, g.p(0, 3.4, 6.7), turn);
  }
  // Way sign on the car park, benches and a fireplace
  const h = kit.at(HARBOUR.x, HARBOUR.z, 0), hs = small.at(HARBOUR.x, HARBOUR.z, 0);
  h.box(0.12, 2.5, 0.12, 9, 0, 2, 0x6b4a2c);
  sign('PRÍSTAV MORAVA', 'ČLNY · RYBOLOV', 2, 0.8, h.p(9, 2.1, 2.1), 0);
  for (let i = 0; i < 9; i++) hs.box(0.3, 0.2, 0.25, 6 + Math.cos(i * 0.7) * 0.7, 0, -8 + Math.sin(i * 0.7) * 0.7, i % 2 ? 0x8b8880 : 0x77736a);
  hs.cyl(0.5, 0.1, 0.2, 6, 0, -8, 0x2a2622, 8);
  for (const [x, z] of [[4, -8], [8, -8]]) h.cyl(0.2, 0.2, 1.6, x, 0.05, z - 0.8, 0x7a5a3c, 7);

  // Cabins; those close to the water have a jetty, and most of these a boat
  let n = 0;
  for (const c of m.cabins) {
    cabin(kit, small, c, relief.at(c.x, c.z), addWall);
    if (c.open || c.shore > 24 || Math.hypot(c.x - HARBOUR.x, c.z - HARBOUR.z) < 70) continue;
    const b = lakes.bank(c.x, c.z), k = Math.round(c.x + c.z);
    if (!b) continue;
    if (c.far && c.shore < 12 && hash(k, 11) < 0.5) liftNet(kit.at(c.x, c.z, Math.atan2(b.nx, b.nz)), c.shore + 2.5);
    if (hash(k, 10) > 0.62) continue;
    const turn = Math.atan2(b.nx, b.nz), g = jetty(kit, small, [b.x, b.z], turn, 4.5, 1.2, addWall, platforms);
    if (n++ % 2) continue;
    const p = g.p(1.75, 0, 3);
    moorings.push({ x: p[0], z: p[2], yaw: turn, kind: n % 4 === 1 ? 'motorboat' : 'skiff' });
  }

  // Flood wall along the road to the harbour (line and material mapped, height a guess)
  for (const w of m.wall) for (let i = 1; i < w.length; i++) {
    const [a, b] = [w[i - 1], w[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2(b[0] - a[0], b[1] - a[1]), parts = Math.ceil(len / 8);
    for (let k = 0; k < parts; k++) {
      const t = (k + 0.5) / parts, g = kit.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, turn);
      g.box(0.3, 1.2, len / parts - 0.03, 0, 0, 0, k % 2 ? 0xb9b6ac : 0xb2afa5).box(0.42, 0.1, len / parts - 0.03, 0, 1.2, 0, 0xc6c3b9);
    }
    addWall(a[0], a[1], b[0], b[1], 0.35, 1.3);
  }
  // Barriers of the water board, standing open
  for (const [x, z] of m.gates) {
    const g = kit.at(x + 2.6, z, 0.4, relief.at(x + 2.6, z));
    g.box(0.2, 1.1, 0.2, 0, 0, 0, 0xd62828);
    for (let i = 0; i < 8; i++) g.box(0.09, 0.55, 0.09, 0, 1 + i * 0.55, 0, i % 2 ? 0xd62828 : 0xf1efe8);
  }

  // The edge of the world: nobody gets further into Austria
  for (const line of m.border) for (let i = 1; i < line.length; i++) addWall(...line[i - 1], ...line[i], 0.6, 99);
  // Ropes with buoys where the navigable part ends
  const inside = ([x, z]: Pt) => x > m.bounds.minX && x < m.bounds.maxX && z > m.bounds.minZ + 6 && z < m.bounds.maxZ - 6;
  for (let i = 1; i < m.flow.length; i++) {
    const [a, b] = [m.flow[i - 1], m.flow[i]];
    if (inside(a) === inside(b)) continue;
    const z = inside(a) === (b[1] > a[1]) ? m.bounds.maxZ - 6 : m.bounds.minZ + 6, t = (z - a[1]) / (b[1] - a[1]), x = a[0] + (b[0] - a[0]) * t;
    let [from, to] = [x, x];
    while (lakes.under(from - 1, z)) from--;
    while (lakes.under(to + 1, z)) to++;
    addWall(from - 1, z, to + 1, z, 0.4, 99);
    for (let q = from + 1; q < to; q += 2.4) small.at(q, z, 0).cyl(0.2, 0.14, 0.34, 0, 0.02, 0, Math.round((q - from) / 2.4) % 2 ? 0xf4f2ec : 0xe8622c, 9);
  }
  return moorings;
}

/** Slopes and top of the embankment as one skin; round at the ends like the heights in Relief.ts. */
export function leveeSkin(ridges: Ridge[], material: THREE.Material): THREE.Mesh[] {
  return ridges.map(({ pts, half, height, slope }) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = pts.length;
    const row = (x: number, z: number, nx: number, nz: number, s: number) => {
      // From one foot over the top to the other
      for (const [o, y] of [[-half - slope, 0.02], [-half, height], [half, height], [half + slope, 0.02]]) {
        pos.push(x + nx * o, y, z + nz * o);
        uv.push(o / 6, s / 6);
      }
      const v = pos.length / 3 - 4;
      if (v >= 4) for (let k = 0; k < 3; k++) idx.push(v - 4 + k, v - 3 + k, v + k, v + k, v - 3 + k, v + 1 + k);
    };
    const dir = (i: number): Pt => { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) || 1; return [(pts[i + 1][0] - pts[i][0]) / l, (pts[i + 1][1] - pts[i][1]) / l]; };
    let s = 0;
    for (let i = 0; i < n; i++) {
      const a = dir(Math.max(0, i - 1)), b = dir(Math.min(n - 2, i)), l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1, u = [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      row(pts[i][0], pts[i][1], -u[1], u[0], s);
    }
    // Round ends
    for (const [i, back] of [[0, -1], [n - 1, 1]]) {
      const u = dir(i ? n - 2 : 0), base = Math.atan2(u[0] * back, u[1] * back), first = pos.length / 3;
      pos.push(pts[i][0], height, pts[i][1]);
      uv.push(0, 0);
      for (let k = 0; k <= 8; k++) {
        const a = base - Math.PI / 2 + (k / 8) * Math.PI;
        for (const [r, y] of [[half, height], [half + slope, 0.02]]) {
          pos.push(pts[i][0] + Math.sin(a) * r, y, pts[i][1] + Math.cos(a) * r);
          uv.push((Math.sin(a) * r) / 6, (Math.cos(a) * r) / 6);
        }
        if (k) idx.push(first, first + k * 2 - 1, first + k * 2 + 1, first + k * 2 - 1, first + k * 2, first + k * 2 + 1, first + k * 2 + 1, first + k * 2, first + k * 2 + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // Whichever way the triangles wind, the light comes from above
    const nor = geo.attributes.normal;
    for (let i = 0; i < nor.count; i++) if (nor.getY(i) < 0) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  });
}
