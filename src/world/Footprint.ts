import * as THREE from 'three';
import type { BuildingData, GajaryMapData, RoadData } from '../types';
import type { WallStyle } from '../textures';
import { ACCENT_STEP } from '../textures';
import { PANES, frontTop } from './Shopfronts';

type Pt = [number, number];

/** Rectangle in world space: centre, half extents along `u` and its perpendicular. */
interface Wing {
  cx: number;
  cz: number;
  ux: number;
  uz: number;
  hu: number;
  hv: number;
  /** Fixes the ridge to `u` (or its perpendicular) when the proportions no longer tell. */
  ridgeU?: boolean;
}

/** Growing vertex buffers for one merged mesh, emitted as compact indexed geometry with byte normals/colours. */
export class MeshBucket {
  private pos = new Float32Array(0);
  private nor = new Int8Array(0);
  private uv = new Float32Array(0);
  private col = new Uint8Array(0);
  private idx = new Uint32Array(0);
  private vCap = 0;
  private iCap = 0;
  private verts = 0;
  private indices = 0;

  private ensureVerts(extra: number): void {
    const need = this.verts + extra;
    if (need <= this.vCap) return;
    let next = this.vCap ? this.vCap * 2 : 256;
    while (next < need) next *= 2;
    const pos = new Float32Array(next * 3);
    const nor = new Int8Array(next * 4);
    const uv = new Float32Array(next * 2);
    const col = new Uint8Array(next * 4);
    if (this.verts) {
      pos.set(this.pos.subarray(0, this.verts * 3));
      nor.set(this.nor.subarray(0, this.verts * 4));
      uv.set(this.uv.subarray(0, this.verts * 2));
      col.set(this.col.subarray(0, this.verts * 4));
    }
    this.pos = pos;
    this.nor = nor;
    this.uv = uv;
    this.col = col;
    this.vCap = next;
  }

  private ensureIdx(extra: number): void {
    const need = this.indices + extra;
    if (need <= this.iCap) return;
    let next = this.iCap ? this.iCap * 2 : 384;
    while (next < need) next *= 2;
    const idx = new Uint32Array(next);
    if (this.indices) idx.set(this.idx.subarray(0, this.indices));
    this.idx = idx;
    this.iCap = next;
  }

  /** Corners so far, for `seat`. */
  get count(): number {
    return this.verts;
  }

  /** Raise everything added since there were `from` corners, each by what its place asks for. */
  seat(from: number, by: (x: number, z: number) => number): void {
    for (let i = from * 3; i < this.verts * 3; i += 3) this.pos[i + 1] += by(this.pos[i], this.pos[i + 2]);
  }

  tri(a: number[], b: number[], c: number[], uvs: number[], color: THREE.Color): void {
    const ax = a[0], ay = a[1], az = a[2];
    const bx = b[0], by = b[1], bz = b[2];
    const cx = c[0], cy = c[1], cz = c[2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const inv = 127 / (Math.hypot(nx, ny, nz) || 1);
    nx = Math.max(-127, Math.min(127, Math.round(nx * inv)));
    ny = Math.max(-127, Math.min(127, Math.round(ny * inv)));
    nz = Math.max(-127, Math.min(127, Math.round(nz * inv)));
    const r = Math.max(0, Math.min(255, Math.round(color.r * 255)));
    const g = Math.max(0, Math.min(255, Math.round(color.g * 255)));
    const bl = Math.max(0, Math.min(255, Math.round(color.b * 255)));
    this.ensureVerts(3);
    this.ensureIdx(3);
    const base = this.verts;
    const p = base * 3, n = base * 4, t = base * 2;
    const pos = this.pos, nor = this.nor, uv = this.uv, col = this.col;
    pos[p] = ax; pos[p + 1] = ay; pos[p + 2] = az;
    pos[p + 3] = bx; pos[p + 4] = by; pos[p + 5] = bz;
    pos[p + 6] = cx; pos[p + 7] = cy; pos[p + 8] = cz;
    nor[n] = nx; nor[n + 1] = ny; nor[n + 2] = nz; nor[n + 3] = 0;
    nor[n + 4] = nx; nor[n + 5] = ny; nor[n + 6] = nz; nor[n + 7] = 0;
    nor[n + 8] = nx; nor[n + 9] = ny; nor[n + 10] = nz; nor[n + 11] = 0;
    col[n] = r; col[n + 1] = g; col[n + 2] = bl; col[n + 3] = 255;
    col[n + 4] = r; col[n + 5] = g; col[n + 6] = bl; col[n + 7] = 255;
    col[n + 8] = r; col[n + 9] = g; col[n + 10] = bl; col[n + 11] = 255;
    uv[t] = uvs[0]; uv[t + 1] = uvs[1];
    uv[t + 2] = uvs[2]; uv[t + 3] = uvs[3];
    uv[t + 4] = uvs[4]; uv[t + 5] = uvs[5];
    const k = this.indices;
    this.idx[k] = base; this.idx[k + 1] = base + 1; this.idx[k + 2] = base + 2;
    this.verts = base + 3;
    this.indices = k + 3;
  }

  private quadRaw(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    u: number, v0: number, v1: number,
    color: THREE.Color, u0: number
  ): void {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const inv = 127 / (Math.hypot(nx, ny, nz) || 1);
    nx = Math.max(-127, Math.min(127, Math.round(nx * inv)));
    ny = Math.max(-127, Math.min(127, Math.round(ny * inv)));
    nz = Math.max(-127, Math.min(127, Math.round(nz * inv)));
    const r = Math.max(0, Math.min(255, Math.round(color.r * 255)));
    const g = Math.max(0, Math.min(255, Math.round(color.g * 255)));
    const bl = Math.max(0, Math.min(255, Math.round(color.b * 255)));
    this.ensureVerts(4);
    this.ensureIdx(6);
    const base = this.verts;
    const p = base * 3, n = base * 4, t = base * 2;
    const pos = this.pos, nor = this.nor, uv = this.uv, col = this.col;
    pos[p] = ax; pos[p + 1] = ay; pos[p + 2] = az;
    pos[p + 3] = bx; pos[p + 4] = by; pos[p + 5] = bz;
    pos[p + 6] = cx; pos[p + 7] = cy; pos[p + 8] = cz;
    pos[p + 9] = dx; pos[p + 10] = dy; pos[p + 11] = dz;
    nor[n] = nx; nor[n + 1] = ny; nor[n + 2] = nz; nor[n + 3] = 0;
    nor[n + 4] = nx; nor[n + 5] = ny; nor[n + 6] = nz; nor[n + 7] = 0;
    nor[n + 8] = nx; nor[n + 9] = ny; nor[n + 10] = nz; nor[n + 11] = 0;
    nor[n + 12] = nx; nor[n + 13] = ny; nor[n + 14] = nz; nor[n + 15] = 0;
    col[n] = r; col[n + 1] = g; col[n + 2] = bl; col[n + 3] = 255;
    col[n + 4] = r; col[n + 5] = g; col[n + 6] = bl; col[n + 7] = 255;
    col[n + 8] = r; col[n + 9] = g; col[n + 10] = bl; col[n + 11] = 255;
    col[n + 12] = r; col[n + 13] = g; col[n + 14] = bl; col[n + 15] = 255;
    const u1 = u0 + u;
    uv[t] = u0; uv[t + 1] = v0;
    uv[t + 2] = u1; uv[t + 3] = v0;
    uv[t + 4] = u1; uv[t + 5] = v1;
    uv[t + 6] = u0; uv[t + 7] = v1;
    const k = this.indices;
    this.idx[k] = base; this.idx[k + 1] = base + 1; this.idx[k + 2] = base + 2;
    this.idx[k + 3] = base; this.idx[k + 4] = base + 2; this.idx[k + 5] = base + 3;
    this.verts = base + 4;
    this.indices = k + 6;
  }

  /** a-b is the bottom edge, d-c the top edge. Emits 4 indexed vertices instead of 6. */
  quad(a: number[], b: number[], c: number[], d: number[], u: number, v0: number, v1: number, color: THREE.Color, u0 = 0): void {
    this.quadRaw(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2], u, v0, v1, color, u0);
  }

  /** Upright box: centre (x, z), half extents along unit direction (dx, dz) and across it. */
  box(x: number, z: number, dx: number, dz: number, hl: number, hw: number, y0: number, y1: number, color: THREE.Color): void {
    const lx = dx * hl, lz = dz * hl, wx = -dz * hw, wz = dx * hw;
    const x0 = x - lx - wx, z0 = z - lz - wz;
    const x1 = x + lx - wx, z1 = z + lz - wz;
    const x2 = x + lx + wx, z2 = z + lz + wz;
    const x3 = x - lx + wx, z3 = z - lz + wz;
    this.quadRaw(x1, y0, z1, x0, y0, z0, x0, y1, z0, x1, y1, z1, 1, 0, 1, color, 0);
    this.quadRaw(x2, y0, z2, x1, y0, z1, x1, y1, z1, x2, y1, z2, 1, 0, 1, color, 0);
    this.quadRaw(x3, y0, z3, x2, y0, z2, x2, y1, z2, x3, y1, z3, 1, 0, 1, color, 0);
    this.quadRaw(x0, y0, z0, x3, y0, z3, x3, y1, z3, x0, y1, z0, 1, 0, 1, color, 0);
    this.quadRaw(x3, y1, z3, x2, y1, z2, x1, y1, z1, x0, y1, z0, 1, 0, 1, color, 0);
  }

  build(material: THREE.Material): THREE.Mesh | null {
    if (!this.verts) return null;
    const v = this.verts, n = this.indices;
    const geo = new THREE.BufferGeometry();
    const mat = material as THREE.MeshLambertMaterial;
    const needsUv = Boolean(mat.map || mat.emissiveMap);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, v * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, v * 4), 4, true));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, v * 4), 4, true));
    if (needsUv) geo.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, v * 2), 2));
    geo.setIndex(new THREE.BufferAttribute(v > 65535 ? this.idx.slice(0, n) : new Uint16Array(this.idx.subarray(0, n)), 1));
    // Whoever still holds this bucket, such as the way of somebody walking in a room, does not hold the numbers
    this.pos = new Float32Array(0);
    this.nor = new Int8Array(0);
    this.uv = new Float32Array(0);
    this.col = new Uint8Array(0);
    this.idx = new Uint32Array(0);
    this.vCap = 0;
    this.iCap = 0;
    this.verts = 0;
    this.indices = 0;
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Whether a point lies in any of these outlines; asks only those near it. */
export function inAny(outlines: readonly [number, number][][]): (x: number, z: number) => boolean {
  const C = 32, cells = new Map<number, [number, number][][]>();
  for (const pts of outlines) {
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / C); i <= Math.floor(Math.max(...xs) / C); i++) for (let j = Math.floor(Math.min(...zs) / C); j <= Math.floor(Math.max(...zs) / C); j++) {
      const k = cellKey(i, j), list = cells.get(k);
      if (list) list.push(pts);
      else cells.set(k, [pts]);
    }
  }
  return (x, z) => cells.get(cellKey(Math.floor(x / C), Math.floor(z / C)))?.some((pts) => pointInPolygon(x, z, pts)) ?? false;
}

export function pointInPolygon(x: number, z: number, pts: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function closestOnSegment(x: number, z: number, a: Pt, b: Pt): { x: number; z: number; d: number } {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
  const px = a[0] + dx * t;
  const pz = a[1] + dz * t;
  return { x: px, z: pz, d: Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz)) };
}

/** One number for a cell: these are looked up millions of times while a city is built. */
const cellKey = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768;

/** Uniform-grid lookup over road segments and building outlines. */
export class MapIndex {
  private static readonly CELL = 40;
  private roads = new Map<number, { r: RoadData; a: Pt; b: Pt }[]>();
  private fences = new Map<number, { a: Pt; b: Pt }[]>();
  private blds = new Map<number, { b: BuildingData; x0: number; x1: number; z0: number; z1: number }[]>();

  constructor(map: GajaryMapData) {
    const add = <T>(m: Map<number, T[]>, pts: Pt[], item: T) => {
      const xs = pts.map((p) => p[0]);
      const zs = pts.map((p) => p[1]);
      const C = MapIndex.CELL;
      for (let gx = Math.floor(Math.min(...xs) / C); gx <= Math.floor(Math.max(...xs) / C); gx++) {
        for (let gz = Math.floor(Math.min(...zs) / C); gz <= Math.floor(Math.max(...zs) / C); gz++) {
          const k = cellKey(gx, gz);
          const list = m.get(k);
          if (list) list.push(item);
          else m.set(k, [item]);
        }
      }
    };
    for (const r of map.roads) {
      for (let i = 0; i < r.pts.length - 1; i++) add(this.roads, [r.pts[i], r.pts[i + 1]], { r, a: r.pts[i], b: r.pts[i + 1] });
    }
    for (const b of map.buildings) {
      const xs = b.pts.map((p) => p[0]);
      const zs = b.pts.map((p) => p[1]);
      const box = { b, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
      // Registered 1 m beyond the outline so buildingAt() needs a single cell for small margins.
      add(this.blds, [[box.x0 - 1, box.z0 - 1], [box.x1 + 1, box.z1 + 1]], box);
    }
    for (const f of [...(map.barriers ?? []), ...(map.plotFences ?? [])]) for (let i = 0; i < f.pts.length - 1; i++) add(this.fences, [f.pts[i], f.pts[i + 1]], { a: f.pts[i], b: f.pts[i + 1] });
  }

  private *around<T>(m: Map<number, T[]>, x: number, z: number, radius: number): Generator<T> {
    const C = MapIndex.CELL;
    const seen = new Set<T>();
    for (let gx = Math.floor((x - radius) / C); gx <= Math.floor((x + radius) / C); gx++) {
      for (let gz = Math.floor((z - radius) / C); gz <= Math.floor((z + radius) / C); gz++) {
        for (const it of m.get(cellKey(gx, gz)) ?? []) {
          if (seen.has(it)) continue;
          seen.add(it);
          yield it;
        }
      }
    }
  }

  /** Nearest accepted way within `radius`; with `margin`, only ways whose surface reaches that close. */
  nearestRoad(
    x: number,
    z: number,
    radius: number,
    accept: (r: RoadData) => boolean,
    margin = Infinity
  ): { road: RoadData; x: number; z: number; d: number } | null {
    let best: { road: RoadData; x: number; z: number; d: number } | null = null;
    for (const s of this.around(this.roads, x, z, radius)) {
      if (!accept(s.r)) continue;
      const c = closestOnSegment(x, z, s.a, s.b);
      if (c.d <= radius && c.d < s.r.width / 2 + margin && (!best || c.d < best.d)) best = { road: s.r, ...c };
    }
    return best;
  }

  /** A fence or wall on a plot boundary runs within `radius` of a point. */
  fenceNear(x: number, z: number, radius: number): boolean {
    for (const f of this.around(this.fences, x, z, radius)) if (closestOnSegment(x, z, f.a, f.b).d < radius) return true;
    return false;
  }

  /** Any building outline within `radius` of a point. */
  nearestBuilding(x: number, z: number, radius: number): BuildingData | null {
    let best: BuildingData | null = null;
    let bd = radius;
    for (const e of this.around(this.blds, x, z, radius)) {
      e.b.pts.forEach((p, i) => {
        const d = closestOnSegment(x, z, p, e.b.pts[(i + 1) % e.b.pts.length]).d;
        if (d < bd) { bd = d; best = e.b; }
      });
    }
    return best;
  }

  /** Building covering a point, or lying within `margin` (at most 1 m) of it. */
  buildingAt(x: number, z: number, margin = 0): BuildingData | null {
    const C = MapIndex.CELL;
    for (const e of this.blds.get(cellKey(Math.floor(x / C), Math.floor(z / C))) ?? []) {
      if (x < e.x0 - margin || x > e.x1 + margin || z < e.z0 - margin || z > e.z1 + margin) continue;
      const pts = e.b.pts;
      if (pointInPolygon(x, z, pts)) return e.b;
      for (let i = 0; margin > 0 && i < pts.length; i++) {
        if (closestOnSegment(x, z, pts[i], pts[(i + 1) % pts.length]).d < margin) return e.b;
      }
    }
    return null;
  }
}

/** Axis of the tightest edge-aligned bounding box; `u` is its long side. */
function mainAxis(pts: Pt[]): { ux: number; uz: number } {
  let best = Infinity;
  let ux = 1;
  let uz = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.5) continue;
    const ax = (x2 - x1) / len;
    const az = (z2 - z1) / len;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) {
      const u = x * ax + z * az;
      const v = -x * az + z * ax;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u);
      v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best - 1e-6) {
      best = area;
      const long = u1 - u0 >= v1 - v0;
      ux = long ? ax : -az;
      uz = long ? az : ax;
    }
  }
  return { ux, uz };
}

/**
 * Cover a footprint with its largest inscribed rectangles. Overlap is wanted: two gabled
 * rectangles crossing at the corner of an L meet in the valley a real L-shaped roof has.
 */
export function decomposeFootprint(pts: Pt[]): Wing[] {
  const { ux, uz } = mainAxis(pts);
  const local = pts.map(([x, z]) => [x * ux + z * uz, -x * uz + z * ux] as Pt);
  const cuts = (k: 0 | 1) => {
    const out: number[] = [];
    for (const v of local.map((p) => p[k]).sort((a, b) => a - b)) {
      if (!out.length || v - out[out.length - 1] > 0.7) out.push(v);
    }
    return out;
  };
  const us = cuts(0);
  const vs = cuts(1);
  const nu = us.length - 1;
  const nv = vs.length - 1;
  if (nu < 1 || nv < 1) return [];

  const free: boolean[][] = [];
  const area: number[][] = [];
  let left = 0;
  for (let i = 0; i < nu; i++) {
    free.push([]);
    area.push([]);
    for (let j = 0; j < nv; j++) {
      const inside = pointInPolygon((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2, local);
      free[i].push(inside);
      area[i].push(inside ? (us[i + 1] - us[i]) * (vs[j + 1] - vs[j]) : 0);
      left += area[i][j];
    }
  }
  const total = left;
  const wings: Wing[] = [];
  while (left > total * 0.04 && wings.length < 5) {
    let gain = 0;
    let pick: [number, number, number, number] | null = null;
    for (let i0 = 0; i0 < nu; i0++) {
      for (let j0 = 0; j0 < nv; j0++) {
        let jMax = nv;
        const col = new Array<number>(nv).fill(0);
        for (let i1 = i0; i1 < nu; i1++) {
          let sum = 0;
          for (let j1 = j0; j1 < jMax; j1++) {
            if (!free[i1][j1]) { jMax = j1; break; }
            col[j1] += area[i1][j1];
            sum += col[j1];
            const size = (us[i1 + 1] - us[i0]) * (vs[j1 + 1] - vs[j0]);
            // New cover first; ties go to the larger rectangle so wings run into each other.
            const g = sum + size * 0.001;
            if (sum > 0 && g > gain) { gain = g; pick = [i0, i1, j0, j1]; }
          }
          if (jMax === j0) break;
        }
      }
    }
    if (!pick) break;
    const [i0, i1, j0, j1] = pick;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { left -= area[i][j]; area[i][j] = 0; }
    const hu = (us[i1 + 1] - us[i0]) / 2;
    const hv = (vs[j1 + 1] - vs[j0]) / 2;
    if (Math.min(hu, hv) < 0.8) continue;
    const cu = (us[i1 + 1] + us[i0]) / 2;
    const cv = (vs[j1 + 1] + vs[j0]) / 2;
    wings.push({ cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, ux, uz, hu, hv });
  }
  return wings;
}

export interface BuildingBuckets {
  walls: Record<WallStyle, MeshBucket>;
  plain: MeshBucket;
  roof: MeshBucket;
  flatRoof: MeshBucket;
  dark: MeshBucket;
  addresses: MeshBucket;
  addressUV: ReadonlyMap<string, [number, number, number, number]>;
  /** Collects the street fronts of houses for their decoration. */
  fronts?: HouseFront[];
}

/** Street front of a house: middle of the wall, its normal, and what is in it. Offsets run to the right seen from the street. */
export interface HouseFront {
  id: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  len: number;
  h: number;
  /** Windows in the ground floor, their width and the height of the sill. */
  bays: number;
  window: number;
  sill: number;
  /** Middle and width of every window in the ground floor, which stand closer where a gate or a door takes up part of the wall. */
  low: [number, number][];
  /** Garage doors and gates through the house: from, to along the wall. */
  gates: [number, number][];
  door: number | null;
  /** Threshold of the door above the ground. */
  doorY: number;
  /** Floor level and window sill of every storey above the ground floor. */
  upper: { floor: number; sill: number; head: number }[];
  /** Distance from the wall to the middle of the street. */
  toRoad: number;
}

/** Levels of a building: `foot` is the top of the raised cellar, `head` the ceiling of the last storey, `tile` the height of one. */
export interface FloorPlan {
  storeys: number;
  foot: number;
  tile: number;
  head: number;
}

/**
 * How the measured height of the walls divides into floors. Rooms in the houses of the village are about 2.6 m high, so a
 * storey takes at most 2.95 m; what is left over is a raised cellar and a plain strip under the eaves, as in the street photos.
 * The height is measured, the division is estimated.
 */
export function floorPlan(b: Pick<BuildingData, 'h' | 'kind' | 'storeys' | 'facade'>): FloorPlan {
  if (b.kind !== 'house') {
    const storeys = b.storeys ?? (b.h < 5.7 ? 1 : Math.max(2, Math.round(b.h / (b.kind === 'apartments' ? 2.9 : 3.4))));
    return { storeys, foot: 0, tile: b.h / storeys, head: b.h };
  }
  const storeys = b.storeys ?? (b.h < 5.7 ? 1 : Math.max(2, Math.round((b.h - 0.9) / 2.9)));
  if (storeys === 1) {
    // Tall walls stand on a raised cellar; a painted plinth already contains one
    const spare = b.h > 3.7 && !b.facade?.startsWith('raised') ? b.h - 3.3 : 0;
    const foot = b.storeys ? spare * 0.75 : Math.min(0.9, spare * 0.6);
    return { storeys, foot, tile: b.h - spare, head: b.h - spare + foot };
  }
  const tile = Math.min(2.95, b.h / storeys);
  const spare = b.h - tile * storeys;
  const foot = spare < 0.25 ? 0 : Math.min(1.5, spare * 0.75);
  return { storeys, foot, tile, head: foot + tile * storeys };
}

/** Glass width of a bay and height of the sill in the painted wall tiles, as parts of the tile. */
const WINDOW_AT: Record<WallStyle, [number, number]> = {
  doubleWhite: [0.37, 0.379], doubleBrown: [0.34, 0.371], wideWhite: [0.62, 0.371], wideBrown: [0.59, 0.379],
  raisedWhite: [0.58, 0.473], raisedBrown: [0.58, 0.473], civic: [0.4, 0.4],
  glass: [0.96, 0.24], grid: [0.72, 0.16], bands: [0.97, 0.38], loggia: [0.55, 0.33], frame: [0.9, 0.1], shop: [0.93, 0.1],
};
/** Bays one picture of a wall is wide. */
const WIDE_TILE: Partial<Record<WallStyle, number>> = { loggia: 3 };
/** Pictures without a plinth in their foot. */
const TOWN_WALLS: ReadonlySet<WallStyle> = new Set<WallStyle>(['glass', 'grid', 'bands', 'loggia', 'frame']);
/** An empty mesh for every kind of wall. */
export const wallBuckets = (): Record<WallStyle, MeshBucket> => Object.fromEntries(Object.keys(WINDOW_AT).map((k) => [k, new MeshBucket()])) as Record<WallStyle, MeshBucket>;

export const WINDOW_BAY = 3.1;

/** Where the window lies in the painted wall tiles of 512 pixels: left, top, width, height. Measured windows are this piece of the picture, so they have panes and light up. */
const PAINTED = { doubleWhite: [161, 118, 190, 200], doubleBrown: [168, 116, 176, 206], wideWhite: [98, 106, 316, 216], wideBrown: [106, 106, 300, 212] } as const;
const FRAMES = { white: new THREE.Color(1, 1, 1), brown: new THREE.Color(1, 1, 1), dark: new THREE.Color(0x6e747a) };

/** One measured window on a wall. `at(l, y, o)`: point l metres along, y high and o before the wall. Under 0.9 m a single leaf, from 1.7 m on three. */
function addWindow(b: BuildingData, w: NonNullable<BuildingData['windows']>[number], l: number, n: number, at: (l: number, y: number, o: number) => number[], out: BuildingBuckets, wall: THREE.Color): void {
  const [, , sill, wide, tall, kind] = w, [l0, l1] = [l - wide / 2, l + wide / 2];
  const skin = `${wide < 1.7 ? 'double' : 'wide'}${b.frame === 'brown' ? 'Brown' : 'White'}` as const, [px, py, pw, ph] = PAINTED[skin], part = wide < 0.9 ? 0.5 : 1;
  const pane = (y0: number, y1: number, o: number, tint: THREE.Color) =>
    out.walls[skin].quad(at(l0, y0, o), at(l1, y0, o), at(l1, y1, o), at(l0, y1, o), (pw * part) / 512, 1 - (py + ph) / 512, 1 - py / 512, tint, ((b.id * 7 + n * 31) % 400) + px / 512);
  const flat = (a: number, c: number, y0: number, y1: number, o: number, colour: THREE.Color) => out.dark.quad(at(a, y0, o), at(c, y0, o), at(c, y1, o), at(a, y1, o), 1, 0, 1, colour);
  const tint = FRAMES[b.frame ?? 'white'];
  if (kind === 'loggia') {
    // A room cut into the wall: dark inside, the door behind a parapet
    flat(l0, l1, sill, sill + tall, 0.02, wall.clone().multiplyScalar(0.42));
    pane(sill, sill + Math.min(tall, 2.2), 0.03, tint.clone().multiplyScalar(0.55));
    flat(l0, l1, sill, sill + 1, 0.045, wall.clone().multiplyScalar(0.72));
    return;
  }
  // Reveal and sill
  flat(l0 - 0.05, l1 + 0.05, sill - 0.03, sill + tall + 0.05, 0.015, wall.clone().multiplyScalar(0.6));
  pane(sill, sill + tall, 0.03, tint);
  if (kind !== 'balcony') {
    flat(l0 - 0.08, l1 + 0.08, sill - 0.09, sill - 0.02, 0.05, CAP);
    return;
  }
  const [x, , z] = at(l, 0, 0.55), [p, q] = [at(0, 0, 0), at(1, 0, 0)], [dx, dz] = [q[0] - p[0], q[2] - p[2]], half = wide / 2 + 0.35;
  out.dark.box(x, z, dx, dz, half, 0.55, sill - 0.18, sill - 0.02, STEP);
  const rail = (o: number, c: number, along: boolean, y0: number, y1: number, thin = 0.02) => { const [rx, , rz] = at(l + c, 0, o); out.dark.box(rx, rz, along ? dx : -dz, along ? dz : dx, along ? half : 0.55, thin, y0, y1, DARK); };
  for (const y of [0.5, 1]) { rail(1.08, 0, true, sill + y - 0.04, sill + y); for (const c of [-half, half]) rail(0.55, c, false, sill + y - 0.04, sill + y); }
  for (let c = -half; c <= half + 0.01; c += half / 4) { const [rx, , rz] = at(l + c, 0, 1.08); out.dark.box(rx, rz, dx, dz, 0.015, 0.015, sill, sill + 1, DARK); }
}

/**
 * Windows in one storey of a street front. Counted in the stored pictures: fronts of 9 to 12.4 m have two, one of 13.7 m has three
 * (Továrenská 2, Gagarinova 36, Štefánikova 12, Hlavná 217). Everything else follows from that and is estimated.
 */
export const frontBays = (len: number): number => (len < 4.6 ? 1 : len < 12.8 ? 2 : len < 17 ? 3 : Math.round(len / 5));

/** What a wall of a house is: on a street, on the boundary to a neighbour (no windows there), or on the yard. */
export type WallSide = 'street' | 'cold' | 'yard';
export function wallSide(b: Pick<BuildingData, 'front' | 'cold'>, side: number): WallSide {
  return b.front?.includes(side) ? 'street' : b.cold?.includes(side) ? 'cold' : 'yard';
}

const DARK = new THREE.Color(0x2b3036);
export const tone = (h: number) => new THREE.Color(h);
const DOORS = [0x6b4128, 0x4d3222, 0xe9e7e0, 0x7c5434, 0x3f4a44, 0x8a6a45].map(tone);
const GUTTERS = [0x8d9296, 0x6d4a35, 0xe6e4de, 0x9a5f40].map(tone);
const CHIMNEYS = [0x9a5240, 0x8a4a3a, 0xb8b2a6, 0xa9a297].map(tone);
const GARAGES = [0x8a3b2e, 0xe4e2da, 0x6b4a34, 0x7f8a90, 0x4f6b52, 0xb9b4a8].map(tone);
/** Gates through old houses: boards or sheet metal in quiet colours. Which house has which is a guess. */
const HOUSE_GATES = [0x6b4128, 0x5b3a2a, 0x7c5434, 0x4c5a50, 0x8a6a45, 0x6d7479].map(tone);
const CAP = tone(0x8f8a82);
const STEP = tone(0xaaa59b);
const GLASS = tone(0x54636f);

/** Homes built from the sixties on have wide windows with shutter boxes; the older row houses do not. */
function wallStyle(b: BuildingData): WallStyle {
  if (b.kind !== 'house') {
    if (b.facade) return b.facade;
    if (b.kind !== 'apartments') return b.kind === 'clinic' ? 'wideWhite' : 'civic';
    // Seen in Street View: prefabricated blocks have low floors and loggias, town houses from before the war tall floors and narrow windows
    const { storeys, tile } = floorPlan(b);
    return tile > 3.8 ? 'doubleWhite' : storeys >= 5 ? 'loggia' : 'wideWhite';
  }
  if (b.facade) return b.facade;
  if (b.street === '1. mája' && b.h >= 3.8 && b.h < 5.6) return b.id % 5 >= 3 ? 'raisedBrown' : 'raisedWhite';
  const newer = b.street === '1. mája' || b.h >= 5.5 || b.roof === 'hip' || b.roof === 'flat' || b.id % 7 === 0;
  const brown = b.id % 5 >= 3;
  return newer ? (brown ? 'wideBrown' : 'wideWhite') : brown ? 'doubleBrown' : 'doubleWhite';
}

/** Front door with frame, glazed top light and a step, standing just proud of the wall. `up`: threshold of a raised ground floor, reached by steps along the wall towards `side`. */
function addDoor(b: BuildingData, x: number, z: number, dx: number, dz: number, nx: number, nz: number, out: MeshBucket, up = 0, side = 1): void {
  const at = (l: number, y: number, o: number) => [x + dx * l + nx * o, y, z + dz * l + nz * o];
  const panel = (l0: number, l1: number, y0: number, y1: number, o: number, c: THREE.Color) =>
    out.quad(at(l0, y0, o), at(l1, y0, o), at(l1, y1, o), at(l0, y1, o), 1, 0, 1, c);
  const door = DOORS[b.id % DOORS.length];
  const y0 = Math.max(0.2, up);
  panel(-0.56, 0.56, y0, y0 + 2.2, 0.03, door.clone().multiplyScalar(0.62));
  panel(-0.47, 0.47, y0, y0 + 2.11, 0.045, door);
  panel(-0.3, 0.3, y0 + 1.2, y0 + 1.95, 0.055, GLASS);
  panel(-0.32, 0.32, y0 + 0.2, y0 + 0.95, 0.055, door.clone().multiplyScalar(0.82));
  panel(0.36, 0.41, y0 + 0.98, y0 + 1.12, 0.07, STEP);
  if (!up) {
    out.box(x + nx * 0.4, z + nz * 0.4, dx, dz, 0.75, 0.4, 0, 0.18, STEP);
    return;
  }
  const steps = Math.max(1, Math.round(up / 0.17) - 1);
  const bar = (l: number, y1: number, half: number) => out.box(x + dx * l + nx * 1.02, z + dz * l + nz * 1.02, dx, dz, half, 0.02, y1 - 0.04, y1, DARK);
  out.box(x + nx * 0.53, z + nz * 0.53, dx, dz, 0.75, 0.53, 0, up - 0.02, STEP);
  for (let s = 0; s < steps; s++) {
    const l = side * (0.75 + 0.14 + s * 0.28);
    out.box(x + dx * l + nx * 0.53, z + dz * l + nz * 0.53, dx, dz, 0.14, 0.53, 0, (up * (steps - s)) / (steps + 1), STEP);
  }
  // Railing on the landing
  bar(0, up + 0.95, 0.75);
  bar(0, up + 0.5, 0.75);
  for (const l of [-0.73, 0, 0.73]) out.box(x + dx * l + nx * 1.02, z + dz * l + nz * 1.02, dx, dz, 0.02, 0.02, up - 0.02, up + 0.95, DARK);
}

/** Garage door, or the two wings of a gate that leads through the house into the yard. `panel` draws a flat piece on the wall: from, to, foot, top, how far out. */
function addGate(b: BuildingData, l: number, w: number, garage: boolean, panel: (l0: number, l1: number, y0: number, y1: number, o: number, c: THREE.Color) => void): void {
  // A door wider than 3.2 m lets a fire engine through
  const big = garage && w > 3.2, top = Math.min(big ? 3.2 : garage ? 2.25 : 2.6, b.h - (big ? 0.7 : 0.2)), half = w / 2;
  const colour = garage ? (b.garage ? tone(new THREE.Color(b.garage).getHex()) : GARAGES[b.id % GARAGES.length]) : HOUSE_GATES[b.id % HOUSE_GATES.length];
  const line = colour.clone().multiplyScalar(0.72);
  panel(l - half - 0.09, l + half + 0.09, 0, top + 0.1, 0.02, garage ? CAP : colour.clone().multiplyScalar(0.6));
  if (garage && b.id % 3) {
    // Sectional door: lying panels
    const rows = Math.max(3, Math.round(top / 0.5));
    panel(l - half, l + half, 0.05, top, 0.035, line);
    for (let k = 0; k < rows; k++) panel(l - half, l + half, 0.05 + (k * (top - 0.05)) / rows, 0.02 + ((k + 1) * (top - 0.05)) / rows, 0.045, colour);
    return;
  }
  for (const s of [-1, 1]) {
    const [from, to] = s < 0 ? [l - half, l - 0.02] : [l + 0.02, l + half];
    panel(from, to, 0.05, top, 0.035, line);
    const boards = Math.max(2, Math.round((to - from) / 0.24));
    for (let k = 0; k < boards; k++) panel(from + (k * (to - from)) / boards + 0.012, from + ((k + 1) * (to - from)) / boards - 0.012, 0.05, top, 0.045, colour);
  }
  panel(l + 0.06, l + 0.1, 0.95, 1.15, 0.06, STEP);
}

/** What stands on the plate of a house: its number in the street, and the one in the register if that is another. */
export const plateOf = (b: BuildingData): string => (b.reg && b.reg !== b.num ? `${b.num}/${b.reg}` : b.num);

const GLAZED = new THREE.Color(1, 1, 1), LEDGE = new THREE.Color(0x3a3d42);

interface WallPiece { x: number; z: number; side: number; from: number }

/** Cuts the walls of an outline where another building begins or ends in front of them. Pieces too short for an opening stay with their neighbour. */
export function splitWalls(ring: readonly Pt[], occupied: (x: number, z: number) => boolean): WallPiece[] {
  const out: WallPiece[] = [], STEP = 0.5;
  ring.forEach(([x1, z1], side) => {
    out.push({ x: x1, z: z1, side, from: 0 });
    const [x2, z2] = ring[(side + 1) % ring.length], len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 2.4) return;
    const [dx, dz] = [(x2 - x1) / len, (z2 - z1) / len], shut = (l: number) => occupied(x1 + dx * l - dz * 0.45, z1 + dz * l + dx * 0.45);
    const n = Math.ceil(len / STEP), runs: { from: number; shut: boolean }[] = [];
    for (let i = 0; i < n; i++) {
      const at = ((i + 0.5) * len) / n, now = shut(at);
      if (!runs.length) runs.push({ from: 0, shut: now });
      else if (runs[runs.length - 1].shut !== now) {
        // The edge of the neighbour to 6 cm
        let [a, b] = [at - len / n, at];
        while (b - a > 0.06) { const m = (a + b) / 2; if (shut(m) === now) b = m; else a = m; }
        runs.push({ from: (a + b) / 2, shut: now });
      }
    }
    // A free gap narrower than a door counts as covered, a corner that is just touched as free
    for (let i = 0; i < runs.length && runs.length > 1;) {
      const wide = (runs[i + 1]?.from ?? len) - runs[i].from;
      if (wide >= (runs[i].shut ? 0.5 : 1.2)) { i++; continue; }
      if (i) runs.splice(i, 2);
      else { runs.splice(0, 1); runs[0].from = 0; }
      i = 0;
    }
    for (const r of runs.slice(1)) out.push({ x: x1 + dx * r.from, z: z1 + dz * r.from, side, from: r.from });
  });
  return out;
}

/**
 * Walls on the exact OSM outline plus a roof of the real type and colour.
 * `front` is the nearest street point: walls towards it always get windows.
 */
export function addBuilding(
  b: BuildingData,
  front: { x: number; z: number } | null,
  out: BuildingBuckets,
  /** Another building stands at this point, so a wall facing it is a party wall. */
  occupied: (x: number, z: number) => boolean = () => false,
  /** Its front is modelled elsewhere: plain walls there, and no door. */
  ownFront = false,
  /** Walls with real openings are built elsewhere (Interiors.ts): only number and roof here. */
  noWalls = false,
  /** Where a front modelled elsewhere looks: the walls that look another way get windows. `null` with `ownFront`: every wall is modelled. */
  modelled: readonly [number, number] | null = null,
  /** A fence stands here, so nobody could walk through a door. */
  fenced: (x: number, z: number) => boolean = () => false,
  /** Its roof is drawn elsewhere (Fuco.ts). */
  ownRoof = false,
  /** How high a room at this point reaches (places/Rooms.ts): the wall between two buildings begins above it. 0: none. */
  roomAt: (x: number, z: number) => number = () => 0,
  /** Height of the other building at a point, 0 where there is none. */
  besideAt: (x: number, z: number) => number = () => 0
): void {
  const pts = b.pts;
  let signed = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    signed += x1 * z2 - x2 * z1;
  }
  // Walk so that the outside is on the left of travel seen from above, which winds quads outwards.
  const outline = signed > 0 ? [...pts].reverse() : pts;
  // A wall that a neighbour covers in part falls into pieces: windows and doors belong only into the free ones
  const pieces = noWalls ? outline.map(([x, z], side): WallPiece => ({ x, z, side, from: 0 })) : splitWalls(outline, occupied);
  const ring: Pt[] = pieces.map((w) => [w.x, w.z]);

  const plaster = new THREE.Color(b.wall);
  const roof = new THREE.Color(b.roofColor);
  const hasWindows = (!ownFront || modelled !== null) && b.kind !== 'shed' && b.kind !== 'bastion' && b.kind !== 'industrial';
  const { storeys, foot: sill, tile, head } = floorPlan(b);
  const style = wallStyle(b);
  let door = ownFront || b.door === 0 || b.blank === 'all' || b.facade === 'frame' || b.kind === 'shed' || b.kind === 'industrial' || b.kind === 'bastion';
  /** Wall of the map data a piece belongs to. */
  const sourceOf = (i: number): number => (signed > 0 ? (2 * pts.length - 2 - pieces[i].side) % pts.length : pieces[i].side);
  const sideOf = (i: number): WallSide => wallSide(b, sourceOf(i));
  /** Gates and doors read off the paving before a wall, from its left end as seen in the ring: middle, width, kind. */
  const waysOf = (i: number, len: number) => {
    const { side, from } = pieces[i], [p, q] = [outline[side], outline[(side + 1) % outline.length]], whole = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return (b.ways ?? []).filter((w) => w[0] === sourceOf(i)).map(([, at, w, kind]) => ({ at: (signed > 0 ? whole - at : at) - from, w: Math.min(w, len - 0.3), kind }))
      .filter((w) => w.at > 0 && w.at < len).map((w) => ({ ...w, at: Math.min(len - w.w / 2, Math.max(w.w / 2, w.at)) }));
  };
  const pathDoor = !door && b.ways?.some((w) => w[3] === 'door');
  const free = ring.map(([x1, z1], i) => {
    const [x2, z2] = ring[(i + 1) % ring.length], l = Math.hypot(x2 - x1, z2 - z1) || 1;
    const clear = (t: number) => !occupied(x1 + (x2 - x1) * t - ((z2 - z1) / l) * 0.45, z1 + (z2 - z1) * t + ((x2 - x1) / l) * 0.45);
    // A stairwell or a shaft before the middle of a long wall does not hide the wall
    return clear(0.5) || (b.kind !== 'house' && l > 9 && clear(0.2) && clear(0.8));
  });
  // The pictures show the way in through the yard: gate, then a door in the long side. A door on the street stays for houses without a yard wall.
  let yardDoor = -1;
  if (b.kind === 'house' && b.door !== 1 && !b.blank && !ownFront && !noWalls) {
    let best = 3;
    ring.forEach(([x1, z1], i) => {
      const [x2, z2] = ring[(i + 1) % ring.length], l = Math.hypot(x2 - x1, z2 - z1);
      if (!free[i] || sideOf(i) !== 'yard' || Math.min(l, 9) <= best) return;
      best = Math.min(l, 9);
      yardDoor = i;
    });
    // Through a gate in the house one gets into the yard
    if (yardDoor >= 0 || b.ways?.length) door = true;
  }
  // An entrance that somebody has seen, or that a path leads to, is the only one in the walls of a shop or a block of flats
  if (pathDoor) door = true;
  /** Wall of a shed with its door and on which side of the middle it is: the longest free one that looks on the yard, else the longest free one a
   * garage gate does not fill. Walls with room to step out go first; a shed shut in on every side keeps its door where it would be. */
  let entry = -1, entrySide = b.id % 2 ? 0.22 : -0.22;
  if (b.kind === 'shed' && !b.ways?.some((w) => w[3] !== 'door')) search: for (const roomy of [true, false]) for (const pick of [(i: number) => sideOf(i) === 'yard', (i: number) => sideOf(i) !== 'cold', () => true]) {
    // Narrow sheds get a door in a narrow wall
    let best = 1.5;
    ring.forEach(([x1, z1], i) => {
      const [x2, z2] = ring[(i + 1) % ring.length], l = Math.hypot(x2 - x1, z2 - z1);
      if (!free[i] || !pick(i) || l <= best) return;
      const [dx, dz] = [(x2 - x1) / l, (z2 - z1) / l];
      const room = (at: number, wide: number) => [0.55, 1].every((o) => [-wide, 0, wide].every((q) => {
        const [x, z] = [x1 + dx * (l / 2 + at + q) - dz * o, z1 + dz * (l / 2 + at + q) + dx * o];
        return !occupied(x, z) && !fenced(x, z);
      }));
      const own = b.id % 2 ? 0.22 : -0.22, side = roomy ? [own, -own].find((k) => room(k * l, 0.3)) : own;
      if (side !== undefined) [best, entry, entrySide] = [l, i, side];
    });
    if (entry >= 0) break search;
  }
  type Spot = { x: number; z: number; dx: number; dz: number; nx: number; nz: number; distance: number };
  let addressWall: Spot | null = null;
  /** For houses with no wall straight towards the street: the one that looks there most. */
  let nearly: { look: number; wall: Spot | null } = { look: -0.3, wall: null };

  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.05) continue;
    const nx = -(z2 - z1) / len;
    const nz = (x2 - x1) / len;
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const toRoad = front ? Math.hypot(front.x - mx, front.z - mz) : 0;
    const look = front ? (nx * (front.x - mx) + nz * (front.z - mz)) / Math.max(toRoad, 0.1) : 0, facing = front !== null && look > 0.5;
    if (b.num && front && look > nearly.look && len >= 1.2 && !occupied(mx + nx * 0.45, mz + nz * 0.45)) {
      const [dx, dz] = [(x2 - x1) / len, (z2 - z1) / len];
      nearly = { look, wall: { x: x1 + dx * 0.65, z: z1 + dz * 0.65, dx, dz, nx, nz, distance: toRoad } };
    }
    if (facing && len >= 2.2 && !occupied(mx + nx * 0.45, mz + nz * 0.45) && (!addressWall || toRoad < addressWall.distance)) {
      const dx = (x2 - x1) / len;
      const dz = (z2 - z1) / len;
      addressWall = { x: x1 + dx * 0.65, z: z1 + dz * 0.65, dx, dz, nx, nz, distance: toRoad };
    }
    if (noWalls) continue;
    const wall = gableTone(b, nx, nz) ?? plaster;
    const party = !free[i], side = sideOf(i);
    const end = b.ends !== undefined && len > 2.2 && Math.abs(nx * Math.cos(b.ends) + nz * Math.sin(b.ends)) > 0.94;
    const open = hasWindows && !party && len > 2.2 && !(b.blank === 'all' || (b.blank && !facing)) && (b.kind !== 'house' && !ownFront || side !== 'cold' || (!b.front && facing))
      && !(modelled && nx * modelled[0] + nz * modelled[1] > 0.5) && !end;
    const quad = (y0: number, y1: number, bucket: MeshBucket, u: number, v0: number, u0 = 0, colour = wall) =>
      bucket.quad([x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], u, v0, 1, colour, u0);
    const measuredWall = !noWalls && b.windows?.some((w) => w[0] === sourceOf(i));
    if (party) {
      const over = Math.max(...Array.from({ length: Math.ceil(len) + 1 }, (_, k) => {
        const [x, z] = [x1 + ((x2 - x1) * k) / Math.ceil(len), z1 + ((z2 - z1) * k) / Math.ceil(len)];
        // Only where the room goes on behind the wall; a door in it is no reason to take it away
        return Math.min(roomAt(x - nx * 0.6, z - nz * 0.6), roomAt(x + nx * 0.6, z + nz * 0.6));
      }));
      if (over > 0) {
        if (over < b.h) quad(over, b.h, out.plain, len / WINDOW_BAY, 0.5);
        continue;
      }
    }
    const cellar = (y1: number) => out.plain.quad([x1, 0, z1], [x2, 0, z2], [x2, y1, z2], [x1, y1, z1], len / WINDOW_BAY, 0.3, 0.45, wall.clone().multiplyScalar(0.66));
    const ways = party ? [] : waysOf(i, len), closed: [number, number][] = [];
    const wallPanel = (l0: number, l1: number, y0: number, y1: number, o: number, colour: THREE.Color) => {
      const at = (l: number, y: number) => [x1 + ((x2 - x1) * l) / len + nx * o, y, z1 + ((z2 - z1) * l) / len + nz * o];
      out.dark.quad(at(l0, y0), at(l1, y0), at(l1, y1), at(l0, y1), 1, 0, 1, colour);
    };
    for (const w of ways) {
      if (w.kind !== 'door') addGate(b, w.at, w.w, w.kind === 'garage', wallPanel);
      if (w.kind !== 'door' || pathDoor) closed.push([w.at - w.w / 2 - 0.2, w.at + w.w / 2 + 0.2]);
    }
    // Glass fronts of shops lie on the wall, over whatever window would be there
    const shops = party || ownFront ? [] : (b.shops ?? []).filter((q) => q.side === sourceOf(i)).map((q) => {
      const { side: s0, from } = pieces[i], [p, r] = [outline[s0], outline[(s0 + 1) % outline.length]], whole = Math.hypot(r[0] - p[0], r[1] - p[1]);
      return signed > 0 ? { from: whole - q.to - from, to: whole - q.from - from, bays: [...q.bays].reverse() } : { from: q.from - from, to: q.to - from, bays: q.bays };
    }).filter((q) => q.from > 0 && q.to < len);
    for (const q of shops) {
      const wide = (q.to - q.from) / q.bays.length, top = frontTop(b), at = (l: number, y: number, o: number) => [x1 + ((x2 - x1) * l) / len + nx * o, y, z1 + ((z2 - z1) * l) / len + nz * o];
      q.bays.forEach((pane, k) => {
        const [l0, l1] = [q.from + k * wide, q.from + (k + 1) * wide];
        out.walls.shop.quad(at(l0, 0, 0.07), at(l1, 0, 0.07), at(l1, top, 0.07), at(l0, top, 0.07), 1 / PANES.count, 0, 1, GLAZED, pane / PANES.count);
      });
      // Ledge over it
      const [p, r] = [q.from - 0.06, q.to + 0.06];
      out.dark.quad(at(p, top, 0.34), at(r, top, 0.34), at(r, top + 0.14, 0.34), at(p, top + 0.14, 0.34), 1, 0, 1, LEDGE);
      out.dark.quad(at(p, top + 0.14, 0.34), at(r, top + 0.14, 0.34), at(r, top + 0.14, 0), at(p, top + 0.14, 0), 1, 0, 1, LEDGE);
      out.dark.quad(at(p, top, 0), at(r, top, 0), at(r, top, 0.34), at(p, top, 0.34), 1, 0, 1, LEDGE);
      closed.push([q.from, q.to]);
    }
    const report = facing && !party && !ownFront && b.blank !== 'all' && b.kind === 'house' && toRoad < 24 && len > 4 && b.h > 2.3;
    if (measuredWall) {
      const foot = b.base && storeys > 1 ? sill + tile : 0;
      const raised = sill > 0.05 ? sill : 0.4;
      cellar(raised);
      if (foot) quad(raised, foot, out.plain, len / WINDOW_BAY, 0.14, 0, new THREE.Color(b.base));
      quad(foot || raised, b.h, out.plain, len / WINDOW_BAY, 0.14);
      if (b.plinth) wallPanel(0, len, 0, b.plinth[1], 0.012, new THREE.Color(b.plinth[0]));
      const at = (l: number, y: number, o: number) => [x1 + ((x2 - x1) * l) / len + nx * o, y, z1 + ((z2 - z1) * l) / len + nz * o];
      const { side: s0, from } = pieces[i], [p, r] = [outline[s0], outline[(s0 + 1) % outline.length]], whole = Math.hypot(r[0] - p[0], r[1] - p[1]);
      b.windows!.forEach((w, n) => {
        const l = (signed > 0 ? whole - w[1] : w[1]) - from;
        if (w[0] !== sourceOf(i) || !w[3] || l < 0 || l > len) return;
        const [x, , z] = at(l, 0, 0.45);
        if (besideAt(x, z) < w[2] + 0.2) addWindow(b, w, l, n, at, out, wall);
      });
      const way = pathDoor ? ways.find((w) => w.kind === 'door') : undefined;
      if (way) {
        const [x, , z] = at(way.at, 0, 0);
        addDoor(b, x, z, (x2 - x1) / len, (z2 - z1) / len, nx, nz, out.dark, 0, 1);
      }
      if (report) out.fronts?.push({ id: b.id, x: mx, z: mz, nx, nz, len, h: b.h, bays: 0, window: 0, sill: 0, low: [], gates: ways.filter((w) => w.kind !== 'door').map((w): [number, number] => [w.at - w.w / 2 - len / 2, w.at + w.w / 2 - len / 2]), door: way ? way.at - len / 2 : null, doorY: 0, upper: [], toRoad });
    } else if (open) {
      const few = Math.max(1, Math.round(len / WINDOW_BAY));
      // The narrow ends of a block have windows only
      const skin = style === 'loggia' && few < 5 ? 'wideWhite' : style, windowed = out.walls[skin], wide = WIDE_TILE[skin] ?? 1, town = TOWN_WALLS.has(skin);
      const bays = b.kind !== 'house' ? Math.round(few / wide) * wide : (facing && b.bays) || (side === 'street' || facing ? frontBays(len) : Math.max(1, Math.round(len / 4.4)));
      const foot = b.base && storeys > 1 ? new THREE.Color(b.base) : wall;
      // Only the ground floor shows the plinth strip painted in the bottom of the tile.
      const raised = sill > 0.05;
      if (raised) cellar(sill);
      // Windows of the cellar, under every second bay
      if (sill > 0.6 && b.kind === 'house') for (let k = (b.id + i) % 2; k < bays; k += 2) {
        const c = ((k + 0.5) / bays - 0.5) * len;
        if (closed.some(([p, q]) => c + len / 2 > p - 0.5 && c + len / 2 < q + 0.5)) continue;
        const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
        const pane = (w: number, y0: number, y1: number, o: number, colour: THREE.Color) => {
          const at = (l: number, y: number) => [mx + dx * l + nx * o, y, mz + dz * l + nz * o];
          out.dark.quad(at(c - w, y0), at(c + w, y0), at(c + w, y1), at(c - w, y1), 1, 0, 1, colour);
        };
        pane(0.42, sill - 0.5, sill - 0.08, 0.025, CAP);
        pane(0.35, sill - 0.44, sill - 0.14, 0.035, GLASS);
      }
      // The painted tile keeps its natural width, plain wall fills the space between the windows
      const pitch = len / bays, glazed = b.kind === 'house' || (!town && pitch > WINDOW_BAY * 1.12) ? Math.min(pitch, WINDOW_BAY) : pitch;
      const strip = (l0: number, l1: number, y0: number, y1: number, bucket: MeshBucket, u: number, v0: number, u0: number, colour: THREE.Color) => {
        const at = (l: number, y: number) => [x1 + ((x2 - x1) * l) / len, y, z1 + ((z2 - z1) * l) / len];
        bucket.quad(at(l0, y0), at(l1, y0), at(l1, y1), at(l0, y1), u, v0, 1, colour, u0);
      };
      const [part] = WINDOW_AT[skin];
      let low: [number, number][] = Array.from({ length: bays }, (_, k) => [((k + 0.5) / bays - 0.5) * len, part * glazed]);
      for (let s = 0; s < storeys; s++) {
        const [y0, y1, v0, colour] = [sill + tile * s, sill + tile * (s + 1), town ? 0 : s || raised ? 0.14 : 0, s ? wall : foot];
        const u0 = ((b.id * 7 + i * 31 + s * 57) % 400) + (skin === 'loggia' ? (b.accent ?? 0) * ACCENT_STEP : 0);
        if (!s && closed.length) {
          // Windows only in what the gates and doors leave of the wall
          low = [];
          const edges = [0, ...closed.sort((p, q) => p[0] - q[0]).flat(), len];
          for (let e = 0; e + 1 < edges.length; e++) {
            const [from, to] = [Math.max(0, edges[e]), Math.min(len, edges[e + 1])], rest = to - from;
            if (rest < 0.02) continue;
            const n = e % 2 || rest < 1.7 ? 0 : Math.max(1, Math.round((bays * rest) / len));
            if (!n) { strip(from, to, y0, y1, out.plain, rest / WINDOW_BAY, v0, 0, colour); continue; }
            const step = rest / n, tileWide = Math.min(step, WINDOW_BAY), gap = (step - tileWide) / 2;
            for (let k = 0; k < n; k++) {
              const at = from + k * step;
              strip(at + gap, at + step - gap, y0, y1, windowed, 1 / wide, v0, u0 + (k % wide) / wide, colour);
              if (gap > 0.02) for (const l of [at, at + step - gap]) strip(l, l + gap, y0, y1, out.plain, gap / WINDOW_BAY, v0, 0, colour);
              low.push([at + step / 2 - len / 2, part * tileWide]);
            }
          }
          continue;
        }
        if (pitch - glazed < 0.05) { strip(0, len, y0, y1, windowed, bays / wide, v0, u0, colour); continue; }
        const rest = (pitch - glazed) / 2;
        for (let k = 0; k < bays; k++) strip(k * pitch + rest, (k + 1) * pitch - rest, y0, y1, windowed, 1, v0, u0 + k, colour);
        for (let k = 0; k <= bays; k++) {
          const [l0, l1] = [Math.max(0, k * pitch - rest), Math.min(len, k * pitch + rest)];
          strip(l0, l1, y0, y1, out.plain, (l1 - l0) / WINDOW_BAY, v0, 0, colour);
        }
      }
      if (head < b.h - 0.01) quad(head, b.h, out.plain, len / WINDOW_BAY, 0.5);
      let doorAt: number | null = null, doorY = 0;
      if (i === yardDoor) {
        // Towards the street end of the yard wall, between two windows
        const t = Math.max(1, Math.floor(bays / 2)) / (bays > 1 ? bays : 2);
        const at = bays > 1 ? t : 0.12;
        const [px, pz] = [x1 + (x2 - x1) * at, z1 + (z2 - z1) * at];
        const up = sill > 0.35 && !occupied(px + nx * 1.1, pz + nz * 1.1) ? sill : 0;
        addDoor(b, px, pz, (x2 - x1) / len, (z2 - z1) / len, nx, nz, out.dark, up, 1);
      }
      const path = pathDoor ? ways.find((w) => w.kind === 'door') : undefined;
      if (path) {
        const [px, pz] = [x1 + ((x2 - x1) * path.at) / len, z1 + ((z2 - z1) * path.at) / len];
        doorAt = path.at - len / 2;
        if (sill > 0.35 && toRoad > 7 && !occupied(px + nx * 1.1, pz + nz * 1.1)) doorY = sill;
        addDoor(b, px, pz, (x2 - x1) / len, (z2 - z1) / len, nx, nz, out.dark, doorY, doorAt > 0 ? -1 : 1);
      }
      if (!door && !shops.length && facing && bays >= 2 && len > 4.5) {
        // Between two window bays, off centre on longer fronts
        const t = Math.max(1, Math.min(bays - 1, Math.round(bays * (b.id % 2 ? 0.34 : 0.66)))) / bays;
        doorAt = (t - 0.5) * len;
        // Steps need room between the house and the pavement; without it the stairs are inside
        const [px, pz] = [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
        if (sill > 0.35 && toRoad > 7 && !occupied(px + nx * 1.1, pz + nz * 1.1)) doorY = sill;
        addDoor(b, px, pz, (x2 - x1) / len, (z2 - z1) / len, nx, nz, out.dark, doorY, doorAt > 0 ? -1 : 1);
        door = true;
      }
      if (report) {
        const [, v] = WINDOW_AT[wallStyle(b)], v0 = raised ? 0.14 : 0;
        const upper = Array.from({ length: storeys - 1 }, (_, s) => {
          const floor = sill + tile * (s + 1);
          return { floor, sill: floor + (tile * (v - 0.14)) / 0.86, head: floor + tile * 0.76 };
        });
        out.fronts?.push({ id: b.id, x: mx, z: mz, nx, nz, len, h: b.h, bays, window: part * glazed, low, gates: ways.filter((w) => w.kind !== 'door').map((w): [number, number] => [w.at - w.w / 2 - len / 2, w.at + w.w / 2 - len / 2]), sill: sill + (tile * (v - v0)) / (1 - v0), door: doorAt, doorY, upper, toRoad });
      }
    } else {
      // A tower looks out over its lower neighbour
      const beside = party && hasWindows && b.kind !== 'house' && !b.blank && !end && len > 2.2 && storeys > 1
        ? Math.max(...[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => besideAt(x1 + (x2 - x1) * t + nx * 0.45, z1 + (z2 - z1) * t + nz * 0.45))) : 0;
      const over = beside > 0 ? Math.ceil((beside + 0.4) / tile) : storeys;
      if (over < storeys) {
        const few = Math.max(1, Math.round(len / WINDOW_BAY)), skin = style === 'loggia' && few < 5 ? 'wideWhite' : style, wide = WIDE_TILE[skin] ?? 1, town = TOWN_WALLS.has(skin);
        const u0 = ((b.id * 7 + i * 31) % 400) + (skin === 'loggia' ? (b.accent ?? 0) * ACCENT_STEP : 0);
        quad(0, tile * over, out.plain, len / WINDOW_BAY, 0);
        for (let s = over; s < storeys; s++) quad(tile * s, tile * (s + 1), out.walls[skin], Math.max(1, Math.round(few / wide)), town ? 0 : 0.14, u0);
      } else quad(0, b.h, out.plain, len / WINDOW_BAY, 0);
      if (report) out.fronts?.push({ id: b.id, x: mx, z: mz, nx, nz, len, h: b.h, bays: 0, window: 0, sill: 0, low: [], gates: [], door: null, doorY: 0, upper: [], toRoad });
      const at = (l: number, y: number, o: number) => [mx + ((x2 - x1) / len) * l + nx * o, y, mz + ((z2 - z1) / len) * l + nz * o];
      const panel = (l0: number, l1: number, y0: number, y1: number, o: number, colour: THREE.Color) => out.dark.quad(at(l0, y0, o), at(l1, y0, o), at(l1, y1, o), at(l0, y1, o), 1, 0, 1, colour);
      // One row of windows lights the corridor of an office at its end
      if (end && !party && b.kind !== 'apartments' && len > 7) for (let s = 1; s < storeys; s++) panel(-0.6, 0.6, tile * s + 0.9, tile * s + Math.min(tile - 0.4, 2.5), 0.03, GLASS);
      // Sheds and halls: plank door and a small window towards the yard, a band of windows in halls. Which wall has them is a guess.
      const gate = ways.some((w) => w.kind !== 'door'), measured = b.seen?.includes(sourceOf(i));
      const garage = b.kind === 'shed' && !gate && !measured && facing && !party && toRoad < 14 && len > 2.6 && len < 8 && b.h > 2;
      if (i === entry && !garage && !gate && b.h > 2.1) {
        const wood = DOORS[(b.id + 1) % DOORS.length], l = len > 2.6 ? len * entrySide : 0;
        panel(l - 0.52, l + 0.52, 0.04, Math.min(2.05, b.h - 0.12), 0.03, wood.clone().multiplyScalar(0.7));
        panel(l - 0.45, l + 0.45, 0.06, Math.min(1.98, b.h - 0.16), 0.045, wood);
        // One small window on the other side of the door; long barns and stables have one every five metres
        const more = Math.floor((len / 2 + Math.abs(l) - 1.4) / 5), away = Math.sign(-l);
        for (let k = 0; k <= more; k++) {
          const c = len > 4.4 ? (more ? l + away * (3 + k * 5) : -l) : NaN;
          if (!(Math.abs(c) < len / 2 - 0.5)) continue;
          for (const [w, o, colour] of [[0.42, 0.03, CAP], [0.34, 0.045, GLASS]] as const) panel(c - w, c + w, 1.24 - w * 0.2, 1.24 + w * 1.5, o, colour);
        }
      }
      if (!party && b.kind === 'industrial' && b.blank !== 'all' && len > 3.4 && b.h > 2.2) {
        const n = Math.max(1, Math.round(len / 5.2)), top = b.h - Math.min(0.7, (b.h - 1.8) * 0.5);
        for (let k = 0; k < n; k++) {
          const l = ((k + 0.5) / n - 0.5) * len;
          panel(l - 1.35, l + 1.35, top - 1.05, top + 0.05, 0.03, CAP);
          for (const q of [-0.87, 0, 0.87]) panel(l + q - 0.4, l + q + 0.4, top - 0.98, top - 0.02, 0.045, GLASS);
        }
        if (facing && len > 9) panel(-1.7, 1.7, 0.04, Math.min(3.4, top - 1.3), 0.04, GARAGES[b.id % GARAGES.length]);
      }
      // Garages open onto the street
      if (garage) addGate(b, len / 2, Math.min(2.7, len - 0.5), true, wallPanel);
      // No blind wall towards the street: a small window like those in the yard. The pictures show such walls with one; where it sits is a guess.
      if (side === 'street' && !garage && i !== entry && !party && b.kind === 'shed' && !b.blank && len > 2.8 && b.h > 2) {
        const n = Math.max(1, Math.round(len / 4.5));
        for (let k = 0; k < n; k++) {
          const l = ((k + 0.5) / n - 0.5) * len;
          if (closed.some(([p, q]) => l + len / 2 > p - 0.4 && l + len / 2 < q + 0.4)) continue;
          const y = Math.min(1.3, b.h - 1);
          panel(l - 0.46, l + 0.46, y, y + 0.72, 0.03, CAP);
          panel(l - 0.38, l + 0.38, y + 0.07, y + 0.65, 0.045, GLASS);
        }
      }
    }
  }

  const address = out.addressUV.get(plateOf(b)), plate = addressWall ?? nearly.wall;
  if (address && plate) {
    const { x, z, dx, dz, nx, nz } = plate;
    const [u0, v0, u1, v1] = address;
    const at = (offset: number, y: number) => [x + dx * offset + nx * 0.035, y, z + dz * offset + nz * 0.035];
    const y = Math.min(1.95, b.h - 0.38);
    out.addresses.quad(at(-0.21, y), at(0.21, y), at(0.21, y + 0.26), at(-0.21, y + 0.26), u1 - u0, v0, v1, tone(0xffffff), u0);
  }

  if (ownRoof) return;

  // Eave-level cap in the roof colour: the whole roof when flat, a gap-filler under pitched ones.
  // Under a pitched roof it stays inside the walls, or its edge would show as a line across the gables.
  // Flat roofs of houses reach past the walls: the survey sees their edge 0.3 m further out than the walls stand.
  const ledge = b.roof === 'flat' && b.kind !== 'shed' && b.kind !== 'industrial' && b.area > 40;
  const floor = b.roof !== 'flat' ? overhang(outline, -0.04, () => false) : ledge ? overhang(outline, 0.3, occupied) : outline;
  const contour = floor.map(([x, z]) => new THREE.Vector2(x, z));
  const cap = b.roof === 'flat' ? out.flatRoof : out.roof;
  const top = b.h + (ledge ? 0.18 : 0.02);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const at = (n: number) => [floor[n][0], top, floor[n][1]];
    const [p, q, r] = [at(i), at(j), at(k)];
    const up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0;
    cap.tri(p, up ? q : r, up ? r : q, [0.1, 0.1, 0.4, 0.1, 0.4, 0.4], roof);
    if (ledge) out.plain.tri([p[0], b.h - 0.02, p[2]], [q[0], b.h - 0.02, q[2]], [r[0], b.h - 0.02, r[2]], [0.1, 0.5, 0.4, 0.5, 0.4, 0.6], plaster);
  }
  if (b.roof === 'flat') {
    // Metal edge strip, and a flue on houses
    floor.forEach(([x1, z1], i) => {
      const [x2, z2] = floor[(i + 1) % floor.length];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len > 0.3) out.dark.box((x1 + x2) / 2, (z1 + z2) / 2, (x2 - x1) / len, (z2 - z1) / len, len / 2 + 0.04, ledge ? 0.05 : 0.09, b.h - (ledge ? 0.05 : 0.14), top + (ledge ? 0.06 : 0.14), GUTTERS[b.id % 2 ? 0 : 2]);
    });
    if (b.kind === 'house') {
      // Two-storey houses usually have a flue for the boiler and one for the kitchen; where they stand is a guess
      const [p, q] = [outline[0], outline[1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      for (const t of b.h >= 5.7 && b.area > 80 ? [-2.4, 2.1] : [0]) {
        const x = b.cx + dx * t, z = b.cz + dz * t;
        if (pointInPolygon(x, z, pts)) addChimney(x, z, dx, dz, b.h - 0.1, b.h + 1.1 + (t > 0 ? 0.25 : 0), b.id, out.dark);
      }
    }
    return;
  }

  if (b.wings) {
    let edge: Pt[] | null = null;
    b.wings.forEach((w, n) => {
      if (w[9] & CUT_TO_WALLS || sticksOut(w, outline)) addCutRoof(b, n, w, outline, (edge ??= overhang(outline, b.kind === 'shed' ? 0.14 : 0.32, occupied)), plaster, roof, front, out);
      else addFittedRoof(b, n, w, plaster, roof, front, out);
    });
    if (b.dormer && front) addDormer(b, b.wings[0], roof, front, out);
    return;
  }

  const wings = decomposeFootprint(pts);
  wings.forEach((w, n) => {
    const form = b.roof === 'hip' || wings.length === 1 ? b.roof : n === 0 && b.roof === 'cross' ? 'cross' : 'gable';
    addWingRoof(b, n, n > 0 && form === 'gable' ? trimToMain(w, wings[0]) : w, form, plaster, roof, front, out);
  });
}

/**
 * A side wing sharing the corner of an L runs to the far wall of the main wing. Its ridge should
 * die into the main ridge instead of showing a second gable there, so pull that end back.
 */
function trimToMain(w: Wing, main: Wing): Wing {
  const alongU = w.hu >= w.hv;
  if (alongU === main.hu >= main.hv) return w;
  const rx = alongU ? w.ux : -w.uz;
  const rz = alongU ? w.uz : w.ux;
  const half = alongU ? w.hu : w.hv;
  const mainSpan = alongU ? main.hu : main.hv;
  const centre = (main.cx - w.cx) * rx + (main.cz - w.cz) * rz;
  let lo = -half;
  let hi = half;
  if (Math.abs(centre + mainSpan - half) < 0.8 && centre > lo + 1) hi = centre;
  else if (Math.abs(centre - mainSpan + half) < 0.8 && centre < hi - 1) lo = centre;
  else return w;
  const shift = (lo + hi) / 2;
  const h = (hi - lo) / 2;
  return { ...w, cx: w.cx + rx * shift, cz: w.cz + rz * shift, hu: alongU ? h : w.hu, hv: alongU ? w.hv : h, ridgeU: alongU };
}

/** Wing flag: the roof reaches past the footprint and has to be cut to it. */
const CUT_TO_WALLS = 64;

/** The roof piece reaches past the walls somewhere: as drawn it would hang in the air with an open side. */
function sticksOut(w: number[], ring: Pt[]): boolean {
  const q: Pt[] = [[w[0], w[1]], [w[2], w[3]], [w[4], w[5]], [w[6], w[7]]];
  return ring.some((p, i) => {
    const r = ring[(i + 1) % ring.length];
    const parts = Math.max(1, Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) / 0.5));
    for (let k = 0; k < parts; k++) {
      const x = p[0] + ((r[0] - p[0]) * (k + 0.5)) / parts, z = p[1] + ((r[1] - p[1]) * (k + 0.5)) / parts;
      if (pointInPolygon(x, z, q) && q.every((a, s) => closestOnSegment(x, z, a, q[(s + 1) % 4]).d > 0.1)) return true;
    }
    return false;
  });
}

/** The outline moved outwards by the eaves, except along party walls. */
function overhang(ring: Pt[], o: number, occupied: (x: number, z: number) => boolean): Pt[] {
  const n = ring.length;
  const sides = ring.map(([x1, z1], i) => {
    const [x2, z2] = ring[(i + 1) % n];
    const l = Math.hypot(x2 - x1, z2 - z1) || 1;
    const dx = (x2 - x1) / l, dz = (z2 - z1) / l;
    const free = !occupied((x1 + x2) / 2 - dz * 0.45, (z1 + z2) / 2 + dx * 0.45);
    return { px: x1 - dz * (free ? o : 0.02), pz: z1 + dx * (free ? o : 0.02), dx, dz };
  });
  return ring.map((p, i): Pt => {
    const s = sides[(i + n - 1) % n], t = sides[i];
    const det = s.dx * t.dz - s.dz * t.dx;
    if (Math.abs(det) < 0.2) return [t.px, t.pz];
    const m = ((t.px - s.px) * t.dz - (t.pz - s.pz) * t.dx) / det;
    const c: Pt = [s.px + s.dx * m, s.pz + s.dz * m];
    return Math.hypot(c[0] - p[0], c[1] - p[1]) > Math.abs(o) * 2.5 ? [t.px, t.pz] : c;
  });
}

/** Part of a polygon where a * u + b * v <= c. */
function keepSide(poly: Pt[], a: number, b: number, c: number): Pt[] {
  const out: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

/** Roof over an uneven footprint: its planes are cut along the eaves and the walls run up to meet them. */
function addCutRoof(b: BuildingData, n: number, w: number[], ring: Pt[], edge: Pt[], wall: THREE.Color, roof: THREE.Color, front: { x: number; z: number } | null, out: BuildingBuckets): void {
  const q: Pt[] = [[w[0], w[1]], [w[2], w[3]], [w[4], w[5]], [w[6], w[7]]];
  const ax = (q[0][0] + q[3][0]) / 2, az = (q[0][1] + q[3][1]) / 2;
  const bx = (q[1][0] + q[2][0]) / 2, bz = (q[1][1] + q[2][1]) / 2;
  const length = Math.hypot(bx - ax, bz - az);
  if (length < 0.3) return;
  const rx = (bx - ax) / length, rz = (bz - az) / length;
  // Local frame: u along the ridge, v across it with the low side of a lean-to (corners 0, 1) negative
  const flip = -(q[0][0] - ax) * rz + (q[0][1] - az) * rx > 0 ? -1 : 1;
  const local = (p: Pt): Pt => [(p[0] - ax) * rx + (p[1] - az) * rz, (-(p[0] - ax) * rz + (p[1] - az) * rx) * flip];
  const world = ([u, v]: Pt, y: number) => [ax + rx * u - rz * v * flip, b.h + y, az + rz * u + rx * v * flip];
  const span = q.reduce((t, p) => t + Math.abs(local(p)[1]), 0) / 4;
  const rise = w[8];
  const inset = b.roof === 'hip' ? Math.min(length * 0.5, span * 0.95) : 0;
  const height = b.roof === 'mono'
    ? ([, v]: Pt) => (rise * (v + span)) / (2 * span)
    : ([u, v]: Pt) => {
        const h = 1 - Math.abs(v) / span;
        return rise * (inset ? Math.min(h, u / inset, (length - u) / inset) : h);
      };
  const o = 0.35;
  const eaves = edge.map(local);
  const k = inset / span;
  const gutter = GUTTERS[b.id % GUTTERS.length];
  const planes: [number, number, number][][] = b.roof === 'mono'
    ? [[]]
    : [[[0, 1, 0]], [[0, -1, 0]]].flatMap(([side]) => {
        if (!inset) return [[side as [number, number, number]]];
        const s = side[1];
        // Between the hips: the slope is lower than both end planes
        return [[side as [number, number, number], [-1, k * s, -inset], [1, k * s, length - inset]] as [number, number, number][]];
      });
  if (inset) {
    planes.push([[1, k, inset], [1, -k, inset], [1, 0, length / 2]]);
    planes.push([[-1, k, inset - length], [-1, -k, inset - length], [-1, 0, -length / 2]]);
  }
  for (const cuts of planes) {
    let part = eaves;
    for (const [a, c, d] of [[-1, 0, w[9] & 1 ? 0 : o], [1, 0, length + (w[9] & 2 ? 0 : o)], [0, 1, span + o], [0, -1, span + o], ...cuts]) part = keepSide(part, a, c, d);
    if (part.length < 3) continue;
    // Eave and barge boards along the free edges
    if (b.kind !== 'shed') part.forEach((p, i) => {
      const r = part[(i + 1) % part.length];
      const m: Pt = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2];
      if (Math.hypot(r[0] - p[0], r[1] - p[1]) < 0.15 || !eaves.some((a, k) => closestOnSegment(m[0], m[1], a, eaves[(k + 1) % eaves.length]).d < 0.02)) return;
      const [yp, yr] = [height(p), height(r)];
      out.dark.quad(world(p, yp - 0.13), world(r, yr - 0.13), world(r, yr + 0.03), world(p, yp + 0.03), 1, 0, 1, gutter);
    });
    for (const tri of THREE.ShapeUtils.triangulateShape(part.map(([u, v]) => new THREE.Vector2(u, v)), [])) {
      const [i, j, l] = tri.map((t) => part[t]);
      const [p, r, s] = [i, j, l].map((c) => world(c, height(c) + 0.03 + n * 0.004));
      const up = (r[2] - p[2]) * (s[0] - p[0]) - (r[0] - p[0]) * (s[2] - p[2]) > 0;
      const uv = (c: Pt) => [c[0] / 2, (span - Math.abs(c[1])) / 2];
      out.roof.tri(p, up ? r : s, up ? s : r, [...uv(i), ...uv(up ? j : l), ...uv(up ? l : j)], roof);
    }
  }
  // Walls up to the roof, all along the outline under this wing. The outline may lie a little outside the
  // wing, so they follow the roof as far as it reaches, not only to the wing's own edge.
  const from = w[9] & 1 ? -0.06 : -o, to = length + (w[9] & 2 ? 0.06 : o);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], a = local(p), c = local(q), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const own = gableTone(b, -(q[1] - p[1]) / l, (q[0] - p[0]) / l) ?? wall;
    const lerp = (t: number): Pt => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
    const stops = [0, 1];
    const cross = (fa: number, fc: number) => { if ((fa < 0) !== (fc < 0)) stops.push(fa / (fa - fc)); };
    cross(a[1], c[1]);
    for (const e of [from, to, inset, length - inset]) cross(a[0] - e, c[0] - e);
    for (const s of [-1, 1]) {
      cross(a[1] - s * span, c[1] - s * span);
      cross(a[1] - s * (span + o), c[1] - s * (span + o));
      if (inset) { cross(a[0] + k * s * a[1] - inset, c[0] + k * s * c[1] - inset); cross(length - a[0] + k * s * a[1] - inset, length - c[0] + k * s * c[1] - inset); }
    }
    stops.sort((x, y) => x - y);
    for (let s = 0; s + 1 < stops.length; s++) {
      if (stops[s + 1] - stops[s] < 1e-4) continue;
      const [e, f] = [lerp(stops[s]), lerp(stops[s + 1])];
      const m = lerp((stops[s] + stops[s + 1]) / 2);
      if (m[0] < from - 1e-3 || m[0] > to + 1e-3 || Math.abs(m[1]) > span + o) continue;
      const [ye, yf] = [Math.max(0, height(e) + 0.025), Math.max(0, height(f) + 0.025)];
      if (Math.max(ye, yf) < 0.04) continue;
      out.plain.quad(world(e, 0), world(f, 0), world(f, yf), world(e, ye), Math.hypot(f[0] - e[0], f[1] - e[1]) / WINDOW_BAY, 0.5, 0.9, own);
    }
  });
  // Ends of the roof that stand inside the outline get their own gable (or high wall, on a lean-to)
  const inside = (p: Pt): boolean => { const g = world(p, 0); return pointInPolygon(g[0], g[2], ring); };
  const end = n === 0 && b.gable ? new THREE.Color(b.gable) : wall;
  const close = (p: Pt, r: Pt, tone = end) => {
    const parts = Math.max(2, Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) / 0.5)) & ~1 || 2;
    const at = (t: number): Pt => [p[0] + ((r[0] - p[0]) * t) / parts, p[1] + ((r[1] - p[1]) * t) / parts];
    for (let t = 0; t < parts; t++) {
      const [e, f] = [at(t), at(t + 1)];
      if (!inside(at(t + 0.5))) continue;
      const [ye, yf] = [Math.max(0, height(e)), Math.max(0, height(f))];
      if (Math.max(ye, yf) > 0.04) out.plain.quad(world(e, 0), world(f, 0), world(f, yf), world(e, ye), 0.5 / WINDOW_BAY, 0.5, 0.9, tone);
    }
  };
  if (!inset) {
    close([0, -span], [0, span]);
    close([length, -span], [length, span]);
    if (b.roof === 'mono') close([0, span], [length, span], wall);
    // Attic windows where the ridge meets an outer wall
    if (b.roof !== 'mono') ring.forEach((p, i) => {
      const a = local(p), c = local(ring[(i + 1) % ring.length]);
      if ((a[1] < 0) === (c[1] < 0) || Math.hypot(c[0] - a[0], c[1] - a[1]) < 2) return;
      const t = a[1] / (a[1] - c[1]), u = a[0] + (c[0] - a[0]) * t;
      for (const [end, flag] of [[0, 1], [length, 2]]) {
        if (Math.abs(u - end) > 0.6 || w[9] & flag) continue;
        const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const g: Pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        // The ring runs with the outside on this side of travel
        atticWindows(b, g, (q[0] - p[0]) / l, (q[1] - p[1]) / l, -(q[1] - p[1]) / l, (q[0] - p[0]) / l, span, rise, front, out);
      }
    });
  }
  if (n === 0 && b.kind === 'house') {
    const m = world([length * 0.45, b.roof === 'mono' ? 0 : span * 0.12], 0);
    if (pointInPolygon(m[0], m[2], b.pts)) addChimney(m[0], m[2], rx, rz, b.h + rise * 0.5, b.h + rise + 0.75, b.id, out.dark);
  }
}

/** Wide roof window under its own small gable, in dark boarding, on the slope towards the street. */
function addDormer(b: BuildingData, w: number[], roof: THREE.Color, front: { x: number; z: number }, out: BuildingBuckets): void {
  const mid = (i: number, j: number): Pt => [(w[i] + w[j]) / 2, (w[i + 1] + w[j + 1]) / 2];
  const [r0, r1, e0, e1] = [mid(0, 6), mid(2, 4), mid(0, 2), mid(4, 6)];
  const len = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]);
  const far = (p: Pt) => Math.hypot(front.x - p[0], front.z - p[1]);
  const eave = far(e0) < far(e1) ? e0 : e1;
  const c: Pt = [(r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2];
  const span = Math.hypot(eave[0] - c[0], eave[1] - c[1]);
  if (len < 4 || span < 2) return;
  const dx = (r1[0] - r0[0]) / len, dz = (r1[1] - r0[1]) / len;
  const nx = (eave[0] - c[0]) / span, nz = (eave[1] - c[1]) / span;
  // d runs from the eave up the slope, l along it; the slope height at d is rise * d / span
  const at = (l: number, d: number, y: number) => [eave[0] + dx * l - nx * d, b.h + y, eave[1] + dz * l - nz * d];
  const slope = w[8] / span;
  const d0 = 0.7, y0 = slope * d0, half = 1.25, wallTop = y0 + 1.15, peak = y0 + 1.75;
  const back = (y: number) => y / slope;
  const boards = tone(0x4a3b33), frame = tone(0xf4f3ee);
  // Wound both ways: which side is out depends on how the ridge runs
  const quad = (a: number[], q: number[], r: number[], s: number[], bucket: MeshBucket, colour: THREE.Color) => {
    bucket.quad(a, q, r, s, 1, 0, 1, colour);
    bucket.quad(q, a, s, r, 1, 0, 1, colour);
  };
  quad(at(-half - 0.5, d0, y0), at(half + 0.5, d0, y0), at(half, d0, wallTop), at(-half, d0, wallTop), out.dark, boards);
  quad(at(-half, d0, wallTop), at(half, d0, wallTop), at(0.02, d0, peak), at(-0.02, d0, peak), out.dark, boards);
  quad(at(-0.95, d0 - 0.03, y0 + 0.1), at(0.95, d0 - 0.03, y0 + 0.1), at(0.95, d0 - 0.03, wallTop), at(-0.95, d0 - 0.03, wallTop), out.dark, frame);
  for (const s of [-1, 1]) {
    quad(at(s * 0.06, d0 - 0.05, y0 + 0.2), at(s * 0.85, d0 - 0.05, y0 + 0.2), at(s * 0.85, d0 - 0.05, wallTop - 0.1), at(s * 0.06, d0 - 0.05, wallTop - 0.1), out.dark, GLASS);
    quad(at(s * (half + 0.5), d0, y0), at(s * half, d0, wallTop), at(s * half, back(wallTop), wallTop), at(s * (half + 0.5), d0, y0), out.dark, boards);
    quad(at(s * (half + 0.25), d0 - 0.2, wallTop - 0.1), at(0, d0 - 0.2, peak + 0.04), at(0, back(peak), peak + 0.04), at(s * (half + 0.25), back(wallTop - 0.1), wallTop - 0.1), out.roof, roof);
  }
}

/**
 * Windows in a gable: `m` is the foot of the ridge, d along the wall, n outwards. One or two towards the street. The gables that look at a
 * neighbour have a single small window or hatch in all four pictures that show one, so every such gable gets one.
 */
function atticWindows(b: BuildingData, m: Pt, dx: number, dz: number, nx: number, nz: number, span: number, rise: number, front: { x: number; z: number } | null, out: BuildingBuckets): void {
  // Where the windows were measured, those in the gable are among them
  if (b.windows?.some(([side]) => {
    const [p, q] = [b.pts[side], b.pts[(side + 1) % b.pts.length]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return Math.abs((m[0] - p[0]) * (q[1] - p[1]) - (m[1] - p[1]) * (q[0] - p[0])) / l < 0.6 && Math.abs((q[0] - p[0]) * dx + (q[1] - p[1]) * dz) / l > 0.94;
  })) return;
  if (b.kind !== 'house' || rise <= 1.5 || b.blank) return;
  const d = front ? Math.hypot(front.x - m[0], front.z - m[1]) : 99;
  const street = front !== null && d < 24 && (nx * (front.x - m[0]) + nz * (front.z - m[1])) / Math.max(d, 0.1) > 0.6;
  const v = (l: number, y: number, o: number) => [m[0] + dx * l + nx * o, b.h + y, m[1] + dz * l + nz * o];
  const y = rise * 0.26;
  const [half, tall] = street && rise > 1.9 ? [0.42, 0.92] : [0.3, 0.62];
  const frame = b.id % 3 ? GUTTERS[2] : DOORS[1];
  for (const l of street && span > 4.2 && rise > 3 ? [-0.95, 0.95] : [0]) {
    out.dark.quad(v(l - half - 0.08, y - 0.06, 0.03), v(l + half + 0.08, y - 0.06, 0.03), v(l + half + 0.08, y + tall + 0.08, 0.03), v(l - half - 0.08, y + tall + 0.08, 0.03), 1, 0, 1, frame);
    out.dark.quad(v(l - half, y, 0.045), v(l + half, y, 0.045), v(l + half, y + tall, 0.045), v(l - half, y + tall, 0.045), 1, 0, 1, DARK);
  }
}

/** Roof piece whose eaves and gables lie exactly on the walls below; see BuildingData.wings. */
function addFittedRoof(
  b: BuildingData,
  n: number,
  w: number[],
  wall: THREE.Color,
  roof: THREE.Color,
  front: { x: number; z: number } | null,
  out: BuildingBuckets
): void {
  const q: Pt[] = [[w[0], w[1]], [w[2], w[3]], [w[4], w[5]], [w[6], w[7]]];
  const rise = w[8];
  const flags = w[9];
  const mid = (a: Pt, c: Pt): Pt => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
  const cz = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  const [e0, e1] = [mid(q[3], q[0]), mid(q[1], q[2])];
  const length = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
  if (length < 0.3) return;
  const rx = (e1[0] - e0[0]) / length;
  const rz = (e1[1] - e0[1]) / length;
  const across = (p: Pt) => -(p[0] - e0[0]) * rz + (p[1] - e0[1]) * rx;
  const span = (Math.abs(across(q[0])) + Math.abs(across(q[1])) + Math.abs(across(q[2])) + Math.abs(across(q[3]))) / 4;
  const mono = b.roof === 'mono';
  const slope = rise / Math.max(0.4, mono ? span * 2 : span);
  const over = b.kind === 'shed' ? 0.14 : 0.32;

  // Each side moved out by its overhang; corners are where the moved sides meet.
  const inner = (s: number) => (s === 3 && (flags & 1) !== 0) || (s === 1 && (flags & 2) !== 0);
  const sides = q.map((a, s) => {
    const c = q[(s + 1) % 4];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const dx = (c[0] - a[0]) / l, dz = (c[1] - a[1]) / l;
    let nx = -dz, nz = dx;
    if (nx * (a[0] - cx) + nz * (a[1] - cz) < 0) { nx = -nx; nz = -nz; }
    const o = inner(s) || (flags & (4 << s)) !== 0 ? 0.02 : over;
    return { px: a[0] + nx * o, pz: a[1] + nz * o, dx, dz, nx, nz, o };
  });
  const c = q.map((p, k): Pt => {
    const s = sides[(k + 3) % 4], t = sides[k];
    const det = s.dx * t.dz - s.dz * t.dx;
    if (Math.abs(det) < 0.2) return p;
    const m = ((t.px - s.px) * t.dz - (t.pz - s.pz) * t.dx) / det;
    return [s.px + s.dx * m, s.pz + s.dz * m];
  });
  const at = (p: Pt, y: number) => [p[0], b.h + y, p[1]];
  const low = (s: number) => -sides[s].o * slope;
  const slopeLen = Math.hypot(span + over, rise) / 2;
  const gutter = GUTTERS[b.id % GUTTERS.length];
  const drain = (s: number) => {
    if (b.kind === 'shed' || sides[s].o < 0.1) return;
    const [p, r] = [c[s], c[(s + 1) % 4]];
    const l = Math.hypot(r[0] - p[0], r[1] - p[1]);
    const y = b.h + low(s);
    out.dark.box((p[0] + r[0]) / 2 + sides[s].nx * 0.04, (p[1] + r[1]) / 2 + sides[s].nz * 0.04, sides[s].dx, sides[s].dz, l / 2, 0.06, y - 0.11, y + 0.02, gutter);
  };

  if (mono) {
    const high = rise + sides[2].o * slope;
    out.roof.quad(at(c[0], low(0)), at(c[1], low(0)), at(c[2], high), at(c[3], high), length / 2, 0, slopeLen * 2, roof);
    out.plain.quad(at(q[2], 0), at(q[3], 0), at(q[3], rise - 0.02), at(q[2], rise - 0.02), length / WINDOW_BAY, 0.5, 0.9, wall);
    out.plain.tri(at(q[1], 0), at(q[2], 0), at(q[2], rise - 0.02), [0, 0.4, 1, 0.4, 1, 0.9], wall);
    out.plain.tri(at(q[3], 0), at(q[0], 0), at(q[3], rise - 0.02), [0, 0.4, 1, 0.4, 0, 0.9], wall);
    drain(0);
    return;
  }

  const hip = b.roof === 'hip';
  // Ridge ends: over the gable, or pulled in to where the hips meet
  const pull = hip ? Math.min(length * 0.5, span * 0.95) : 0;
  const r0: Pt = inner(3) || !pull ? mid(c[3], c[0]) : [e0[0] + rx * pull, e0[1] + rz * pull];
  const r1: Pt = inner(1) || !pull ? mid(c[1], c[2]) : [e1[0] - rx * pull, e1[1] - rz * pull];
  const u = length / 2;
  out.roof.quad(at(c[0], low(0)), at(c[1], low(0)), at(r1, rise), at(r0, rise), u, 0, slopeLen, roof);
  out.roof.quad(at(c[2], low(2)), at(c[3], low(2)), at(r0, rise), at(r1, rise), u, 0, slopeLen, roof);
  drain(0);
  drain(2);
  for (const [s, g0, g1, ridge] of [[1, 1, 2, r1], [3, 3, 0, r0]] as [number, number, number, Pt][]) {
    const m = mid(q[g0], q[g1]), end = gableTone(b, sides[s].nx, sides[s].nz) ?? wall;
    if (inner(s)) {
      // Mostly inside the main roof; closes the part that is not
      out.plain.tri(at(q[g0], 0), at(q[g1], 0), at(m, rise - 0.03), [0, 0.4, 1, 0.4, 0.5, 0.9], wall);
      continue;
    }
    if (hip) {
      out.roof.tri(at(c[g0], low(0)), at(c[g1], low(0)), at(ridge, rise), [0, 0, span, 0, span / 2, slopeLen], roof);
      drain(s);
      continue;
    }
    // Gable in the plane of the wall below, with its bargeboards
    out.plain.tri(at(q[g0], 0), at(q[g1], 0), at(m, rise - 0.02), [0, 0.4, 1, 0.4, 0.5, 0.9], end);
    if (sides[s].o < 0.1) continue;
    for (const [p, y] of [[c[g0], low(0)], [c[g1], low(0)]] as [Pt, number][]) {
      out.dark.quad(at(p, y - 0.14), at(ridge, rise - 0.14), at(ridge, rise + 0.02), at(p, y + 0.02), 1, 0, 1, gutter);
    }
    atticWindows(b, m, sides[s].dx, sides[s].dz, sides[s].nx, sides[s].nz, span, rise, front, out);
  }

  if (n > 0) return;
  if (b.chimney) addChimney(b.chimney[0], b.chimney[1], rx, rz, b.h + rise - 1.3, b.h + rise + 0.95, b.id, out.dark, tone(Number(b.chimney[2].replace('#', '0x'))));
  else if ((b.kind === 'house' && b.area > 45) || b.kind === 'school' || b.kind === 'municipal') {
    const t = 0.5 + (b.id % 2 ? 1 : -1) * Math.max(0, 0.5 - pull / length) * (0.35 + (b.id % 5) * 0.1);
    const s = Math.min(0.45, span * 0.2);
    addChimney(e0[0] + (e1[0] - e0[0]) * t - rz * s, e0[1] + (e1[1] - e0[1]) * t + rx * s, rx, rz, b.h + rise - s * slope - 0.4, b.h + rise + 0.75, b.id, out.dark);
  }
}

/** Colour of a wall under the end of the ridge, if a photo shows it unlike the rest. */
function gableTone(b: BuildingData, nx: number, nz: number): THREE.Color | null {
  const w = b.wings?.[0];
  if (!b.gable || !w) return null;
  const [rx, rz] = [w[2] - w[0], w[3] - w[1]];
  return Math.abs(nx * rx + nz * rz) > 0.8 * Math.hypot(rx, rz) ? new THREE.Color(b.gable) : null;
}

function addChimney(x: number, z: number, dx: number, dz: number, y0: number, y1: number, id: number, out: MeshBucket, colour = CHIMNEYS[id % CHIMNEYS.length]): void {
  out.box(x, z, dx, dz, 0.3, 0.23, y0, y1, colour);
  out.box(x, z, dx, dz, 0.36, 0.29, y1, y1 + 0.08, CAP);
  out.box(x, z, dx, dz, 0.1, 0.1, y1 + 0.08, y1 + 0.28, DARK);
}

function addWingRoof(
  b: BuildingData,
  n: number,
  w: Wing,
  form: BuildingData['roof'],
  wall: THREE.Color,
  roof: THREE.Color,
  front: { x: number; z: number } | null,
  out: BuildingBuckets
): void {
  // Ridge direction r, slope direction s.
  const alongU = (w.ridgeU ?? w.hu >= w.hv) !== (form === 'cross');
  const rx = alongU ? w.ux : -w.uz;
  const rz = alongU ? w.uz : w.ux;
  const sx = -rz;
  const sz = rx;
  const half = alongU ? w.hu : w.hv;
  const span = alongU ? w.hv : w.hu;

  // Village houses carry ~40 deg tiles, wide halls and sheds much shallower roofs.
  const steep = b.roofSlope ?? (b.kind === 'house' ? (b.h >= 5.5 ? 0.6 : 0.84) : b.kind === 'shed' ? 0.55 : b.kind === 'industrial' ? 0.2 : 0.55);
  const maxRise = b.kind === 'house' ? 4.4 : 3.6;
  const slope = Math.min(steep, maxRise / span) * (form === 'hip' ? 0.7 : 1);
  const over = b.kind === 'shed' ? 0.2 : 0.4;
  const rise = span * slope;
  const drop = over * slope;
  const at = (r: number, s: number, y: number) => [w.cx + rx * r + sx * s, b.h + y, w.cz + rz * r + sz * s];
  const eave = span + over;
  const slopeLen = Math.hypot(eave, rise + drop) / 2;

  const gutter = GUTTERS[b.id % GUTTERS.length];
  if (b.kind !== 'shed') {
    const e = half + over * 0.6;
    for (const k of [1, -1]) {
      const g = at(0, (eave + 0.03) * k, 0);
      out.dark.box(g[0], g[2], rx, rz, e, 0.06, b.h - drop - 0.11, b.h - drop + 0.02, gutter);
    }
  }
  if (n === 0 && (b.kind === 'house' || b.kind === 'school' || b.kind === 'municipal')) {
    const r = (b.id % 2 ? 1 : -1) * Math.min(half * 0.45, form === 'hip' ? Math.max(0, half - span * 0.95) : half) * (0.6 + (b.id % 5) * 0.1);
    const s = Math.min(0.45, span * 0.2);
    const c = at(r, s, 0);
    addChimney(c[0], c[2], rx, rz, b.h + rise - s * slope - 0.4, b.h + rise + 0.75, b.id, out.dark);
  }
  if (n === 0 && b.kind === 'house' && form !== 'hip' && rise > 2.2 && b.id % 4 === 0) {
    // Roof windows on the slope towards the street
    const k = front && (front.x - w.cx) * sx + (front.z - w.cz) * sz < 0 ? -1 : 1;
    const y = (s: number) => rise - s * slope + 0.07;
    const s0 = span * 0.62, s1 = span * 0.62 - 0.85;
    for (const r of half > 4 ? [-half * 0.35, half * 0.35] : [0]) {
      out.dark.quad(at(r - 0.46 * k, s0 * k + 0.06 * k, y(s0) - 0.02), at(r + 0.46 * k, s0 * k + 0.06 * k, y(s0) - 0.02), at(r + 0.46 * k, s1 * k - 0.06 * k, y(s1) - 0.02), at(r - 0.46 * k, s1 * k - 0.06 * k, y(s1) - 0.02), 1, 0, 1, gutter);
      out.dark.quad(at(r - 0.38 * k, s0 * k, y(s0)), at(r + 0.38 * k, s0 * k, y(s0)), at(r + 0.38 * k, s1 * k, y(s1)), at(r - 0.38 * k, s1 * k, y(s1)), 1, 0, 1, GLASS);
    }
  }

  if (form === 'hip') {
    const e = half + over;
    const ridge = Math.max(0, half - span * 0.95);
    for (const k of [1, -1]) {
      const a = at(-e * k, eave * k, -drop);
      const c = at(e * k, eave * k, -drop);
      const d = at(ridge * k, 0, rise);
      const f = at(-ridge * k, 0, rise);
      const pad = (e - ridge) / 2;
      out.roof.tri(a, c, d, [0, 0, e, 0, e - pad, slopeLen], roof);
      out.roof.tri(a, d, f, [0, 0, e - pad, slopeLen, pad, slopeLen], roof);
      out.roof.tri(at(e * k, eave * k, -drop), at(e * k, -eave * k, -drop), at(ridge * k, 0, rise), [0, 0, eave, 0, eave / 2, slopeLen], roof);
    }
    return;
  }

  const e = half + over * 0.6;
  for (const k of [1, -1]) {
    out.roof.quad(at(-e * k, eave * k, -drop), at(e * k, eave * k, -drop), at(e * k, 0, rise), at(-e * k, 0, rise), e, 0, slopeLen, roof);
    // Gable triangle in the wall plane
    const g0 = at(half * k, span * k, 0);
    const g1 = at(half * k, -span * k, 0);
    const g2 = at(half * k, 0, rise - 0.02);
    out.plain.tri(g0, g1, g2, [0, 0.4, 1, 0.4, 0.5, 0.9], wall);
    // Small attic window on the gable the street sees
    const gx = w.cx + rx * half * k;
    const gz = w.cz + rz * half * k;
    if (b.kind === 'house' && front && rise > 1.9) {
      const d = Math.hypot(front.x - gx, front.z - gz);
      if (d < 22 && (rx * k * (front.x - gx) + rz * k * (front.z - gz)) / Math.max(d, 0.1) > 0.6) {
        const r = half + 0.04;
        out.dark.quad(at(r * k, 0.38 * k, rise * 0.28), at(r * k, -0.38 * k, rise * 0.28), at(r * k, -0.38 * k, rise * 0.28 + 0.85), at(r * k, 0.38 * k, rise * 0.28 + 0.85), 1, 0, 1, DARK);
      }
    }
  }
}
