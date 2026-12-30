import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type CarBody = 'wagon' | 'hatch' | 'coupe' | 'suv' | 'van' | 'transporter';
export type BikeKind = 'jawa' | 'babetta' | 'bicycle' | 'scooter';

/** Merged geometry per material. Built once per model and shared by every vehicle of that kind. */
export interface ModelParts {
  paint: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
  trim: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
}

export interface WheelSpec {
  x: number;
  z: number;
  r: number;
  front: boolean;
}

type P3 = [number, number, number];

const BLACK = new THREE.Color(0x15161a);
const PLASTIC = new THREE.Color(0x24262a);
const CHROME = new THREE.Color(0xb9bdc3);
const STEEL = new THREE.Color(0x7d8288);

function paintAll(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  src.deleteAttribute('uv');
  const n = src.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  src.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return src;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c = PLASTIC, rot: P3 = [0, 0, 0]) =>
  paintAll(new THREE.BoxGeometry(w, h, d).rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(x, y, z), c);

/** Round bar between two points. */
function tube(a: P3, b: P3, r: number, c: THREE.Color, seg = 8, r2 = r): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const dir = new THREE.Vector3(...b).sub(va);
  const g = new THREE.CylinderGeometry(r2, r, dir.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  return paintAll(g.translate(va.x + dir.x / 2, va.y + dir.y / 2, va.z + dir.z / 2), c);
}

const ball = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: THREE.Color, rx0 = 0) =>
  paintAll(new THREE.SphereGeometry(1, 14, 10).scale(rx, ry, rz).rotateX(rx0).translate(x, y, z), c);

const merge = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list, false);

interface Station {
  z: number;
  /** Half width at the widest line and at the sill. */
  w: number;
  y0: number;
  y1: number;
}

/** Car shell from front to rear, each station a rounded cross-section. */
function shell(st: Station[], arches: { z: number; r: number }[]): THREE.BufferGeometry {
  // Refine along z so the wheel arches cut a clean curve.
  const fine: Station[] = [];
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1];
    const n = Math.max(1, Math.ceil(Math.abs(a.z - b.z) / 0.07));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      fine.push({ z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t, y0: a.y0 + (b.y0 - a.y0) * t, y1: a.y1 + (b.y1 - a.y1) * t });
    }
  }
  fine.push(st[st.length - 1]);
  const ring = (s: Station): P3[] => {
    const h = s.y1 - s.y0;
    let sill = s.y0;
    for (const a of arches) {
      const d = Math.abs(s.z - a.z);
      if (d < a.r) sill = Math.max(sill, 0.33 + Math.sqrt(a.r * a.r - d * d));
    }
    const y = (k: number) => Math.max(sill, s.y0 + h * k);
    const half: [number, number][] = [
      [0.86, sill], [0.955, y(0.06)], [0.985, y(0.28)], [1, y(0.52)], [0.985, y(0.72)], [0.955, y(0.86)], [0.9, y(0.95)], [0.8, s.y1], [0.4, s.y1 + 0.012],
    ];
    const pts: P3[] = half.map(([kx, yy]) => [s.w * kx, yy, s.z]);
    pts.push([0, s.y1 + 0.016, s.z]);
    for (let i = half.length - 1; i >= 0; i--) pts.push([-s.w * half[i][0], half[i][1], s.z]);
    return pts;
  };
  const rings = fine.map(ring);
  const m = rings[0].length;
  const pos: number[] = [];
  rings.forEach((r) => r.forEach((p) => pos.push(...p)));
  const idx: number[] = [];
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < m - 1; i++) {
      const a = k * m + i;
      idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
    }
  }
  for (const [k, flip] of [[0, true], [rings.length - 1, false]] as const) {
    const c = pos.length / 3;
    pos.push(0, (fine[k].y0 + fine[k].y1) / 2, fine[k].z);
    for (let i = 0; i < m; i++) {
      const a = k * m + i, b = k * m + ((i + 1) % m);
      if (flip) idx.push(c, a, b);
      else idx.push(c, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return paintAll(g, new THREE.Color(1, 1, 1));
}

function face(pts: P3[], c: THREE.Color): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paintAll(g, c);
}

interface CarShape {
  len: number;
  wid: number;
  ground: number;
  hood: number;
  belt: number;
  roof: number;
  /** z of: windscreen base, roof front, roof rear, rear screen base. */
  cab: [number, number, number, number];
  /** Width of the roof as a share of the width; 0.7 on ordinary cars. */
  top?: number;
  /** Height of the deck at the tail. */
  tail: number;
  wheelR: number;
  axle: [number, number];
}

const SHAPES: Record<CarBody, CarShape> = {
  wagon: { len: 4.6, wid: 1.8, ground: 0.2, hood: 0.86, belt: 0.95, roof: 1.47, cab: [0.98, 0.22, -1.82, -2.2], tail: 0.98, wheelR: 0.33, axle: [1.38, -1.3] },
  hatch: { len: 3.95, wid: 1.68, ground: 0.2, hood: 0.87, belt: 0.95, roof: 1.43, cab: [0.82, 0.16, -1.32, -1.84], tail: 0.98, wheelR: 0.3, axle: [1.22, -1.22] },
  coupe: { len: 4.4, wid: 1.84, ground: 0.16, hood: 0.76, belt: 0.86, roof: 1.27, cab: [0.72, -0.12, -0.9, -1.75], tail: 0.93, wheelR: 0.34, axle: [1.36, -1.3] },
  suv: { len: 4.55, wid: 1.86, ground: 0.27, hood: 1.02, belt: 1.1, roof: 1.68, cab: [0.95, 0.28, -1.72, -2.12], tail: 1.12, wheelR: 0.37, axle: [1.38, -1.32] },
  van: { len: 4.45, wid: 1.85, ground: 0.22, hood: 1.02, belt: 1.12, roof: 1.84, cab: [1.3, 0.55, -2.02, -2.16], tail: 1.12, wheelR: 0.33, axle: [1.45, -1.35] },
  transporter: { len: 5.9, wid: 2, ground: 0.24, hood: 1.24, belt: 1.36, roof: 2.62, cab: [2.32, 1.5, -2.72, -2.76], tail: 1.38, wheelR: 0.35, axle: [1.95, -1.75], top: 0.86 },
};

const cache = new Map<string, ModelParts & { wheels: WheelSpec[] }>();

export function carModel(kind: CarBody): ModelParts & { wheels: WheelSpec[]; shape: CarShape } {
  const s = SHAPES[kind];
  const hit = cache.get(kind);
  if (hit) return { ...hit, shape: s };
  const f = s.len / 2, w = s.wid / 2, g = s.ground;
  const [c0, c1, c2, c3] = s.cab;
  const arch = s.wheelR + 0.07;

  const paint: THREE.BufferGeometry[] = [shell([
    { z: f, w: w * 0.7, y0: g + 0.14, y1: s.hood - 0.24 },
    { z: f - 0.05, w: w * 0.84, y0: g + 0.05, y1: s.hood - 0.15 },
    { z: f - 0.18, w: w * 0.93, y0: g, y1: s.hood - 0.08 },
    { z: f - 0.42, w: w * 0.985, y0: g, y1: s.hood - 0.035 },
    { z: c0 + 0.12, w, y0: g, y1: s.belt - 0.03 },
    { z: c0 - 0.1, w, y0: g, y1: s.belt },
    { z: c3 + 0.12, w, y0: g, y1: s.belt + 0.02 },
    { z: Math.max(c3 - 0.02, -f + 0.17), w: w * 0.98, y0: g, y1: s.tail },
    { z: -f + 0.15, w: w * 0.95, y0: g + 0.02, y1: s.tail - 0.02 },
    { z: -f + 0.04, w: w * 0.88, y0: g + 0.07, y1: s.tail - 0.09 },
    { z: -f, w: w * 0.76, y0: g + 0.14, y1: s.tail - 0.22 },
  ], [{ z: s.axle[0], r: arch }, { z: s.axle[1], r: arch }])];

  // Greenhouse: glass prism between belt and roof, painted pillars and roof on top
  const closed = kind === 'van' || kind === 'transporter', wb = w * (s.top ? 0.96 : 0.9), wr = w * (s.top ?? 0.7);
  const yb = s.belt - 0.02, yr = s.roof - 0.05;
  const rowB = (z: number, side: number): P3 => [side * wb, yb, z];
  const rowR = (z: number, side: number): P3 => [side * wr, yr, z];
  const glassC = new THREE.Color(1, 1, 1);
  const glass: THREE.BufferGeometry[] = [
    face([rowB(c0, 1), rowR(c1, 1), rowR(c1, -1), rowB(c0, -1)], glassC),
    face([rowB(c3, -1), rowR(c2, -1), rowR(c2, 1), rowB(c3, 1)], glassC),
    face([rowB(c3, 1), rowR(c2, 1), rowR(c1, 1), rowB(c0, 1)], glassC),
    face([rowB(c0, -1), rowR(c1, -1), rowR(c2, -1), rowB(c3, -1)], glassC),
  ];
  const paintC = new THREE.Color(1, 1, 1);
  const trim: THREE.BufferGeometry[] = [];
  // Roof: crowned loft
  const roofPts: number[] = [];
  const roofIdx: number[] = [];
  const nz = 10, nx = 8;
  for (let i = 0; i <= nz; i++) {
    const t = i / nz;
    const z = c1 + 0.05 + (c2 - c1 - 0.1) * t;
    const crown = Math.sin(Math.PI * (0.12 + t * 0.76)) * 0.055;
    for (let k = 0; k <= nx; k++) {
      const u = (k / nx) * 2 - 1;
      roofPts.push(u * (wr + 0.025), yr - 0.015 + crown * (1 - u * u * 0.55) + 0.05 * (1 - Math.pow(Math.abs(u), 5)), z);
    }
  }
  for (let i = 0; i < nz; i++) for (let k = 0; k < nx; k++) {
    const a = i * (nx + 1) + k;
    roofIdx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
  }
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(roofPts, 3));
  roof.setIndex(roofIdx);
  roof.computeVertexNormals();
  paint.push(paintAll(roof, paintC));
  for (const side of [1, -1]) {
    paint.push(tube(rowB(c0 + 0.02, side), rowR(c1, side), 0.034, paintC, 6), tube(rowB(c3, side), rowR(c2, side), 0.05, paintC, 6));
    paint.push(tube(rowR(c1, side), rowR(c2, side), 0.034, paintC, 6));
    // B pillar (and C pillar on long cabins), black
    const split = kind === 'transporter' ? [0.24] : kind === 'coupe' ? [0.62] : kind === 'hatch' ? [0.42, 0.8] : [0.36, 0.68];
    for (const t of split) {
      const zB = c0 + (c3 - c0) * (0.12 + t * 0.78);
      const zR = c1 + (c2 - c1) * t;
      if (closed && (t > 0.5 || kind === 'transporter')) {
        // Panel van: closed rear quarter
        const o = 0.012 * side;
        paint.push(face(([rowB(zB, side), rowR(zR, side), rowR(c2, side), rowB(c3, side)] as P3[]).map(([x, y, z]) => [x + o, y, z] as P3), paintC));
      } else trim.push(tube(rowB(zB, side), rowR(zR, side), 0.028, BLACK, 5));
    }
    trim.push(tube([side * (wb + 0.012), yb + 0.012, c0], [side * (wb + 0.012), yb + 0.012, c3], 0.012, BLACK, 5));
    // Mirrors, door shut lines, handles, sills
    const my = s.belt + 0.09;
    paint.push(ball(0.095, 0.07, 0.05, side * (w + 0.09), my, c0 - 0.3, paintC));
    trim.push(box(0.12, 0.03, 0.04, side * (w - 0.01), my - 0.05, c0 - 0.3, BLACK));
    const doors = kind === 'coupe' ? [c0 - 0.3, c0 - 1.45] : [c0 - 0.28, c0 - 1.2, c0 - 2.05];
    for (const dz of doors) if (dz > c3 && Math.abs(dz - s.axle[1]) > 0.1) trim.push(box(0.006, s.belt - g - 0.2, 0.012, side * (w * 0.992), (s.belt + g) / 2 + 0.05, dz, BLACK));
    for (const dz of doors.slice(1)) trim.push(box(0.025, 0.025, 0.15, side * (w * 0.985), s.belt - 0.13, dz + 0.17, kind === 'coupe' ? BLACK : PLASTIC));
    trim.push(box(0.04, 0.07, s.axle[0] - s.axle[1] - arch * 2, side * w * 0.95, g + 0.035, (s.axle[0] + s.axle[1]) / 2, PLASTIC));
    // Wheel wells
    for (const az of s.axle) {
      trim.push(paintAll(new THREE.CylinderGeometry(arch - 0.005, arch - 0.005, 0.32, 18).rotateZ(Math.PI / 2).translate(side * (w - 0.24), 0.33, az), BLACK));
      if (kind === 'suv') trim.push(paintAll(new THREE.TorusGeometry(arch, 0.03, 5, 14, Math.PI).rotateY(Math.PI / 2).translate(side * (w - 0.01), 0.33, az), PLASTIC));
    }
  }
  if (kind === 'transporter') paint.push(face(([rowB(c3, -1), rowR(c2, -1), rowR(c2, 1), rowB(c3, 1)] as P3[]).map(([x, y, z]) => [x, y, z - 0.012] as P3), paintC));
  // Nose and tail furniture
  trim.push(
    box(s.wid * 0.5, 0.11, 0.05, 0, s.hood - 0.26, f - 0.03, BLACK),
    box(s.wid * 0.52, 0.016, 0.06, 0, s.hood - 0.2, f - 0.03, CHROME),
    box(s.wid * 0.62, 0.12, 0.05, 0, g + 0.15, f - 0.02, BLACK),
    box(s.wid * 0.66, 0.1, 0.05, 0, g + 0.12, -f + 0.02, PLASTIC),
    box(0.5, 0.012, 0.2, 0.32, s.belt + 0.03, c0 - 0.02, BLACK, [0.4, 0.1, 0]),
    box(0.5, 0.012, 0.2, -0.32, s.belt + 0.03, c0 - 0.02, BLACK, [0.4, 0.1, 0]),
    tube([0.45, g + 0.02, -f + 0.2], [0.45, g + 0.02, -f - 0.03], 0.03, STEEL),
    // Dark cabin core so the glass does not show an empty shell; seats and wheel read as silhouettes
    box(wb * 1.7, 0.1, c0 - c3 - 0.35, 0, s.belt - 0.12, (c0 + c3) / 2, BLACK),
    ...[1, -1].flatMap((sd) => [box(0.42, 0.5, 0.12, sd * 0.36, s.belt + 0.1, c0 - 1.15, PLASTIC, [-0.18, 0, 0]), ball(0.12, 0.09, 0.05, sd * 0.36, s.belt + 0.4, c0 - 1.2, PLASTIC)]),
  );
  if (kind === 'wagon' || kind === 'suv') for (const side of [1, -1]) trim.push(tube([side * wr, s.roof + 0.03, c1 - 0.15], [side * wr, s.roof + 0.03, c2 + 0.15], 0.016, STEEL, 6));
  if (kind === 'coupe') trim.push(box(1.5, 0.035, 0.26, 0, s.tail + 0.2, -f + 0.2, BLACK), box(0.05, 0.2, 0.1, 0.5, s.tail + 0.1, -f + 0.22, BLACK), box(0.05, 0.2, 0.1, -0.5, s.tail + 0.1, -f + 0.22, BLACK));
  if (kind === 'hatch' || kind === 'wagon') paint.push(box(wr * 1.7, 0.025, 0.16, 0, s.roof - 0.02, c2 - 0.02, paintC, [0.12, 0, 0]));

  const head: THREE.BufferGeometry[] = [];
  const tail: THREE.BufferGeometry[] = [];
  const white = new THREE.Color(1, 1, 1);
  for (const side of [1, -1]) {
    head.push(ball(0.19, 0.075, 0.1, side * w * 0.67, s.hood - 0.2, f - 0.09, white));
    trim.push(ball(0.205, 0.088, 0.1, side * w * 0.67, s.hood - 0.2, f - 0.103, BLACK));
    const th = closed || kind === 'suv' || kind === 'wagon' ? 0.14 : 0.1;
    tail.push(ball(0.13, th, 0.07, side * w * 0.8, s.tail - 0.14, -f + 0.07, white));
  }

  const wheels: WheelSpec[] = s.axle.flatMap((z, i) => [1, -1].map((side) => ({ x: side * (w - 0.1), z, r: s.wheelR, front: i === 0 })));
  const model = { paint: merge(paint), glass: merge(glass), trim: merge(trim), head: merge(head), tail: merge(tail), wheels };
  cache.set(kind, model);
  return { ...model, shape: s };
}

/** Tyre with a spoked alloy or steel rim, axis along X. */
export const carWheel = (() => {
  const made = new Map<number, THREE.BufferGeometry>();
  return (r: number): THREE.BufferGeometry => {
    const hit = made.get(r);
    if (hit) return hit;
    const profile = [[0.66, -0.095], [0.9, -0.1], [0.985, -0.08], [1, -0.045], [1, 0.045], [0.985, 0.08], [0.9, 0.1], [0.66, 0.095]].map(([k, y]) => new THREE.Vector2(r * k, y));
    const parts = [
      paintAll(new THREE.LatheGeometry(profile, 26).rotateZ(Math.PI / 2), BLACK),
      paintAll(new THREE.CylinderGeometry(r * 0.67, r * 0.67, 0.1, 22).rotateZ(Math.PI / 2), PLASTIC),
      paintAll(new THREE.TorusGeometry(r * 0.655, 0.013, 6, 24).rotateY(Math.PI / 2).translate(0.09, 0, 0), CHROME),
      paintAll(new THREE.TorusGeometry(r * 0.655, 0.013, 6, 24).rotateY(Math.PI / 2).translate(-0.09, 0, 0), CHROME),
    ];
    for (const side of [1, -1]) {
      parts.push(paintAll(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.03, 12).rotateZ(Math.PI / 2).translate(side * 0.075, 0, 0), CHROME));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        parts.push(paintAll(new THREE.BoxGeometry(0.025, r * 0.52, r * 0.2).translate(0, r * 0.4, 0).rotateX(a).translate(side * 0.068, 0, 0), CHROME));
      }
    }
    const g = merge(parts);
    made.set(r, g);
    return g;
  };
})();

function bikeWheel(r: number, tyre: number, spokes: number): THREE.BufferGeometry {
  const parts = [
    paintAll(new THREE.TorusGeometry(r - tyre, tyre, 8, 28).rotateY(Math.PI / 2), BLACK),
    paintAll(new THREE.TorusGeometry(r - tyre * 2, tyre * 0.36, 6, 28).rotateY(Math.PI / 2), CHROME),
    paintAll(new THREE.CylinderGeometry(tyre * 0.9, tyre * 0.9, tyre * 3, 10).rotateZ(Math.PI / 2), STEEL),
  ];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const x = (i % 2 ? 1 : -1) * tyre;
    parts.push(tube([x, 0, 0], [0, Math.cos(a) * (r - tyre * 2), Math.sin(a) * (r - tyre * 2)], 0.0022, CHROME, 3));
  }
  return merge(parts);
}

export interface BikeModel {
  /** Fixed frame parts. */
  paint: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  tail: THREE.BufferGeometry | null;
  /** Parts that turn with the bars, relative to `steerAt`. */
  forkPaint: THREE.BufferGeometry | null;
  forkTrim: THREE.BufferGeometry;
  head: THREE.BufferGeometry | null;
  steerAt: P3;
  wheel: THREE.BufferGeometry;
  wheelR: number;
  axleF: number;
  axleR: number;
  /** Height of the saddle; of the deck to stand on for a scooter. */
  saddle: number;
  seatZ: number;
  /** Where the left hand holds on: to the side, height, and distance ahead of the seat. */
  grip: { x: number; y: number; ahead: number };
  crank: THREE.BufferGeometry | null;
  crankAt: P3;
  /** Sole of the left foot, height above ground and distance ahead of the seat; for a bicycle the axle of the crank. */
  pegs: { x: number; y: number; z: number };
}

const bikes = new Map<BikeKind, BikeModel>();

export function bikeModel(kind: BikeKind): BikeModel {
  const hit = bikes.get(kind);
  if (hit) return hit;
  const W = new THREE.Color(1, 1, 1);
  const leather = new THREE.Color(0x1d1a18);
  const rubber = new THREE.Color(0x111214);
  let m: BikeModel;

  if (kind === 'bicycle') {
    const r = 0.345, zf = 0.54, zr = -0.51, bb: P3 = [0, 0.29, -0.08], head: P3 = [0, 0.86, 0.36], headLow: P3 = [0, 0.7, 0.41];
    const seat: P3 = [0, 0.82, -0.26];
    const fz = zf - head[2];
    const wheelTop = r + 0.03;
    const guard = (z: number, y: number, from: number, len: number) =>
      paintAll(new THREE.TorusGeometry(wheelTop, 0.018, 4, 14, len).rotateZ(from).rotateY(-Math.PI / 2).translate(0, y, z), STEEL);
    m = {
      paint: merge([
        tube(seat, [0, 0.83, 0.37], 0.016, W), tube(bb, headLow, 0.018, W), tube(bb, seat, 0.016, W), tube(headLow, head, 0.021, W),
        ...[1, -1].flatMap((s) => [tube([s * 0.05, r, zr], [s * 0.02, 0.29, -0.08], 0.009, W, 6), tube([s * 0.05, r, zr], [s * 0.015, 0.78, -0.255], 0.008, W, 6)]),
      ]),
      trim: merge([
        tube(seat, [0, 0.95, -0.29], 0.013, CHROME),
        ball(0.075, 0.03, 0.09, 0, 0.98, -0.34, leather), ball(0.035, 0.025, 0.12, 0, 0.98, -0.24, leather),
        guard(zr, r, 0.5, 2.3),
        box(0.13, 0.012, 0.32, 0, 0.75, -0.53, STEEL), tube([0.05, r, zr], [0.05, 0.75, -0.62], 0.005, STEEL, 4), tube([-0.05, r, zr], [-0.05, 0.75, -0.62], 0.005, STEEL, 4),
        tube([0.035, 0.385, -0.08], [0.035, 0.38, zr], 0.005, BLACK, 4), tube([0.035, 0.2, -0.08], [0.035, 0.3, zr], 0.005, BLACK, 4),
        paintAll(new THREE.TorusGeometry(0.095, 0.007, 4, 20).rotateY(Math.PI / 2).translate(0.035, 0.29, -0.08), STEEL),
      ]),
      tail: ball(0.025, 0.025, 0.012, 0, 0.7, -0.7, W),
      steerAt: head,
      forkPaint: merge([1, -1].map((s) => tube([s * 0.045, r - head[1], fz], [s * 0.03, -0.14, 0.045], 0.01, W, 6))),
      forkTrim: merge([
        tube([0, -0.02, 0], [0, 0.17, -0.05], 0.013, CHROME), tube([0, 0.17, -0.05], [0, 0.19, 0.03], 0.012, CHROME),
        ...[1, -1].flatMap((s) => [tube([0, 0.19, 0.03], [s * 0.2, 0.23, 0.02], 0.011, CHROME), tube([s * 0.2, 0.23, 0.02], [s * 0.29, 0.21, -0.12], 0.011, CHROME), tube([s * 0.285, 0.212, -0.1], [s * 0.3, 0.205, -0.2], 0.016, rubber)]),
        guard(fz, r - head[1], 0.75, 1.7),
      ]),
      head: ball(0.035, 0.035, 0.03, 0, 0.02, 0.1, W),
      wheel: bikeWheel(r, 0.019, 28), wheelR: r, axleF: zf, axleR: zr, saddle: 0.98, seatZ: -0.3, grip: { x: 0.29, y: head[1] + 0.208, ahead: head[2] - 0.15 + 0.3 },
      crank: merge([
        box(0.012, 0.17, 0.022, 0.06, 0.085, 0, CHROME), box(0.012, 0.17, 0.022, -0.06, -0.085, 0, CHROME),
        box(0.09, 0.02, 0.07, 0.115, 0.17, 0, rubber), box(0.09, 0.02, 0.07, -0.115, -0.17, 0, rubber),
      ]),
      crankAt: bb, pegs: { x: 0.115, y: bb[1] + 0.02, z: bb[2] + 0.3 },
    };
  } else if (kind === 'scooter') {
    // Electric kick scooter of the common kind: 1.1 m long, 1.14 m to the handlebar, 8.5-inch tyres
    const r = 0.108, zf = 0.43, zr = -0.43, foot: P3 = [0, 0.2, 0.42], deck = 0.165;
    const top: P3 = [0, 0.92, -0.09];
    m = {
      paint: merge([
        box(0.15, 0.05, 0.56, 0, deck - 0.03, -0.08, W), tube([0, deck - 0.03, 0.17], [0, 0.25, 0.36], 0.03, W), box(0.1, 0.03, 0.2, 0, deck - 0.01, -0.42, W, [-0.12, 0, 0]),
        ...[1, -1].map((s) => tube([s * 0.055, deck - 0.03, -0.34], [s * 0.05, r, zr], 0.012, W, 6)),
      ]),
      trim: merge([box(0.135, 0.008, 0.5, 0, deck - 0.001, -0.08, rubber), box(0.11, 0.03, 0.44, 0, deck - 0.068, -0.08, PLASTIC), tube([0.076, deck - 0.03, -0.2], [0.13, 0.03, -0.24], 0.006, STEEL, 5)]),
      tail: ball(0.026, 0.016, 0.01, 0, 0.17, -0.525, W),
      steerAt: foot,
      forkPaint: merge([tube([0, 0.02, 0], top, 0.021, W), ...[1, -1].map((s) => tube([s * 0.045, r - foot[1], zf - foot[2]], [s * 0.03, 0.04, 0], 0.012, W, 6))]),
      forkTrim: merge([
        tube([-0.22, top[1], top[2]], [0.22, top[1], top[2]], 0.013, BLACK), ball(0.034, 0.02, 0.045, 0, top[1] + 0.012, top[2], BLACK),
        ...[1, -1].flatMap((s) => [tube([s * 0.13, top[1], top[2]], [s * 0.235, top[1], top[2]], 0.017, rubber), tube([s * 0.12, top[1] - 0.01, top[2] + 0.02], [s * 0.2, top[1] - 0.03, top[2] + 0.055], 0.005, STEEL, 4)]),
        paintAll(new THREE.TorusGeometry(r + 0.016, 0.014, 4, 12, 1.9).rotateZ(0.55).rotateY(-Math.PI / 2).translate(0, r - foot[1], zf - foot[2]), PLASTIC),
        ball(0.04, 0.035, 0.03, 0, 0.05, 0.01, BLACK),
      ]),
      head: ball(0.026, 0.026, 0.02, 0, top[1] - 0.08, top[2] + 0.035, W),
      wheel: bikeWheel(r, 0.021, 5), wheelR: r, axleF: zf, axleR: zr, saddle: deck, seatZ: 0.03,
      grip: { x: 0.19, y: foot[1] + top[1], ahead: foot[2] + top[2] - 0.03 },
      crank: null, crankAt: [0, 0, 0], pegs: { x: 0.05, y: deck, z: 0 },
    };
  } else {
    const jawa = kind === 'jawa';
    const r = jawa ? 0.315 : 0.29, zf = jawa ? 0.71 : 0.58, zr = jawa ? -0.62 : -0.52;
    const head: P3 = jawa ? [0, 0.86, 0.38] : [0, 0.82, 0.32];
    const fz = zf - head[2], ty = jawa ? 0.048 : 0.032;
    const mud = (z: number, y: number, from: number, len: number) => {
      const t = new THREE.TorusGeometry(r + 0.045, jawa ? 0.06 : 0.042, 5, 14, len);
      t.scale(1, 1, 1.05);
      return paintAll(t.rotateZ(from).rotateY(-Math.PI / 2).translate(0, y, z), W);
    };
    const paint = jawa
      ? [
          ball(0.15, 0.145, 0.29, 0, 0.8, 0.12, W, 0.12), ball(0.13, 0.11, 0.16, 0, 0.52, -0.3, W), mud(zr, r, 0.35, 2.2),
          tube([0, 0.84, 0.36], [0, 0.38, 0.3], 0.026, W), tube([0, 0.74, -0.05], [0, 0.66, -0.6], 0.024, W),
        ]
      : [
          tube([0, 0.8, 0.31], [0, 0.4, 0.05], 0.055, W), tube([0, 0.4, 0.05], [0, 0.42, -0.25], 0.055, W), tube([0, 0.42, -0.2], [0, 0.72, -0.28], 0.028, W),
          ball(0.075, 0.07, 0.14, 0, 0.62, 0.17, W, 0.9), mud(zr, r, 0.35, 2.1),
        ];
    const bars = (y: number, half: number): THREE.BufferGeometry[] =>
      [1, -1].flatMap((s) => [
        tube([0, y, 0.02], [s * half * 0.55, y + 0.06, 0.0], 0.012, CHROME), tube([s * half * 0.55, y + 0.06, 0.0], [s * half, y + 0.05, -0.12], 0.012, CHROME),
        tube([s * half * 0.8, y + 0.053, -0.07], [s * half * 1.06, y + 0.048, -0.135], 0.018, rubber),
        tube([s * half * 0.5, y + 0.06, 0], [s * half * 0.72, y + 0.25, -0.02], 0.005, CHROME, 5), ball(0.062, 0.045, 0.012, s * half * 0.76, y + 0.28, -0.02, STEEL),
      ]);
    const trim = jawa
      ? [
          ball(0.13, 0.058, 0.36, 0, 0.8, -0.38, leather), box(0.25, 0.05, 0.62, 0, 0.775, -0.38, leather),
          ball(0.13, 0.12, 0.2, 0, 0.36, 0.0, STEEL), ...[0, 1, 2, 3, 4].map((i) => box(0.24, 0.012, 0.2, 0, 0.47 + i * 0.034, 0.1, i % 2 ? STEEL : CHROME, [0.25, 0, 0])),
          box(0.17, 0.17, 0.13, 0, 0.545, 0.105, PLASTIC, [0.25, 0, 0]),
          ...[1, -1].flatMap((s) => [
            tube([s * 0.09, 0.52, 0.18], [s * 0.14, 0.29, 0.22], 0.021, CHROME), tube([s * 0.14, 0.29, 0.22], [s * 0.16, 0.27, -0.15], 0.021, CHROME),
            tube([s * 0.16, 0.27, -0.15], [s * 0.17, 0.33, -0.86], 0.034, CHROME, 10, 0.042),
            tube([s * 0.1, r, zr], [s * 0.12, 0.7, -0.5], 0.02, CHROME, 8), tube([s * 0.09, r, zr], [s * 0.09, 0.36, -0.12], 0.016, BLACK, 6),
            tube([s * 0.13, 0.27, -0.02], [s * 0.27, 0.27, -0.02], 0.014, rubber, 6),
          ]),
        ]
      : [
          ball(0.1, 0.05, 0.15, 0, 0.82, -0.31, leather), tube([0, 0.7, -0.28], [0, 0.8, -0.3], 0.015, CHROME),
          ball(0.09, 0.09, 0.13, 0, 0.3, -0.05, STEEL), box(0.12, 0.08, 0.12, 0, 0.33, 0.1, STEEL),
          box(0.18, 0.015, 0.34, 0, 0.7, -0.6, STEEL), tube([0.1, 0.3, 0.05], [0.11, 0.24, -0.62], 0.026, CHROME),
          ...[1, -1].flatMap((s) => [tube([s * 0.075, r, zr], [s * 0.075, 0.7, -0.45], 0.012, CHROME, 6), tube([s * 0.07, r, zr], [s * 0.05, 0.4, -0.15], 0.014, BLACK, 6), box(0.09, 0.025, 0.07, s * 0.16, 0.28, -0.05, rubber)]),
        ];
    m = {
      paint: merge(paint),
      trim: merge(trim),
      tail: ball(0.045, 0.035, 0.03, 0, jawa ? 0.68 : 0.62, zr - r - 0.02, W),
      steerAt: head,
      forkPaint: merge([mud(fz, r - head[1], 0.75, 1.8), ...[1, -1].map((s) => tube([s * 0.085, -0.02, 0.03], [s * 0.085, -0.3, 0.16], jawa ? 0.026 : 0.018, W))]),
      forkTrim: merge([
        ...[1, -1].map((s) => tube([s * 0.085, r - head[1], fz], [s * 0.085, 0.06, 0.0], jawa ? 0.019 : 0.014, CHROME)),
        box(0.21, 0.03, 0.07, 0, 0.06, 0.0, STEEL), ...bars(jawa ? 0.12 : 0.16, jawa ? 0.35 : 0.3),
        ball(jawa ? 0.095 : 0.07, jawa ? 0.095 : 0.07, 0.09, 0, 0.03, 0.11, jawa ? BLACK : CHROME),
      ]),
      head: ball(jawa ? 0.082 : 0.058, jawa ? 0.082 : 0.058, 0.03, 0, 0.03, jawa ? 0.185 : 0.18, W),
      wheel: bikeWheel(r, ty, 20), wheelR: r, axleF: zf, axleR: zr, saddle: jawa ? 0.84 : 0.85, seatZ: jawa ? -0.26 : -0.28, grip: { x: (jawa ? 0.35 : 0.3) * 0.93, y: head[1] + (jawa ? 0.12 : 0.16) + 0.05, ahead: head[2] - 0.1 + (jawa ? 0.26 : 0.28) },
      crank: null, crankAt: [0, 0, 0], pegs: jawa ? { x: 0.21, y: 0.285, z: 0.24 } : { x: 0.17, y: 0.295, z: 0.23 },
    };
  }
  bikes.set(kind, m);
  return m;
}

/** The same vehicles from far away: a few hundred faces in one piece, tinted per instance. */
const simple = new Map<string, THREE.BufferGeometry>();

const plainWheel = (x: number, r: number, z: number, w: number) => paintAll(new THREE.CylinderGeometry(r, r, w, 9).rotateZ(Math.PI / 2).translate(x, r, z), BLACK);

/** Side outline (z, y) pulled out to a width, narrower at the top by `taper`. */
function slab(side: [number, number][], half: number, taper: number, c: THREE.Color): THREE.BufferGeometry {
  const top = Math.max(...side.map((p) => p[1])), low = Math.min(...side.map((p) => p[1]));
  const at = ([z, y]: [number, number], s: number): P3 => [s * (half - (taper * (y - low)) / (top - low)), y, z];
  const parts = [face(side.map((p) => at(p, 1)), c), face([...side].reverse().map((p) => at(p, -1)), c)];
  side.forEach((p, i) => {
    const q = side[(i + 1) % side.length];
    parts.push(face([at(p, 1), at(p, -1), at(q, -1), at(q, 1)], c));
  });
  return merge(parts);
}

export function simpleCar(kind: CarBody): THREE.BufferGeometry {
  const hit = simple.get(kind);
  if (hit) return hit;
  const s = SHAPES[kind], f = s.len / 2, w = s.wid / 2, g = s.ground, white = new THREE.Color(1, 1, 1);
  const [c0, c1, c2, c3] = s.cab;
  const geo = merge([
    slab([[f, g + 0.1], [f - 0.04, s.hood - 0.16], [f - 0.4, s.hood - 0.03], [c0, s.belt], [Math.max(c3, -f + 0.1), s.belt], [-f + 0.08, s.tail - 0.05], [-f, g + 0.12]], w, 0.1, white),
    slab([[c0, s.belt - 0.03], [c1, s.roof - 0.05], [c2, s.roof - 0.05], [c3, s.belt - 0.03]], w * 0.9, w * 0.19, new THREE.Color(0x20272e)),
    box(w * 1.46, 0.06, c1 - c2, 0, s.roof - 0.02, (c1 + c2) / 2, white),
    ...[1, -1].flatMap((d) => [
      ...s.axle.map((z) => plainWheel(d * (w - 0.1), s.wheelR, z, 0.22)),
      box(0.32, 0.12, 0.06, d * w * 0.67, s.hood - 0.2, f - 0.02, new THREE.Color(0xe8eaec)),
      box(0.22, 0.18, 0.06, d * w * 0.76, s.tail - 0.16, -f + 0.02, new THREE.Color(0x8a1414)),
    ]),
  ]);
  geo.computeBoundingSphere();
  simple.set(kind, geo);
  return geo;
}

export function simpleBike(kind: BikeKind): THREE.BufferGeometry {
  const hit = simple.get(kind);
  if (hit) return hit;
  const m = bikeModel(kind), white = new THREE.Color(1, 1, 1), thin = kind === 'bicycle' ? 0.03 : kind === 'scooter' ? 0.04 : 0.1;
  const ring = (z: number) => paintAll(new THREE.CylinderGeometry(m.wheelR, m.wheelR, thin, 10, 1, true).rotateZ(Math.PI / 2).translate(0, m.wheelR, z), BLACK);
  const geo = kind === 'scooter' ? merge([
    ring(m.axleF), ring(m.axleR), box(0.15, 0.06, 0.68, 0, 0.14, -0.1, white),
    box(0.045, 0.95, 0.045, 0, 0.64, 0.375, white, [-0.1, 0, 0]), box(0.46, 0.035, 0.035, 0, m.grip.y, m.seatZ + m.grip.ahead, BLACK),
  ]) : merge([
    ring(m.axleF), ring(m.axleR),
    box(thin * 1.6, kind === 'bicycle' ? 0.05 : 0.3, 0.72, 0, 0.62, 0, white),
    box(0.04, 0.6, 0.05, 0, 0.62, m.steerAt[2] + 0.06, PLASTIC, [-0.3, 0, 0]),
    box(0.16, 0.06, 0.3, 0, m.saddle, m.seatZ, BLACK), box(0.56, 0.035, 0.035, 0, m.steerAt[1] + 0.2, m.steerAt[2] - 0.05, STEEL),
  ]);
  geo.computeBoundingSphere();
  simple.set(kind, geo);
  return geo;
}

export const BUS = { len: 12, wid: 2.55, high: 3.12, wheelR: 0.48, axle: [3.35, -2.75] as [number, number], doors: [4.75, -0.2] as [number, number] };

export interface BusParts {
  /** The windscreen, clear. */
  screen: THREE.BufferGeometry;
  paint: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
}

let bus: BusParts | null = null;

/** Low-floor country bus: rounded red body, one dark window band, two double doors on the right (-X). */
export function busModel(): BusParts {
  if (bus) return bus;
  const f = BUS.len / 2, w = BUS.wid / 2, h = BUS.high, white = new THREE.Color(1, 1, 1);
  // Cross-section from the right sill over the roof to the left sill
  const half: [number, number][] = [[0.94, 0.34], [1, 0.5], [1, 2.2], [0.985, 2.74], [0.94, 2.93], [0.84, 3.05], [0.6, h], [0, h + 0.02]];
  const outline = [...half.map(([x, y]) => [-x * w, y]), ...half.slice(0, -1).reverse().map(([x, y]) => [x * w, y])];
  const st: [number, number, number][] = [[f, 0.93, 0.985], [f - 0.1, 0.985, 0.998], [f - 0.4, 1, 1], [-f + 0.3, 1, 1], [-f + 0.06, 0.985, 0.998], [-f, 0.95, 0.99]];
  const parts: THREE.BufferGeometry[] = [];
  const pt = (k: number, i: number): P3 => [outline[i][0] * st[k][1], 0.34 + (outline[i][1] - 0.34) * st[k][2], st[k][0]];
  for (let k = 0; k + 1 < st.length; k++) for (let i = 0; i + 1 < outline.length; i++) parts.push(face([pt(k, i), pt(k + 1, i), pt(k + 1, i + 1), pt(k, i + 1)], white));
  // The front has a hole for the windscreen: behind it sits the driver, and behind them a dark wall
  const front = new THREE.Shape(outline.map((_, i) => { const [x, y] = pt(0, i); return new THREE.Vector2(x, y); }));
  front.holes.push(new THREE.Path([[-1.08, 1.14], [1.08, 1.14], [1.06, 2.48], [-1.06, 2.48]].map(([x, y]) => new THREE.Vector2(x, y))));
  parts.push(paintAll(new THREE.ShapeGeometry(front).translate(0, 0, f), white), face(outline.map((_, i) => pt(st.length - 1, i)), white));
  const paint = merge(parts);

  const glass: THREE.BufferGeometry[] = [];
  const o = w + 0.012;
  const pane = (side: number, z0: number, z1: number, y0: number, y1: number) => {
    const q: P3[] = [[side * o, y0, z0], [side * o, y0, z1], [side * o * 0.988, y1, z1], [side * o * 0.988, y1, z0]];
    glass.push(face(side > 0 ? q.reverse() : q, white));
  };
  pane(1, -5.55, 5.35, 1.32, 2.62);
  let from = -5.55;
  for (const d of [BUS.doors[1], BUS.doors[0]]) {
    pane(-1, from, d - 0.68, 1.32, 2.62);
    from = d + 0.68;
  }
  const screen = face([[-1.12, 1.1, f + 0.012], [1.12, 1.1, f + 0.012], [1.1, 2.52, f + 0.006], [-1.1, 2.52, f + 0.006]], white);
  glass.push(face([[0.95, 1.55, -f - 0.012], [-0.95, 1.55, -f - 0.012], [-0.95, 2.5, -f - 0.012], [0.95, 2.5, -f - 0.012]], white));
  for (const d of BUS.doors) for (const l of [-0.32, 0.32]) glass.push(face([[-o - 0.01, 0.5, d + l - 0.27], [-o - 0.01, 0.5, d + l + 0.27], [-o * 0.99, 2.5, d + l + 0.27], [-o * 0.99, 2.5, d + l - 0.27]], white));

  const trim: THREE.BufferGeometry[] = [];
  for (const d of BUS.doors) {
    trim.push(box(0.02, 2.24, 1.34, -o + 0.006, 1.5, d, BLACK));
    for (const l of [-0.05, 0.05]) trim.push(box(0.03, 0.9, 0.025, -o - 0.02, 1.35, d + l, new THREE.Color(0xe6c02a)));
  }
  // Window pillars, floor line, bumpers, wheel arches, roof units, mirrors, wipers
  for (let z = -4.2; z < 5; z += 1.45) for (const s of [1, -1]) if (s > 0 || BUS.doors.every((d) => Math.abs(z - d) > 0.75)) trim.push(box(0.012, 1.3, 0.05, s * (o + 0.004), 1.97, z, BLACK));
  // Dashboard, cab floor, seat and the wall behind it
  trim.push(box(2.2, 0.3, 0.42, 0, 1.12, f - 0.3, PLASTIC), box(2.36, 0.05, 1.8, 0, 0.62, f - 0.95, BLACK), box(2.4, 2.2, 0.04, 0, 1.75, f - 1.9, PLASTIC), box(0.5, 0.75, 0.12, 0.6, 1.5, f - 1.42, BLACK, [-0.12, 0, 0]));
  trim.push(
    box(BUS.wid * 0.98, 0.2, BUS.len - 0.5, 0, 0.36, 0, PLASTIC), box(2.36, 0.24, 0.1, 0, 0.46, f, PLASTIC), box(2.36, 0.24, 0.1, 0, 0.46, -f, PLASTIC),
    box(1.7, 0.2, 2.3, 0, h + 0.1, -1.2, new THREE.Color(0xd9dbdc)), box(1.4, 0.14, 0.9, 0, h + 0.06, 3, new THREE.Color(0xd9dbdc)),
    box(0.9, 0.02, 0.02, 0.45, 1.16, f + 0.03, BLACK, [0, 0, 0.12]), box(0.9, 0.02, 0.02, -0.5, 1.16, f + 0.03, BLACK, [0, 0, 0.12]),
  );
  for (const s of [1, -1]) {
    trim.push(box(0.07, 0.42, 0.2, s * (w + 0.22), 2.1, f + 0.1, BLACK), tube([s * (w - 0.1), 2.6, f - 0.05], [s * (w + 0.22), 2.3, f + 0.1], 0.025, BLACK, 5));
    for (const z of BUS.axle) trim.push(paintAll(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 18, 1).rotateZ(Math.PI / 2).translate(s * (w - 0.012), 0.5, z), BLACK));
  }
  bus = {
    paint, screen, glass: merge(glass), trim: merge(trim),
    head: merge([1, -1].map((s) => ball(0.2, 0.12, 0.05, s * 0.92, 0.78, f + 0.01, white))),
    tail: merge([1, -1].map((s) => box(0.16, 0.5, 0.04, s * 1.05, 1.1, -f - 0.01, white))),
  };
  return bus;
}
