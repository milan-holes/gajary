import * as THREE from 'three';
import type { BuildingData, GajaryMapData, MapBounds, RoadData, WaterwayData } from '../types';
import type { AddWall } from './Fences';
import type { Platform, Room } from './Interiors';
import type { Kit, Place } from './Kit';
import { lettering } from './Lettering';
import type { Ridge } from './Relief';

type Pt = [number, number];

/** public/data/range.json, made by scripts/build_range.py: the land between the village and the shooting range. */
export interface RangeData {
  bounds: MapBounds;
  roads: RoadData[];
  buildings: BuildingData[];
  waterways: WaterwayData[];
  trees: [number, number, number, number, number][];
  woods: Pt[][];
}

/**
 * Shooting range of Gajary, home of the club ŠSK Gajary, in the fields by the wood. The club gives its place as N 48.4677292 E 16.9614092. Measured on the state
 * orthophoto of 22 August 2020: the roof over the firing line, the rows of targets, the banks of earth, the yard and its sheds. All in a frame of its own: the
 * middle of the front edge of the roof, +Z towards the targets, +X to the left of whoever shoots.
 */
export const RANGE = { x: 2769.5, z: -128.75, yaw: Math.atan2(-0.473, -0.881) };
/** Half the length of the roof, and how far it reaches back. */
const HALF = 23.35, DEEP = 7;
/** Rows of targets, metres from the edge of the roof. From the firing line, two metres further back, that makes 25, 50 and 100 m. */
export const ROWS = { 25: 23.1, 50: 48.1, 100: 98 } as const;
export type Distance = keyof typeof ROWS;
/** The firing line. */
export const LINE = -1.9;
/** Middle of a target above the ground, and its size: the French target C 200, on which the club shoots its matches. */
export const CARD = { y: 1.4, w: 0.52, h: 0.55 };
const FLOOR = 0.12, EAVES = 2.9;
/** Shooting stands. How many there are is not known. */
export const STANDS = Array.from({ length: 10 }, (_, i) => 19 - i * 4.1);

export interface RangePlan {
  stands: { x: number; z: number; no: number }[];
  yaw: number;
  /** Local place to world. */
  at: (x: number, y: number, z: number) => THREE.Vector3;
  keeper: { x: number; y: number; z: number; yaw: number };
}

const [C, S] = [Math.cos(RANGE.yaw), Math.sin(RANGE.yaw)];
const spot = (x: number, z: number): Pt => [RANGE.x + x * C + z * S, RANGE.z - x * S + z * C];

/** Arrival by fast travel: in the yard behind the roof. */
export const YARD = { ...(([x, z]) => ({ x, z }))(spot(13, -10.5)), yaw: RANGE.yaw };

/** Banks of earth on three sides. Their lines are measured; the height is estimated from the shadows. */
export const rangeRidges = (): Ridge[] => [
  { pts: [spot(27, 121), spot(-26, 121)], half: 1.2, height: 5, slope: 14 },
  { pts: [spot(27.4, 2), spot(27.4, 112)], half: 0.8, height: 2.8, slope: 4.4 },
  { pts: [spot(-24.4, 4), spot(-24.4, 112)], half: 0.8, height: 2.8, slope: 3.6 },
];

/** Trees and bushes on the banks, from the same photograph; their heights are a guess. */
const GROWN: [number, number, number][] = [
  [2709.7, -241.2, 2.4], [2713.6, -241.2, 2.2], [2718.6, -243.2, 2.6], [2723.5, -245.2, 2.8], [2727.5, -248.1, 2.9], [2731.4, -250.1, 2.8], [2736.4, -251.1, 2.4], [2709.7, -233.3, 2.3],
  [2713.6, -235.3, 2], [2692.9, -233.3, 1.6], [2689.9, -227.3, 1.7], [2739.4, -233.8, 2.6], [2723, -222.9, 1.7], [2749.3, -228.3, 2.6], [2748.3, -237.2, 1.9], [2743.3, -243.2, 1.9], [2763.1, -206.1, 1.4],
];

/** Add the land around the range to the map. It becomes a part of the playable world of its own, east of the village. */
export function joinRange(map: GajaryMapData, r: RangeData): GajaryMapData {
  return {
    ...map,
    meta: { ...map.meta, beyond: [...(map.meta.beyond ?? []), { ...r.bounds, fine: { minX: 2660, maxX: 2830, minZ: -275, maxZ: -80 } }] },
    roads: [...map.roads, ...r.roads],
    buildings: [...map.buildings, ...r.buildings],
    waterways: [...map.waterways, ...r.waterways],
    trees: [...(map.trees ?? []), ...r.trees, ...GROWN.map(([x, z, s]): [number, number, number, number, number] => [x, z, s, 0, s * 2.1])],
    surfaces: [...(map.surfaces ?? []), { kind: 'gravel', pts: [[2752.6, -111.6], [2794.4, -131.4], [2793.4, -125], [2783, -94.5], [2768, -100.6], [2755.3, -105.6]] }],
    parkings: [...(map.parkings ?? []), { cx: 2772.5, cz: -110.5, pts: [[2755.6, -112.2], [2791.6, -128.6], [2783.4, -99], [2769, -104.6], [2757.6, -108.6]] }],
    pois: [...map.pois, { name: 'Strelnica Gajary', kind: 'range', ...YARD, lat: 0, lon: 0 }],
    range: r,
  };
}

/** Table with the chair behind it, as the club lists them among the things it provides. */
function table(g: Place, x: number): void {
  const wood = 0x9a7248;
  g.box(1.5, 0.05, 0.75, x, FLOOR + 0.74, -0.85, wood);
  for (const a of [-0.65, 0.65]) for (const b of [-0.28, 0.28]) g.box(0.07, 0.74, 0.07, x + a, FLOOR, -0.85 + b, 0x6e5236);
  g.box(0.42, 0.04, 0.4, x + 1.05, FLOOR + 0.45, -2.1, 0x35506e).box(0.42, 0.42, 0.04, x + 1.05, FLOOR + 0.5, -2.32, 0x35506e);
  for (const a of [-0.17, 0.17]) for (const b of [-0.16, 0.16]) g.box(0.03, 0.45, 0.03, x + 1.05 + a, FLOOR, -2.1 + b, 0x3a3d40);
}

/** Low plank bed for shooting lying down. */
function bed(g: Place, x: number): void {
  g.box(0.95, 0.05, 2, x, FLOOR + 0.35, -4.4, 0xa58054).box(0.85, 0.04, 1.8, x, FLOOR + 0.4, -4.4, 0x47603f);
  for (const a of [-0.4, 0.4]) for (const b of [-0.9, 0.9]) g.box(0.08, 0.35, 0.08, x + a, FLOOR, -4.4 + b, 0x6e5236);
}

/** Picture of the target C 200: ten rings, black from the seventh inwards. */
export function targetPicture(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [416, 440];
  const g = c.getContext('2d')!, k = c.width / CARD.w;
  g.fillStyle = '#efe9d8';
  g.fillRect(0, 0, c.width, c.height);
  g.font = 'bold 15px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let n = 1; n <= 10; n++) {
    const r = (11 - n) * RING * k, dark = n >= 7;
    g.beginPath();
    g.arc(c.width / 2, c.height / 2, r, 0, 7);
    g.fillStyle = dark ? '#1b1b1c' : '#efe9d8';
    g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = dark ? '#d8d3c4' : '#2a2a2a';
    g.stroke();
    g.fillStyle = dark ? '#d8d3c4' : '#2a2a2a';
    if (n < 10) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillText(String(n), c.width / 2 + a * (r - RING * k * 0.5), c.height / 2 + b * (r - RING * k * 0.5));
  }
  return c;
}

/** Width of a ring of the target, metres. */
export const RING = 0.025;

export function buildShootingRange(kit: Kit, small: Kit, addWall: AddWall, platforms: Platform[], rooms: Room[], group: THREE.Group): RangePlan {
  const g = kit.at(RANGE.x, RANGE.z, RANGE.yaw), s = small.at(RANGE.x, RANGE.z, RANGE.yaw);
  const wall = (x0: number, z0: number, x1: number, z1: number, thick = 0.14, top = 4) => void addWall(...spot(x0, z0), ...spot(x1, z1), thick, top);
  const steel = 0x6f7a80, sheet = 0xdfe3e4, inner = 0xc9c3b4;

  // Roof of light metal sheets with its ridge towards the front, open to the targets
  g.box(HALF * 2, FLOOR, DEEP, 0, 0, -DEEP / 2, 0xaaa79e);
  const [f, r, b] = [[EAVES, 0.35], [EAVES + 0.55, -2.4], [EAVES - 0.35, -DEEP - 0.3]];
  for (const [p, q] of [[f, r], [r, b]]) {
    kit.quad(g.p(HALF + 0.2, p[0], p[1]), g.p(-HALF - 0.2, p[0], p[1]), g.p(-HALF - 0.2, q[0], q[1]), g.p(HALF + 0.2, q[0], q[1]), sheet);
    kit.quad(g.p(HALF + 0.2, p[0] - 0.09, p[1]), g.p(-HALF - 0.2, p[0] - 0.09, p[1]), g.p(-HALF - 0.2, q[0] - 0.09, q[1]), g.p(HALF + 0.2, q[0] - 0.09, q[1]), 0x9d9a90);
  }
  g.box(HALF * 2 + 0.4, 0.34, 0.08, 0, EAVES - 0.28, 0.3, steel);
  for (let i = 0; i <= 12; i++) {
    const x = -HALF + 0.12 + (i * (HALF * 2 - 0.24)) / 12;
    g.box(0.14, EAVES - 0.2, 0.14, x, 0, -0.08, steel).box(0.1, EAVES + 0.3, 0.1, x, 0, -2.4, steel);
    wall(x - 0.07, -0.08, x + 0.07, -0.08, 0.14, 3);
  }
  // Closed sides and back; three ways through to the yard. Where the doors really are is a guess
  const doors = [13, 3.4, -13];
  for (const e of [-1, 1]) {
    g.box(0.1, EAVES - 0.3, DEEP, e * HALF, 0, -DEEP / 2, inner);
    wall(e * HALF, 0, e * HALF, -DEEP);
  }
  let from = HALF;
  for (const d of [...doors, null]) {
    const to = d === null ? -HALF : d + 0.8;
    g.box(from - to, EAVES - 0.35, 0.1, (from + to) / 2, 0, -DEEP, inner);
    wall(from, -DEEP, to, -DEEP);
    if (d === null) break;
    g.box(1.6, EAVES - 0.35 - 2.15, 0.1, d, 2.15, -DEEP, inner);
    from = d - 0.8;
  }
  const floor = spot(0, -DEEP / 2);
  platforms.push({ x: floor[0], z: floor[1], yaw: RANGE.yaw, hw: HALF, hd: DEEP / 2, y0: FLOOR, y1: FLOOR });
  rooms.push({ id: 'range', sk: 'Strelnica Gajary', en: 'Gajary shooting range', pts: [spot(HALF, 0), spot(-HALF, 0), spot(-HALF, -DEEP), spot(HALF, -DEEP)], top: EAVES });

  // Rail along the whole front: nobody walks into the line of fire
  g.box(HALF * 2 - 0.3, 0.06, 0.1, 0, 0.62, -0.25, 0xb23a2e);
  wall(-HALF, -0.3, HALF, -0.3, 0.2, 1.2);
  STANDS.forEach((x, i) => {
    table(s, x);
    wall(x - 0.75, -0.85, x + 0.75, -0.85, 0.75, 0.9);
    if (i % 3 === 2) {
      bed(s, x);
      wall(x, -3.5, x, -5.3, 0.9, 0.5);
    }
    lettering(group, g, [String(i + 1)], 0.42, 0.3, x, EAVES - 0.26, 0.25, '#f2c229', '#1a1a1a', Math.PI);
    // Sandbag to rest a rifle on
    s.box(0.34, 0.12, 0.2, x - 0.42, FLOOR + 0.79, -0.72, 0x8d8463);
  });

  // Targets: posts, beam and one card for every stand and row
  const picture = new THREE.CanvasTexture(targetPicture());
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  const cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(CARD.w, CARD.h), new THREE.MeshLambertMaterial({ map: picture }), STANDS.length * 3), at = new THREE.Object3D();
  let n = 0;
  for (const z of Object.values(ROWS)) {
    g.box(41.5, 0.12, 0.16, 1, 0, z + 0.25, 0xb9b3a3);
    for (const x of STANDS) {
      for (const e of [-0.33, 0.33]) g.box(0.05, CARD.y + 0.36, 0.05, x + e, 0, z + 0.06, 0x8a6a45);
      for (const y of [CARD.y - 0.32, CARD.y + 0.3]) g.box(0.71, 0.05, 0.04, x, y, z + 0.06, 0x8a6a45);
      g.box(0.62, 0.6, 0.015, x, CARD.y - 0.3, z + 0.03, 0xb99a6a);
      const p = g.p(x, CARD.y, z);
      at.position.set(p[0], p[1], p[2]);
      at.rotation.y = RANGE.yaw + Math.PI;
      at.updateMatrix();
      cards.setMatrixAt(n++, at.matrix);
    }
  }
  cards.userData.live = true;
  cards.computeBoundingSphere();
  group.add(cards);
  // Logs at the foot of the bank that catches the bullets
  g.box(39, 0.3, 0.3, 1, 0, 104.4, 0x8a7a5c);
  s.box(0.08, 4.4, 0.08, 22.2, 0, 1.2, 0xc9ced0).box(0.03, 0.55, 0.85, 22.2, 3.8, 1.65, 0xd62828);

  // Club house and shed behind the roof, and the hut at the far corner of the yard: ground plans measured, the rest a guess
  const shed = (x: number, z: number, w: number, d: number, h: number, col: number, roof: number) => {
    g.box(w, h, d, x, 0, z, col).box(w + 0.3, 0.12, d + 0.3, x, h, z, roof);
    const [i, k] = [w / 2, d / 2];
    for (const [p, q] of [[[-i, -k], [i, -k]], [[i, -k], [i, k]], [[i, k], [-i, k]], [[-i, k], [-i, -k]]]) wall(x + p[0], z + p[1], x + q[0], z + q[1], 0.15, h);
  };
  shed(-3.1, -9.95, 7, 5.7, 2.6, 0xe4e1d6, 0xe8eaea);
  s.box(0.95, 2, 0.06, -1.6, 0.05, -12.82, 0x5b4630);
  s.box(1.6, 0.9, 0.05, -4.5, 1.1, -12.82, 0x33454f).box(1.76, 0.07, 0.12, -4.5, 1.03, -12.84, 0xf2f2ee);
  shed(8.6, -8.8, 3.3, 3.4, 2.4, 0xd7d9d6, 0xe8eaea);
  shed(1.9, -29.9, 3.2, 7, 2.5, 0x6b6f6c, 0x55595a);
  lettering(group, g, ['STRELNICA GAJARY'], 5.2, 0.7, -3.1, 1.95, -12.86, '#1f4a33', '#ffffff', Math.PI);
  lettering(group, g, ['ŠSK GAJARY'], 3, 0.6, 15.5, 2.05, -DEEP + 0.07, '#1f4a33', '#ffffff');
  lettering(group, g, ['VÝDAJ ZBRANÍ'], 2.6, 0.4, 7.9, 1.7, -DEEP + 0.07, '#f4f3ee', '#1a1a1a');
  lettering(group, g, ['POZOR — STREĽBA!  VSTUP DO DRÁHY ZAKÁZANÝ'], 5, 0.42, -18.5, 1.75, -DEEP + 0.07, '#d62828', '#ffffff');
  // Counter where the guns are handed out, with the rack behind it
  g.box(3, 1, 0.55, 7.9, FLOOR, -5.4, 0x7d6b50).box(3.15, 0.05, 0.7, 7.9, FLOOR + 1, -5.4, 0xa58a62);
  wall(6.4, -5.4, 9.4, -5.4, 0.6, 1.2);
  for (let i = 0; i < 6; i++) {
    const x = 6.7 + i * 0.45;
    s.box(0.05, 0.42, 0.09, x, FLOOR + 0.1, -DEEP + 0.16, 0x6d4526).bar([x, FLOOR + 0.5, -DEEP + 0.16], [x, FLOOR + 1.35, -DEEP + 0.1], 0.018, 0x26282b, 6);
  }
  const k = spot(7.9, -6.25);
  return {
    stands: STANDS.map((x, i) => { const [wx, wz] = spot(x, LINE); return { x: wx, z: wz, no: i + 1 }; }), yaw: RANGE.yaw,
    at: (x, y, z) => new THREE.Vector3(...(g.p(x, y, z) as [number, number, number])), keeper: { x: k[0], y: FLOOR, z: k[1], yaw: RANGE.yaw },
  };
}
