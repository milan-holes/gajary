import * as THREE from 'three';
import { LAND } from '../world/Land';
import { climate, umbrella, WET } from './Climate';
import type { Part } from './Gestures';
import { groove, type Pose } from './Moves';
import type { Move } from '../gameplay/Fight';
import { apeParts } from './Ape';
import { type Cut, FACE_JOINTS, facePieces, hairPieces } from './Face';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * People as single skinned meshes: smooth lofted limbs and torso, a modelled face, and a small
 * skeleton with knees and elbows. Colours live in the vertices, so everyone shares one material.
 */
export interface Look {
  build: 'm' | 'f';
  /** Overall height in metres. */
  height: number;
  /** 1 = average build. */
  girth: number;
  skin: number;
  hair: number;
  hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'cap' | 'scarf';
  top: number;
  /** Second colour: jacket lining, cap or headscarf. */
  accent: number;
  sleeves: 'short' | 'long';
  bottoms: number;
  lower: 'trousers' | 'shorts' | 'skirt';
  shoes: number;
  /** Hem of sleeves and shorts, for a football kit. */
  trim?: number;
  /** Knee-high socks, with shorts. */
  socks?: number;
  beard?: boolean;
  glasses?: boolean;
  /** Tank top over a body built in a cellar: broad shoulders, bare arms, and no jacket in any weather. */
  tank?: boolean;
  /** Cut by the barber; without it the features decide. */
  cut?: Cut;
  /** Not a person at all but a chimpanzee, see Ape.ts; clothes and hair do not matter then. */
  ape?: boolean;
  /** Skirt that follows the thighs, for somebody who sits. */
  lap?: boolean;
}

/** Two-wheeler a figure is put on: how, where, and the object it moves with. */
export interface Seat {
  pose: 'moto' | 'bicycle' | 'scooter';
  saddle: number;
  seatZ: number;
  /** Metres to the left of the middle. */
  seatX?: number;
  /** Left end of the handlebar, see `BikeModel.grip`; the right one mirrors it. */
  grip: { x: number; y: number; ahead: number };
  crank: number;
  steer: number;
  /** Angle of the handlebar. */
  turn: number;
  /** Where the left foot rests, seen from the ground below the saddle; for a bicycle the axle of the pedals. */
  pegs: { x: number; y: number; z: number };
  speed: number;
  /** 0 … 1: how far the rider has got on. */
  mounted: number;
  frame: THREE.Object3D;
}

/** How somebody holds a fishing rod: `strain` 0 … 1 how hard it pulls, `swing` 0 … 1 how far it is drawn back. */
export interface RodPose {
  strain: number;
  swing: number;
  /** Where the left hand belongs: on the handle in front of the reel, or at its crank. In the world, one picture old. */
  left: THREE.Vector3 | null;
  /** The rod lies on the ground and the catch in both hands. */
  present: boolean;
}

const REACH = new THREE.Vector3(), PALM = new THREE.Vector3(), ACROSS = new THREE.Vector3(1, 0, 0), TURN = new THREE.Quaternion();

/** Two bones reaching for a point `z` ahead and `y` up: angle of the first from hanging straight down, and the bend of the second. */
function reach(a: number, b: number, z: number, y: number): [number, number] {
  const d = Math.min(a + b - 0.004, Math.hypot(z, y));
  const at = Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  return [Math.atan2(z, -y), at];
}
const bend = (a: number, b: number, z: number, y: number): number => {
  const d = Math.min(a + b - 0.004, Math.hypot(z, y));
  return Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
};

const BONES = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'lids', 'gaze', 'jaw'] as const;
type BoneName = (typeof BONES)[number];
const B = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>;

/** Joint positions in the bind pose, metres, for a 1.78 m figure facing +Z. */
const JOINT: Record<BoneName, [number, number, number]> = {
  hips: [0, 0.95, 0],
  spine: [0, 1.06, 0],
  head: [0, 1.5, 0],
  armL: [0.195, 1.42, 0],
  foreL: [0.232, 1.135, 0],
  armR: [-0.195, 1.42, 0],
  foreR: [-0.232, 1.135, 0],
  thighL: [0.09, 0.92, 0],
  shinL: [0.095, 0.5, 0],
  thighR: [-0.09, 0.92, 0],
  shinR: [-0.095, 0.5, 0],
  lids: [...FACE_JOINTS.lids],
  gaze: [...FACE_JOINTS.gaze],
  jaw: [...FACE_JOINTS.jaw],
};
const PARENT: Partial<Record<BoneName, BoneName>> = {
  spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR',
  thighL: 'hips', shinL: 'thighL', thighR: 'hips', shinR: 'thighR', lids: 'head', gaze: 'head', jaw: 'head',
};

export interface Ring {
  x?: number;
  y: number;
  z?: number;
  rx: number;
  rz: number;
  color: THREE.Color;
  /** Primary bone, secondary bone, weight of the secondary. */
  skin: [number, number, number];
}

function finish(pos: number[], col: number[], si: number[], sw: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** While a simple figure is being built, everything gets fewer corners. */
let coarse = false;

/** Closed tube through elliptical rings listed from top to bottom. */
function loft(rings: Ring[], corners = 14): THREE.BufferGeometry {
  const seg = coarse ? Math.max(5, Math.round(corners * 0.45)) : corners;
  const pos: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  const vert = (x: number, y: number, z: number, r: Ring) => {
    pos.push(x, y, z);
    col.push(r.color.r, r.color.g, r.color.b);
    si.push(r.skin[0], r.skin[1], 0, 0);
    sw.push(1 - r.skin[2], r.skin[2], 0, 0);
  };
  for (const r of rings) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      vert((r.x ?? 0) + Math.cos(a) * r.rx, r.y, (r.z ?? 0) + Math.sin(a) * r.rz, r);
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i;
      const b = k * seg + ((i + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  }
  const cap = (k: number, up: boolean) => {
    const r = rings[k];
    const c = pos.length / 3;
    vert(r.x ?? 0, r.y, r.z ?? 0, r);
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i;
      const b = k * seg + ((i + 1) % seg);
      if (up) idx.push(c, b, a);
      else idx.push(c, a, b);
    }
  };
  cap(0, true);
  cap(rings.length - 1, false);
  return finish(pos, col, si, sw, idx);
}

/** Strap of a tank top, laid over the rings of the chest from the front over the shoulder to the back. */
function strap(rings: Ring[], side: 1 | -1, color: THREE.Color): THREE.BufferGeometry {
  // Height, inner and outer edge
  const front = [[1.355, 0.02, 0.2], [1.372, 0.05, 0.178], [1.39, 0.066, 0.16], [1.415, 0.075, 0.146], [1.44, 0.079, 0.137], [1.464, 0.081, 0.131]];
  const rows = [...front.map((r) => [...r, 1]), [1.482, 0.082, 0.128, 0], ...[...front].reverse().map((r) => [...r, -1])];
  const pos: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], n = 5;
  for (const [y, x0, x1, face] of rows) {
    const k = Math.max(1, rings.findIndex((r) => r.y <= y)), a = rings[k - 1], b = rings[k], t = (a.y - y) / (a.y - b.y || 1), mix = (p: number, q: number) => p + (q - p) * t;
    const rx = mix(a.rx, b.rx) + 0.007, rz = mix(a.rz, b.rz) + 0.007, zc = mix(a.z ?? 0, b.z ?? 0);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / (n - 1);
      pos.push(side * x, y + (face ? 0.004 : 0.008 - Math.max(0, x - 0.1) * 0.35), zc + face * rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)));
      col.push(color.r, color.g, color.b);
      si.push(B.spine, 0, 0, 0);
      sw.push(1, 0, 0, 0);
    }
  }
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < n; i++) {
    const a = r * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(...(side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
  }
  return finish(pos, col, si, sw, idx);
}

/** Ellipsoid (or part of one) bound to a single bone. */
function blob(
  bone: number, color: THREE.Color, x: number, y: number, z: number, rx: number, ry: number, rz: number,
  opt: { seg?: number; theta?: [number, number]; phi?: [number, number]; rot?: [number, number, number] } = {}
): THREE.BufferGeometry {
  const n = coarse ? Math.max(5, Math.round((opt.seg ?? 10) * 0.5)) : opt.seg ?? 10;
  const [p0, pl] = opt.phi ?? [0, Math.PI * 2];
  const [t0, tl] = opt.theta ?? [0, Math.PI];
  const s = new THREE.SphereGeometry(1, n, Math.max(coarse ? 3 : 4, Math.round(n * 0.7)), p0, pl, t0, tl);
  s.scale(rx, ry, rz);
  if (opt.rot) s.rotateX(opt.rot[0]).rotateY(opt.rot[1]).rotateZ(opt.rot[2]);
  s.translate(x, y, z);
  s.deleteAttribute('uv');
  const c = s.attributes.position.count;
  const col = new Float32Array(c * 3), si = new Uint16Array(c * 4), sw = new Float32Array(c * 4);
  for (let i = 0; i < c; i++) {
    color.toArray(col, i * 3);
    si[i * 4] = bone;
    sw[i * 4] = 1;
  }
  s.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  s.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return s;
}

export type Loft = typeof loft;
export type Blob = typeof blob;

const shade = (c: THREE.Color, k: number) => c.clone().multiplyScalar(k);

/** Dressed for snow: jacket, long trousers, boots; hat, scarf and gloves are added in `buildGeometry`. */
export function wrapped(l: Look): Look {
  return {
    ...l, sleeves: 'long', lower: l.lower === 'skirt' ? 'skirt' : 'trousers', girth: Math.min(1.4, l.girth + 0.07), hairStyle: l.hairStyle === 'cap' ? 'short' : l.hairStyle,
    top: new THREE.Color(l.top).lerp(new THREE.Color(0x2c3038), 0.28).getHex(), shoes: 0x2a2320, trim: undefined, socks: undefined,
  };
}

/** Seconds of `flex`. */
export const FLEX = 5;

/** Colours of knitted hats and scarves. */
const WOOL = [0xb3262e, 0x24406e, 0xe6dfd0, 0x3a5f43, 0xc98a2b, 0x5a5f68, 0x7a3b6b];

/** `warm`: with a knitted hat, scarf and gloves. */
function buildGeometry(l: Look, warm = false): THREE.BufferGeometry {
  const skin = new THREE.Color(l.skin);
  const hair = new THREE.Color(l.hair);
  const top = new THREE.Color(l.top);
  const accent = new THREE.Color(l.accent);
  const bottoms = new THREE.Color(l.bottoms);
  const trim = new THREE.Color(l.trim ?? l.top);
  const shoes = new THREE.Color(l.shoes);
  const belt = new THREE.Color(0x2a211b);
  const f = l.build === 'f';
  const g = l.girth;
  if (l.ape) return merge(apeParts(loft, blob, B));
  const parts: THREE.BufferGeometry[] = [];

  const m = l.tank ?? false;

  // Torso: shoulders, chest, waist, hips. A short hem overlaps the trousers.
  const T = (y: number, rx: number, rz: number, z: number, color: THREE.Color, w: number): Ring => ({
    y, rx, rz, z, color, skin: [B.spine, B.hips, w],
  });
  if (m) {
    const chest = [
      T(1.52, 0.058, 0.06, -0.014, skin, 0), T(1.492, 0.092, 0.074, -0.018, skin, 0), T(1.466, 0.15, 0.084, -0.014, skin, 0), T(1.436, 0.206, 0.1, -0.008, skin, 0),
      T(1.402, 0.228, 0.122, 0.002, skin, 0), T(1.372, 0.23, 0.133, 0.008, skin, 0), T(1.37, 0.231, 0.135, 0.008, top, 0), T(1.325, 0.228, 0.142, 0.014, top, 0), T(1.285, 0.216, 0.138, 0.012, top, 0.05), T(1.235, 0.196, 0.121, 0.004, top, 0.1), T(1.13, 0.166, 0.106, 0.002, top, 0.45),
    ];
    parts.push(loft([
      ...chest, T(1.03, 0.16, 0.106, 0, top, 0.8), T(0.955, 0.17, 0.118, 0, top, 1), T(0.93, 0.172, 0.121, 0, shade(top, 0.72), 1), T(0.928, 0.166, 0.115, 0, belt, 1), T(0.9, 0.168, 0.117, 0, bottoms, 1),
      T(0.835, 0.15, 0.098, 0, bottoms, 1), T(0.8, 0.07, 0.05, 0, shade(bottoms, 0.8), 1),
    ], 22));
    // Straps over the shoulders, wide where they leave the shirt, and the back that no jacket fits
    for (const s of [1, -1] as const) parts.push(strap(chest, s, top));
  } else parts.push(loft([
    T(1.505, 0.056, 0.058, -0.012, skin, 0),
    T(1.482, 0.066, 0.066, -0.012, shade(top, 0.8), 0),
    T(1.462, 0.105, 0.076, -0.01, top, 0),
    T(1.436, f ? 0.164 : 0.186, 0.088, -0.006, top, 0),
    T(1.39, f ? 0.176 : 0.2, 0.106 * g, 0, top, 0),
    T(1.31, f ? 0.165 : 0.19, (f ? 0.13 : 0.12) * g, f ? 0.016 : 0.006, top, 0),
    T(1.22, (f ? 0.146 : 0.173) * g, (f ? 0.118 : 0.114) * g, f ? 0.008 : 0.006, top, 0.1),
    T(1.12, (f ? 0.132 : 0.16) * g, 0.105 * g * g, 0.006 + (g - 1) * 0.12, top, 0.45),
    T(1.03, (f ? 0.158 : 0.162) * g, 0.112 * g * g, 0.004 + (g - 1) * 0.1, top, 0.8),
    T(0.955, (f ? 0.18 : 0.17) * g, 0.121 * g, 0, top, 1),
    T(0.93, (f ? 0.184 : 0.172) * g, 0.123 * g, 0, shade(top, 0.72), 1),
    T(0.928, (f ? 0.176 : 0.166) * g, 0.117 * g, 0, belt, 1),
    T(0.9, (f ? 0.178 : 0.168) * g, 0.117 * g, 0, bottoms, 1),
    T(0.835, 0.15 * g, 0.098 * g, 0, bottoms, 1),
    T(0.8, 0.07, 0.05, 0, shade(bottoms, 0.8), 1),
  ], 20));

  // Neck
  const N = (y: number, r: number, z: number, w: number): Ring => ({ y, rx: r, rz: r, z, color: skin, skin: [B.spine, B.head, w] });
  parts.push(loft([N(1.6, f ? 0.045 : 0.053, 0.002, 1), N(1.54, f ? 0.044 : 0.053, -0.004, 0.7), N(1.475, f ? 0.046 : m ? 0.072 : 0.054, -0.012, 0)], 12));

  // Head: from across the street only its shape, close by a face
  const H = (y: number, rx: number, rz: number, z: number): Ring => ({ y, rx, rz, z, color: skin, skin: [B.head, 0, 0] });
  const jaw = f ? 0.88 : 1;
  if (coarse) parts.push(loft([
    H(1.785, 0.022, 0.028, -0.012), H(1.777, 0.046, 0.056, -0.011), H(1.757, 0.064, 0.08, -0.009), H(1.728, 0.074, 0.094, -0.005),
    H(1.695, 0.0775, 0.099, -0.001), H(1.665, 0.0765, 0.098, 0.001), H(1.635, 0.0735, 0.092, 0.005), H(1.605, 0.068 * jaw, 0.082, 0.012),
    H(1.58, 0.058 * jaw, 0.068, 0.023), H(1.562, 0.043 * jaw, 0.05, 0.036), H(1.553, 0.024 * jaw, 0.028, 0.046),
  ], 18));
  else parts.push(...facePieces(l, blob, { head: B.head, lids: B.lids, gaze: B.gaze, jaw: B.jaw }));

  // Hair, headgear, beard
  const crown = (c: THREE.Color, k: number, from: number, lift = 0) =>
    blob(B.head, c, 0, 1.688 + lift, -0.006, 0.0775 * k, 0.1 * k, 0.1 * k, { seg: 26, theta: [0, from], rot: [-0.36, 0, 0] });
  if (!coarse) parts.push(...hairPieces(l, blob, { head: B.head, lids: B.lids, gaze: B.gaze, jaw: B.jaw }, warm));
  else if (l.hairStyle === 'bald') {
    parts.push(blob(B.head, hair, 0, 1.66, -0.03, 0.0785, 0.045, 0.076, { seg: 14, phi: [Math.PI, Math.PI], theta: [0.9, 1.3] }));
  } else if (l.cut === 'mohawk' && l.hairStyle === 'short') {
    parts.push(blob(B.head, hair, 0, 1.76, -0.03, 0.016, 0.062, 0.1, { seg: 14 }));
  } else if (l.hairStyle !== 'scarf') {
    parts.push(crown(hair, 1.12, 1.6));
    parts.push(blob(B.head, hair, 0, 1.66, -0.034, 0.0815, f ? 0.088 : 0.07, 0.078, { seg: 14 }));
    if (l.hairStyle === 'long' || l.cut === 'mullet') {
      parts.push(
        blob(B.head, hair, 0, 1.58, -0.058, 0.088, 0.135, 0.048, { seg: 14 }),
        blob(B.head, hair, 0.074, 1.62, -0.01, 0.017, 0.095, 0.045), blob(B.head, hair, -0.074, 1.62, -0.01, 0.017, 0.095, 0.045)
      );
    }
    if (l.hairStyle === 'bun') parts.push(blob(B.head, shade(hair, 0.92), 0, 1.735, -0.118, 0.038, 0.036, 0.034));
  }
  if (l.hairStyle === 'scarf') {
    if (coarse) parts.push(crown(accent, 1.18, 1.75), blob(B.head, accent, 0, 1.575, -0.022, 0.082, 0.1, 0.088, { seg: 14 }));
    parts.push(blob(B.head, shade(accent, 0.9), 0, 1.53, 0.05, 0.02, 0.017, 0.016), blob(B.spine, accent, 0, 1.5, 0.045, 0.03, 0.035, 0.022));
  }
  if (l.hairStyle === 'cap') {
    if (coarse) parts.push(crown(accent, 1.17, 1.45, 0.006));
    parts.push(blob(B.head, shade(accent, 0.8), 0, 1.7125, 0.1, 0.064, 0.007, 0.062, { seg: 18, rot: [0.16, 0, 0] }));
  }
  if (l.beard && coarse) parts.push(blob(B.head, shade(hair, 1.05), 0, 1.579, 0.036, 0.058, 0.036, 0.056, { seg: 14 }));
  if (l.glasses) {
    const dark = new THREE.Color(0x121316);
    for (const s of [-1, 1]) {
      parts.push(blob(B.head, dark, s * 0.034, 1.667, 0.101, 0.027, 0.0185, 0.0055, { seg: 12, rot: [0, s * 0.2, 0] }));
      parts.push(blob(B.head, dark, s * 0.077, 1.674, 0.045, 0.003, 0.004, 0.056, { seg: 6 }));
    }
    parts.push(blob(B.head, dark, 0, 1.674, 0.108, 0.012, 0.003, 0.004, { seg: 6 }));
  }

  for (const s of [1, -1]) {
    // Arms
    const up = s > 0 ? B.armL : B.armR;
    const lo = s > 0 ? B.foreL : B.foreR;
    const slim = f ? 0.84 : 1;
    const sleeve = l.sleeves === 'long' ? top : skin;
    const A = (y: number, x: number, r: number, color: THREE.Color, a: number, b: number, w: number, z = 0): Ring => ({
      x: s * x, y, z, rx: r * slim, rz: r * slim * 1.08, color, skin: [a, b, w],
    });
    if (m) {
      parts.push(loft([
        A(1.462, 0.178, 0.026, skin, up, B.spine, 0.75), A(1.446, 0.2, 0.05, skin, up, B.spine, 0.5), A(1.41, 0.222, 0.07, skin, up, B.spine, 0.2), A(1.36, 0.236, 0.071, skin, up, lo, 0),
        A(1.31, 0.236, 0.064, skin, up, lo, 0), A(1.26, 0.236, 0.067, skin, up, lo, 0), A(1.2, 0.236, 0.062, skin, up, lo, 0.1), A(1.135, 0.238, 0.05, skin, up, lo, 0.5), A(1.07, 0.242, 0.056, skin, up, lo, 0.9),
        A(1.0, 0.244, 0.05, skin, up, lo, 1), A(0.905, 0.247, 0.032, skin, up, lo, 1), A(0.86, 0.247, 0.028, skin, up, lo, 1),
      ], 14));
      // The biceps; it shows on top once the forearm is up
      parts.push(blob(up, skin, s * 0.262, 1.262, 0.014, 0.05, 0.072, 0.052, { seg: 12 }));
    } else parts.push(loft([
      A(1.456, 0.16, 0.022, top, up, B.spine, 0.75),
      A(1.442, 0.178, 0.04, top, up, B.spine, 0.5),
      A(1.41, 0.194, 0.052, top, up, B.spine, 0.2),
      A(1.35, 0.206, 0.053, top, up, lo, 0),
      ...(l.trim === undefined ? [] : [A(1.302, 0.212, 0.051, top, up, lo, 0), A(1.3, 0.212, 0.052, trim, up, lo, 0)]),
      A(1.27, 0.217, 0.05, l.trim === undefined ? top : trim, up, lo, 0),
      A(1.262, 0.22, l.sleeves === 'long' ? 0.051 : 0.045, sleeve, up, lo, 0),
      A(1.19, 0.227, 0.045, sleeve, up, lo, 0.12),
      A(1.135, 0.232, 0.043, sleeve, up, lo, 0.5),
      A(1.08, 0.236, 0.043, sleeve, up, lo, 0.88),
      A(1.0, 0.241, 0.037, sleeve, up, lo, 1),
      A(0.905, 0.246, l.sleeves === 'long' ? 0.034 : 0.027, sleeve, up, lo, 1),
      A(0.895, 0.246, 0.026, skin, up, lo, 1),
      A(0.86, 0.247, 0.025, skin, up, lo, 1),
    ], 12));
    // Hands with thumb and curled fingers
    const hand = warm ? new THREE.Color(0x2b2d33) : skin;
    parts.push(
      blob(lo, hand, s * 0.248, 0.832, 0.004, 0.019, 0.046, 0.037, { seg: 10 }),
      blob(lo, shade(hand, 0.96), s * 0.243, 0.785, 0.009, 0.0165, 0.036, 0.032, { seg: 8, rot: [-0.25, 0, 0] }),
      blob(lo, hand, s * 0.238, 0.828, 0.04, 0.0105, 0.032, 0.0125, { seg: 8, rot: [-0.45, 0, 0] })
    );

    // Legs
    const th = s > 0 ? B.thighL : B.thighR;
    const sh = s > 0 ? B.shinL : B.shinR;
    const knee = l.lower === 'trousers' ? bottoms : warm ? new THREE.Color(0x2b2d33) : skin;
    const lowerCol = l.socks === undefined ? knee : new THREE.Color(l.socks);
    const loose = l.lower === 'trousers' ? 1 : 0.82;
    const L = (y: number, x: number, r: number, color: THREE.Color, a: number, b: number, w: number, z = 0): Ring => ({
      x: s * x, y, z, rx: r * (y > 0.6 ? g : 1), rz: r * 1.1 * (y > 0.6 ? g : 1), color, skin: [a, b, w],
    });
    parts.push(loft([
      L(0.93, 0.086, 0.07, bottoms, th, B.hips, 0.7),
      L(0.88, 0.09, 0.087, bottoms, th, B.hips, 0.4),
      L(0.8, 0.093, 0.085, bottoms, th, sh, 0),
      L(0.68, 0.094, 0.075, bottoms, th, sh, 0),
      ...(l.trim === undefined ? [] : [L(0.627, 0.0945, 0.0745, bottoms, th, sh, 0.05), L(0.625, 0.0945, 0.0755, trim, th, sh, 0.05)]),
      L(0.58, 0.095, l.lower === 'shorts' ? 0.074 : 0.064, l.trim === undefined ? bottoms : trim, th, sh, 0.1),
      L(0.572, 0.095, 0.062 * loose, l.lower === 'shorts' ? skin : bottoms, th, sh, 0.12),
      L(0.5, 0.095, 0.058 * loose, knee, th, sh, 0.5, 0.004),
      L(0.43, 0.095, 0.056 * loose, knee, th, sh, 0.9, -0.004),
      ...(l.socks === undefined ? [] : [L(0.402, 0.095, 0.0562 * loose, knee, th, sh, 0.95, -0.007), L(0.4, 0.095, 0.061 * loose, lowerCol, th, sh, 0.95, -0.007)]),
      L(0.35, 0.095, 0.057 * loose, lowerCol, th, sh, 1, -0.012),
      L(0.22, 0.095, 0.05 * loose, lowerCol, th, sh, 1, -0.008),
      L(0.1, 0.095, 0.05 * (l.lower === 'trousers' ? 1.04 : 0.7), lowerCol, th, sh, 1, -0.004),
      L(0.07, 0.095, 0.05 * (l.lower === 'trousers' ? 1.06 : 0.7), shade(lowerCol, 0.8), th, sh, 1, 0),
    ], 14));
    // Shoes: sole, vamp, heel
    const sole = shade(shoes, 0.35).lerp(new THREE.Color(0xd8d5cd), l.shoes > 0x808080 ? 0.8 : 0.1);
    parts.push(
      blob(sh, sole, s * 0.098, 0.016, 0.046, 0.046, 0.017, 0.132, { seg: 12 }),
      blob(sh, shoes, s * 0.098, 0.045, 0.062, 0.042, 0.035, 0.104, { seg: 12 }),
      blob(sh, shoes, s * 0.096, 0.06, -0.018, 0.04, 0.05, 0.055, { seg: 12 })
    );
  }

  if (warm) {
    const n = Math.abs(l.top ^ (l.hair >> 3) ^ Math.round(l.height * 100)), wool = new THREE.Color(WOOL[n % WOOL.length]), knit = shade(wool, 0.8);
    if (l.hairStyle !== 'scarf') {
      parts.push(crown(wool, 1.29, 1.5, 0.006), loft([1.752, 1.738, 1.712, 1.7].map((y, i) => ({ y, z: -0.012, rx: [0.09, 0.101, 0.103, 0.092][i], rz: [0.112, 0.124, 0.127, 0.114][i], color: knit, skin: [B.head, 0, 0] as [number, number, number] })), 16));
      if (n % 3) parts.push(blob(B.head, knit, 0, 1.838, -0.03, 0.033, 0.033, 0.033, { seg: 8 }));
    }
    parts.push(loft([T(1.555, 0.062, 0.066, 0, knit, 0), T(1.545, 0.083, 0.086, 0, wool, 0), T(1.505, 0.094, 0.094, 0, wool, 0), T(1.468, 0.088, 0.086, 0, knit, 0)], 14));
    parts.push(blob(B.spine, wool, 0.045, 1.37, 0.118 * g, 0.032, 0.12, 0.014, { seg: 8 }));
  }

  if (l.lower === 'skirt') {
    const K = (y: number, rx: number, rz: number, w: number): Ring => ({ y, rx, rz, color: bottoms, skin: [B.hips, B.thighL, w] });
    // Weighted to the hips only: it hangs, the legs move beneath it.
    const skirt = loft([K(0.95, 0.178 * g, 0.12 * g, 0), K(0.85, 0.2 * g, 0.145 * g, 0), K(0.7, 0.215 * g, 0.175 * g, 0), K(0.52, 0.23 * g, l.lap ? 0.14 * g : 0.21 * g, 0)], 20);
    if (l.lap) {
      const { position: p, skinIndex: si, skinWeight: sw } = skirt.attributes;
      for (let i = 0; i < p.count; i++) {
        const w = THREE.MathUtils.clamp((0.93 - p.getY(i)) / 0.12, 0, 1), left = THREE.MathUtils.clamp(0.5 + p.getX(i) * 4, 0, 1);
        si.setXYZ(i, B.hips, B.thighL, B.thighR);
        sw.setXYZ(i, 1 - w, w * left, w * (1 - left));
      }
    }
    parts.push(skirt);
  }

  // Jacket front: zip and collar
  if (l.sleeves === 'long') {
    // The zip follows the curve of the chest and belly
    const front: [number, number][] = [[1.45, 0.08], [1.39, 0.106 * g], [1.31, (f ? 0.146 : 0.126) * g], [1.22, (f ? 0.126 : 0.12) * g], [1.12, 0.111 * g * g + (g - 1) * 0.12], [1.03, 0.116 * g * g + (g - 1) * 0.1], [0.955, 0.121 * g]];
    for (let i = 0; i < front.length - 1; i++) {
      const [ya, za] = front[i], [yb, zb] = front[i + 1];
      parts.push(blob(B.spine, shade(accent, 0.8), 0, (ya + yb) / 2, (za + zb) / 2, 0.005, (ya - yb) * 0.62, 0.005, { seg: 6, rot: [Math.atan2(za - zb, ya - yb), 0, 0] }));
    }
    parts.push(loft([T(1.522, 0.07, 0.07, -0.012, shade(top, 0.88), 0), T(1.49, 0.078, 0.076, -0.012, shade(top, 0.88), 0), T(1.465, 0.085, 0.072, -0.01, top, 0)], 14));
  }

  return merge(parts);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Lips, eyelids, zips: nobody sees them from across the street
  const flat = coarse ? parts.filter((p) => { p.computeBoundingSphere(); return p.boundingSphere!.radius > 0.03; }) : parts;
  for (const p of flat) if (!p.index) p.setIndex([...Array(p.attributes.position.count).keys()]);
  const merged = mergeGeometries(flat, false);
  parts.forEach((p) => p.dispose());
  return pack(merged);
}

/** A sixth of the memory: shared corners, and small whole numbers for all that needs no more. */
function pack(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const { normal, color, skinIndex, skinWeight } = g.attributes, n = normal.count;
  const nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), bone = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
  const part = (v: number, top: number) => Math.round(THREE.MathUtils.clamp(v, -1, 1) * top);
  for (let i = 0; i < n; i++) {
    nor.set([part(normal.getX(i), 127), part(normal.getY(i), 127), part(normal.getZ(i), 127)], i * 4);
    col.set([part(color.getX(i), 65535), part(color.getY(i), 65535), part(color.getZ(i), 65535), 65535], i * 4);
    bone.set([skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)], i * 4);
    const y = part(skinWeight.getY(i), 255), z = part(skinWeight.getZ(i), 255), w = part(skinWeight.getW(i), 255);
    weight.set([255 - y - z - w, y, z, w], i * 4);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  return g;
}

/** People whose shape is still to be made. Making one takes milliseconds, and a feast has dozens: they come one after the other. */
const waiting: Humanoid[] = [];
/** Those with a face, the longest known first; `FACES` of them are kept. */
const detailed: Humanoid[] = [];
const FACES = 40;

/** Make some of the people that are waiting, for about so many milliseconds. Once per frame. */
export function buildPeople(budget = 3): void {
  const end = performance.now() + budget;
  while (waiting.length) {
    waiting.shift()!.make();
    if (performance.now() > end) return;
  }
}

const sharedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

// People brush the snow off
sharedMaterial.userData.bare = 1;

const NOTHING = new THREE.BufferGeometry();

let headlessMaterial: THREE.Material | null = null;

/** The same material, with everything that hangs on the head bone cut away. */
function withoutHead(): THREE.Material {
  const m = sharedMaterial.clone();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LAND);
    s.vertexShader = `varying float vHead;\n${s.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\nvHead = (skinIndex.x == ${B.head}.0 || skinIndex.x >= ${B.lids}.0 ? skinWeight.x : 0.0) + (skinIndex.y == ${B.head}.0 || skinIndex.y >= ${B.lids}.0 ? skinWeight.y : 0.0);`)}`;
    s.fragmentShader = `varying float vHead;\n${s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vHead > 0.3) discard;')}`;
  };
  return m;
}

/** Both sides are lit: which one looks at the face depends on the gesture. */
const SCREEN = new THREE.BoxGeometry(0.058, 0.125, 0.0135), sharedScreen = new THREE.MeshBasicMaterial({ color: 0xbfe0ff });
const PHONE = new THREE.BoxGeometry(0.07, 0.145, 0.012), sharedPhone = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.25 });

export class Humanoid {
  public readonly root = new THREE.Group();
  private readonly bones: THREE.Bone[];
  private readonly mesh: THREE.SkinnedMesh;
  private simple: THREE.BufferGeometry | null = null;
  private near = false;
  private queued = false;
  private gone = false;
  /** Outside in the weather: puts on winter clothes in the snow and opens an umbrella in the rain. Whoever wears a costume or a uniform does not. */
  public outside = false;
  /** Both hands are needed: no umbrella for now. */
  public handsFull = false;
  private warm = false;
  private cover = 0;
  private brolly: THREE.Mesh | null = null;
  private full: THREE.BufferGeometry | null = null;
  private blend = 0;
  private headless = false;

  constructor(private readonly look: Look) {
    this.bones = BONES.map((n) => {
      const b = new THREE.Bone();
      b.name = n;
      return b;
    });
    BONES.forEach((n, i) => {
      const [x, y, z] = JOINT[n];
      const p = PARENT[n];
      const [px, py, pz] = p ? JOINT[p] : [0, 0, 0];
      this.bones[i].position.set(x - px, y - py, z - pz);
      if (p) this.bones[B[p]].add(this.bones[i]);
    });
    this.mesh = new THREE.SkinnedMesh(NOTHING, sharedMaterial);
    // Until the shape is there
    this.mesh.visible = false;
    // Otherwise three.js reckons it from every corner of the skin
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.6);
    this.mesh.add(this.bones[B.hips]);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.castShadow = true;
    // Poses reach outside the bind-pose bounds; callers hide distant people themselves.
    this.mesh.frustumCulled = false;
    // The face lives by itself, and only while somebody can see it; what is set here shows in the next picture
    this.mesh.onBeforeRender = () => this.live(performance.now() / 1000);
    this.root.add(this.mesh);
    this.root.scale.setScalar(look.height / 1.78);
    this.ask();
  }

  private ask(first = false): void {
    if (this.queued) return;
    this.queued = true;
    if (first) waiting.unshift(this);
    else waiting.push(this);
  }

  /** Build the shape that is wanted now, and show it. */
  make(): void {
    this.queued = false;
    if (this.gone) return;
    if (this.near && !this.full) {
      this.full = this.build();
      detailed.push(this);
      const old = detailed.length > FACES ? detailed.findIndex((h) => !h.near) : -1;
      if (old >= 0) detailed.splice(old, 1)[0].forget();
    } else if (!this.near && !this.simple) {
      this.simple = this.build(true);
    }
    this.show();
  }

  private build(rough = false): THREE.BufferGeometry {
    coarse = rough;
    const g = this.warm ? buildGeometry(wrapped(this.look), true) : buildGeometry(this.look);
    coarse = false;
    return g;
  }

  /** The weather has turned: other clothes, as soon as they are made. Until then the old ones stay on. */
  private change(): void {
    this.warm = !this.warm;
    const old = this.mesh.geometry, both = [this.simple, this.full];
    this.simple = this.full = null;
    const i = detailed.indexOf(this);
    if (i >= 0) detailed.splice(i, 1);
    for (const g of both) if (g && g !== old) g.dispose();
    this.worn = old === NOTHING ? null : old;
    this.ask();
  }

  private worn: THREE.BufferGeometry | null = null;

  /** Do they stand dry under an umbrella? */
  get dry(): boolean {
    return this.cover > 0.5;
  }

  /** Umbrella up or down, and the left arm that holds it. Laid over whatever the arms do. `pace` in m/s. */
  private shelter(dt: number, pace: number): void {
    const want = this.outside && !this.handsFull && climate.rain > WET && pace < 3 && !this.look.ape;
    if (!want && !this.brolly) return;
    this.cover = THREE.MathUtils.clamp(this.cover + (want ? dt : -dt) * 2.4, 0, 1);
    const n = Math.abs(this.look.top ^ this.look.hair);
    this.brolly ??= umbrella(n);
    if (this.cover <= 0) {
      this.brolly.removeFromParent();
      this.brolly = null;
      return;
    }
    if (!this.brolly.parent) this.root.add(this.brolly);
    this.raise();
    // The hand is in front of the left shoulder; the shaft leans a little over the head
    this.brolly.position.set(0.17, this.bones[B.hips].position.y + 0.33, 0.27);
    this.brolly.rotation.set(-0.22, 0, 0.16);
    const open = 0.12 + 0.88 * this.cover;
    this.brolly.scale.set(open, 0.6 + 0.4 * this.cover, open);
  }

  /** Away with the umbrella at once: on a bicycle, in the water, on the ground. */
  private fold(): void {
    this.cover = 0;
    this.brolly?.removeFromParent();
    this.brolly = null;
  }

  private raise(): void {
    if (this.cover <= 0) return;
    this.rot('armL', -0.42, 0, -0.02);
    this.rot('foreL', -1.62, 0, -0.12);
  }

  private show(): void {
    const shape = (this.near ? this.full : this.simple) ?? this.simple ?? this.full;
    if (!shape) return;
    if (this.worn && this.worn !== shape) this.worn.dispose();
    this.worn = null;
    this.mesh.geometry = shape;
    this.mesh.visible = true;
  }

  /** Give the face back; it is made anew when somebody comes close. */
  private forget(): void {
    if (!this.simple) {
      this.simple = this.build(true);
    }
    this.full?.dispose();
    this.full = null;
    this.show();
  }

  /** Is saying something: the mouth moves. */
  public talking = false;
  private blinkAt = Math.random() * 4;
  private glance = { x: 0, y: 0, until: 0 };

  private live(now: number): void {
    if (this.mesh.geometry !== this.full || this.look.ape) return;
    if (now > this.blinkAt + 0.16) this.blinkAt = now + 1.4 + Math.random() * 4.5;
    const shut = Math.max(0, 1 - Math.abs(now - this.blinkAt - 0.08) / 0.08);
    this.rot('lids', this.asleep ? 0.95 : shut * 0.95);
    if (now > this.glance.until) this.glance = { x: Math.random() < 0.55 ? 0 : (Math.random() - 0.5) * 0.0062, y: (Math.random() - 0.6) * 0.0022, until: now + 0.6 + Math.random() * 2.6 };
    const g = this.bones[B.gaze].position, [, gy, gz] = JOINT.gaze;
    g.set(this.glance.x, gy - JOINT.head[1] + this.glance.y, gz - Math.abs(this.glance.x) * 0.12);
    const syllable = Math.max(0, Math.sin(now * 17 + this.blinkAt) * 0.6 + Math.sin(now * 11.3) * 0.5);
    this.rot('jaw', this.talking ? 0.03 + syllable * 0.13 : 0);
  }

  private asleep = false;

  get style(): Look {
    return this.look;
  }

  /** Face, fingers and round limbs only for those who stand close. They come within a few frames, with `now` at once. */
  setDetail(near: boolean, now = false): void {
    if (this.outside && this.warm !== climate.winter && !this.look.ape && !this.look.tank && !this.worn) this.change();
    if (near === this.near && (near ? this.full : this.simple)) return;
    this.near = near;
    if (near ? this.full : this.simple) return this.show();
    if (now) this.make();
    else this.ask(near);
  }

  /** Leave the head out of the picture, for looking through these eyes. The shadow keeps it. */
  hideHead(on: boolean): void {
    if (on === this.headless) return;
    this.headless = on;
    this.mesh.material = on ? (headlessMaterial ??= withoutHead()) : sharedMaterial;
  }

  /** Where the eyes are right now, in the world. */
  eyes(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.bones[B.head].localToWorld(out.set(0, 0.165, 0.02));
  }

  dispose(): void {
    this.gone = true;
    const i = detailed.indexOf(this);
    if (i >= 0) detailed.splice(i, 1);
    this.simple?.dispose();
    this.full?.dispose();
    this.worn?.dispose();
    this.mesh.skeleton.dispose();
  }

  private rot(b: BoneName, x: number, y = 0, z = 0): void {
    this.bones[B[b]].rotation.set(x, y, z);
  }

  /** Walk or run cycle; `speed` in m/s drives stride, arm swing, lean and knee lift. */
  walk(phase: number, speed: number, dt: number): void {
    this.asleep = this.talking = false;
    const target = Math.min(1, speed / 1.3);
    this.blend += (target - this.blend) * Math.min(1, dt * 9);
    const k = this.blend;
    if (this.look.ape) return this.knuckle(phase, k);
    const run = THREE.MathUtils.clamp((speed - 2.4) / 3.5, 0, 1) * k;
    const swing = (0.42 + run * 0.42) * k;
    const s = Math.sin(phase);
    const knee = (p: number) => (0.08 + Math.max(0, Math.sin(p + 1.1)) * (0.75 + run * 0.95)) * k + 0.03;

    // Negative X rotation swings a limb forward.
    this.rot('thighL', -s * swing - run * 0.18, 0, 0.02);
    this.rot('thighR', s * swing - run * 0.18, 0, -0.02);
    this.rot('shinL', knee(phase + Math.PI / 2 - 0.4));
    this.rot('shinR', knee(phase - Math.PI / 2 - 0.4));
    this.rot('armL', s * swing * 0.9, 0, 0.07 + run * 0.06);
    this.rot('armR', -s * swing * 0.9, 0, -0.07 - run * 0.06);
    const elbow = -(0.16 + 0.14 * k + run * 1.25);
    this.rot('foreL', elbow + s * 0.12 * k);
    this.rot('foreR', elbow - s * 0.12 * k);
    const breathe = Math.sin(performance.now() * 0.0016) * 0.012 * (1 - k);
    this.rot('spine', 0.03 * k + run * 0.17 + breathe, -s * 0.09 * k);
    this.rot('head', -run * 0.12 - breathe, s * 0.07 * k);
    this.rot('hips', 0, s * 0.07 * k, Math.cos(phase) * 0.025 * k);
    this.bones[B.hips].position.y = JOINT.hips[1] - 0.012 * k + Math.abs(Math.cos(phase)) * (0.022 + run * 0.03) * k;
    this.bones[B.hips].position.x = this.bones[B.hips].position.z = 0;
    this.shelter(dt, speed);
  }

  /** On all fours, on the knuckles, as chimpanzees go; `k` 0 standing … 1 going. Feet and hands are put where they belong and the joints follow. */
  private knuckle(phase: number, k: number): void {
    const s = Math.sin(phase), breathe = Math.sin(performance.now() * 0.0021) * 0.01, bob = Math.abs(Math.cos(phase)) * 0.03 * k;
    const drop = 0.3, lean = 0.92 + breathe, hips = JOINT.hips[1] - drop + bob;
    this.bones[B.hips].position.set(0, hips, -0.16);
    this.rot('hips', 0, s * 0.1 * k, Math.cos(phase) * 0.05 * k);
    this.rot('spine', lean, -s * 0.06 * k);
    this.rot('head', -0.82 - breathe, k ? 0 : Math.sin(performance.now() * 0.0009) * 0.5);
    const shoulder = { y: hips + 0.11 + 0.36 * Math.cos(lean), z: 0.36 * Math.sin(lean) };
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      // Leg and arm of one side go against each other
      const step = s * sign * k, lift = (v: number) => Math.max(0, Math.cos(phase) * v) * k;
      const [leg, knee] = reach(0.42, 0.44, step * 0.28 + 0.1, -(hips - 0.09 - lift(sign) * 0.12));
      this.rot(`thigh${side}`, -(leg + knee), sign * 0.25, sign * 0.1);
      this.rot(`shin${side}`, bend(0.42, 0.44, step * 0.28 + 0.1, -(hips - 0.09 - lift(sign) * 0.12)));
      const z = 0.2 - step * 0.26, y = -(shoulder.y - 0.03 - lift(-sign) * 0.12), [arm, elbow] = reach(0.285, 0.58, z, y);
      this.rot(`arm${side}`, -(arm - elbow) - lean, 0, sign * 0.1);
      this.rot(`fore${side}`, -bend(0.285, 0.58, z, y));
    }
  }

  /**
   * In the air. `rise`: upward speed as a share of the take-off, 1 at the start, -1 when landing. The arms stay close to the body and bent; from
   * standing both swing up in front, out of a run they go on as in a stride. Laid over `walk`.
   */
  airborne(rise = 0.3): void {
    const run = Math.min(1, this.blend), up = Math.max(0, rise), down = Math.max(0, -rise), top = 1 - Math.abs(rise);
    const mix = (stand: number, running: number) => stand + (running - stand) * run;
    // Pushing off with stretched legs, knees drawn up at the top, legs reaching for the ground
    this.rot('thighL', mix(-0.12 - top * 0.62 - down * 0.32, -0.75 - top * 0.35 + down * 0.35), 0, 0.03);
    this.rot('thighR', mix(-0.05 - top * 0.5 - down * 0.28, 0.55 - top * 0.35 - down * 0.65), 0, -0.03);
    this.rot('shinL', mix(0.12 + top * 1.05 + down * 0.42, 0.75 + top * 0.4 - down * 0.5));
    this.rot('shinR', mix(0.12 + top * 0.95 + down * 0.38, 0.85 + top * 0.35 - down * 0.5));
    this.rot('armL', mix(-0.95 - up * 0.45 + down * 0.6, 0.62 - down * 0.35), 0, 0.1 + down * 0.14);
    this.rot('armR', mix(-0.85 - up * 0.45 + down * 0.55, -0.8 + down * 0.35), 0, -0.1 - down * 0.14);
    this.rot('foreL', mix(-0.95, -1.25));
    this.rot('foreR', mix(-0.9, -1.3));
    this.rot('spine', 0.1 + top * 0.12 + down * 0.1 + run * 0.06, 0);
    this.rot('head', -0.08 - top * 0.05 + down * 0.1);
    this.rot('hips', 0);
    this.bones[B.hips].position.y = JOINT.hips[1];
  }

  /** On skates: knees bent, one leg after the other pushes out to the side and back. `push` 0 … 1: how hard, 0 is gliding along. `armed`: both hands hold a stick low in front. */
  skate(phase: number, push: number, dt: number, armed: boolean): void {
    if (this.brolly) this.fold();
    this.blend += (Math.min(1, push) - this.blend) * Math.min(1, dt * 5);
    const k = this.blend, s = Math.sin(phase), deep = armed ? 1 : 0.55 + k * 0.45;
    this.bones[B.hips].position.set(s * -0.05 * k, JOINT.hips[1] - 0.1 * deep, -0.04 * deep);
    this.rot('hips', 0, s * 0.12 * k, -s * 0.07 * k);
    this.rot('spine', 0.22 + 0.24 * deep, -s * 0.14 * k);
    this.rot('head', -0.2 - 0.2 * deep, 0);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      const out = Math.max(0, s * sign) * k;
      this.rot(`thigh${side}`, -0.66 * deep + out * 0.95, 0, sign * (0.05 + out * 0.5));
      this.rot(`shin${side}`, 0.88 * deep - out * 0.6);
      if (armed) continue;
      const swing = s * sign * k;
      this.rot(`arm${side}`, 0.25 + swing * 0.75, 0, sign * (0.16 + k * 0.1));
      this.rot(`fore${side}`, -0.75 - Math.max(0, -swing) * 0.4);
    }
    if (!armed) return;
    // Hands where entities/Skaters.ts holds the stick: the left at its end, the right below
    this.rot('armR', -0.2, 0, 0.2);
    this.rot('foreR', -1.4, 0, 0);
    this.rot('armL', 0.2, 0, -0.5);
    this.rot('foreL', -2, 0, -0.6);
  }

  /**
   * Sideways on a skateboard: the board runs along the shoulders, the left one goes first. `push` 0 … 1 is one stroke of the back foot on the ground,
   * `balance` −1 … 1 how far one has lost it, `grab` the name of the hold, `nose` the weight on the back foot.
   */
  board(o: { time: number; crouch: number; push: number; balance: number; grab: string | null; air: boolean; nose: boolean }): void {
    this.asleep = false;
    this.blend = 0;
    const low = 0.3 + o.crouch * 0.6 + (o.grab ? 0.7 : 0) + (o.air ? 0.15 : 0), sway = Math.sin(o.time * 1.7) * 0.03;
    this.bones[B.hips].position.set(o.push * 0.07 + (o.nose ? -0.06 : 0), JOINT.hips[1] - 0.45 * (2 - Math.cos(0.86 * low) - Math.cos(0.56 * low)) - 0.02, -0.12 * low);
    this.rot('hips', 0, 0.16 + o.push * 0.45, o.balance * 0.1);
    this.rot('spine', 0.12 + low * 0.3 + o.push * 0.12, 0.12 + sway, o.balance * 0.24);
    this.rot('head', -0.12 - low * 0.2, 0.95 - o.push * 0.4);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      const stroke = side === 'R' ? o.push : 0;
      this.rot(`thigh${side}`, -0.86 * low * (1 - stroke) - stroke * 0.15, 0, sign * (0.24 + low * 0.1) + stroke * 0.1);
      this.rot(`shin${side}`, 1.42 * low * (1 - stroke) + stroke * 0.12);
      // Arms out for the balance
      this.rot(`arm${side}`, -0.15 - low * 0.2 + sway * 3, 0, sign * (0.62 + Math.abs(o.balance) * 0.7 + (o.air ? 0.45 : 0)) - o.balance * 0.5);
      this.rot(`fore${side}`, -0.55);
    }
    if (o.grab) this.reach(o.grab);
  }

  /** A hand goes down to the board or the skate, the other one up. */
  reach(grab: string): void {
    const left = /Melon|Nose|Mute|Rocket/.test(grab), [hand, free] = left ? (['L', 'R'] as const) : (['R', 'L'] as const), sign = left ? 1 : -1;
    this.bones[B.spine].rotation.x += 0.3;
    this.bones[B.spine].rotation.z -= sign * 0.32;
    this.rot(`arm${hand}`, -0.45, 0, sign * 0.18);
    this.rot(`fore${hand}`, -0.12);
    this.rot(`arm${free}`, -0.3, 0, -sign * 2.1);
    this.rot(`fore${free}`, -0.25);
    if (!/Liu|Rocket/.test(grab)) return;
    // Legs thrown out in front
    this.rot('thighL', -1.5, 0, 0.3);
    this.rot('shinL', 0.15);
    this.rot('thighR', /Rocket/.test(grab) ? -1.5 : -0.9, 0, -0.3);
    this.rot('shinR', /Rocket/.test(grab) ? 0.15 : 1.6);
  }

  /** Arms out, swaying: on a rail, or with one foot in the air. Laid over another pose. */
  balance(lean: number, one: boolean): void {
    this.bones[B.spine].rotation.z += lean * 0.3;
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.1, 0, sign * 1.15 - lean * 0.55);
      this.rot(`fore${side}`, -0.2);
    }
    if (!one) return;
    this.rot('thighL', -0.75);
    this.rot('shinL', 0.25);
  }

  /** Giving way in the knees: before a jump and after landing. `k` from 0 to 1, laid over `walk`. */
  crouch(k: number): void {
    const bend = 0.95 * k;
    for (const side of ['L', 'R'] as const) {
      const b = this.bones[B[`thigh${side}`]].rotation, s = this.bones[B[`shin${side}`]].rotation, a = this.bones[B[`arm${side}`]].rotation;
      b.x -= bend * 0.55;
      s.x += bend;
      a.x += 0.35 * k;
    }
    this.bones[B.spine].rotation.x += 0.3 * k;
    this.bones[B.head].rotation.x -= 0.18 * k;
    // Thigh and shin fold, the feet stay where they are
    this.bones[B.hips].position.y -= 0.11 * k;
    this.bones[B.hips].position.z -= 0.05 * k;
  }

  /**
   * Over a wall: hands on top, pulling up with the feet against it, crouching on the top, dropping. `low`: a vault with one hand.
   * Keeps step with `climbAt` in Climbing.ts, which moves the feet.
   */
  climb(k: number, low: boolean): void {
    const part = (from: number, to: number) => Math.max(0, Math.min(1, (k - from) / (to - from)));
    const pull = part(0.12, 0.4), feet = Math.sin(k * 26) * (1 - part(0.36, 0.44));
    // x turns of each bone in the four stages, and how far the arms are spread
    const hang: Record<string, number> = {
      armL: -1.2 - 1.75 * part(0, 0.1) + pull * 1.9, armR: -1.2 - 1.75 * part(0, 0.1) + pull * 1.9, foreL: -0.12 - pull * 1.45, foreR: -0.12 - pull * 1.45,
      thighL: -0.75 - feet * 0.5, thighR: -0.75 + feet * 0.5, shinL: 1.1 + feet * 0.3, shinR: 1.1 - feet * 0.3, spine: 0.1 + pull * 0.25, head: -0.35 + pull * 0.35, out: 0.12 + pull * 0.3,
    };
    const crouch: Record<string, number> = low
      ? { armL: -0.95, armR: 0.5, foreL: -0.12, foreR: -0.3, thighL: -1.6, thighR: -1.35, shinL: 1.6, shinR: 1.2, spine: 0.5, head: -0.2, out: 0.35 }
      : { armL: -0.95, armR: -0.95, foreL: -0.12, foreR: -0.12, thighL: -1.8, thighR: -1.65, shinL: 2, shinR: 2, spine: 0.62, head: -0.35, out: 0.18 };
    const bend = part(0.86, 1);
    const drop: Record<string, number> = {
      armL: -0.7, armR: -0.7, foreL: -0.3, foreR: -0.3, thighL: -0.5 - bend * 0.35, thighR: -0.3 - bend * 0.35, shinL: 0.6 + bend * 0.35, shinR: 0.5 + bend * 0.35, spine: 0.25 + bend * 0.2, head: 0, out: 0.7 - bend * 0.4,
    };
    const stand = Object.fromEntries(Object.keys(drop).map((b) => [b, 0]));
    const [a, b, t] = low
      ? k < 0.6 ? [stand, crouch, part(0, 0.32)] : [crouch, drop, part(0.6, 0.78)]
      : k < 0.56 ? [hang, crouch, part(0.4, 0.56)] : [crouch, drop, part(0.72, 0.84)];
    const turn = (bone: string) => a[bone] + (b[bone] - a[bone]) * t;
    for (const bone of ['foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR', 'spine', 'head'] as const) this.rot(bone, turn(bone));
    this.rot('armL', turn('armL'), 0, turn('out'));
    this.rot('armR', turn('armR'), 0, -turn('out'));
  }

  /** Fists up, knees soft, always a little in motion. Laid over the walking pose, so call it after `walk`. `block`: arms right in front of the face. */
  guard(time = 0, block = false): void {
    const bob = Math.sin(time * 6.5) * 0.04;
    this.rot('armL', block ? -1.35 : -0.85 + bob, block ? 0.35 : 0.25, 0.12);
    this.rot('foreL', block ? -2.15 : -1.85 - bob);
    this.rot('armR', block ? -1.3 : -0.62 - bob, block ? -0.35 : -0.25, -0.12);
    this.rot('foreR', block ? -2.2 : -1.98 + bob);
    this.rot('head', block ? 0.32 : 0.12);
    if (this.blend > 0.25) return;
    // Standing: sideways on, left foot ahead, bouncing
    this.rot('spine', block ? 0.28 : 0.14, -0.3);
    this.rot('hips', 0, -0.2);
    this.rot('thighL', -0.42 + bob, 0, 0.06);
    this.rot('shinL', 0.42 - bob);
    this.rot('thighR', 0.12 + bob, 0, -0.1);
    this.rot('shinR', 0.32 - bob);
    this.bones[B.hips].position.y = JOINT.hips[1] - 0.045 + bob * 0.4;
  }

  /**
   * One blow, `t` from 0 to 1: drawing back, out, and home again. It arrives where `out` is largest, at about 0.4, as in `MOVES`. The whole body goes
   * with it: it winds up away from the fist, then hips and shoulders turn into it and the weight goes onto the front foot. The angles of the arm at
   * `out` = 1 are solved so that the fist is on the middle line at the height of the other's face; a test holds on to that.
   */
  blow(t: number, move: Move): void {
    if (this.brolly) this.fold();
    if (move === 'kick') return this.boot(t);
    this.guard();
    const back = Math.sin(Math.min(1, t / 0.26) * Math.PI);
    // Slow start, fast end, a moment of standing still where it hits
    const out = t < 0.16 ? 0 : t < 0.4 ? ((t - 0.16) / 0.24) ** 1.7 : t < 0.52 ? 1 : Math.max(0, Math.cos(((t - 0.52) / 0.44) * (Math.PI / 2)));
    const at = this.bones[B.hips].position;
    // A step: front knee bent, back leg stretched
    at.z = out * 0.13 - back * 0.05;
    at.y -= out * 0.06;
    this.rot('thighL', -0.45 - out * 0.4, 0, 0.06);
    this.rot('shinL', 0.42 + out * 0.3);
    this.rot('thighR', 0.12 + out * 0.42, 0, -0.1);
    this.rot('shinR', 0.32 - out * 0.12);
    if (move === 'jab') {
      this.rot('armL', -0.85 - out * 1.41 + back * 0.35, 0.25 - out * 0.32, 0.1 + out * 0.42);
      this.rot('foreL', -1.85 + out * 1.51 - back * 0.25);
      this.rot('spine', 0.14 + out * 0.16, -0.3 + back * 0.2 - out * 0.5);
      this.rot('head', 0.1, 0.25 * out);
    } else if (move === 'cross') {
      this.rot('armR', -0.62 - out * 2 + back * 0.6, -0.25 + out * 0.4, -0.1 - out * 0.61 - back * 0.2);
      this.rot('foreR', -1.98 + out * 1.64);
      this.rot('spine', 0.14 + out * 0.22, -0.3 - back * 0.35 + out * 1.2);
      this.rot('hips', 0, -0.2 - back * 0.15 + out * 0.6);
      this.rot('head', 0.1, -0.6 * out);
    } else if (move === 'hook') {
      // Elbow up, the fist comes round from the side
      this.rot('armL', -1.15 - out * 1.55, 1.1 * back - out * 0.26, 0.35 + out * 0.48 + back * 0.6);
      this.rot('foreL', -1.55 - out * 0.2);
      this.rot('spine', 0.14 + out * 0.08, -0.3 + back * 0.75 - out * 1.05);
      this.rot('hips', 0, -0.2 + back * 0.2 - out * 0.45);
      this.rot('head', 0.05, 0.5 * out);
    } else {
      // Down first, then up from the legs
      const down = Math.sin(Math.min(1, t / 0.36) * Math.PI);
      at.y += out * 0.14 - down * 0.17;
      this.rot('armR', 0.5 * down - out * 0.44, -0.37 * out, -0.07);
      this.rot('foreR', -1.7 - out * 0.25);
      this.rot('spine', 0.14 + down * 0.45 - out * 0.32, -0.3 - down * 0.3 + out * 0.95);
      this.rot('hips', 0, -0.2 + out * 0.45);
      this.rot('thighL', -0.45 - down * 0.35, 0, 0.06);
      this.rot('shinL', 0.42 + down * 0.65);
      this.rot('shinR', 0.32 + down * 0.6 - out * 0.25);
    }
  }

  /** Front kick into the belly: the knee comes up, the hip pushes the foot out, the body leans back and the arms balance. */
  private boot(t: number): void {
    this.guard();
    const up = Math.sin(Math.min(1, Math.max(0, t / 0.82)) * Math.PI);
    const out = t < 0.22 ? 0 : t < 0.42 ? ((t - 0.22) / 0.2) ** 1.5 : t < 0.52 ? 1 : Math.max(0, 1 - (t - 0.52) / 0.24);
    this.rot('thighR', 0.12 - up * 1.62, 0, -0.04);
    this.rot('shinR', 0.32 + up * 1.65 - out * 1.85);
    this.rot('spine', 0.14 - out * 0.55, -0.1 + out * 0.3);
    this.rot('hips', -out * 0.12, out * 0.3);
    this.rot('head', 0.35 * out);
    this.rot('thighL', -0.2 + out * 0.3, 0, 0.05);
    this.rot('shinL', 0.42 - out * 0.3);
    this.rot('armL', -0.85 + out * 0.35, 0.25, 0.12 + out * 0.6);
    this.rot('armR', -0.62 + out * 1.1, -0.25, -0.12 - out * 0.5);
    this.bones[B.hips].position.z = out * 0.12;
  }

  /** What a hit does to the body; `k` goes from 1 to 0. The head snaps away from the fist, a kick folds the belly, the feet step back. */
  hurt(k: number, by: Move = 'cross'): void {
    // There at once, and slowly back
    const snap = k > 0.85 ? 0.75 + (1 - k) * 1.67 : Math.sin((k / 0.85) * (Math.PI / 2));
    const at = this.bones[B.hips].position;
    at.z = -0.12 * snap;
    if (by === 'kick') {
      this.rot('spine', 1.05 * snap);
      this.rot('head', -0.3 * snap);
      at.y = JOINT.hips[1] - 0.12 * snap;
      for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
        this.rot(`arm${side}`, -0.75 * snap, 0, sign * 0.12);
        this.rot(`fore${side}`, -1.65 * snap, 0, -sign * 0.55 * snap);
        this.rot(`shin${side}`, 0.75 * snap);
        this.rot(`thigh${side}`, -0.55 * snap);
      }
      return;
    }
    const up = by === 'uppercut', side = by === 'hook' ? 1 : by === 'cross' ? -0.7 : 0.25;
    this.rot('head', (up ? -0.95 : by === 'jab' ? -0.55 : -0.35) * snap, -side * 1.05 * snap, side * 0.4 * snap);
    this.rot('spine', (up ? -0.5 : -0.3) * snap, -side * 0.6 * snap, side * 0.16 * snap);
    this.rot('armL', -0.55 * snap, 0, 0.2 + 0.65 * snap);
    this.rot('foreL', -1 * snap - 0.2);
    this.rot('armR', -0.3 * snap, 0, -0.2 - 0.6 * snap);
    this.rot('foreR', -0.95 * snap - 0.2);
    this.rot('thighL', -0.35 * snap, 0, 0.08);
    this.rot('shinL', 0.4 * snap);
    this.rot('thighR', 0.5 * snap, 0, -0.1);
    this.rot('shinR', 0.35 * snap);
  }

  /** Some bones go over to a gesture (Gestures.ts), `k` 0 … 1 how far. Laid over standing, walking or sitting. */
  gesture(part: Part, k: number): void {
    for (const [bone, [x, y, z]] of Object.entries(part) as [BoneName, [number, number, number]][]) {
      const r = this.bones[B[bone]].rotation;
      r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k);
    }
    this.raise();
  }

  private mobile: THREE.Mesh | null = null;

  /** A telephone in the right hand. */
  phone(on: boolean): void {
    if (!on && !this.mobile) return;
    if (!this.mobile) {
      this.mobile = new THREE.Mesh(PHONE, sharedPhone);
      this.mobile.add(new THREE.Mesh(SCREEN, sharedScreen));
      this.mobile.position.set(0.015, -0.33, 0.035);
      this.hold(this.mobile);
    }
    this.mobile.visible = on;
  }

  /** The head turns towards something, and the shoulders a little with it: `yaw` to the left, `pitch` down. Laid over everything else. */
  lookAt(yaw: number, pitch = 0): void {
    this.bones[B.head].rotation.y += yaw * 0.78;
    this.bones[B.head].rotation.x += pitch;
    this.bones[B.spine].rotation.y += yaw * 0.22;
  }

  /** Hands behind the back; `k` 0 … 1 is how far they have been drawn there. Laid over standing or walking. */
  cuffed(k: number): void {
    const pull = Math.sin(Math.min(1, k) * Math.PI);
    this.rot('armL', 0.62 * k, -0.5 * k, 0.1 + 0.1 * pull);
    this.rot('foreL', -0.32 * k, 0, -0.95 * k);
    this.rot('armR', 0.62 * k, 0.5 * k, -0.1 - 0.1 * pull);
    this.rot('foreR', -0.32 * k, 0, 0.95 * k);
    this.bones[B.spine].rotation.x += 0.2 * k;
    this.bones[B.head].rotation.x += 0.22 * k;
  }

  /** Both hands on somebody's wrists right in front, then one hand on their arm. Laid over standing or walking. `k` 0 … 1 as in `cuffed`. */
  seize(k: number, lead: boolean): void {
    this.rot('armR', -0.7 * k, 0.2 * k, 0.05);
    this.rot('foreR', -0.55 * k);
    this.rot('armL', lead ? -0.95 * k : -0.7 * k, -0.2 * k, 0.05);
    this.rot('foreL', lead ? -0.35 * k : -0.55 * k);
    this.bones[B.spine].rotation.x += lead ? 0.05 : 0.18 * k;
  }

  private steel: THREE.Mesh[] | null = null;

  /** Handcuffs on both wrists. */
  handcuffs(on: boolean): void {
    if (on && !this.steel) {
      const metal = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.8, roughness: 0.28 });
      const ring = new THREE.TorusGeometry(0.043, 0.0095, 6, 14).rotateX(Math.PI / 2);
      this.steel = (['foreL', 'foreR'] as const).map((bone) => {
        const m = new THREE.Mesh(ring, metal);
        m.position.set(0, -0.235, 0);
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 4, 8), metal);
        link.position.set(bone === 'foreL' ? -0.055 : 0.055, 0, -0.01);
        m.add(link);
        this.bones[B[bone]].add(m);
        return m;
      });
    }
    for (const m of this.steel ?? []) m.visible = on;
  }

  /** On the way to the ground and lying there; `k` 0 … 1 is how far down, the root is tipped by the caller. */
  fall(k: number): void {
    if (this.brolly) this.fold();
    this.blend = 0;
    this.bones[B.hips].position.z = 0;
    const fly = Math.sin(k * Math.PI), lie = k * k;
    this.rot('hips', 0);
    this.rot('spine', 0.28 * fly - 0.02);
    this.rot('head', 0.55 * fly + 0.05 * lie, 0.5 * lie);
    this.rot('armL', -0.9 * fly, 0, 0.35 + 0.75 * lie);
    this.rot('foreL', -0.7 * fly - 0.55 * lie);
    this.rot('armR', -1.1 * fly, 0, -0.3 - 0.45 * lie);
    this.rot('foreR', -0.5 * fly - 0.9 * lie);
    this.rot('thighL', -0.7 * fly - 0.5 * lie, 0, 0.12);
    this.rot('shinL', 0.7 * fly + 0.9 * lie);
    this.rot('thighR', -0.5 * fly, 0, -0.16);
    this.rot('shinR', 0.5 * fly + 0.12 * lie);
  }

  /** Through the air and not of their own will: arms and legs all over the place. The root is turned by the caller. */
  flail(t: number): void {
    if (this.brolly) this.fold();
    this.blend = 0;
    this.bones[B.hips].position.set(0, JOINT.hips[1], 0);
    this.rot('hips', 0);
    this.rot('spine', -0.12 + Math.sin(t * 9) * 0.12);
    this.rot('head', -0.2, Math.sin(t * 7) * 0.3);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -1.1 + Math.sin(t * 15 + sign) * 0.9, 0, sign * (1 + Math.cos(t * 13) * 0.35));
      this.rot(`fore${side}`, -0.5 + Math.sin(t * 17 - sign) * 0.35);
      this.rot(`thigh${side}`, -0.45 + Math.sin(t * 11 + sign * 1.4) * 0.6, 0, sign * 0.28);
      this.rot(`shin${side}`, 0.6 + Math.sin(t * 12 - sign) * 0.45);
    }
  }

  /** Gets somebody by the collar, heaves them out and throws them behind: `t` 0 … 1. `way`: 1 throws to the left, -1 to the right. Laid over standing. */
  wrench(t: number, way: 1 | -1): void {
    const ease = THREE.MathUtils.smoothstep, reach = ease(t, 0, 0.28), pull = ease(t, 0.36, 0.62), swing = ease(t, 0.6, 0.78), rest = ease(t, 0.9, 1), on = 1 - rest;
    this.rot('spine', (0.55 * reach - 0.85 * pull + 0.35 * swing) * on, way * (-0.25 * pull + 1.05 * swing) * on);
    this.rot('head', (-0.2 * reach + 0.2 * pull) * on, way * 0.35 * swing * on);
    this.rot('hips', 0, way * 0.35 * swing * on);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, (-1.35 * reach + 0.35 * pull - 0.35 * swing) * on, 0, sign * (0.06 + 0.12 * swing) + way * 0.5 * swing * on);
      this.rot(`fore${side}`, (-0.25 * reach - 0.95 * pull + 0.95 * swing) * on);
    }
    // One foot forward, and the weight on the back leg while they heave
    this.rot('thighL', -0.45 * reach * on, 0, 0.08);
    this.rot('shinL', (0.35 * reach + 0.25 * pull) * on);
    this.rot('thighR', (0.28 * reach - 0.2 * pull) * on, 0, -0.1);
    this.rot('shinR', (0.12 * reach + 0.45 * pull) * on);
    this.bones[B.hips].position.y = JOINT.hips[1] - (0.05 * reach + 0.07 * pull) * on;
  }

  /** Asleep on the back: root is tipped over by the caller. One hand on the belly, one knee up, slow breath. */
  sleep(time: number): void {
    if (this.brolly) this.fold();
    this.asleep = true;
    const breath = Math.sin(time * 1.5) * 0.02;
    this.blend = 0;
    this.rot('hips', 0);
    this.rot('spine', 0.02 + breath);
    this.rot('head', 0.12 - breath, 0.5);
    this.rot('thighL', -0.75, 0, 0.08);
    this.rot('shinL', 1.3);
    this.rot('thighR', -0.04, 0, -0.03);
    this.rot('shinR', 0.06);
    this.rot('armL', -0.42 + breath, 0, 0.16);
    this.rot('foreL', -1.3, 0, -0.5);
    this.rot('armR', 0.35, 0, -0.32);
    this.rot('foreR', -0.12);
  }

  /**
   * In deep water. `flat` 0 treads water upright, 1 is the crawl; the root is tipped by the caller. `phase` turns the arms, one full circle
   * per stroke: forward through the water, back over it.
   */
  swim(phase: number, flat: number): void {
    if (this.brolly) this.fold();
    this.blend = 0;
    const s = Math.sin(phase), up = 1 - flat;
    this.rot('hips', 0, s * 0.2 * flat);
    this.rot('spine', 0.02, s * 0.12 * flat);
    this.rot('head', -0.75 * flat, 0);
    for (const [side, sign, ph] of [['L', 1, 0], ['R', -1, Math.PI]] as const) {
      const turn = ((phase + ph) % (Math.PI * 2)) - Math.PI;
      const above = Math.max(0, Math.sin(phase + ph + Math.PI));
      this.rot(`arm${side}`, turn * flat - up * 0.75, 0, sign * (0.12 + up * (0.55 + Math.sin(phase * 1.1) * 0.3)));
      this.rot(`fore${side}`, -(0.15 + above * 0.9) * flat - up * 0.5);
      const kick = Math.sin(phase * 3 + ph);
      this.rot(`thigh${side}`, kick * 0.2 * flat - up * (0.5 + Math.sin(phase + ph) * 0.35), 0, sign * 0.05);
      this.rot(`shin${side}`, 0.2 + Math.max(0, -kick) * 0.3 * flat + up * (0.7 + Math.cos(phase + ph) * 0.35));
    }
  }

  /** The catch across both hands in front of the belly, eyes on it. Laid over standing. */
  present(): void {
    this.rot('armR', -0.5, 0, 0.12);
    this.rot('foreR', -1.05, 0, 0.12);
    this.rot('armL', -0.5, 0, -0.12);
    this.rot('foreL', -1.05, 0, -0.12);
    this.rot('spine', -0.04);
    this.rot('head', 0.32);
  }

  /** The right hand holds the rod, the left one supports it or turns the crank of the reel. Laid over the walking pose. */
  angle(rod: RodPose): void {
    const { strain, swing } = rod;
    // Over the shoulder and forward again; leaning back against a strong fish
    this.rot('armR', -0.62 - strain * 0.3 - swing * 1.15, 0.05, 0.02 - swing * 0.2);
    this.rot('foreR', -1 - swing * 0.75);
    this.rot('spine', 0.03 - strain * 0.2 - swing * 0.12, 0);
    this.rot('thighL', -0.2 - strain * 0.22, 0, 0.05);
    this.rot('shinL', 0.2 + strain * 0.2);
    this.rot('thighR', 0.12 + strain * 0.1, 0, -0.07);
    this.rot('shinR', 0.1 + strain * 0.12);
    this.rot('armL', -0.75 - strain * 0.3 - swing * 0.85, 0, -0.1);
    if (rod.left) this.grasp(rod.left);
  }

  /** The left hand to a point in the world: the elbow bends as far as the distance asks for, and stays below. */
  private grasp(at: THREE.Vector3): void {
    this.root.updateWorldMatrix(true, true);
    const arm = this.bones[B.armL], fore = this.bones[B.foreL], to = this.bones[B.spine].worldToLocal(REACH.copy(at)).sub(arm.position);
    const fold = bend(fore.position.length(), 0.3, to.length(), 0), hand = PALM.set(0, -0.3, 0).applyAxisAngle(ACROSS, -fold).add(fore.position);
    fore.rotation.set(-fold, 0, 0);
    hand.applyQuaternion(arm.quaternion).normalize();
    arm.quaternion.premultiply(TURN.setFromUnitVectors(hand, to.normalize()));
  }

  /** Where a hand is right now, in the world. */
  hand(side: 'L' | 'R', out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.bones[B[`fore${side}`]].localToWorld(out.set(0, -0.3, 0.02));
  }

  /**
   * On a seat `seat` metres above the ground, feet on the floor. `talk` 0 … 1 moves the hands, `look` turns the head. The root stands on the
   * ground below the seat.
   */
  sit(time: number, seat: number, talk = 0, look = 0): void {
    this.asleep = false;
    this.talking = talk > 0.3;
    this.blend = 0;
    const hip = seat / this.root.scale.y + 0.09, breath = Math.sin(time * 1.4) * 0.012;
    this.bones[B.hips].position.set(0, hip + 0.03, 0);
    this.rot('hips', 0);
    this.rot('spine', 0.05 + breath + talk * 0.06, look * 0.25);
    this.rot('head', 0.04 - breath + talk * Math.sin(time * 5.2) * 0.05, look * 0.75, talk * Math.sin(time * 2.3) * 0.05);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`thigh${side}`, -1.47, 0, sign * 0.08);
      this.rot(`shin${side}`, 1.47 + sign * 0.06);
      // Hands in the lap, or in the air when there is something to tell
      const up = side === 'R' ? talk * (0.6 + Math.sin(time * 4.1) * 0.4) : talk * 0.3 * (1 + Math.sin(time * 3.3));
      this.rot(`arm${side}`, -0.5 - up * 0.35, 0, sign * 0.1);
      this.rot(`fore${side}`, -0.95 - up * 0.75, 0, -sign * 0.55 * (1 - up));
    }
    this.shelter(0.016, 0);
  }

  /** At the wheel of a car: legs to the pedals, hands on the rim. `turn` -1 … 1 is how far it is turned to the left. */
  drive(time: number, turn: number): void {
    if (this.brolly) this.fold();
    const { outside } = this;
    this.outside = false;
    this.sit(time, 0.47);
    this.outside = outside;
    this.rot('spine', -0.06 + Math.sin(time * 1.4) * 0.01, turn * 0.05);
    this.rot('head', 0.04, turn * 0.35 + Math.sin(time * 0.43) * 0.12);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`thigh${side}`, -1.42, 0, sign * 0.1);
      this.rot(`shin${side}`, 0.62);
      // One hand goes up the rim while the other comes down
      this.rot(`arm${side}`, -0.86 - turn * sign * -0.26, 0, sign * 0.06);
      this.rot(`fore${side}`, -0.62, 0, -sign * 0.28);
    }
  }

  /** The glass goes to the mouth, 0 … 1. Laid over sitting or standing. */
  drink(k: number): void {
    if (k <= 0) return;
    this.rot('armR', -0.55 - k * 0.65, 0.2 * k, -0.22 * k);
    this.rot('foreR', -0.95 - k * 1.25, 0, 0.35 * k);
    this.rot('head', -0.42 * k);
  }

  /** Forehead on the table: this one has had enough. After `sit`. */
  slump(k: number): void {
    this.rot('spine', 0.05 + k * 0.82, 0.12 * k);
    this.rot('head', 0.35 * k, 0.5 * k);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.5 - k * 1.05, 0, sign * 0.35 * k);
      this.rot(`fore${side}`, -0.95 - k * 0.5, 0, -sign * 0.75 * k);
    }
  }

  /** Talking with the hands while standing. Laid over the walking pose. */
  chat(time: number, talk: number): void {
    this.talking = talk > 0.3;
    this.rot('head', Math.sin(time * 4.7) * 0.05 * talk, Math.sin(time * 0.9) * 0.3);
    this.rot('armR', -0.35 - talk * (0.4 + Math.sin(time * 4) * 0.25), 0, -0.12);
    this.rot('foreR', -1.1 - talk * 0.5);
    this.rot('armL', -0.45, 0, 0.1);
    this.rot('foreL', -1.35, 0, -0.45);
    this.raise();
  }

  /** Put something into the right hand. */
  hold(thing: THREE.Object3D): void {
    this.bones[B.foreR].add(thing);
  }

  /** Hat, apron, instrument: moves with that part of the body. The origin is its joint. */
  attach(bone: 'head' | 'spine' | 'hips' | 'foreL' | 'foreR' | 'shinL' | 'shinR', thing: THREE.Object3D): void {
    this.bones[B[bone]].add(thing);
  }

  /** Both arms up against something heavy overhead, `k` 0 … 1 how high; knees give with every heave. Laid over standing. */
  lift(k: number, time: number): void {
    const heave = 0.5 + 0.5 * Math.sin(time * 3.2);
    this.rot('spine', 0.22 - k * 0.12 - heave * 0.06);
    this.rot('head', -0.3 * k);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -1.05 - k * 1.45 - heave * 0.12, 0, sign * 0.1);
      this.rot(`fore${side}`, -0.75 + heave * 0.35);
    }
    this.rot('thighL', -0.5 + heave * 0.15, 0, 0.05);
    this.rot('shinL', 0.55 - heave * 0.2);
    this.rot('thighR', 0.35 - heave * 0.1, 0, -0.05);
    this.rot('shinR', 0.25);
    this.bones[B.hips].position.y = JOINT.hips[1] - 0.07 + heave * 0.03;
  }

  /** Arms stretched out to the sides, knees a little bent: whoever keeps the balance, or holds two pillars. `lean` to the left, `strain` 0 … 1 trembles. */
  spread(time: number, lean: number, strain: number): void {
    const shiver = Math.sin(time * 31) * 0.025 * strain;
    this.rot('hips', 0, 0, -lean * 0.25);
    this.rot('spine', 0.08 + shiver, 0, -lean * 0.4);
    this.rot('head', -0.12 * strain, 0, lean * 0.3);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.12, 0, sign * (1.42 + shiver) + lean * 0.2);
      this.rot(`fore${side}`, -0.1, 0, sign * 0.1);
      this.rot(`thigh${side}`, -0.28, 0, sign * 0.2);
      this.rot(`shin${side}`, 0.42);
    }
    this.bones[B.hips].position.y = JOINT.hips[1] - 0.06;
  }

  /** Bent down to something heavy on the ground at 0, upright with it before the chest at 1. */
  bear(k: number, time: number): void {
    const low = 1 - k, shiver = Math.sin(time * 28) * 0.02 * Math.min(1, low * 3);
    this.rot('spine', 0.95 * low - 0.12 * k + shiver);
    this.rot('head', -0.55 * low);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`thigh${side}`, -1.35 * low - 0.06, 0, sign * (0.12 + 0.2 * low));
      this.rot(`shin${side}`, 1.75 * low + 0.1);
      this.rot(`arm${side}`, -0.95 * low - 0.75 * k, 0, sign * 0.12);
      this.rot(`fore${side}`, -0.25 * low - 1.05 * k, 0, -sign * 0.35);
    }
    this.bones[B.hips].position.y = JOINT.hips[1] - 0.42 * low;
  }

  /** Arms while walking with something: a flat box before the chest, a bin pushed ahead by its handle, or a brush cutter swung from side to side (`turn` -1 … 1). Laid over the walk. */
  carry(what: 'box' | 'bin' | 'cutter', turn = 0): void {
    if (what === 'cutter') {
      this.rot('spine', 0.12, turn * 0.3);
      this.rot('head', 0.22, turn * 0.15);
      this.rot('armR', -0.3, 0, -0.2);
      this.rot('foreR', -0.95, 0, 0.1);
      this.rot('armL', -0.62, 0, -0.12);
      this.rot('foreL', -0.8, 0, -0.35);
      return;
    }
    const box = what === 'box';
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, box ? -0.55 : -0.72, 0, sign * 0.08);
      this.rot(`fore${side}`, box ? -1.05 : -0.35, 0, -sign * 0.12);
    }
    if (!box) this.rot('spine', 0.2);
  }

  /** The right hand holds a torch where the eyes look, `down` radians below the horizon. Laid over walking. */
  shine(down: number): void {
    this.rot('armR', -0.32, 0, -0.1);
    this.rot('foreR', -1.22 + Math.max(-0.5, Math.min(0.5, down)));
  }

  /** A snowball: `t` 0 … 1 from behind the ear over the shoulder. Laid over walking. */
  pitch(t: number): void {
    const back = Math.min(1, t / 0.4), over = THREE.MathUtils.smoothstep(t, 0.4, 0.65), rest = THREE.MathUtils.smoothstep(t, 0.75, 1);
    this.rot('spine', -0.14 * back + 0.42 * over - 0.28 * rest, (-0.45 * back + 0.85 * over) * (1 - rest));
    this.rot('armR', (-1.9 * back - 0.25 * over) * (1 - rest * 0.85), 0, -0.55 * back * (1 - over));
    this.rot('foreR', (-1.85 * back + 1.6 * over) * (1 - rest));
    this.rot('armL', (-0.9 * back + 1.2 * over) * (1 - rest), 0, 0.15);
  }

  /** Me, me, me! Laid over sitting. */
  handUp(time: number): void {
    this.rot('armR', -2.95 + Math.sin(time * 7) * 0.08, 0, -0.12);
    this.rot('foreR', -0.12);
    this.rot('spine', -0.02, 0, 0.05);
  }

  /** Pen on the exercise book, eyes on it. Laid over sitting. */
  write(time: number): void {
    this.rot('spine', 0.24);
    this.rot('head', 0.3, Math.sin(time * 0.6) * 0.12);
    this.rot('armR', -0.85 + Math.sin(time * 5) * 0.02, 0, 0.12 + Math.sin(time * 0.9) * 0.08);
    this.rot('foreR', -0.95 + Math.sin(time * 7.3) * 0.03, 0, 0.35);
    this.rot('armL', -0.8, 0, -0.1);
    this.rot('foreL', -1.02, 0, -0.55);
  }

  /** Writes on a board at eye level. Laid over standing. */
  chalk(time: number): void {
    this.rot('armR', -1.75 + Math.sin(time * 6) * 0.06, 0, 0.1 - Math.sin(time * 0.8) * 0.3);
    this.rot('foreR', -0.55 + Math.sin(time * 9) * 0.05);
    this.rot('head', -0.12);
  }

  /** From the plate to the mouth and back, `k` 0 … 1. Laid over sitting. */
  spoon(k: number): void {
    const up = Math.sin(Math.min(1, k * 1.25) * Math.PI);
    this.rot('spine', 0.2 - up * 0.04);
    this.rot('head', 0.26 - up * 0.2);
    this.rot('armR', -0.62 - up * 0.3, 0, 0.05 + up * 0.3);
    this.rot('foreR', -0.95 - up * 1.2, 0, 0.3 + up * 0.35);
    this.rot('armL', -0.72, 0, -0.05);
    this.rot('foreL', -1.05, 0, -0.5);
  }

  /** Scissors and comb around the head of whoever sits in front. Laid over standing. */
  snip(time: number): void {
    const round = Math.sin(time * 0.9) * 0.25;
    this.rot('spine', 0.14, round * 0.4);
    this.rot('head', 0.3);
    this.rot('armR', -1.1 + Math.sin(time * 2.1) * 0.08, 0, 0.1 + round);
    this.rot('foreR', -0.75 + Math.sin(time * 9) * 0.06, 0, 0.25);
    this.rot('armL', -1.05, 0, -0.1 + round);
    this.rot('foreL', -0.8 + Math.sin(time * 2.1) * 0.12, 0, -0.3);
  }

  /** Flat on a stretcher, hands on the belly. The root is laid down by whoever carries it. */
  stretched(): void {
    this.blend = 0;
    this.bones[B.hips].position.set(0, JOINT.hips[1], 0);
    for (const b of ['hips', 'spine', 'thighL', 'thighR', 'shinL', 'shinR'] as const) this.rot(b, 0);
    this.rot('head', 0.1);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, 0.12, 0, sign * 0.2);
      this.rot(`fore${side}`, -0.6, 0, sign * -0.85);
    }
  }

  /** Both hands down at the handles of a stretcher. Laid over walking. */
  porter(): void {
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, 0.06, 0, sign * 0.1);
      this.rot(`fore${side}`, -0.22);
    }
  }

  /** Stirs the pot and fills plates. Laid over standing. */
  ladle(time: number): void {
    this.rot('spine', 0.16);
    this.rot('head', 0.12, Math.sin(time * 0.5) * 0.4);
    this.rot('armR', -0.75 + Math.sin(time * 1.7) * 0.14, 0, 0.1 + Math.cos(time * 1.7) * 0.16);
    this.rot('foreR', -0.75);
    this.rot('armL', -0.5, 0, 0.05);
    this.rot('foreL', -1, 0, -0.3);
  }

  /** Look at these: both biceps, then one after the other, then the fists together in front of the belly. `t` in seconds from the beginning, over in `FLEX`. Laid over standing. */
  flex(t: number): void {
    const k = Math.min(1, t * 3.5, Math.max(0, FLEX - t) * 3.5), pump = Math.sin(t * 9) * 0.09, turn = t > 1.7 && t < 3.3 ? Math.sin((t - 1.7) * 3.9) : 0, low = THREE.MathUtils.smoothstep(t, 3.3, 3.6);
    this.rot('spine', -0.08 * k + low * 0.3 * k, turn * 0.4 * k);
    this.rot('head', -0.06 * k, turn * 0.75 * k);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      // The one he looks at goes up, the other rests on the hip
      const rest = Math.max(0, -turn * sign), up = (1 - rest) * (1 - low);
      this.rot(`arm${side}`, (-0.12 - low * 0.55) * k, 0, sign * k * (1.62 * up + 0.75 * rest + 0.5 * low));
      this.rot(`fore${side}`, -low * 0.9 * k, 0, sign * k * ((1.85 + pump) * up - 1.7 * rest - (1.25 + pump) * low));
    }
  }

  /** Folk dance: hands on the hips, a hop on every beat, knees up in turn. Arms up while `cheer`. */
  dance(time: number, cheer = false): void {
    const beat = time * 7.2, hop = Math.abs(Math.sin(beat / 2)), left = Math.sin(beat / 2) > 0;
    this.rot('hips', 0, Math.sin(beat / 4) * 0.22);
    this.rot('spine', 0.02, -Math.sin(beat / 4) * 0.12);
    this.rot('head', -0.05, 0, Math.sin(beat / 4) * 0.08);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      const up = (side === 'L') === left ? hop : 0;
      this.rot(`thigh${side}`, -up * 0.75, 0, sign * 0.06);
      this.rot(`shin${side}`, 0.12 + up * 1.05);
      if (cheer) {
        this.rot(`arm${side}`, -2.55, 0, sign * (0.35 + hop * 0.15));
        this.rot(`fore${side}`, -0.45);
      } else {
        this.rot(`arm${side}`, 0.25, 0, sign * 0.72);
        this.rot(`fore${side}`, -0.45, 0, -sign * 1.5);
      }
    }
    this.bones[B.hips].position.y = JOINT.hips[1] - 0.05 + hop * 0.07;
  }

  /** Take up a pose from outside, such as a figure of a dance (Moves.ts). */
  take({ turn, x, y }: Pose): void {
    for (const [bone, t] of Object.entries(turn) as [BoneName, [number, number, number]][]) this.rot(bone, ...t);
    this.bones[B.hips].position.set(x, JOINT.hips[1] + y, 0);
  }

  /** Rock and roll, alone or in a row; `from`: with which figure of the routine to begin. */
  groove(time: number, from = 0): void {
    this.take(groove(time, from));
  }

  /** Playing the accordion or, with the right hand low, the bass. Laid over standing. */
  play(time: number, low = false): void {
    const pull = Math.sin(time * 3.6);
    this.rot('head', 0.12, Math.sin(time * 0.8) * 0.25, pull * 0.05);
    if (low) {
      this.rot('armL', -1.55, 0, 0.35);
      this.rot('foreL', -1.55 + Math.sin(time * 2) * 0.12);
      this.rot('armR', -0.55 + Math.sin(time * 7.2) * 0.06, 0, -0.18);
      this.rot('foreR', -0.65 + Math.sin(time * 7.2) * 0.16);
      return;
    }
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.32, 0, sign * (0.32 + pull * 0.07));
      this.rot(`fore${side}`, -1.5, 0, -sign * (0.42 - pull * 0.1));
    }
  }

  /** Microphone at the mouth, the other arm out to the people. Laid over standing. */
  sing(time: number): void {
    this.talking = true;
    const sway = Math.sin(time * 1.9);
    this.rot('hips', 0, sway * 0.12, sway * 0.04);
    this.rot('spine', -0.04, 0, -sway * 0.05);
    this.rot('head', -0.12 + Math.sin(time * 3.8) * 0.05, sway * 0.2);
    this.rot('armR', -1.0, 0, -0.16);
    this.rot('foreR', -2.05, 0, 0.5);
    this.rot('armL', -0.7 - Math.sin(time * 0.8) * 0.55, 0, 0.55);
    this.rot('foreL', -0.5);
  }

  /** Guitar: left hand up on the neck, right hand over the strings. Laid over standing. */
  strum(time: number): void {
    const down = Math.sin(time * 12.5);
    this.rot('head', 0.16 + Math.abs(Math.sin(time * 6.2)) * 0.1, 0.25);
    this.rot('armL', -0.62, 0, 0.5);
    this.rot('foreL', -1.45, 0, 0.1 + Math.sin(time * 1.6) * 0.06);
    this.rot('armR', -0.12, 0, -0.34);
    this.rot('foreR', -1.35 + down * 0.1, 0, 0.72);
  }

  /** Standing at a keyboard. Laid over standing. */
  keys(time: number): void {
    this.rot('head', 0.2 + Math.abs(Math.sin(time * 3.4)) * 0.08, Math.sin(time * 0.7) * 0.3);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.45, 0, sign * (0.12 + Math.sin(time * 1.7 + sign) * 0.1));
      this.rot(`fore${side}`, -1.08 + Math.sin(time * 9 + sign * 1.6) * 0.08);
    }
  }

  /** At the drums. Laid over standing; the stool is out of sight behind them. */
  drum(time: number): void {
    this.rot('head', Math.abs(Math.sin(time * 6.3)) * 0.16);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      const hit = Math.max(0, Math.sin(time * 12.5 + (side === 'L' ? 0 : 2.2)));
      this.rot(`arm${side}`, -0.6 - hit * 0.35, 0, sign * 0.3);
      this.rot(`fore${side}`, -0.95 - hit * 0.5, 0, -sign * 0.2);
    }
  }

  /** One soft swing of the willow whip at the skirt or the legs, `t` 0 … 1. Laid over standing. */
  swish(t: number): void {
    // Back over the shoulder, down in a fifth of the time, and softly to rest
    const ease = (from: number, to: number) => THREE.MathUtils.smoothstep(t, from, to);
    const back = ease(0, 0.3) * (1 - ease(0.3, 0.48)), down = ease(0.3, 0.48) * (1 - ease(0.6, 1));
    this.rot('armR', -0.95 - back * 1.35 + down * 0.35, -0.35 + down * 0.75, -0.3 - back * 0.25);
    this.rot('foreR', -1.1 - back * 0.75 + down * 0.95);
    this.rot('spine', 0.06 - back * 0.1 + down * 0.2, -back * 0.4 + down * 0.35);
  }

  /** Clapping the hands. Laid over standing. */
  clap(time: number): void {
    const open = Math.abs(Math.sin(time * 6));
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.75, 0, sign * (0.05 + open * 0.12));
      this.rot(`fore${side}`, -1.15, 0, -sign * (0.62 - open * 0.3));
    }
  }

  /** Face in the hands, shoulders shaking. Laid over standing. */
  weep(time: number): void {
    const sob = Math.sin(time * 8) * 0.03;
    this.rot('spine', 0.22 + sob);
    this.rot('head', 0.42 + sob);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.95, 0, sign * 0.02);
      this.rot(`fore${side}`, -2.1, 0, -sign * 0.38);
    }
  }

  /** Kick; `t` from 0 to 1. Laid over the walking pose. */
  kick(t: number): void {
    const out = Math.sin(t * Math.PI);
    this.rot('thighR', 0.5 - out * 1.7, 0, -0.04);
    this.rot('shinR', 0.9 * (1 - out));
    this.rot('armL', -0.7 * out, 0, 0.3);
    this.rot('armR', 0.5 * out, 0, -0.3);
  }

  /** Slide tackle: on the hip with the right leg stretched out in front and the left one folded; `k` 0 is upright, 1 down on the grass. */
  slideTackle(k: number): void {
    this.blend = 0;
    this.bones[B.hips].position.set(0, JOINT.hips[1] + (0.17 - JOINT.hips[1]) * k, 0);
    this.rot('hips', -0.75 * k, 0, 0.22 * k);
    this.rot('spine', 0.18 * k, 0, -0.1 * k);
    this.rot('head', 0.45 * k);
    this.rot('thighR', -0.8 * k, 0, -0.08 * k);
    this.rot('shinR', 0.08);
    // Turned so that the shin lies flat under the other leg
    this.rot('thighL', -0.8 * k, 1.35 * k, 0.12 * k);
    this.rot('shinL', 1.7 * k);
    this.rot('armR', 0.75 * k, 0, -0.35 - 0.5 * k);
    this.rot('foreR', -0.35);
    this.rot('armL', -0.7 * k, 0, 0.3 + 0.8 * k);
    this.rot('foreL', -0.5);
  }

  /** On both knees after a goal, leaning back with the arms thrown up; `k` 0 is upright, 1 on the knees. */
  kneel(k: number): void {
    this.blend = 0;
    this.bones[B.hips].position.set(0, JOINT.hips[1] + (0.47 - JOINT.hips[1]) * k, 0);
    this.rot('hips', -0.25 * k);
    this.rot('spine', -0.18 * k);
    this.rot('head', -0.3 * k);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`thigh${side}`, 0.12 * k, 0, sign * 0.16 * k);
      this.rot(`shin${side}`, 1.62 * k + 0.05);
      this.rot(`arm${side}`, -2.5 * k, 0, sign * 0.55 * k);
      this.rot(`fore${side}`, -0.25);
    }
  }

  /** Hands folded, head bowed; `knees`: in the pew, on the kneeler. */
  pray(knees: boolean): void {
    if (knees) this.kneel(1);
    this.rot('hips', 0);
    this.rot('spine', 0.1);
    this.rot('head', 0.3);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.62, 0, sign * -0.06);
      this.rot(`fore${side}`, -1.35, 0, sign * -0.62);
    }
  }

  /** The priest at the altar: arms open, now and then raised. */
  bless(time: number): void {
    const up = Math.max(0, Math.sin(time * 0.35)) * 0.5;
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.75 - up, 0, sign * 0.42);
      this.rot(`fore${side}`, -1.05 + up * 0.4, 0, sign * 0.1);
    }
  }

  /** Squatting over something on the ground, both hands busy: children in the sand. */
  dig(time: number): void {
    this.crouch(1);
    this.rot('spine', 0.42);
    this.rot('head', 0.2, Math.sin(time * 0.5) * 0.3);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.75 + Math.sin(time * 4 + sign) * 0.22, 0, sign * 0.1);
      this.rot(`fore${side}`, -0.35);
    }
  }

  /** Both hands forward on a handlebar, laid over walking. */
  steer(): void {
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, -0.62, 0, sign * 0.12);
      this.rot(`fore${side}`, -0.55);
    }
  }

  /** Arms spread like the wings of a plane, laid over running. */
  plane(time: number): void {
    const tilt = Math.sin(time * 3.2) * 0.28;
    this.rot('spine', 0.16, 0, tilt);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      this.rot(`arm${side}`, 0, 0, sign * 1.5);
      this.rot(`fore${side}`, -0.06);
    }
  }

  /** Sit or stand on a two-wheeler and move with it. */
  mount(seat: Seat): void {
    if (this.brolly) this.fold();
    this.blend = 0;
    this.bones[B.hips].position.set(0, JOINT.hips[1], 0);
    // Standing still, one foot is on the ground
    const rest = 1 - THREE.MathUtils.smoothstep(Math.abs(seat.speed), 0.3, 1.9), on = seat.mounted;
    if (seat.pose === 'scooter') this.scoot(seat, rest);
    else this.ride(seat, rest);
    if (on < 1) this.swingOver(on, seat);
    this.holdOn(seat);
    const side = (1 - THREE.MathUtils.smoothstep(on, 0.25, 0.95)) * 0.5 + (seat.seatX ?? 0);
    this.root.position.set(side, 0, seat.seatZ).applyEuler(seat.frame.rotation).add(seat.frame.position);
    this.root.rotation.copy(seat.frame.rotation);
  }

  /** Getting on: standing on the left with both hands on the bar, then the right leg goes back and over the saddle. */
  private swingOver(k: number, seat: Seat): void {
    const sit = THREE.MathUtils.smoothstep(k, 0.3, 1), swing = Math.sin(THREE.MathUtils.clamp((k - 0.15) / 0.8, 0, 1) * Math.PI);
    const mix = (bone: BoneName, x: number, z: number) => {
      const r = this.bones[B[bone]].rotation;
      this.rot(bone, x + (r.x - x) * sit, r.y * sit, z + (r.z - z) * sit);
    };
    const at = this.bones[B.hips].position;
    at.y = JOINT.hips[1] - 0.03 + (at.y - JOINT.hips[1] + 0.03) * sit + swing * 0.05;
    at.z *= sit;
    mix('spine', 0.3, 0);
    mix('thighL', -0.12, 0.04);
    mix('shinL', 0.16, 0);
    mix('thighR', 0.05, -0.04);
    mix('shinR', 0.12, 0);
    if (seat.pose === 'scooter') return;
    const leg = this.bones[B.thighR].rotation;
    this.rot('thighR', leg.x + swing * 0.75, 0, leg.z - swing * 1.15);
    this.bones[B.shinR].rotation.x += swing * 0.75;
    this.bones[B.spine].rotation.z += swing * 0.16;
  }

  /** Both hands on the bar, wherever it is turned; call once hips and spine are in place. */
  private holdOn({ grip, turn }: Seat): void {
    const s = this.root.scale.y, lean = this.bones[B.spine].rotation.x, up = JOINT.armL[1] - JOINT.spine[1];
    const y = grip.y / s + 0.02 - (this.bones[B.hips].position.y + JOINT.spine[1] - JOINT.hips[1] + Math.cos(lean) * up);
    for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
      const z = (grip.ahead - sign * grip.x * Math.sin(turn)) / s - this.bones[B.hips].position.z - Math.sin(lean) * up;
      const [line, fold] = reach(0.287, 0.3, z, y), elbow = bend(0.287, 0.3, z, y);
      // The hand hangs 24 cm from the middle by itself; the rest is spread or drawn in
      const out = Math.asin(THREE.MathUtils.clamp(((grip.x * Math.cos(turn)) / s - 0.236) / (0.287 + 0.3 * Math.cos(elbow)), -0.5, 0.5));
      this.rot(`arm${side}`, fold - line - lean, 0, sign * out);
      this.rot(`fore${side}`, -elbow);
    }
  }

  /** One leg from the hip joint to a sole at `x` to the side, `y` above the ground and `z` ahead of the root. All in metres of the world. */
  private leg(side: 'L' | 'R', x: number, y: number, z: number, roll = 0): void {
    const s = this.root.scale.y, hips = this.bones[B.hips].position, sign = side === 'L' ? 1 : -1;
    // Thigh and shin end at the ankle, 5 cm above the sole
    const down = hips.y + JOINT.thighL[1] - JOINT.hips[1] - y / s - 0.05, ahead = z / s - hips.z, out = x / s - JOINT.thighL[0];
    const long = Math.hypot(down, out);
    const [line, fold] = reach(0.42, 0.45, ahead, -long);
    this.rot(`thigh${side}`, -(line + fold), 0, sign * Math.atan2(out, down) - roll);
    this.rot(`shin${side}`, bend(0.42, 0.45, ahead, -long));
  }

  /** Standing on a deck, one foot ahead of the other, hands on the bar, knees soft. */
  private scoot({ saddle: deck, steer, frame, speed }: Seat, rest: number): void {
    const s = this.root.scale.y, roll = frame.rotation.z, crouch = 0.05 + Math.min(0.05, Math.abs(speed) * 0.005);
    this.bones[B.hips].position.y = (deck * (1 - rest * 0.55)) / s + JOINT.hips[1] - crouch;
    this.rot('hips', 0, 0.25 * (1 - rest));
    this.rot('spine', 0.1 + Math.min(0.1, Math.abs(speed) * 0.01), -0.2 * (1 - rest), -roll * 0.4);
    this.rot('head', -0.08, steer * 0.3 - 0.05, -roll * 0.4);
    // The rear foot stands behind the front one; at a halt the left one is on the ground
    this.leg('L', 0.03 + rest * 0.2, deck * (1 - rest), 0.16 - rest * 0.02);
    this.leg('R', 0.03, deck, -0.15);
  }

  /** Seated on a two-wheeler; root origin stays on the ground below the saddle. */
  private ride({ pose, saddle, crank, steer, pegs, speed, frame }: Seat, rest: number): void {
    const s = this.root.scale.y, moto = pose === 'moto', roll = frame.rotation.z, fast = Math.min(1, Math.abs(speed) / 24);
    const push = moto ? 0 : Math.sin(crank) * (1 - rest);
    const at = this.bones[B.hips].position;
    at.y = saddle / s + 0.1;
    if (!moto) {
      // Off the saddle and astride the frame at a halt
      at.y += (0.9 - at.y) * rest;
      at.z = 0.16 * rest;
    }
    // Short arms have to come closer to the bar
    const lean = moto ? 0.16 + fast * 0.24 + Math.max(0, 1 - s) * 1.2 : 0.4 - rest * 0.14;
    this.rot('hips', 0, 0, push * 0.035);
    // The body leans less than the machine, and the eyes stay level
    this.rot('spine', lean, steer * 0.12, -roll * 0.3 - push * 0.05);
    this.rot('head', -lean * 0.8, steer * 0.35, -roll * 0.5 + push * 0.02);
    for (const [side, sign, ph] of [['L', 1, 0], ['R', -1, Math.PI]] as const) {
      const foot = moto ? pegs : { x: 0.12, y: pegs.y - Math.cos(crank + ph) * -0.17, z: pegs.z + Math.sin(crank + ph) * 0.17 };
      const down = side === 'L' ? rest : 0;
      // The ground under a leaning machine is a little closer on that side
      const x = foot.x + (0.27 - foot.x) * down, y = foot.y * (1 - down) - Math.sin(roll) * 0.27 * down * -sign, z = foot.z + (at.z * s + 0.08 - foot.z) * down;
      this.leg(side, x, y, z);
      // Knees at the tank
      if (moto && !down) this.bones[B[`thigh${side}`]].rotation.z += sign * 0.05;
    }
  }
}

const pick = <T,>(list: readonly T[], r: number): T => list[Math.floor(r * list.length) % list.length];

/** A plausible villager; `i` seeds the variation. */
export function villagerLook(i: number): Look {
  const r = (k: number) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const female = i % 2 === 1;
  const old = r(1) < 0.35;
  const hair = old ? pick([0xb8b4ac, 0x8d8a84, 0xd9d6cf], r(2)) : pick([0x2b1d14, 0x4b3322, 0x6b4a2c, 0x1c1614, 0xa57c48, 0x7c3f22], r(2));
  const top = pick([0x7b2f32, 0x2f4a6b, 0x55613c, 0x8a8378, 0x32363d, 0xb9b2a2, 0x4c6d7c, 0xa8683c, 0xd8d5cc, 0x6a4a6e], r(3));
  return {
    build: female ? 'f' : 'm',
    height: (female ? 1.65 : 1.78) + (r(4) - 0.5) * 0.14,
    girth: (old ? 1.08 : 0.97) + r(5) * 0.16,
    skin: pick([0xe3b594, 0xd9a582, 0xecc3a5, 0xcf9a76], r(6)),
    hair,
    hairStyle: female ? (old ? pick(['scarf', 'bun', 'short'] as const, r(7)) : pick(['long', 'bun', 'long'] as const, r(7))) : pick(old ? (['cap', 'bald', 'short'] as const) : (['short', 'short', 'cap'] as const), r(7)),
    top,
    accent: pick([0x3a4a39, 0x7a2e2b, 0x27364d, 0xc9bfa8, 0x4a4038], r(8)),
    sleeves: r(9) < 0.45 ? 'short' : 'long',
    bottoms: pick([0x2c3a52, 0x3d4a61, 0x26282c, 0x5a5243, 0x6d675b], r(10)),
    lower: female && old ? 'skirt' : r(11) < 0.15 ? 'shorts' : 'trousers',
    shoes: pick([0x2a211b, 0x1b1b1d, 0xdeddd8, 0x5a3f2b], r(12)),
    beard: !female && r(13) < 0.3,
    glasses: false,
  };
}

export const PLAYER_LOOK: Look = {
  build: 'm', height: 1.82, girth: 1.0, skin: 0xdba987, hair: 0x2a1c14, hairStyle: 'short', top: 0x2b3f5c, accent: 0xb8bcc2,
  sleeves: 'long', bottoms: 0x31415c, lower: 'trousers', shoes: 0xe4e2dc, beard: true, glasses: true,
};
