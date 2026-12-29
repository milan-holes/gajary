import * as THREE from 'three';
import type { Blob, Look } from './Humanoid';

/**
 * Heads for those who stand close: one surface with brow, eye sockets, nose, cheekbones, lips and chin, eyes that move, lids that close and a jaw that opens. Every person
 * gets features of their own from their look, the same ones each time. Sizes are those of an average adult head (23 cm high, eyes half way up, 62 mm apart), the rest was
 * shaped by eye. Nobody real is meant.
 */
export interface Features {
  /** Widths and lengths, 1 is average. */
  wide: number;
  jaw: number;
  nose: number;
  noseWide: number;
  hump: number;
  eyes: number;
  apart: number;
  lips: number;
  mouth: number;
  chin: number;
  brow: number;
  /** Corners of the mouth: down -1 … 1 up. */
  smile: number;
  old: number;
  stubble: number;
  freckles: boolean;
  iris: number;
}

const GREY = [0xb8b4ac, 0x8d8a84, 0xd9d6cf];
/** Shades of eyes; brown ones go with dark hair more often. */
const IRIS = { dark: [0x3c2413, 0x54351c, 0x2e1d12, 0x5d6b3a], light: [0x4d7494, 0x6b8f9e, 0x5c7a52, 0x6a4a28] };

export function features(l: Look): Features {
  let seed = (l.skin * 31 + l.hair * 17 + l.top * 7 + l.bottoms * 3 + Math.round(l.height * 1000) * 7919 + Math.round(l.girth * 100) * 104729) % 2147483647;
  const r = (): number => (seed = (seed * 48271 + 11) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) r();
  const around = (by: number): number => 1 + (r() + r() - 1) * by;
  const f = l.build === 'f', old = GREY.includes(l.hair) || l.hairStyle === 'scarf' ? 0.6 + r() * 0.4 : r() * 0.25, irises = l.hair < 0x505050 ? IRIS.dark : IRIS.light;
  return {
    wide: around(0.09) + (l.girth - 1) * 0.25, jaw: around(0.16) * (f ? 0.87 : 1) + (l.girth - 1) * 0.35, nose: around(0.3) + old * 0.12, noseWide: around(0.32) * (f ? 0.86 : 1), hump: Math.max(0, r() * 1.6 - 0.7),
    eyes: around(0.16) * (f ? 1.07 : 1), apart: around(0.08), lips: around(0.4) * (f ? 1.18 : 0.92) * (1 - old * 0.25), mouth: around(0.14), chin: around(0.5) * (f ? 0.75 : 1.1), brow: around(0.6) * (f ? 0.45 : 1.1),
    smile: r() * 1.5 - 0.55, old, stubble: f || l.beard ? 0 : Math.max(0, r() * 1.3 - 0.35), freckles: l.hair > 0x702000 && l.hair < 0xb07040 && r() < 0.7, iris: irises[Math.floor(r() * irises.length)],
  };
}

/** Rows of the skull from the crown to the throat: height, half width, half depth, middle. */
const SKULL: [number, number, number, number][] = [
  [1.787, 0.004, 0.005, -0.012], [1.783, 0.03, 0.038, -0.012], [1.775, 0.05, 0.061, -0.011], [1.757, 0.066, 0.082, -0.009], [1.728, 0.0755, 0.0945, -0.005], [1.695, 0.0775, 0.099, -0.001],
  [1.665, 0.0765, 0.0975, 0.001], [1.635, 0.0735, 0.092, 0.005], [1.605, 0.068, 0.083, 0.012], [1.58, 0.059, 0.069, 0.023], [1.562, 0.044, 0.05, 0.036], [1.553, 0.026, 0.03, 0.045], [1.549, 0.004, 0.005, 0.048],
];
const EYE_Y = 1.667, MOUTH = 1.5935;
/** Where the lids, the irises and the jaw turn, in the bind pose. */
export const FACE_JOINTS = { lids: [0, EYE_Y, 0.083], gaze: [0, EYE_Y, 0.083], jaw: [0, 1.632, 0.012] } as const;

const bell = (d: number, s: number): number => Math.exp(-(d * d) / (2 * s * s));
const smooth = (a: number, b: number, v: number): number => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

function skull(y: number): [number, number, number] {
  let i = 1;
  while (i < SKULL.length - 1 && SKULL[i][0] > y) i++;
  const at = (n: number) => SKULL[Math.max(0, Math.min(SKULL.length - 1, n))], [p, a, b, q] = [at(i - 2), at(i - 1), at(i), at(i + 1)], t = (a[0] - y) / (a[0] - b[0]);
  // Near the poles straight lines, elsewhere a soft curve through the rows
  const c = (k: 1 | 2 | 3) => (i < 3 || i > SKULL.length - 3 ? a[k] + (b[k] - a[k]) * t : 0.5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t * t * t));
  return [c(1), c(2), c(3)];
}

/** How far the flesh stands out over the skull, metres; only in front. */
function relief(f: Features, x: number, y: number): number {
  const ax = Math.abs(x), ex = 0.031 * f.apart, tip = 1.628 - (f.nose - 1) * 0.009;
  let d = 0.0042 * f.brow * bell(y - 1.687, 0.0065) * bell(ax - 0.027, 0.018);
  d -= 0.0095 * bell(ax - ex, 0.0135) * bell(y - EYE_Y, 0.0095);
  d -= 0.002 * bell(ax, 0.012) * bell(y - 1.68, 0.007);
  // Bridge and tip of the nose, its wings, and the groove below
  const down = smooth(1.683, tip + 0.002, y), end = smooth(tip - 0.0105, tip - 0.003, y);
  d += (0.004 + 0.0175 * down) * f.nose * bell(ax, (0.0058 + 0.0042 * down) * (0.6 + 0.4 * f.noseWide)) * end * smooth(1.694, 1.678, y);
  d += 0.003 * f.hump * bell(ax, 0.006) * bell(y - 1.653, 0.008);
  d += 0.0085 * bell(ax - 0.0125 * f.noseWide, 0.0052) * bell(y - tip + 0.002, 0.0056);
  d -= 0.0012 * bell(ax, 0.0035) * bell(y - 1.607, 0.005);
  // Lips; the corners follow the mood
  const corner = MOUTH + f.smile * 0.0045 * Math.min(1, ax / 0.024) ** 2, wide = 0.0135 * f.mouth;
  d += 0.0048 * f.lips * bell(y - corner - 0.0045, 0.0036) * bell(ax, wide) + 0.0056 * f.lips * bell(y - corner + 0.0052, 0.0042) * bell(ax, wide * 0.92) - 0.003 * bell(y - corner, 0.0022) * bell(ax, wide * 1.35);
  d += 0.0035 * bell(ax, 0.026) * bell(y - MOUTH, 0.017);
  d -= 0.0028 * bell(ax, 0.013) * bell(y - 1.578, 0.004);
  d += 0.0072 * f.chin * bell(ax, 0.0145) * bell(y - 1.565, 0.0095);
  d += (0.0038 + Math.max(0, f.smile) * 0.0016) * bell(ax - 0.046, 0.014) * bell(y - 1.643, 0.0115);
  // Age: hollow cheeks, bags under the eyes, folds from the nose to the mouth
  d -= 0.0045 * f.old * bell(ax - 0.05, 0.012) * bell(y - 1.606, 0.014);
  d += 0.0022 * f.old * bell(ax - ex, 0.009) * bell(y - 1.65, 0.004);
  d -= 0.0022 * (0.25 + f.old) * bell(ax - 0.0225 - (1.625 - y) * 0.28, 0.0028) * smooth(1.584, 1.596, y) * smooth(1.63, 1.618, y);
  return d;
}

/** Rows close together where eyes, nose and mouth are. */
const ROWS: number[] = [];
for (let y = 1.787; y > 1.549; y -= y > 1.735 ? 0.0065 : y > 1.7 ? 0.008 : y > 1.686 ? 0.0045 : y > 1.61 ? 0.0036 : y > 1.58 ? 0.0021 : 0.0036) ROWS.push(y);
ROWS.push(1.549);
/** Around the head, 0 in front; closer together there. Half of them. */
const TURNS = Array.from({ length: 29 }, (_, i) => { const u = i / 28; return Math.PI * (0.36 * u + 0.64 * u ** 2.3); });

interface Bones { head: number; lids: number; gaze: number; jaw: number }

/** Point on the skin at a height, `a` radians round from the front. */
function onSkin(f: Features, y: number, a: number, out: THREE.Vector3): THREE.Vector3 {
  const [rx, rz, mid] = skull(y), low = smooth(1.64, 1.58, y), w = f.wide * (1 + (f.jaw - 1) * low), s = Math.sin(a), c = Math.cos(a);
  // A little squarer than an ellipse across the face
  const x = Math.sign(s) * Math.abs(s) ** 0.92 * rx * w, front = smooth(-0.1, 0.55, c);
  return out.set(x, y, mid + c * rz + (front ? relief(f, x, y) * front : 0));
}

const P = new THREE.Vector3();
/** Depth of the skin in front at `x`, `y`. */
function depth(f: Features, x: number, y: number): number {
  let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (onSkin(f, y, m, P).x < Math.abs(x)) lo = m;
    else hi = m;
  }
  return onSkin(f, y, lo, P).z;
}

function surface(l: Look, f: Features, b: Bones): THREE.BufferGeometry {
  const skin = new THREE.Color(l.skin), hair = new THREE.Color(l.hair), red = new THREE.Color(0xb8433a), lip = skin.clone().lerp(new THREE.Color(l.build === 'f' ? 0xa83c44 : 0x99524a), l.build === 'f' ? 0.62 : 0.42);
  const inside = new THREE.Color(0x3a1414), dark = skin.clone().multiplyScalar(0.72), c = new THREE.Color();
  const pos: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], angles = [...TURNS.slice(1, -1).map((a) => -a).reverse(), ...TURNS], n = angles.length;
  for (const y of ROWS) for (const a of angles) {
    const v = onSkin(f, y, a, P), ax = Math.abs(v.x), front = Math.cos(a) > 0;
    pos.push(v.x, v.y, v.z);
    c.copy(skin);
    if (front) {
      const ex = 0.031 * f.apart, corner = MOUTH + f.smile * 0.0045 * Math.min(1, ax / 0.024) ** 2, wide = 0.0225 * f.mouth, inLips = smooth(wide, wide * 0.72, ax);
      c.lerp(red, 0.13 * bell(ax - 0.045, 0.014) * bell(y - 1.637, 0.013) + 0.1 * bell(ax, 0.01) * bell(y - 1.628, 0.008));
      c.lerp(dark, 0.42 * bell(ax - ex, 0.014) * bell(y - EYE_Y, 0.009) + (0.12 + 0.3 * f.old) * bell(ax - ex * 0.93, 0.01) * bell(y - 1.6525, 0.0035));
      c.lerp(dark, (0.12 + 0.5 * f.old) * bell(ax - 0.0225 - (1.625 - y) * 0.28, 0.0026) * smooth(1.584, 1.596, y) * smooth(1.632, 1.62, y));
      // Lines on the forehead and beside the eyes
      c.lerp(dark, f.old * 0.4 * (bell(y - 1.708, 0.0024) + bell(y - 1.72, 0.0024)) * bell(ax, 0.03) + f.old * 0.3 * bell(ax - 0.053, 0.004) * (0.5 + 0.5 * Math.sin(y * 1500)) * bell(y - EYE_Y, 0.008));
      const shadow = smooth(1.614, 1.6, y) * smooth(0.075, 0.05, v.z > 0.03 ? 0 : 0.075) + bell(y - 1.609, 0.004) * bell(ax, 0.022) * 0.6;
      c.lerp(hair, Math.min(0.34, f.stubble * 0.3 * shadow));
      if (f.freckles && Math.sin(v.x * 1900 + y * 700) * Math.sin(y * 2300 - v.x * 400) > 0.55) c.lerp(new THREE.Color(0x9a5a30), 0.16 * bell(y - 1.642, 0.014) * smooth(0.065, 0.045, ax));
      c.lerp(lip, inLips * smooth(0.0098, 0.0072, Math.abs(y - corner + 0.0006)));
      c.lerp(inside, inLips * 0.85 * smooth(0.0017, 0.0007, Math.abs(y - corner)));
    }
    col.push(c.r, c.g, c.b);
    // The jaw takes the chin and the lower lip along
    const corner = MOUTH + f.smile * 0.0045 * Math.min(1, ax / 0.024) ** 2, w = v.z > 0 ? smooth(corner + 0.0006, corner - 0.0016, y) * smooth(-0.005, 0.045, v.z) * (y > 1.586 ? smooth(0.036, 0.018, ax) : 1) : 0;
    si.push(b.head, b.jaw, 0, 0);
    sw.push(1 - w, w, 0, 0);
  }
  for (let k = 0; k < ROWS.length - 1; k++) for (let i = 0; i < n; i++) {
    const a = k * n + i, d = k * n + ((i + 1) % n);
    idx.push(a, a + n, d, d, a + n, d + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Half a shell round the eye, its front edge `rim` radians above the middle; the edge carries the lashes. */
function lid(blob: Blob, bone: number, skin: THREE.Color, x: number, z: number, r: number, rim: number, lash: THREE.Color, upper: boolean): THREE.BufferGeometry {
  const g = blob(bone, skin, x, EYE_Y, z, r * 1.12, r, r, { seg: 14, theta: upper ? [0, Math.PI / 2] : [Math.PI / 2, Math.PI / 2], rot: [-rim, 0, 0] });
  const p = g.attributes.position, c = g.attributes.color, up = new THREE.Vector3(0, Math.cos(rim), Math.sin(rim) * -1);
  for (let i = 0; i < p.count; i++) {
    const h = (p.getY(i) - EYE_Y) * up.y + (p.getZ(i) - z) * up.z;
    if (Math.abs(h) < r * 0.05) c.setXYZ(i, lash.r, lash.g, lash.b);
  }
  return g;
}

/** Everything of a face: skin, eyes, lids, brows, nostrils, ears. */
export function facePieces(l: Look, blob: Blob, b: Bones): THREE.BufferGeometry[] {
  const f = features(l), skin = new THREE.Color(l.skin), hair = new THREE.Color(l.hair), female = l.build === 'f', shade = (k: number) => skin.clone().multiplyScalar(k);
  const parts = [surface(l, f, b)], ex = 0.031 * f.apart * f.wide, r = 0.0118 * (0.7 + 0.3 * f.eyes), z = FACE_JOINTS.lids[2] + 0.0005;
  const white = new THREE.Color(0xe6e2da), iris = new THREE.Color(f.iris), black = new THREE.Color(0x0c0a0a), shine = new THREE.Color(0xffffff), lash = female ? new THREE.Color(0x1a1210) : shade(0.42);
  const open = (0.32 - f.old * 0.09) * f.eyes, brow = hair.clone().lerp(skin, l.hairStyle === 'bald' || f.old > 0.5 ? 0.35 : 0.08).multiplyScalar(0.85), tip = 1.628 - (f.nose - 1) * 0.009;
  for (const s of [-1, 1]) {
    const x = s * ex;
    parts.push(
      blob(b.head, white, x, EYE_Y, z, r, r, r, { seg: 14 }),
      blob(b.gaze, iris, x - s * 0.0006, EYE_Y, z + r * 0.84, 0.0056, 0.0056, 0.0021, { seg: 12 }), blob(b.gaze, black, x - s * 0.0006, EYE_Y, z + r * 0.99, 0.0027, 0.0027, 0.0006, { seg: 10 }),
      blob(b.gaze, shine, x + 0.0014, EYE_Y + 0.002, z + r * 1.03, 0.0008, 0.0008, 0.0003, { seg: 6 }),
      lid(blob, b.lids, shade(0.93), x, z, r * 1.13, open, lash, true), lid(blob, b.head, shade(0.9), x, z, r * 1.07, -0.36 + f.old * 0.05, shade(0.7), false),
      blob(b.head, black.clone().lerp(skin, 0.25), s * 0.0068 * f.noseWide, tip - 0.0072, depth(f, 0.0068, tip - 0.0072) + 0.0002, 0.0028 * f.noseWide, 0.0016, 0.0022, { seg: 8 }),
      blob(b.head, shade(0.95), s * 0.0765 * f.wide, 1.656, -0.006, 0.0075, 0.03, 0.0175, { seg: 12, rot: [0.12, s * 0.35, 0] }), blob(b.head, shade(0.74), s * 0.0815 * f.wide, 1.657, -0.002, 0.0042, 0.0185, 0.0092, { seg: 10, rot: [0.12, s * 0.35, 0] }),
      blob(b.head, shade(0.95), s * 0.0755 * f.wide, 1.633, 0.0005, 0.0045, 0.0075, 0.0058, { seg: 8 })
    );
    // Brows in four short pieces along the bone
    for (let i = 0; i < 4; i++) {
      const bx = ex - 0.0135 + i * 0.0092, by = 1.6855 + [0, 0.0024, 0.0028, -0.0008][i] + (female ? 0.0025 : 0), size = [1, 1.05, 0.85, 0.55][i];
      parts.push(blob(b.head, brow, s * bx, by, depth(f, bx, by) - 0.0003, 0.0066, (female ? 0.0017 : 0.0031) * size * (0.75 + f.brow * 0.25), 0.0021, { seg: 8, rot: [0, s * (0.15 + i * 0.16), s * [0.22, 0.08, -0.16, -0.42][i]] }));
    }
  }
  return parts;
}

/** Cuts; the look says long, bun, cap or bald, chance the rest. The first four grow on everybody; the others one has to ask the barber for. */
export type Cut = 'crop' | 'part' | 'back' | 'fringe' | 'mohawk' | 'mullet';

const noise = (a: number, b: number): number => Math.sin(a * 12.9 + b * 4.1) * 0.5 + Math.sin(a * 31.7 - b * 9.3) * 0.3 + Math.sin(a * 67 + b * 2.7) * 0.2;

/** A layer over the head: `thick` metres where it covers, dipping under the skin where it ends. */
function layer(f: Features, b: Bones, rows: number[], thick: (y: number, a: number) => number, colour: (y: number, a: number, out: THREE.Color) => void, jaw = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], seen: boolean[] = [], c = new THREE.Color(), n = 72;
  for (const y of rows) for (let i = 0; i < n; i++) {
    const a = ((i / n) * 2 - 1) * Math.PI, t = thick(y, a), v = onSkin(f, y, a, P);
    let nx = v.x / 0.006, ny = Math.max(-0.2, y - 1.672) / 0.0132, nz = (v.z + 0.004) / 0.0098;
    const m = Math.hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / m, ny / m, nz / m];
    pos.push(v.x + nx * t, v.y + ny * t, v.z + nz * t);
    colour(y, a, c);
    col.push(c.r, c.g, c.b);
    const w = jaw ? smooth(MOUTH + 0.003, MOUTH - 0.004, y) * smooth(-0.005, 0.045, v.z) : 0;
    si.push(b.head, b.jaw, 0, 0);
    sw.push(1 - w, w, 0, 0);
    seen.push(t > -0.0025);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) {
    const p = k * n + i, q = k * n + ((i + 1) % n);
    if (seen[p] || seen[q] || seen[p + n] || seen[q + n]) idx.push(p, p + n, q, q, p + n, q + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const every = (from: number, to: number, by: number): number[] => { const out: number[] = []; for (let y = from; y > to; y -= by) out.push(y); return [...out, to]; };

/** Where the hair begins, `a` radians round from the front: forehead, temples, sideburns, behind the ears, nape. */
function hairline(a: number, front: number, temples: number, nape: number): number {
  const k = Math.abs(a), points: [number, number][] = [[0, front], [0.35, front + 0.001], [0.72, front + temples], [1.02, 1.706], [1.2, 1.688], [1.32, 1.655], [1.46, 1.652], [1.56, 1.692], [1.85, 1.688], [2.02, 1.64], [2.4, nape + 0.008], [Math.PI, nape]];
  let i = 1;
  while (i < points.length - 1 && points[i][0] < k) i++;
  const [p, q] = [points[i - 1], points[i]], t = smooth(p[0], q[0], k);
  return p[1] + (q[1] - p[1]) * t;
}

/** Hair and beard for those who stand close. */
export function hairPieces(l: Look, blob: Blob, b: Bones, hat = false): THREE.BufferGeometry[] {
  const f = features(l), hair = new THREE.Color(l.hair), skin = new THREE.Color(l.skin), female = l.build === 'f', parts: THREE.BufferGeometry[] = [], pick = Math.floor((f.nose * 971 + f.jaw * 577) * 10) % 4;
  const strands = (out: THREE.Color, along: number, across: number): THREE.Color => out.copy(hair).multiplyScalar(0.98 + noise(across, along) * 0.24);
  const style = l.hairStyle;
  if (style !== 'scarf') {
    const cut: Cut = l.cut ?? (female ? (style === 'short' ? (['fringe', 'part'] as const)[pick % 2] : 'part') : (['crop', 'part', 'back', 'fringe'] as const)[pick]), bald = style === 'bald', cap = style === 'cap' || hat, long = style === 'long', bun = style === 'bun';
    const front = (female ? 1.727 : 1.723) + (female ? 0 : f.old * 0.012) - (cut === 'fringe' && !cap ? 0.022 : 0), side = pick % 2 ? 1 : -1;
    const comb = cut === 'mohawk' && !cap && !bald, depthAt = bald ? 0.005 : comb ? 0.0016 : cut === 'crop' ? 0.0055 : bun ? 0.008 : cut === 'back' ? 0.013 : 0.0145;
    parts.push(layer(f, b, every(1.787, female && style === 'short' ? 1.585 : 1.592, 0.0048), (y, a) => {
      const k = Math.abs(a), start = hairline(a, front, female ? 0.004 : 0.007 + f.old * 0.012, female && style === 'short' ? 1.59 : 1.603);
      let cover = smooth(start - 0.004, start + 0.006, y);
      // A ring is left to the bald, and under a cap only what looks out
      if (bald) cover *= smooth(1.708, 1.694, y) * smooth(1.05, 1.3, k);
      if (cap) cover *= smooth(1.735, 1.72, y) * smooth(0.95, 1.15, k);
      const top = smooth(1.7, 1.765, y);
      let t = depthAt * (0.45 + 0.75 * top);
      // The comb: from the forehead over the crown down to the nape, everything beside it is shaved
      if (comb) { const x = Math.abs(onSkin(f, y, a, P).x); t += smooth(0.019, 0.011, x) * (0.03 + 0.014 * top) * smooth(1.6, 1.66, y); }
      if (cut === 'back') t *= 1 + 0.55 * smooth(1.2, 0.2, k) * top;
      // A parting: a groove from the forehead backwards, more hair on one side of it
      if (cut === 'part' && !cap && !bald) { const at = side * (0.62 + top * 0.25); t *= 1 - 0.55 * bell(a - at, 0.07) * smooth(1.71, 1.74, y) + 0.22 * smooth(at * side, at * side - 0.5, a * side) * top; }
      if (female && style === 'short') t *= 1 + 0.6 * smooth(1.69, 1.63, y);
      return -0.004 + cover * (t + 0.004) + cover * noise(cut === 'back' ? a * 3 : a * 2 + y * 60, y * 40) * (bald || cut === 'crop' ? 0.0004 : 0.0013);
    }, (y, a, out) => {
      strands(out, y * 30, cut === 'back' || bun ? a * 2.6 : a * 2.2 + (y - 1.7) * side * 26);
      if (comb && Math.abs(onSkin(f, y, a, P).x) > 0.017) out.lerp(skin, 0.45);
      if (cut === 'crop' || bald) out.lerp(skin, bald ? 0.3 : 0.2 * smooth(1.71, 1.65, y));
    }));
    if (long || (cut === 'mullet' && !cap && !bald)) {
      // Falls from the temples over ears and shoulders; a mullet only down the neck
      const from = long ? 0.98 : 1.95;
      const rows = every(1.735, 1.44, 0.011), n = 40, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
      for (const y of rows) for (let i = 0; i <= n; i++) {
        const a = from + (i / n) * (Math.PI - from) * 2, yy = Math.max(y, 1.64), [rx, rz, mid] = skull(yy), low = smooth(1.64, 1.45, y), body = 0.0125 + 0.006 * smooth(1.73, 1.66, y) + noise(a * 2.4, y * 9) * 0.0022;
        const w = f.wide * (1 - low * 0.1), edge = smooth(0, 0.08, Math.min(i, n - i) / n), t = body * (0.35 + 0.65 * edge);
        pos.push(Math.sin(a) * (rx + t) * w, y, mid - low * 0.022 + Math.cos(a) * (rz + t) * (1 - low * 0.12));
        strands(c, y * 6, a * 3.1).multiplyScalar(1 - low * 0.12);
        col.push(c.r, c.g, c.b);
      }
      for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const p = k * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
      const g = new THREE.BufferGeometry(), count = pos.length / 3;
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: count }, () => [b.head, 0, 0, 0]).flat(), 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4));
      g.setIndex(idx);
      g.computeVertexNormals();
      parts.push(g);
    }
    if (bun) {
      const g = blob(b.head, hair, 0, 1.737, -0.113, 0.037, 0.035, 0.032, { seg: 18 }), p = g.attributes.position, c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const turn = Math.atan2(p.getY(i) - 1.737, p.getX(i)), out = Math.hypot(p.getX(i), p.getY(i) - 1.737);
        strands(c, 0, turn * 0.6 + out * 130).toArray(g.attributes.color.array, i * 3);
      }
      parts.push(g);
    }
  }
  if (style === 'cap') parts.push(layer(f, b, every(1.787, 1.67, 0.005), (y, a) => {
    const rim = 1.7135 - smooth(0.6, 2.2, Math.abs(a)) * 0.022;
    return -0.004 + smooth(rim - 0.001, rim + 0.001, y) * (0.018 + 0.008 * smooth(1.74, 1.78, y));
  }, (y, a, out) => { out.set(l.accent).multiplyScalar(Math.abs(Math.sin(a * 3)) < 0.06 || y < 1.7135 - smooth(0.6, 2.2, Math.abs(a)) * 0.022 + 0.004 ? 0.8 : 1); }));
  if (style === 'scarf') parts.push(layer(f, b, every(1.787, 1.549, 0.005), (y, a) => {
    const open = Math.hypot(a / 1.12, (y - 1.642) / 0.083);
    return -0.004 + smooth(0.97, 1.03, open) * (0.015 + noise(a * 1.4 + y * 9, y * 14) * 0.0022 + smooth(1.62, 1.56, y) * 0.004);
  }, (y, a, out) => { const open = Math.hypot(a / 1.12, (y - 1.642) / 0.083); out.set(l.accent).multiplyScalar(open < 1.14 ? 0.82 : 1 + noise(a * 1.4 + y * 9, y * 14) * 0.12); }));
  if (l.beard) {
    const full = pick !== 1, chin = pick === 3;
    parts.push(layer(f, b, every(1.64, 1.549, 0.0028), (y, a) => {
      const x = Math.abs(onSkin(f, y, a, P).x), front = Math.cos(a), k = Math.abs(a);
      const cheeks = smooth(1.6 + (k > 0.7 ? smooth(0.7, 1.35, k) * 0.045 : 0), 1.592 + (k > 0.7 ? smooth(0.7, 1.35, k) * 0.045 : 0), y) * smooth(chin ? 0.62 : 1.55, chin ? 0.48 : 1.42, k);
      const lips = smooth(0.031, 0.025, x) * smooth(1.5815, 1.585, y) * smooth(1.6045, 1.6015, y), tash = smooth(0.034, 0.026, x) * smooth(1.5995 - x * 0.12, 1.602 - x * 0.12, y) * smooth(1.6165 - x * 0.3, 1.6125 - x * 0.3, y) * (front > 0 ? 1 : 0);
      const cover = Math.max(full ? cheeks * (1 - lips) : 0, tash);
      return -0.004 + cover * (0.0085 + (y < 1.575 ? 0.003 : 0)) + cover * noise(a * 6, y * 160) * 0.0009;
    }, (y, a, out) => { strands(out, y * 55, a * 7).lerp(skin, 0.12); }, true));
  }
  return parts;
}
