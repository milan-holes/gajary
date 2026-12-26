import * as THREE from 'three';
import { blob, join, leaf, paint, stick } from './Shapes';

/** Shape of a kind of fish, one metre long. Proportions and colours after common field guides, simplified. */
interface Shape {
  /** Half the height and half the width of the body at its thickest. */
  high: number;
  wide: number;
  /** Share of the height at even steps from the snout to the root of the tail. */
  line: number[];
  back: number;
  side: number;
  belly: number;
  fin: number;
  /** Dorsal fin: from, to (0 snout … 1 tail) and height. */
  dorsal: [number, number, number];
  mark?: 'bars' | 'spots';
  barbels?: number;
}

const CARP = [0.16, 0.6, 0.86, 1, 0.98, 0.84, 0.62, 0.4, 0.3];
const SHAPES: Record<string, Shape> = {
  Karas: { high: 0.2, wide: 0.075, line: [0.14, 0.58, 0.88, 1, 1, 0.86, 0.6, 0.36, 0.28], back: 0x5e4a22, side: 0xb08a45, belly: 0xe0c27c, fin: 0x7a5a34, dorsal: [0.36, 0.76, 0.09] },
  Plotica: { high: 0.135, wide: 0.055, line: CARP, back: 0x45545a, side: 0xb4bdc0, belly: 0xeef0ec, fin: 0xb5532f, dorsal: [0.44, 0.6, 0.1] },
  Kapor: { high: 0.155, wide: 0.085, line: CARP, back: 0x4a3d22, side: 0x94733a, belly: 0xd9bd84, fin: 0x6b4a2a, dorsal: [0.36, 0.76, 0.075], barbels: 0.05 },
  Ostriež: { high: 0.14, wide: 0.07, line: CARP, back: 0x3c4a26, side: 0x86955a, belly: 0xe6e2c8, fin: 0xc4502a, dorsal: [0.28, 0.6, 0.095], mark: 'bars' },
  Lieň: { high: 0.14, wide: 0.075, line: [0.2, 0.6, 0.85, 1, 0.98, 0.86, 0.7, 0.55, 0.48], back: 0x2f3820, side: 0x5f6a38, belly: 0xb09a56, fin: 0x343a26, dorsal: [0.46, 0.62, 0.08], barbels: 0.02 },
  Šťuka: { high: 0.075, wide: 0.052, line: [0.16, 0.42, 0.74, 0.92, 1, 1, 0.92, 0.6, 0.42], back: 0x3a4726, side: 0x707d46, belly: 0xe2ddb8, fin: 0x8a6236, dorsal: [0.76, 0.93, 0.075], mark: 'spots' },
  Sumec: { high: 0.085, wide: 0.09, line: [0.42, 0.92, 1, 0.9, 0.76, 0.62, 0.48, 0.34, 0.22], back: 0x24261f, side: 0x4b4c40, belly: 0xc6c0a8, fin: 0x33342c, dorsal: [0.3, 0.35, 0.05], barbels: 0.22 },
};

const RINGS = 28, SIDES = 14, TAIL = -0.34;

/** The fish looks along +Z, its back towards +Y; the origin is its middle. */
export function fishShape(kind: string): THREE.BufferGeometry {
  const s = SHAPES[kind] ?? SHAPES.Plotica, zAt = (t: number) => 0.5 + (TAIL - 0.5) * t;
  const share = (t: number) => {
    const k = Math.min(s.line.length - 1.001, t * (s.line.length - 1)), i = Math.floor(k), f = k - i, e = f * f * (3 - 2 * f);
    return s.line[i] + (s.line[i + 1] - s.line[i]) * e;
  };
  // Straight on top of the head, deeper below
  const at = (t: number, a: number): [number, number, number] => [Math.sin(a) * s.wide * share(t) ** 0.85, Math.cos(a) * s.high * share(t) - s.high * 0.06, zAt(t)];
  const pos: number[] = [], col: number[] = [], back = new THREE.Color(s.back), side = new THREE.Color(s.side), belly = new THREE.Color(s.belly), c = new THREE.Color();
  const put = (i: number, j: number) => {
    const t = i / RINGS, a = (j / SIDES) * Math.PI * 2, up = Math.cos(a);
    pos.push(...at(t, a));
    if (up > 0.1) c.lerpColors(side, back, Math.min(1, (up - 0.1) * 1.35));
    else c.lerpColors(side, belly, Math.min(1, (0.1 - up) * 1.5));
    if (s.mark === 'bars' && up > -0.6 && t > 0.2 && Math.sin(t * 46) > 0.35) c.lerp(back, 0.75);
    if (s.mark === 'spots' && up < 0.75 && up > -0.55 && (i * 5 + j * 3) % 7 < 2) c.lerp(belly, 0.55);
    // The edge of the gill cover
    if (i === Math.round(RINGS * 0.23) && Math.abs(up) < 0.8) c.multiplyScalar(0.62);
    c.toArray(col, col.length);
  };
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) for (const [di, dj] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) put(i + di, j + dj);
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // Smooth: the normal follows the ellipse
  const normal: number[] = [];
  for (let i = 0; i < pos.length; i += 3) {
    const n = new THREE.Vector3(pos[i] / s.wide ** 2, pos[i + 1] / s.high ** 2, 0).normalize();
    normal.push(n.x, n.y, 0);
  }
  body.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));

  const root = share(1) * s.high, spread = Math.max(0.09, s.high * 0.85), [d0, d1, dh] = s.dorsal, low = (t: number) => at(t, Math.PI)[1], top = (t: number) => at(t, 0)[1] - 0.006;
  const parts = [
    body,
    // Forked tail
    leaf([[0, root * 0.8, TAIL + 0.01], [0, spread, -0.49], [0, spread * 0.55, -0.47], [0, 0, -0.425], [0, -root * 0.2, TAIL]], s.fin), leaf([[0, -root * 0.9, TAIL + 0.01], [0, -spread, -0.49], [0, -spread * 0.55, -0.47], [0, 0, -0.425], [0, root * 0.2, TAIL]], s.fin),
    leaf([[0, top(d0), zAt(d0)], [0, top(d0) + dh, zAt(d0) - 0.035], [0, top((d0 + d1) / 2) + dh * 0.7, zAt((d0 + d1) / 2)], [0, top(d1) + dh * 0.35, zAt(d1) - 0.01], [0, top(d1), zAt(d1)]], s.fin),
    // Anal fin; along the whole tail in the catfish
    kind === 'Sumec' ? leaf([[0, low(0.45) + 0.005, zAt(0.45)], [0, low(0.5) - 0.04, zAt(0.52)], [0, low(0.98) - 0.03, zAt(0.97)], [0, low(1), zAt(1)]], s.fin) : leaf([[0, low(0.76) + 0.005, zAt(0.76)], [0, low(0.78) - 0.06, zAt(0.84)], [0, low(0.92), zAt(0.92)]], s.fin),
  ];
  for (const x of [-1, 1]) {
    const e = at(0.11, 1.05 * x);
    parts.push(
      leaf([[e[0] * 0.9, -s.high * 0.35, zAt(0.27)], [x * (s.wide + 0.05), -s.high * 0.75, zAt(0.4)], [x * (s.wide + 0.015), -s.high * 0.85, zAt(0.42)], [e[0] * 0.8, -s.high * 0.6, zAt(0.29)]], s.fin),
      leaf([[x * 0.015, low(0.48) + 0.01, zAt(0.48)], [x * 0.05, low(0.5) - 0.045, zAt(0.58)], [x * 0.01, low(0.56) + 0.01, zAt(0.57)]], s.fin),
      blob(0.013, 0.013, 0.013, [e[0] * 0.95, e[1], e[2]], 0xd8b44a, 8), blob(0.008, 0.009, 0.009, [e[0] * 0.95 + x * 0.007, e[1], e[2] + 0.001], 0x0c0c0c, 6),
    );
    if (s.barbels) parts.push(stick([x * s.wide * 0.35, -s.high * 0.12, 0.485], [x * (s.wide * 0.35 + s.barbels * 0.6), -s.high * 0.12 - s.barbels * 0.45, 0.485 + s.barbels * 0.2], 0.005, 0.002, s.back, 4));
  }
  return join(parts);
}

/** Length of the rod in metres, and of its handle behind the hand. */
export const ROD = 3, BUTT = 0.42;
/** Where the guides sit, from the hand. */
export const GUIDES = [0.62, 1.05, 1.5, 1.95, 2.35, 2.7];

/** Carbon rod with a cork handle; the hand is at the origin, the tip along +Z. Drawn straight, see `bendRod`. */
export function rodShape(): THREE.BufferGeometry {
  const r = (z: number) => 0.0095 - (z / ROD) * 0.0068, parts = [stick([0, 0, -BUTT], [0, 0, -0.1], 0.013, 0.015, 0xb98a56, 8), stick([0, 0, -BUTT - 0.03], [0, 0, -BUTT], 0.016, 0.016, 0x17171a, 8), stick([0, 0, -0.1], [0, 0, 0.1], 0.013, 0.013, 0x1b1b1f, 8), stick([0, 0, 0.1], [0, 0, 0.27], 0.015, 0.011, 0xb98a56, 8)];
  for (let i = 0; i < 16; i++) {
    const a = 0.27 + (i / 16) * (ROD - 0.27), b = 0.27 + ((i + 1) / 16) * (ROD - 0.27);
    parts.push(stick([0, 0, a], [0, 0, b], r(a), r(b), i > 13 ? 0xd8dcdc : 0x24262c, 6));
  }
  for (const z of GUIDES) {
    const wide = 0.016 - (z / ROD) * 0.01;
    parts.push(paint(new THREE.TorusGeometry(wide, 0.0018, 4, 10).translate(0, -r(z) - wide - 0.004, z), 0xaeb4ba), stick([0, -r(z), z], [0, -r(z) - 0.005, z], 0.002, 0.002, 0xaeb4ba, 4));
  }
  return join(parts);
}

/** Fixed-spool reel below the handle; without the handle, which turns. */
export const reelShape = (): THREE.BufferGeometry => join([
  stick([0, -0.012, 0], [0, -0.075, 0.005], 0.007, 0.007, 0x2a2c32, 6), blob(0.02, 0.026, 0.034, [0, -0.088, -0.012], 0x2a2c32, 10),
  paint(new THREE.CylinderGeometry(0.024, 0.024, 0.036, 14).rotateX(Math.PI / 2).translate(0, -0.088, 0.045), 0xc2c7cb), paint(new THREE.CylinderGeometry(0.029, 0.029, 0.006, 14).rotateX(Math.PI / 2).translate(0, -0.088, 0.066), 0xb08a3a),
  paint(new THREE.TorusGeometry(0.034, 0.0018, 4, 14, Math.PI).translate(0, -0.088, 0.05), 0xdadde0),
]);
export const handleShape = (): THREE.BufferGeometry => join([stick([0, 0, 0], [0.045, 0, 0], 0.004, 0.004, 0x9aa0a6, 5), stick([0.045, 0, 0], [0.045, 0.045, 0], 0.004, 0.004, 0x9aa0a6, 5), stick([0.045, 0.045, 0], [0.075, 0.045, 0], 0.009, 0.009, 0x17171a, 7)]);

/** How far the rod gives way at `z` metres from the hand: down and back. The thin end bends most. */
export function bent(z: number, load: number): [number, number] {
  const t = Math.max(0, (z - 0.3) / (ROD - 0.3));
  return [-load * 1.15 * t ** 2.4, -load * load * 0.55 * t ** 3];
}

/** Waggler: a slim float of which only the painted end looks out of the water. */
export const floatShape = (): THREE.BufferGeometry => join([
  stick([0, -0.16, 0], [0, 0.02, 0], 0.01, 0.019, 0x2a2420, 8), stick([0, 0.02, 0], [0, 0.07, 0], 0.019, 0.016, 0xf4f2ea, 8), stick([0, 0.07, 0], [0, 0.11, 0], 0.016, 0.014, 0x141414, 8), stick([0, 0.11, 0], [0, 0.17, 0], 0.015, 0.013, 0xff5a1f, 8), blob(0.015, 0.012, 0.015, [0, 0.17, 0], 0xff5a1f, 7),
]);
