import * as THREE from 'three';
import type { GajaryMapData, TramData } from '../types';
import { closestOnSegment } from './Footprint';
import type { Decks } from './Decks';
import { Kit } from './Kit';
import { beside } from './Railway';

type Pt = [number, number];
/** One metre between the rails in Bratislava. */
const GAUGE = 1;
/** Top of the rails: just over the highest street (GajaryWorld.buildRoads), so that a car drives over them without a bump. */
const TOP = 0.172, BED = 0.109;
export const WIRE = 5.6;

/** Tracks flush with the street, their bed where they run on ground of their own, wire and masts. Masts stand at a usual distance, not at their real places. */
export function buildTramway(map: GajaryMapData, trams: TramData, decks: Decks): THREE.Object3D[] {
  const kit = new Kit(), wires: number[] = [], out: THREE.Object3D[] = [], grass = trams.bed === 'grass', all = trams.tracks, under = tunnelled(trams);
  const nearTrack = (x: number, z: number, own: Pt[]) => all.some((t) => t !== own && t.some((p, i) => i > 0 && Math.abs(p[0] - x) < 260 && Math.abs(p[1] - z) < 260 && closestOnSegment(x, z, t[i - 1], p).d < 1.9));
  const roads = map.roads.filter((r) => r.drivable);
  const taken = (x: number, z: number) => roads.some((r) => r.pts.some((p, i) => i > 0 && Math.abs(p[0] - x) < 220 && Math.abs(p[1] - z) < 220 && closestOnSegment(x, z, r.pts[i - 1], p).d < r.width / 2 + 0.4));
  for (const course of all) {
    // Cut short enough to follow street and bridge
    const pts = decks.any ? course.flatMap((p, i): Pt[] => { const q = course[i - 1], n = q ? Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 8) : 1; return q ? Array.from({ length: n }, (_, k): Pt => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n]) : [p]; }) : course;
    const rise = decks.along(pts), far = pts.map(() => 0);
    for (let i = 1; i < pts.length; i++) far[i] = far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const high = far.map(rise);
    const [bl, br] = [beside(pts, 1.25), beside(pts, -1.25)], rails = [GAUGE / 2, -GAUGE / 2].map((o) => [beside(pts, o + 0.04), beside(pts, o - 0.04)]), at = (p: Pt[], i: number, y: number) => [p[i][0], y + high[i], p[i][1]];
    let left = 18;
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < 0.01) continue;
      if (under((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
      kit.quad(at(bl, i - 1, BED), at(bl, i, BED), at(br, i, BED), at(br, i - 1, BED), grass ? 0x5f7d3a : 0x8f8b84);
      for (const [a, b] of rails) kit.quad(at(a, i - 1, TOP), at(a, i, TOP), at(b, i, TOP), at(b, i - 1, TOP), 0xb4b8bb);
      wires.push(p[0], WIRE + high[i - 1], p[1], q[0], WIRE + high[i], q[1]);
      const ux = (q[0] - p[0]) / d, uz = (q[1] - p[1]) / d;
      for (; left < d; left += 42) {
        // On the right, where the platform is, and not in the yard of a depot or between two tracks
        const x = p[0] + ux * left, z = p[1] + uz * left, mx = x - uz * 2.3, mz = z + ux * 2.3;
        if (nearTrack(mx, mz, course) || taken(mx, mz)) continue;
        const g = kit.at(mx, mz, Math.atan2(uz, -ux), high[i]);
        g.cyl(0.11, 0.08, 6.9, 0, 0, 0, 0x4f565b, 6).bar([0, 6.1, 0], [0, 6.1, 2.4], 0.035, 0x4f565b, 4).bar([0, 6.8, 0], [0, 6.1, 2.2], 0.02, 0x4f565b, 4);
      }
      left -= d;
    }
  }
  const wire = new THREE.BufferGeometry();
  wire.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  if (trams.tunnel) for (const [i, [x, z]] of trams.tunnel.entries()) {
    // A concrete frame with a dark mouth; of the real portals only the places are known
    const o = trams.tunnel[1 - i], g = kit.at(x, z, Math.atan2(x - o[0], z - o[1]));
    g.box(10.5, 6.6, 0.3, 0, 0, -0.6, 0x15181a).box(1, 6.8, 1.6, -5.2, 0, 0, 0xa9a59b).box(1, 6.8, 1.6, 5.2, 0, 0, 0xa9a59b).box(11.4, 1.3, 1.8, 0, 6.2, 0, 0xb5b1a6);
  }
  out.push(kit.build(1), new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x2b2d30, transparent: true, opacity: 0.6 })));
  return out;
}

/** Whether a point of a track lies in the tunnel: between its portals, as it is straight. */
export function tunnelled(trams: Pick<TramData, 'tunnel'>): (x: number, z: number) => boolean {
  if (!trams.tunnel) return () => false;
  const [[ax, az], [bx, bz]] = trams.tunnel, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
  return (x, z) => {
    const on = (x - ax) * ux + (z - az) * uz;
    return on > 0 && on < l && Math.abs((x - ax) * uz - (z - az) * ux) < 20;
  };
}

/**
 * The tube as its passengers see it, lying where it really is under the hill: `y` is its floor over the plain that everything is reckoned on. Its tracks do not run quite straight from portal to portal:
 * `off` is how far they lie beside that line, so many metres along.
 */
export function buildTunnel([a, b]: [Pt, Pt], y: (x: number, z: number) => number, off: (along: number) => number): THREE.Object3D {
  const pos: number[] = [], col: number[] = [], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, n = Math.ceil(l / 4);
  const ring: [number, number][] = [[-4.6, 0], [-4.8, 2.2], [-4.2, 4.4], [-2.4, 5.9], [0, 6.4], [2.4, 5.9], [4.2, 4.4], [4.8, 2.2], [4.6, 0]], c = new THREE.Color();
  const at = (k: number, [o, h]: [number, number]) => {
    const w = o + off((l * k) / n), x = a[0] + ux * l * (k / n) + uz * w, z = a[1] + uz * l * (k / n) - ux * w;
    return [x, h + y(x, z), z];
  };
  const quad = (p: number[], q: number[], r: number[], s: number[], hex: number, light: number) => {
    c.setHex(hex).multiplyScalar(light);
    for (const v of [p, q, r, p, r, s]) {
      pos.push(...v);
      col.push(c.r, c.g, c.b);
    }
  };
  for (let k = 0; k < n; k++) {
    // A lamp every 16 m on either side, and the light it throws on the wall
    const light = [1, 0.72, 0.55, 0.72][k % 4];
    for (let i = 1; i < ring.length; i++) quad(at(k, ring[i - 1]), at(k + 1, ring[i - 1]), at(k + 1, ring[i]), at(k, ring[i]), i === 1 || i === 8 ? 0x5d5a54 : 0x77736b, light);
    quad(at(k, [-4.6, 0]), at(k + 1, [-4.6, 0]), at(k + 1, [4.6, 0]), at(k, [4.6, 0]), 0x3b3a38, light);
    for (const o of [-2.45, 2.45]) for (const r of [-0.5, 0.5]) quad(at(k, [o + r - 0.04, 0.04]), at(k + 1, [o + r - 0.04, 0.04]), at(k + 1, [o + r + 0.04, 0.04]), at(k, [o + r + 0.04, 0.04]), 0x9a9fa3, light);
    if (k % 4 === 0) for (const s of [-1, 1]) quad(at(k, [s * 4.15, 4.2]), at(k + 0.5, [s * 4.15, 4.2]), at(k + 0.5, [s * 4.0, 4.5]), at(k, [s * 4.0, 4.5]), 0xfff1c9, 1);
  }
  // Daylight at either end
  for (const k of [0, n]) quad(at(k, [-4.8, 0]), at(k, [4.8, 0]), at(k, [4.8, 6.4]), at(k, [-4.8, 6.4]), 0xdfe9ef, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  mesh.frustumCulled = false;
  return mesh;
}
