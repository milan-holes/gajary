import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Town } from '../towns/Town';
import type { GajaryMapData, RoadData } from '../types';
import { closestOnSegment, inAny, type MapIndex } from './Footprint';
import { SegmentGrid } from './PlotFences';

/** One place to park along a street, parallel to the kerb. */
export interface Bay {
  x: number;
  z: number;
  /** The way the traffic beside it drives. */
  yaw: number;
  /** Towards the pavement. */
  nx: number;
  nz: number;
  /** On the carriageway, and not beside it. */
  on: boolean;
}

/** Length and width of one space: about what the Slovak standard asks for. */
export const BAY = { long: 5.7, wide: 2.1 };
/** Streets wider than this have room for parked cars on the carriageway itself. */
const ROOMY = 9.6;
/** Streets people park along. Big ones carry the traffic, lanes have no kerb. */
const KINDS = /^(residential|living_street|unclassified|tertiary)$/;

/** The same number between 0 and 1 for a place at every visit. */
export const fate = (x: number, z: number, salt = 0): number => {
  const s = Math.sin(Math.round(x * 2) * 12.9898 + Math.round(z * 2) * 78.233 + salt * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Where cars stand along the streets of a town. That they line nearly every street is what Street View shows (wiki/sources/street-view.md); which side and which space exactly is not in any open
 * data, so the single space is a guess. Every one is clear of pavements on the map, entrances, crossings, stops, junctions, trees and walls.
 */
export function planBays(town: Town, map: GajaryMapData, index: MapIndex, raised: (r: RoadData, x: number, z: number) => boolean): Bay[] {
  if (!town.city) return [];
  const { bounds: b } = map.meta, out: Bay[] = [];
  const shut = inAny([...(map.surfaces ?? []), ...(map.parkings ?? []), ...(map.beds ?? []), ...map.areas.filter((a) => /park|play|pitch|water|garden|cemetery/.test(a.kind) && a.pts.length > 2)].map((s) => s.pts));
  const fronts = new SegmentGrid((map.plotFences ?? []).map((f) => f.pts)), rails = new SegmentGrid([...(map.rails ?? []).map((r) => r.pts), ...(map.trams?.tracks ?? [])]);
  const spots = new SpotGrid();
  for (const t of map.trees ?? []) spots.add(t[0], t[1], 2);
  for (const [x, z] of map.crossings ?? []) spots.add(x, z, 9);
  for (const [x, z] of map.signals ?? []) spots.add(x, z, 9);
  for (const [x, z] of map.benches) spots.add(x, z, 2);
  for (const s of map.busStops) spots.add(s.x, s.z, 17);
  for (const p of [...town.spawns, ...town.travel, ...town.hubs, town.clinic, town.bench]) spots.add(p.x, p.z, 7);
  for (const l of town.links) spots.add(l.x, l.z, 45);
  for (const r of Object.values(town.places?.rooms ?? {})) spots.add(r.door[0], r.door[1], 8);
  for (const f of map.plotFences ?? []) {
    if (!f.gate) continue;
    for (let i = 1, left = f.gate; i < f.pts.length; i++) {
      const [p, q] = [f.pts[i - 1], f.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (left <= l || i === f.pts.length - 1) {
        spots.add(p[0] + ((q[0] - p[0]) * left) / (l || 1), p[1] + ((q[1] - p[1]) * left) / (l || 1), 5.6);
        break;
      }
      left -= l;
    }
  }
  // Blocks of flats and offices fill the kerb; where only family houses stand, cars are in the yards and a few in the street
  const dense = new SpotGrid();
  for (const q of map.buildings) if (q.kind === 'apartments' || (q.kind !== 'house' && q.kind !== 'shed' && q.area > 300)) dense.add(q.cx, q.cz, 38 + Math.sqrt(q.area) / 2);
  for (const r of map.roads) {
    if (!r.drivable || !r.name || !KINDS.test(r.type) || r.width < 5) continue;
    const broad = r.width >= ROOMY, o = broad ? r.width / 2 - BAY.wide / 2 : r.width / 2 + BAY.wide / 2 + 0.05;
    for (const side of [-1, 1]) {
      let row: Bay[] = [];
      const close = () => {
        // A single space looks lost, and every so often the row is broken: a tree, a tub, a garage
        if (row.length > 1) out.push(...row.filter((q, i) => i % 7 !== 6 || fate(q.x, q.z) < 0.4));
        row = [];
      };
      let carry = BAY.long;
      for (let i = 1; i < r.pts.length; i++) {
        const [p, q] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < 0.01) continue;
        const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, nx = -dz * side, nz = dx * side;
        // A space does not go round a corner
        if (carry < BAY.long / 2) { carry = BAY.long / 2 + 0.5; close(); }
        let s = carry;
        for (; s + BAY.long / 2 <= l; s += BAY.long) {
          const x = p[0] + dx * s + nx * o, z = p[1] + dz * s + nz * o;
          if ((!dense.near(x, z) && fate(Math.round(x / 24) * 24, Math.round(z / 24) * 24, 3) > 0.3) || !fits(r, x, z, dx, dz, nx, nz, broad)) { close(); continue; }
          row.push({ x, z, yaw: side > 0 ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz), nx, nz, on: broad });
        }
        carry = s + BAY.long / 2 <= l ? s : Math.max(0, s - l);
      }
      close();
    }
  }
  return out;

  function fits(r: RoadData, x: number, z: number, dx: number, dz: number, nx: number, nz: number, broad: boolean): boolean {
    if (x < b.minX + 12 || x > b.maxX - 12 || z < b.minZ + 12 || z > b.maxZ - 12 || spots.near(x, z) || rails.near(x, z, 3.4) || raised(r, x, z)) return false;
    // Junctions and the mouths of lanes
    for (const a of [-BAY.long * 0.5, 0, BAY.long * 0.5]) {
      if (index.nearestRoad(x + dx * a, z + dz * a, 16, (q) => q.drivable && q !== r && !(q.name === r.name && along(q, x, z, dx, dz)), a ? 3.2 : 1.2)) return false;
      // Cycle lanes and pavements run along the edge of some broad streets, and may be half a metre wide on the map
      for (const e of [-1, -0.5, 0, 0.5, 1]) for (const f of a ? [a, a / 2] : [0]) if (index.nearestRoad(x + dx * f + nx * e, z + dz * f + nz * e, 6, (q) => !q.drivable, 0.15)) return false;
      for (const e of [-1, 1]) {
        const px = x + dx * a + nx * e, pz = z + dz * a + nz * e;
        if (!broad && (shut(px, pz) || index.nearestRoad(px, pz, 12, (q) => q.drivable, -0.05))) return false;
      }
      // Some houses reach over the carriageway
      if (index.buildingAt(x + dx * a, z + dz * a, 0.9)) return false;
      // Who gets out has to go somewhere
      if (!broad && (index.buildingAt(x + dx * a + nx * 2, z + dz * a + nz * 2, 0.3) || fronts.near(x + dx * a + nx * 1.2, z + dz * a + nz * 1.2, 1.2) || index.fenceNear(x + dx * a + nx, z + dz * a + nz, 0.8))) return false;
    }
    return true;
  }
}

/** The next piece of the same street. */
function along(q: RoadData, x: number, z: number, dx: number, dz: number): boolean {
  let best = Infinity, same = false;
  for (let i = 1; i < q.pts.length; i++) {
    const [a, c] = [q.pts[i - 1], q.pts[i]], { d } = closestOnSegment(x, z, a, c);
    if (d >= best) continue;
    best = d;
    same = Math.abs((c[0] - a[0]) * dx + (c[1] - a[1]) * dz) > 0.94 * Math.hypot(c[0] - a[0], c[1] - a[1]);
  }
  return same;
}

/** Points, each with the distance it asks for. */
class SpotGrid {
  private readonly cells = new Map<number, [number, number, number][]>();

  add(x: number, z: number, r: number): void {
    for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) {
      const k = (i + 32768) * 65536 + j + 32768, l = this.cells.get(k);
      if (l) l.push([x, z, r]);
      else this.cells.set(k, [[x, z, r]]);
    }
  }

  near(x: number, z: number): boolean {
    return this.cells.get((Math.floor(x / 32) + 32768) * 65536 + Math.floor(z / 32) + 32768)?.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2]) ?? false;
  }
}

/** Dark strip with white marks; on broad streets only the marks. */
export function drawBays(bays: readonly Bay[], asphalt: THREE.Texture): THREE.Group {
  const group = new THREE.Group(), ground: THREE.BufferGeometry[] = [], marks: THREE.BufferGeometry[] = [];
  const flat = (b: Bay, along: number, out: number, long: number, wide: number, y: number): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry(), tx = b.nz, tz = -b.nx;
    const p = (a: number, o: number) => [b.x + tx * (along + a) + b.nx * (out + o), y, b.z + tz * (along + a) + b.nz * (out + o)];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...p(-long / 2, -wide / 2), ...p(long / 2, -wide / 2), ...p(long / 2, wide / 2), ...p(-long / 2, wide / 2)], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, long / 4, 0, long / 4, wide / 4, 0, wide / 4], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    return g;
  };
  for (const b of bays) {
    if (!b.on) ground.push(flat(b, 0, -0.1, BAY.long + 0.04, BAY.wide + 0.25, 0.1));
    for (const a of [-1, 1]) marks.push(flat(b, (a * BAY.long) / 2, 0, 0.1, BAY.wide - 0.1, 0.178));
  }
  for (const [list, mat] of [[ground, new THREE.MeshLambertMaterial({ map: asphalt, side: THREE.DoubleSide })], [marks, new THREE.MeshLambertMaterial({ color: 0xe2e2dc, side: THREE.DoubleSide })]] as const) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    list.forEach((g) => g.dispose());
  }
  return group;
}

/** Is this point in one of the spaces? */
export function inBays(bays: readonly Bay[]): (x: number, z: number, margin?: number) => boolean {
  const cells = new Map<number, Bay[]>(), key = (x: number, z: number) => (Math.floor(x / 8) + 32768) * 65536 + Math.floor(z / 8) + 32768;
  for (const b of bays) for (const dx of [-4, 4]) for (const dz of [-4, 4]) {
    const k = key(b.x + dx, b.z + dz), l = cells.get(k);
    if (!l) cells.set(k, [b]);
    else if (!l.includes(b)) l.push(b);
  }
  return (x, z, margin = 0) => cells.get(key(x, z))?.some((b) => Math.abs((x - b.x) * b.nx + (z - b.z) * b.nz) < BAY.wide / 2 + margin && Math.abs((x - b.x) * b.nz - (z - b.z) * b.nx) < BAY.long / 2 + margin) ?? false;
}
