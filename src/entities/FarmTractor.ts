import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blob, join, paint, stick } from './Shapes';

/**
 * Two tractors, asked for by the user: the red Zetor of the 7211 kind, and a blue New Holland. Length, height, wheelbase and tyres of the Zetor are about those of the
 * real one; the shapes are estimated from what such machines look like, not measured. Origin on the ground in the middle, +z ahead.
 */
export type TractorMake = 'zetor' | 'newholland';
/** Blue ones are from New Holland, all others from Zetor. */
export const makeOf = (colour: number): TractorMake => {
  const [r, b] = [(colour >> 16) & 255, colour & 255];
  return b > r + 20 && b > ((colour >> 8) & 255) ? 'newholland' : 'zetor';
};
export const TRACTOR_RED = 0xc4231c, TRACTOR_BLUE = 0x1f56a8;

export const TRACTOR = {
  front: { x: 0.8, z: 1.28, r: 0.47, w: 0.24 }, rear: { x: 0.86, z: -0.92, r: 0.8, w: 0.44 },
  /** Where the driver sits: floor of the seat, and how high above it the feet are. */
  seat: { y: 0.9, z: -0.86, lap: 0.47 }, wheel: { y: 1.72, z: -0.34 },
};

const DARK = 0x1d1f22, IRON = 0x3a3e43, STEEL = 0x8d9399, CREAM = 0xf1eee2;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0, rz = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), c);

/** A shape seen from the left, given as z and y, `w` wide. */
function side(points: [z: number, y: number][], w: number, c: number, soft = 0.04): THREE.BufferGeometry {
  const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 3 });
  g.translate(0, 0, -(w - soft * 2) / 2).rotateY(-Math.PI / 2);
  return paint(g, c);
}

/** Mudguard over a rear wheel. */
function guard(s: 1 | -1, c: number): THREE.BufferGeometry[] {
  const { z, r } = TRACTOR.rear, out: THREE.BufferGeometry[] = [], n = 9, far = r + 0.09, from = 0.28, to = 2.75;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + 0.5)) / n, long = (far * (to - from)) / n + 0.03;
    out.push(paint(new THREE.BoxGeometry(0.5, 0.035, long).rotateX(Math.PI / 2 - a).translate(s * 0.87, r + Math.sin(a) * far, z + Math.cos(a) * far), c));
    out.push(paint(new THREE.BoxGeometry(0.03, 0.2, long).rotateX(Math.PI / 2 - a).translate(s * 0.63, r + Math.sin(a) * (far - 0.09), z + Math.cos(a) * (far - 0.09)), c));
  }
  return out;
}

const bodies = new Map<string, THREE.BufferGeometry>();
export function tractorBody(make: TractorMake, colour: number): THREE.BufferGeometry {
  const key = `${make}${colour}`, had = bodies.get(key);
  if (had) return had;
  const zetor = make === 'zetor', c = colour, frame = zetor ? colour : DARK;
  const parts: THREE.BufferGeometry[] = [
    // Engine, gearbox and axles in one block, as on any tractor
    box(0.46, 0.42, 1.75, 0, 0.72, 0.85, IRON), box(0.56, 0.5, 1.2, 0, 0.8, -0.65, IRON), box(0.4, 0.16, 0.5, 0, 0.6, 1.6, DARK),
    box(1.42, 0.13, 0.16, 0, 0.5, 1.28, DARK), box(1.5, 0.24, 0.26, 0, 0.8, -0.92, IRON),
    // Weight in front
    box(0.5, 0.26, 0.16, 0, 0.72, 1.93, zetor ? IRON : DARK),
    // Hood
    zetor
      ? side([[0, 0.98], [1.88, 0.98], [1.9, 1.44], [1.8, 1.53], [0, 1.64]], 0.7, c)
      : side([[0, 0.96], [1.86, 0.92], [1.95, 1.08], [1.74, 1.36], [1.15, 1.58], [0, 1.72]], 0.76, c, 0.07),
    // Dashboard and column of the wheel
    box(0.66, 0.34, 0.24, 0, 1.46, -0.08, DARK, -0.25), stick([0, 1.42, -0.14], [0, TRACTOR.wheel.y - 0.01, TRACTOR.wheel.z + 0.01], 0.025, 0.025, DARK),
    paint(new THREE.TorusGeometry(0.19, 0.016, 7, 22).rotateX(Math.PI / 2 - 0.62).translate(0, TRACTOR.wheel.y, TRACTOR.wheel.z), DARK),
    box(0.36, 0.018, 0.03, 0, TRACTOR.wheel.y, TRACTOR.wheel.z, DARK),
    // Floor, seat with back
    box(1.16, 0.05, 1.2, 0, 1.0, -0.62, DARK), box(0.3, 0.26, 0.3, 0, 1.14, -0.98, IRON), box(0.46, 0.1, 0.44, 0, 1.32, -0.94, 0x2c2622), box(0.44, 0.46, 0.1, 0, 1.58, -1.2, 0x2c2622, -0.14),
    // Levers
    stick([-0.28, 1.02, -0.6], [-0.3, 1.42, -0.66], 0.012, 0.012, STEEL), blob(0.028, 0.028, 0.028, [-0.3, 1.44, -0.66], 0x15161a, 8), stick([-0.36, 1.02, -0.72], [-0.38, 1.36, -0.76], 0.012, 0.012, STEEL), blob(0.028, 0.028, 0.028, [-0.38, 1.38, -0.76], zetor ? 0xd9b51f : 0xc4231c, 8),
    // Roof with a lip
    side([[-1.62, 2.44], [0.16, 2.44], [0.2, 2.5], [0.02, 2.6], [-1.5, 2.6], [-1.66, 2.52]], 1.5, zetor ? CREAM : 0xf5f5f1, 0.03),
    // Three-point hitch, top link and drawbar
    stick([0.3, 0.62, -1.3], [0.36, 0.5, -1.98], 0.03, 0.025, DARK), stick([-0.3, 0.62, -1.3], [-0.36, 0.5, -1.98], 0.03, 0.025, DARK), stick([0, 1.0, -1.25], [0, 0.94, -1.86], 0.025, 0.02, STEEL), box(0.12, 0.06, 0.6, 0, 0.42, -1.6, DARK),
    stick([0.3, 1.12, -1.3], [0.34, 0.54, -1.72], 0.016, 0.016, STEEL), stick([-0.3, 1.12, -1.3], [-0.34, 0.54, -1.72], 0.016, 0.016, STEEL),
    // Panel below the rear window
    box(1.2, 0.36, 0.05, 0, 1.22, -1.5, frame),
  ];
  if (zetor) {
    // Black grille in a frame with bars, seams and vents
    parts.push(box(0.6, 0.42, 0.03, 0, 1.2, 1.9, DARK));
    for (let i = 0; i < 5; i++) parts.push(box(0.54, 0.012, 0.014, 0, 1.05 + i * 0.06, 1.92, STEEL));
    for (const s of [-1, 1]) {
      parts.push(box(0.012, 0.42, 0.012, s * 0.352, 1.24, 0.62, DARK));
      for (let i = 0; i < 6; i++) parts.push(box(0.014, 0.2, 0.05, s * 0.35, 1.2, 0.98 + i * 0.11, DARK, 0.3));
      parts.push(box(0.014, 0.05, 1.72, s * 0.352, 1.46, 0.88, CREAM));
    }
  } else {
    parts.push(box(0.5, 0.2, 0.03, 0, 1.12, 1.93, DARK, -0.65), box(0.62, 0.05, 0.8, 0, 1.6, 0.6, 0x173f7c, 0.13));
    for (const s of [-1, 1]) parts.push(side([[0.35, 1.02], [1.5, 1.0], [1.62, 1.16], [1.1, 1.34], [0.35, 1.4]], 0.02, DARK, 0.004).translate(s * 0.375, 0, 0));
  }
  // Exhaust and air filter on the right
  parts.push(stick([-0.42, 1.3, 1.08], [-0.42, 2.32, 1.08], 0.045, 0.045, zetor ? DARK : STEEL), stick([-0.42, 2.32, 1.08], [-0.42, 2.45, 1.0], 0.04, 0.045, DARK), stick([-0.42, 1.42, 1.08], [-0.42, 1.8, 1.08], 0.07, 0.07, DARK), stick([-0.42, 1.3, 1.08], [-0.3, 1.26, 1.08], 0.04, 0.04, DARK));
  if (zetor) parts.push(stick([0.2, 1.55, 1.5], [0.2, 1.72, 1.5], 0.04, 0.04, DARK), blob(0.085, 0.05, 0.085, [0.2, 1.75, 1.5], DARK, 10));
  for (const s of [1, -1] as const) {
    parts.push(...guard(s, c));
    // Cab: pillars at the windscreen, behind the door and at the back, rails and door sill
    const f: [number, number, number] = [s * 0.62, 1.02, 0.04], post = zetor ? c : DARK;
    parts.push(stick(f, [s * 0.62, 2.46, -0.03], 0.032, 0.032, post), stick([s * 0.62, 1.55, -0.92], [s * 0.62, 2.46, -0.9], 0.03, 0.03, post), stick([s * 0.6, 1.1, -1.5], [s * 0.6, 2.46, -1.46], 0.034, 0.034, post),
      stick([s * 0.62, 2.43, 0], [s * 0.62, 2.43, -1.46], 0.03, 0.03, post), box(0.05, 0.14, 0.95, s * 0.62, 1.06, -0.36, frame));
    // Steps up to the door, tank and battery between the wheels
    parts.push(box(0.34, 0.035, 0.26, s * 0.74, 0.52, -0.02 + 0.1, STEEL), box(0.3, 0.035, 0.24, s * 0.72, 0.78, 0.08, STEEL), box(0.03, 0.5, 0.03, s * 0.86, 0.75, 0.2, DARK), box(0.3, 0.32, 0.5, s * 0.42, 0.78, 0.36, s > 0 ? DARK : IRON));
    // Handle, mirror on its arm, lamp on the mudguard, working lamps under the roof
    parts.push(stick([s * 0.68, 1.35, 0.02], [s * 0.68, 1.95, -0.02], 0.014, 0.014, STEEL), stick([s * 0.63, 2.1, 0.02], [s * 0.98, 2.12, 0.14], 0.014, 0.014, DARK), box(0.16, 0.26, 0.03, s * 1.03, 2.06, 0.14, DARK), box(0.13, 0.22, 0.01, s * 1.03, 2.06, 0.122, 0xaebcc6),
      box(0.1, 0.08, 0.07, s * 1.02, 1.62, -0.45, 0xe08a1c), box(0.15, 0.1, 0.06, s * 0.52, 2.38, 0.14, DARK), box(0.12, 0.075, 0.02, s * 0.52, 2.38, 0.175, 0xf4f1e2));
    parts.push(box(0.24, 0.17, 0.05, s * (zetor ? 0.19 : 0.24), zetor ? 1.28 : 1.24, zetor ? 1.91 : 1.84, DARK, zetor ? 0 : -0.75));
  }
  // Beacon on the roof and a wiper
  parts.push(paint(new THREE.CylinderGeometry(0.055, 0.065, 0.13, 12).translate(0.45, 2.67, -1.2), 0xf08a1c), stick([0.05, 1.68, 0.075], [0.28, 2.1, 0.05], 0.007, 0.007, DARK));
  const g = join(parts);
  bodies.set(key, g);
  return g;
}

/** Windscreen, doors, side and rear windows, apart from the body. */
export const tractorGlass = (() => {
  let g: THREE.BufferGeometry | null = null;
  const pane = (p: [number, number, number][]): THREE.BufferGeometry => {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[1], p[2], p[0], p[2], p[3]].flat(), 3));
    q.computeVertexNormals();
    return paint(q, 0xffffff);
  };
  return (): THREE.BufferGeometry => (g ??= mergeGeometries([
    pane([[0.6, 1.62, 0.045], [0.6, 2.42, -0.02], [-0.6, 2.42, -0.02], [-0.6, 1.62, 0.045]]),
    pane([[0.6, 1.42, -1.5], [0.6, 2.42, -1.465], [-0.6, 2.42, -1.465], [-0.6, 1.42, -1.5]]),
    ...[1, -1].flatMap((s): THREE.BufferGeometry[] => [pane([[s * 0.625, 1.14, 0.03], [s * 0.625, 2.41, -0.03], [s * 0.625, 2.41, -0.88], [s * 0.625, 1.5, -0.9]]), pane([[s * 0.625, 1.6, -0.94], [s * 0.625, 2.41, -0.93], [s * 0.61, 2.41, -1.44], [s * 0.61, 1.5, -1.47]])]),
  ], false));
})();

const wheels = new Map<string, THREE.BufferGeometry>();
/** Tyre with the slanted lugs of a farm machine, on a rim of this colour; axis along x. */
export function tractorWheel(which: 'front' | 'rear', rim: number): THREE.BufferGeometry {
  const key = `${which}${rim}`, had = wheels.get(key);
  if (had) return had;
  const { r, w } = TRACTOR[which], h = w / 2, inner = which === 'rear' ? 0.56 : 0.6;
  const profile = [[inner, -h * 0.7], [0.8, -h], [0.93, -h * 0.92], [0.955, -h * 0.5], [0.955, h * 0.5], [0.93, h * 0.92], [0.8, h], [inner, h * 0.7]].map(([k, y]) => new THREE.Vector2(r * k, y));
  const parts = [paint(new THREE.LatheGeometry(profile, 34).rotateZ(Math.PI / 2), 0x1b1c1f)];
  const n = which === 'rear' ? 18 : 16;
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const a = ((i + (s > 0 ? 0 : 0.5)) / n) * Math.PI * 2;
    parts.push(paint(new THREE.BoxGeometry(h * 1.12, r * 0.075, r * 0.085).rotateY(s * 0.62).translate(s * h * 0.48, r * 0.965, 0).rotateX(a), 0x232427));
  }
  // Dished rim with bolts and hub
  parts.push(paint(new THREE.TorusGeometry(r * inner, r * 0.03, 7, 28).rotateY(Math.PI / 2).translate(h * 0.68, 0, 0), rim), paint(new THREE.TorusGeometry(r * inner, r * 0.03, 7, 28).rotateY(Math.PI / 2).translate(-h * 0.68, 0, 0), rim),
    paint(new THREE.CylinderGeometry(r * inner, r * inner, w * 0.5, 28).rotateZ(Math.PI / 2), rim));
  for (const s of [1, -1]) {
    parts.push(paint(new THREE.CylinderGeometry(r * 0.3, r * 0.42, 0.05, 20).rotateZ(-s * Math.PI / 2).translate(s * (w * 0.25 + 0.02), 0, 0), rim), paint(new THREE.CylinderGeometry(r * 0.13, r * 0.15, 0.09, 14).rotateZ(Math.PI / 2).translate(s * (w * 0.25 + 0.06), 0, 0), IRON));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push(paint(new THREE.BoxGeometry(0.03, 0.035, 0.035).translate(s * (w * 0.25 + 0.05), Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24), STEEL));
    }
  }
  const g = join(parts);
  wheels.set(key, g);
  return g;
}

const names = new Map<TractorMake, THREE.MeshStandardMaterial>();
/** Name on the side of the hood; lettering of our own. */
export function tractorName(make: TractorMake): THREE.Mesh[] {
  let mat = names.get(make);
  if (!mat) {
    const c = document.createElement('canvas');
    [c.width, c.height] = [512, 96];
    const g = c.getContext('2d')!;
    g.fillStyle = make === 'zetor' ? '#f1eee2' : '#ffffff';
    g.font = make === 'zetor' ? 'italic 900 84px Arial, sans-serif' : 'bold 66px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(make === 'zetor' ? 'ZETOR 7211' : 'NEW HOLLAND', 256, 52, 500);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    names.set(make, (mat = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5 })));
  }
  return [1, -1].map((s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(make === 'zetor' ? 0.56 : 0.7, 0.115), mat);
    // The Zetor has it before the vents, the New Holland above its dark panel
    m.position.set(s * (make === 'zetor' ? 0.362 : 0.386), make === 'zetor' ? 1.37 : 1.47, make === 'zetor' ? 0.3 : 0.62);
    m.rotation.y = (s * Math.PI) / 2;
    return m;
  });
}
