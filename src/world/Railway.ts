import * as THREE from 'three';
import type { GajaryMapData, RailData } from '../types';
import { closestOnSegment } from './Footprint';
import type { AddWall } from './Fences';
import type { Platform } from './Interiors';
import { Kit } from './Kit';
import { textPanel } from './RoadSigns';

type Pt = [number, number];
/** Height of a platform over the ground. Real ones stand higher over the rails; here the feet have to get up without jumping. */
export const PLATFORM = 0.38;
/** Rail to rail, 1435 mm. */
const GAUGE = 1.435;

/** Ballast with its sleepers, 2.4 m of track. */
function bed(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7d766c';
  g.fillRect(0, 0, 128, 128);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    const l = 80 + rnd() * 90;
    g.fillStyle = `rgb(${l},${l * 0.95},${l * 0.87})`;
    g.fillRect(rnd() * 128, rnd() * 128, 3, 3);
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#a8a298';
    g.fillRect(17, i * 32 + 9, 94, 13);
    g.fillStyle = '#5c564d';
    for (const x of [30, 88]) g.fillRect(x, i * 32 + 10, 10, 11);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** A line shifted sideways, positive to the left of its direction. */
export const beside = (pts: Pt[], o: number): Pt[] => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[0] + ((b[1] - a[1]) / l) * o, p[1] - ((b[0] - a[0]) / l) * o];
});

/** The running lines, each put together from its pieces, from north to south. */
export function mainLines(rails: RailData[]): Pt[][] {
  const left = rails.filter((r) => r.main).map((r) => (r.pts[0][1] < r.pts[r.pts.length - 1][1] ? r.pts : [...r.pts].reverse()));
  const start = Math.min(...left.map((p) => p[0][1])), lines: Pt[][] = [];
  for (const first of left.filter((p) => p[0][1] < start + 1).sort((a, b) => a[0][0] - b[0][0])) {
    const line = [...first];
    for (;;) {
      const [a, b] = line.slice(-2), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      // At a switch the line goes on as straight as it came
      const next = left.filter((p) => Math.hypot(p[0][0] - b[0], p[0][1] - b[1]) < 0.6)
        .sort((p, q) => bend(yaw, p) - bend(yaw, q))[0];
      if (!next) break;
      line.push(...next.slice(1));
    }
    lines.push(line);
  }
  return lines;
}

/** The way of a train over the tracks of the map that passes these points, each taken at the nearest rail. */
export function railPath(rails: RailData[], via: Pt[]): Pt[] {
  const next = new Map<string, [Pt, number][]>(), key = ([x, z]: Pt) => `${Math.round(x * 2)},${Math.round(z * 2)}`, at = new Map<string, Pt>();
  const join = (a: Pt, b: Pt) => {
    const k = key(a);
    at.set(k, at.get(k) ?? a);
    next.set(k, [...(next.get(k) ?? []), [b, Math.hypot(a[0] - b[0], a[1] - b[1])]]);
  };
  for (const { pts } of rails) for (let i = 1; i < pts.length; i++) {
    join(pts[i - 1], pts[i]);
    join(pts[i], pts[i - 1]);
  }
  const all = [...at.values()], near = ([x, z]: Pt) => all.reduce((p, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(p[0] - x, p[1] - z) ? q : p));
  const out: Pt[] = [];
  for (let i = 1; i < via.length; i++) {
    const from = key(near(via[i - 1])), to = key(near(via[i])), far = new Map([[from, 0]]), back = new Map<string, string>(), open = new Set([from]);
    while (open.size) {
      const here = [...open].reduce((p, q) => (far.get(q)! < far.get(p)! ? q : p));
      open.delete(here);
      if (here === to) break;
      const was = back.get(here), [x, z] = at.get(here)!;
      for (const [p, d] of next.get(here) ?? []) {
        const k = key(p), o = was ? at.get(was)! : null;
        // No train turns round at a switch
        if (o && (x - o[0]) * (p[0] - x) + (z - o[1]) * (p[1] - z) < 0) continue;
        const sum = far.get(here)! + d;
        if (sum >= (far.get(k) ?? Infinity)) continue;
        far.set(k, sum);
        back.set(k, here);
        open.add(k);
      }
    }
    const leg: Pt[] = [];
    for (let k: string | undefined = to; k && (k === from || back.has(k)); k = k === from ? undefined : back.get(k)) leg.unshift(at.get(k)!);
    out.push(...leg.slice(out.length ? 1 : 0));
  }
  return out;
}

const bend = (yaw: number, p: Pt[]): number => {
  const d = Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]) - yaw;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
};

/** Tracks, overhead line and platforms. The tracks are mapped; masts stand at a usual distance, not at their real places. */
export function buildRailway(map: GajaryMapData, name: string, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[]): THREE.Object3D[] {
  const rails = map.rails ?? [], { bounds: b } = map.meta, pos: number[] = [], uv: number[] = [], kit = new Kit(), wires: number[] = [], out: THREE.Object3D[] = [];
  const steel = new THREE.Color(0x8d8f92);
  rails.forEach((r, n) => {
    const y = 0.1 + (n % 7) * 0.002, [l, k] = [beside(r.pts, 1.6), beside(r.pts, -1.6)];
    let far = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const d = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]), v = [far / 2.4, (far + d) / 2.4];
      for (const [p, u, w] of [[l[i - 1], 0, 0], [l[i], 0, 1], [k[i], 1, 1], [l[i - 1], 0, 0], [k[i], 1, 1], [k[i - 1], 1, 0]] as [Pt, number, number][]) {
        pos.push(p[0], y, p[1]);
        uv.push(u, v[w]);
      }
      far += d;
    }
    for (const o of [GAUGE / 2, -GAUGE / 2]) {
      const [p, q] = [beside(r.pts, o + 0.035), beside(r.pts, o - 0.035)];
      for (let i = 1; i < p.length; i++) {
        const at = (s: Pt, h: number) => [s[0], h, s[1]];
        kit.quad(at(p[i - 1], 0.2), at(p[i], 0.2), at(q[i], 0.2), at(q[i - 1], 0.2), steel);
        kit.quad(at(p[i - 1], y), at(p[i], y), at(p[i], 0.2), at(p[i - 1], 0.2), 0x6a4a36);
        kit.quad(at(q[i - 1], y), at(q[i], y), at(q[i], 0.2), at(q[i - 1], 0.2), 0x6a4a36);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: bed(), side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  out.push(mesh);

  // Line 110 is electrified: a mast on the outer side of either track every 60 m
  const lines = mainLines(rails), taken = (x: number, z: number) => map.roads.some((r) => r.drivable && r.pts.some((p, i) => i > 0 && Math.abs(p[0] - x) < 200 && closestOnSegment(x, z, r.pts[i - 1], p).d < r.width / 2 + 0.6));
  lines.forEach((line, n) => {
    let left = 20, prev: Pt | null = null;
    const side = n === 0 ? -1 : 1;
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]], d = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uz = (q[1] - p[1]) / d;
      for (; left < d; left += 60) {
        const x = p[0] + ux * left, z = p[1] + uz * left, mast: Pt = [x + uz * side * 3.1, z - ux * side * 3.1];
        if (z < b.minZ || z > b.maxZ) continue;
        if (!taken(...mast)) {
          const g = kit.at(mast[0], mast[1], Math.atan2(-uz * side, ux * side));
          g.cyl(0.16, 0.11, 7.4, 0, 0, 0, 0x8e9390, 6).bar([0, 6.6, 0], [0, 6.6, 3.3], 0.04, 0x8e9390, 4).bar([0, 7.3, 0], [0, 6.6, 3.1], 0.025, 0x8e9390, 4);
        }
        if (prev) wires.push(prev[0], 5.7, prev[1], x, 5.7, z, prev[0], 6.6, prev[1], x, 6.6, z);
        prev = [x, z];
      }
      left -= d;
    }
  });
  const wire = new THREE.BufferGeometry();
  wire.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  out.push(new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x2b2d30, transparent: true, opacity: 0.7 })));

  const signs = new THREE.Group();
  signs.userData.level = 1;
  const plate = textPanel(2.6, 0.55, '#0b3f86', '#ffffff', (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `bold ${h * 0.6}px Arial, sans-serif`;
    c.fillText(name.toUpperCase(), w / 2, h * 0.53, w * 0.9);
  });
  for (const ring of trimmed(map)) {
    const [p, q, r] = ring, long = Math.hypot(q[0] - p[0], q[1] - p[1]), wide = Math.hypot(r[0] - q[0], r[1] - q[1]), x = (p[0] + r[0]) / 2, z = (p[1] + r[1]) / 2, yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const g = kit.at(x, z, yaw);
    platforms.push({ x, z, yaw, hw: wide / 2, hd: long / 2, y0: PLATFORM, y1: PLATFORM });
    g.box(wide, PLATFORM, long, 0, 0, 0, 0xb9b4aa);
    for (const s of [-1, 1]) g.box(0.3, 0.012, long, s * (wide / 2 - 0.5), PLATFORM, 0, 0xf4f3ee).box(0.4, 0.015, long, s * (wide / 2 - 0.12), PLATFORM, 0, 0xd8d4ca);
    ring.forEach((a, i) => { const c = ring[(i + 1) % 4]; addWall(a[0], a[1], c[0], c[1], 0.1, PLATFORM); });
    for (let o = -long / 2 + 12; o < long / 2; o += 28) {
      g.cyl(0.08, 0.06, 5.6, 0, PLATFORM, o, 0x5f666b, 6).box(1.5, 0.08, 0.26, 0, PLATFORM + 5.5, o, 0x5f666b);
      const [lx, ly, lz] = g.p(0, PLATFORM + 5.3, o);
      lamps.push({ x: lx, y: ly, z: lz });
      if (wide > 2.8) g.box(0.5, 0.06, 1.8, 0, PLATFORM + 0.42, o + 6, 0x7a5636).box(0.4, 0.42, 0.1, 0, PLATFORM, o + 5.4, 0x3a3d40).box(0.4, 0.42, 0.1, 0, PLATFORM, o + 6.6, 0x3a3d40);
    }
    // A platform that bends comes in short pieces: one board on each is enough
    for (const o of long > 40 ? [-long / 4, long / 4] : [0]) for (const s of [0, Math.PI]) {
      const board = plate.clone(), [bx, by, bz] = g.p(s ? -0.06 : 0.06, PLATFORM + 2.5, o);
      board.position.set(bx, by, bz);
      board.rotation.y = yaw + Math.PI / 2 + s;
      signs.add(board);
      if (!s) for (const e of [-1.1, 1.1]) g.cyl(0.05, 0.05, 2.6, 0, PLATFORM, o + e, 0x5f666b, 5);
    }
  }
  out.push(kit.build(1, true), signs);
  return out;
}

/** Four corners with the long side first. */
type Ring = Pt[];
const mid = (p: Pt, q: Pt): Pt => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

/** What the rails leave of a platform `half` metres wide to each side of the line from `m` to `n`, over this share of its length. */
function between(lines: Pt[][], m: Pt, n: Pt, half: number, from = 0, to = 1): { left: number; right: number; at: (p: Pt, o: number) => Pt } {
  const l = Math.hypot(n[0] - m[0], n[1] - m[1]), nx = (n[1] - m[1]) / l, nz = -(n[0] - m[0]) / l;
  let left = half, right = half;
  for (let t = from; t <= to; t += 0.05) {
    const x = m[0] + (n[0] - m[0]) * t, z = m[1] + (n[1] - m[1]) * t;
    for (const line of lines) for (let i = 1; i < line.length; i++) {
      const q = closestOnSegment(x, z, line[i - 1], line[i]);
      if (q.d > 9) continue;
      const o = (q.x - x) * nx + (q.z - z) * nz;
      if (o > 0) left = Math.min(left, o - 1.6);
      else right = Math.min(right, -o - 1.6);
    }
  }
  return { left, right, at: (p, o) => [p[0] + nx * o, p[1] + nz * o] };
}

/**
 * The platforms of the map as four corners with the long side first, cut back to where no train passes. Those between
 * two tracks are left with little more than a metre, as the low platforms of old stations are.
 */
export function trimmed(map: Pick<GajaryMapData, 'rails' | 'railPlatforms'>): Ring[] {
  const found: Ring[] = [], askew: [Pt, Pt, number][] = [], lines = (map.rails ?? []).map((r) => r.pts);
  const add = (m: Pt, n: Pt, half: number): boolean => {
    const { left, right, at } = between(lines, m, n, half);
    if (left + right < 1.2) return false;
    const ring = [at(m, left), at(n, left), at(n, -right), at(m, -right)], centre = mid(ring[0], ring[2]);
    if (!found.some((f) => Math.hypot(mid(f[0], f[2])[0] - centre[0], mid(f[0], f[2])[1] - centre[1]) < 2)) found.push(ring);
    return true;
  };
  for (const raw of map.railPlatforms ?? []) {
    const first = Math.hypot(raw[1][0] - raw[0][0], raw[1][1] - raw[0][1]) > Math.hypot(raw[2][0] - raw[1][0], raw[2][1] - raw[1][1]), [a, b, c, d] = first ? raw : [...raw.slice(1), raw[0]];
    const [m, n] = [mid(a, d), mid(b, c)], half = Math.hypot(a[0] - d[0], a[1] - d[1]) / 2;
    // Tracks bend along a very long one: cut back piece by piece, or the narrowest spot would take a metre from all of it
    const long = Math.hypot(n[0] - m[0], n[1] - m[1]), parts = long > 240 ? Math.ceil(long / 70) : 1, at = (k: number): Pt => [m[0] + ((n[0] - m[0]) * k) / parts, m[1] + ((n[1] - m[1]) * k) / parts];
    for (let k = 0; k < parts; k++) if (!add(at(k), at(k + 1), half)) askew.push([at(k), at(k + 1), half]);
  }
  // Mapped a little askew between its tracks: laid parallel to them, in the middle of what is free at either end
  for (const [m, n, half] of askew) {
    const [p, q] = [between(lines, m, n, half * 2, 0, 0.1), between(lines, m, n, half * 2, 0.9, 1)];
    add(p.at(m, (p.left - p.right) / 2), q.at(n, (q.left - q.right) / 2), half);
  }
  return found;
}
