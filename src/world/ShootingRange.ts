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
 * orthophoto of 22 August 2020: the roof over the firing line, the rows of targets, the banks of earth, the yard and its sheds. What it looks like under the roof
 * was read from the club's own photographs of 2014 to 2016 (wiki/places/shooting-range.md). All in a frame of its own: the middle of the front edge of the roof,
 * +Z towards the targets, +X to the left of whoever shoots.
 */
export const RANGE = { x: 2769.5, z: -128.75, yaw: Math.atan2(-0.473, -0.881) };
/** Half the length of the roof, and how far it reaches back. */
const HALF = 23.35, DEEP = 7;
/** Rows of targets, metres from the edge of the roof. From the firing line, two metres further back, that makes 25, 50 and 100 m. */
export const ROWS = { 25: 23.1, 50: 48.1, 100: 98 } as const;
export type Distance = keyof typeof ROWS;
/** The firing line. */
export const LINE = -1.9;
/** Middle of a target above the ground, and its size: the French target C 50. The C 200, on which the club shoots its oldest guns, is not in the game. */
export const CARD = { y: 1.4, w: 0.52, h: 0.55 };
/** At 50 and 100 m two cards hang side by side in one frame, as in the photographs. One shoots at the one this far to the right of the middle. */
export const SIDE = { 25: 0, 50: 0.29, 100: 0.29 } as const;
const FLOOR = 0.12, EAVES = 2.9;
/** Height of the ledge at the front of a booth. */
export const LEDGE = 1.02;
/** Bays between the timber posts, and booths between the panels: three to a bay in the photographs. Their number follows from the width of a booth, about 1.5 m. */
const BAYS = 10, WIDE = (HALF * 2) / (BAYS * 3);
const booth = (i: number): number => HALF - (i + 0.5) * WIDE;
/** Booths without a ledge, for shooting lying down. Which ones they are is a guess. */
const LYING = [5, 14, 23];
/** Numbers of the booths with a ledge, from 0 on the left, and their middles. */
const BOOTHS = Array.from({ length: BAYS * 3 }, (_, i) => i).filter((i) => !LYING.includes(i));
export const STANDS = BOOTHS.map(booth);

export interface RangePlan {
  stands: { x: number; z: number; no: number }[];
  yaw: number;
  /** Local place to world. */
  at: (x: number, y: number, z: number) => THREE.Vector3;
  keeper: { x: number; y: number; z: number; yaw: number };
  /** Take away the boards that stand in the way of this stand's targets at that distance; `null` puts all back. */
  clear: (stand: number | null, distance: Distance) => void;
  /** Cards and boards, all that can stop a bullet before the bank. */
  targets: THREE.Mesh[];
}

const [C, S] = [Math.cos(RANGE.yaw), Math.sin(RANGE.yaw)];
const spot = (x: number, z: number): Pt => [RANGE.x + x * C + z * S, RANGE.z - x * S + z * C];

/** Arrival by fast travel: in the yard behind the roof, near the way in. */
export const YARD = { ...(([x, z]) => ({ x, z }))(spot(-17, -10.2)), yaw: RANGE.yaw };

/** Banks of earth on three sides. Their lines are measured; the heights are estimated from shadows and photographs, in which the mound behind the targets rises to twice the others. */
export const rangeRidges = (): Ridge[] => [
  { pts: [spot(11, 121), spot(-24, 121)], half: 1.2, height: 5.6, slope: 14 },
  { pts: [spot(27, 121), spot(11, 121)], half: 1, height: 2.9, slope: 7 },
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

/** School table with a green top and a chair, as they stand behind the booths in the photographs. */
function table(g: Place, x: number, z = -3.3): void {
  g.box(1.3, 0.03, 0.55, x, FLOOR + 0.72, z, 0x55694c);
  for (const a of [-0.58, 0.58]) g.box(0.03, 0.72, 0.03, x + a, FLOOR, z - 0.2, 0xa9adb0).box(0.03, 0.72, 0.03, x + a, FLOOR, z + 0.2, 0xa9adb0).box(0.03, 0.03, 0.45, x + a, FLOOR, z, 0xa9adb0);
  const c = x + 1.05;
  g.box(0.4, 0.025, 0.38, c, FLOOR + 0.45, z, 0xb98a55).box(0.38, 0.2, 0.025, c, FLOOR + 0.68, z - 0.2, 0xb98a55);
  for (const a of [-0.17, 0.17]) g.box(0.025, 0.85, 0.025, c + a, FLOOR, z - 0.19, 0x8d9194).box(0.025, 0.45, 0.025, c + a, FLOOR, z + 0.17, 0x8d9194);
}

/** Plates with the numbers of the booths, drawn as one strip as wide as the roof. */
function numbers(size: number): THREE.Mesh {
  const c = document.createElement('canvas');
  [c.width, c.height] = [4096, 32];
  const g = c.getContext('2d')!;
  g.font = 'bold 25px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < BAYS * 3; i++) {
    const x = ((i + 0.5) * c.width) / (BAYS * 3), half = (0.17 * c.width) / (HALF * 2);
    g.fillStyle = '#f4f3ee';
    g.fillRect(x - half, 0, half * 2, c.height);
    g.fillStyle = '#2c4f8a';
    g.fillText(String(i + 1), x, c.height / 2 + 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, size), new THREE.MeshLambertMaterial({ map, alphaTest: 0.5 }));
}

/** Picture of the target C 50: ten rings 25 mm wide, black from the seventh inwards. */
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
  const sheet = 0xdfe3e4, pine = 0xc99a55, block = 0x9a9c99, chip = 0xc9a062;

  // Metal sheets on a timber frame, open to the targets
  g.box(HALF * 2, FLOOR, DEEP, 0, 0, -DEEP / 2, 0xb4b3ad);
  const [f, r, b] = [[EAVES, 0.35], [EAVES + 0.55, -2.4], [EAVES - 0.35, -DEEP - 0.3]];
  for (const [p, q] of [[f, r], [r, b]]) {
    kit.quad(g.p(HALF + 0.2, p[0], p[1]), g.p(-HALF - 0.2, p[0], p[1]), g.p(-HALF - 0.2, q[0], q[1]), g.p(HALF + 0.2, q[0], q[1]), sheet);
    kit.quad(g.p(HALF + 0.2, p[0] - 0.05, p[1]), g.p(-HALF - 0.2, p[0] - 0.05, p[1]), g.p(-HALF - 0.2, q[0] - 0.05, q[1]), g.p(HALF + 0.2, q[0] - 0.05, q[1]), 0x8f9596);
  }
  g.box(HALF * 2 + 0.4, 0.2, 0.06, 0, EAVES - 0.16, 0.3, pine);
  for (const [y, z] of [[2.66, -0.12], [2.82, -1.45], [3.05, -2.9], [2.78, -4.5], [2.5, -5.9]]) g.box(HALF * 2 - 0.2, 0.16, 0.1, 0, y, z, pine);
  for (let i = 0; i <= BAYS; i++) {
    const x = Math.max(-HALF + 0.15, Math.min(HALF - 0.15, HALF - i * WIDE * 3));
    g.box(0.16, 2.62, 0.16, x, 0, -1.45, pine).box(0.12, 0.18, DEEP - 0.3, x, 2.62, -DEEP / 2 + 0.05, pine);
    for (const e of [-1, 1]) if (Math.abs(x + e * 0.7) < HALF) s.bar([x, 2.05, -1.45], [x + e * 0.62, 2.66, -1.45], 0.05, pine, 4);
    wall(x - 0.08, -1.45, x + 0.08, -1.45, 0.16, 3);
  }
  // Walls of grey concrete blocks. The one at the back has no opening in the photographs; one comes in at the right-hand end, beside the corner
  const blocks = (x0: number, z0: number, x1: number, z1: number, h: number, y = 0) => {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), long = Math.hypot(x1 - x0, z1 - z0), [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    g.box(along ? long : 0.2, h, along ? 0.2 : long, x, y, z, block);
    for (let c = Math.ceil(y / 0.25) * 0.25 + 0.25; c < y + h; c += 0.25) s.box(along ? long : 0.206, 0.014, along ? 0.206 : long, x, c, z, 0x7c7e7b);
    if (y === 0) wall(x0, z0, x1, z1, 0.2);
  };
  blocks(HALF, -DEEP, -HALF, -DEEP, EAVES - 0.4);
  blocks(HALF - 0.1, 0, HALF - 0.1, -DEEP, EAVES - 0.25);
  blocks(-HALF + 0.1, 0, -HALF + 0.1, -5.1, EAVES - 0.25);
  blocks(-HALF + 0.1, -6.7, -HALF + 0.1, -DEEP, EAVES - 0.4);
  blocks(-HALF + 0.1, -5.1, -HALF + 0.1, -6.7, EAVES - 0.4 - 2.15, 2.15);
  const floor = spot(0, -DEEP / 2);
  platforms.push({ x: floor[0], z: floor[1], yaw: RANGE.yaw, hw: HALF, hd: DEEP / 2, y0: FLOOR, y1: FLOOR });
  rooms.push({ id: 'range', sk: 'Strelnica Gajary', en: 'Gajary shooting range', pts: [spot(HALF, 0), spot(-HALF, 0), spot(-HALF, -DEEP), spot(HALF, -DEEP)], top: EAVES });

  // Booths: panels of chipboard, and a dark ledge at the front of each. Nobody walks into the line of fire
  for (let i = 1; i < BAYS * 3; i++) {
    const x = HALF - i * WIDE;
    g.box(0.05, 2.5, 1.25, x, FLOOR, -0.78, chip);
    wall(x, -0.15, x, -1.4, 0.06, 2.6);
  }
  wall(-HALF, -0.3, HALF, -0.3, 0.2, 1.2);
  for (let i = 0; i < BAYS * 3; i++) {
    if (!LYING.includes(i)) g.box(WIDE - 0.05, 0.04, 0.45, booth(i), LEDGE - 0.04, -0.33, 0x4b3c36);
    else {
      s.box(0.75, 0.02, 1.9, booth(i), FLOOR, -1.15, 0x2f5a45);
      // Tape instead of the ledge: a guess
      s.box(WIDE - 0.05, 0.07, 0.01, booth(i), 0.72, -0.2, 0xd62828);
    }
  }
  const plates = numbers(0.2), front = g.p(0, EAVES - 0.06, 0.26);
  plates.position.set(front[0], front[1], front[2]);
  plates.rotation.y = RANGE.yaw + Math.PI;
  group.add(plates);
  for (const x of [20.6, 15.9, 11.3, 2, -2.7, -12, -16.7]) {
    table(s, x);
    wall(x - 0.65, -3.3, x + 0.65, -3.3, 0.55, 0.9);
  }
  // Yellow line that keeps the onlookers back, and a sack for rubbish
  s.box(HALF * 2 - 1, 0.006, 0.07, 0, FLOOR, -4.35, 0xd9b23a);
  s.box(0.42, 0.75, 0.42, 14, FLOOR, -DEEP + 0.45, 0x1f5a4a);

  // Targets: posts, beam and cards for every stand and row
  const picture = new THREE.CanvasTexture(targetPicture());
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  const cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(CARD.w, CARD.h), new THREE.MeshLambertMaterial({ map: picture }), STANDS.length * 5), at = new THREE.Object3D();
  // The boards can be taken away, as the real frames can: those of the nearer rows stand right in front of the farther ones
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), STANDS.length * 5), inWay: { mesh: THREE.InstancedMesh; i: number; m: THREE.Matrix4; stand: number; d: Distance }[] = [];
  const board = (stand: number, d: Distance, w: number, h: number, deep: number, x: number, y: number, z: number, col: number) => {
    const q = g.p(x, y, z), i = inWay.filter((o) => o.mesh === boards).length;
    at.position.set(q[0], q[1], q[2]);
    at.rotation.y = RANGE.yaw + Math.PI;
    at.scale.set(w, h, deep);
    at.updateMatrix();
    at.scale.set(1, 1, 1);
    boards.setMatrixAt(i, at.matrix);
    boards.setColorAt(i, new THREE.Color(col));
    inWay.push({ mesh: boards, i, m: at.matrix.clone(), stand, d });
  };
  let n = 0;
  for (const d of [25, 50, 100] as const) {
    const z = ROWS[d], pair = SIDE[d] > 0;
    g.box(HALF * 2 - 4, 0.08, 0.16, 0, 0, z + 0.25, 0xb9b3a3);
    BOOTHS.forEach((i, stand) => {
      const x = booth(i);
      // Green steel frame with two boards; at 25 m one board on two pale posts
      if (pair) for (const e of [-0.61, 0.61]) g.box(0.035, CARD.y + 0.52, 0.035, x + e, 0, z + 0.05, 0x4c8a6b);
      else for (const e of [-0.2, 0.2]) board(stand, d, 0.1, CARD.y - 0.2, 0.05, x + e, CARD.y / 2 - 0.1, z + 0.05, 0xd9c48f);
      board(stand, d, pair ? 1.2 : 0.6, 0.6, 0.02, x, CARD.y, z + 0.03, 0xe6dcc0);
      for (const e of pair ? [-SIDE[d], SIDE[d]] : [0]) {
        const p = g.p(x + e, CARD.y, z);
        at.position.set(p[0], p[1], p[2]);
        at.rotation.y = RANGE.yaw + Math.PI;
        at.updateMatrix();
        inWay.push({ mesh: cards, i: n, m: at.matrix.clone(), stand, d });
        cards.setMatrixAt(n++, at.matrix);
      }
    });
    if (!pair) continue;
    const row = numbers(0.24), p = g.p(0, CARD.y + 0.46, z + 0.02);
    row.position.set(p[0], p[1], p[2]);
    row.rotation.y = RANGE.yaw + Math.PI;
    group.add(row);
  }
  for (const m of [cards, boards]) {
    m.userData.live = true;
    m.computeBoundingSphere();
    group.add(m);
  }
  const gone = new THREE.Matrix4().makeScale(0, 0, 0);
  const clear = (stand: number | null, distance: Distance): void => {
    for (const o of inWay) o.mesh.setMatrixAt(o.i, o.stand === stand && o.d < distance ? gone : o.m);
    for (const m of [cards, boards]) m.instanceMatrix.needsUpdate = true;
  };
  // Green pole with the red flag by the right end of the mound
  s.box(0.1, 9, 0.1, -22.5, 0, 113, 0x3c7a5c).box(0.03, 0.55, 0.85, -22.5, 8.4, 113.5, 0xd62828);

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
  // The sign on a yellow stake is real; where it stands is a guess
  s.box(0.04, 1.5, 0.04, -25.2, 0, 1.4, 0xd9b23a);
  lettering(group, g, ['POZOR', 'STRELNICA', 'NEVSTUPOVAŤ!'], 0.62, 0.42, -25.2, 1.55, 1.36, '#d62828', '#ffffff', Math.PI);
  // Table of the man who hands out the guns: invented
  s.box(1.8, 0.04, 0.7, 7.9, FLOOR + 0.74, -5.4, 0x9a7248);
  for (const a of [-0.8, 0.8]) for (const c of [-0.28, 0.28]) s.box(0.05, 0.74, 0.05, 7.9 + a, FLOOR, -5.4 + c, 0x6e5236);
  wall(7, -5.4, 8.8, -5.4, 0.7, 1);
  const k = spot(7.9, -6.25);
  return {
    stands: STANDS.map((x, i) => { const [wx, wz] = spot(x, LINE); return { x: wx, z: wz, no: BOOTHS[i] + 1 }; }), yaw: RANGE.yaw, clear, targets: [cards, boards],
    at: (x, y, z) => new THREE.Vector3(...(g.p(x, y, z) as [number, number, number])), keeper: { x: k[0], y: FLOOR, z: k[1], yaw: RANGE.yaw },
  };
}
