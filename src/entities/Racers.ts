import * as THREE from 'three';
import { blob, join, leaf, paint, stick } from './Shapes';

/**
 * Autocross machines. In Slovakia buggies with a tube frame race beside old small cars stripped to the shell; both are built here after that general kind, no particular car.
 */
export const BUGGY = { length: 3.3, width: 1.75, height: 1.55, wheelR: 0.36 };
export const BUGGY_WHEELS: [x: number, z: number, wide: number][] = [[0.74, 1.12, 0.85], [-0.74, 1.12, 0.85], [0.76, -1.08, 1.35], [-0.76, -1.08, 1.35]];
/** Seat of the driver, as for a two-wheeler. */
export const BUGGY_SEAT = { saddle: 0.46, seatZ: -0.38, grip: { x: 0.16, y: 0.88, ahead: 0.42 }, pegs: { x: 0.12, y: 0.28, z: 0.62 } };

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c);

type P3 = [number, number, number];

const cage = (): THREE.BufferGeometry => once('cage', () => {
  const T = 0xffffff, parts: THREE.BufferGeometry[] = [], bar = (a: P3, b: P3, r = 0.026) => parts.push(stick(a, b, r, r, T, 7));
  for (const s of [-1, 1]) {
    // Lower and upper rail, front hoop, main hoop, stays
    bar([s * 0.46, 0.3, 1.35], [s * 0.5, 0.3, -1.35]);
    bar([s * 0.3, 0.5, 1.5], [s * 0.52, 0.78, 0.45]);
    bar([s * 0.52, 0.78, 0.45], [s * 0.52, 0.78, -0.7]);
    bar([s * 0.52, 0.78, 0.45], [s * 0.42, 1.46, -0.02]);
    bar([s * 0.42, 1.46, -0.02], [s * 0.42, 1.5, -0.68]);
    bar([s * 0.42, 1.5, -0.68], [s * 0.52, 0.3, -0.72]);
    bar([s * 0.42, 1.5, -0.68], [s * 0.4, 0.62, -1.5]);
    bar([s * 0.4, 0.62, -1.5], [s * 0.5, 0.3, -1.3]);
    bar([s * 0.46, 0.3, 1.35], [s * 0.3, 0.5, 1.5]);
    bar([s * 0.52, 0.78, 0.45], [s * 0.5, 0.3, 0.3]);
    bar([s * 0.52, 0.78, -0.1], [s * 0.42, 1.46, -0.4], 0.018);
  }
  for (const [y, z, x] of [[1.46, -0.02, 0.42], [1.5, -0.68, 0.42], [0.5, 1.5, 0.3], [0.62, -1.5, 0.4], [0.3, 0.5, 0.48], [0.3, -0.7, 0.5]]) bar([-x, y, z], [x, y, z]);
  bar([-0.42, 1.5, -0.68], [0.5, 0.35, -0.7], 0.02);
  return join(parts);
});

const works = (): THREE.BufferGeometry => once('works', () => {
  const IRON = 0x33373b, parts: THREE.BufferGeometry[] = [];
  parts.push(
    box(0.96, 0.03, 2.4, 0, 0.29, 0.1, IRON), box(0.5, 0.1, 0.46, 0, 0.38, -0.4, 0x16181b), box(0.5, 0.72, 0.1, 0, 0.76, -0.64, 0x16181b, -0.16), box(0.18, 0.12, 0.09, 0, 1.14, -0.7, 0x16181b),
    // Engine behind the driver, exhaust, tank, air filter
    box(0.56, 0.4, 0.5, 0, 0.55, -1.08, 0x7d8387), box(0.62, 0.06, 0.36, 0, 0.77, -1.08, 0xb8332b), stick([0.2, 0.62, -1.3], [0.34, 0.86, -1.72], 0.05, 0.062, 0x9a6a4a, 9), blob(0.13, 0.13, 0.13, [-0.16, 0.92, -1.08], 0xd9a21b),
    // Wheel of the car, on its column
    stick([0, 0.6, 0.75], [0, 0.86, 0.1], 0.02, 0.02, IRON), paint(new THREE.TorusGeometry(0.16, 0.016, 6, 20).rotateX(-1.1).translate(0, 0.88, 0.06), 0x101112),
  );
  for (const [x, z] of BUGGY_WHEELS) {
    const s = Math.sign(x);
    parts.push(stick([s * 0.44, 0.34, z - 0.22], [x - s * 0.1, 0.36, z], 0.022, 0.022, IRON), stick([s * 0.44, 0.34, z + 0.22], [x - s * 0.1, 0.36, z], 0.022, 0.022, IRON), stick([s * 0.4, 0.86, z * 0.93], [x - s * 0.14, 0.4, z], 0.045, 0.045, 0xd9a21b, 8));
  }
  return join(parts);
});

/** Bonnet, side panels and roof plate in the paint of the car. */
const panels = (): THREE.BufferGeometry => once('panels', () => {
  const parts = [leaf([[-0.28, 0.53, 1.52], [0.28, 0.53, 1.52], [0.5, 0.81, 0.46], [-0.5, 0.81, 0.46]]), leaf([[-0.44, 1.49, 0], [0.44, 1.49, 0], [0.44, 1.53, -0.68], [-0.44, 1.53, -0.68]]), leaf([[-0.3, 0.3, 1.53], [0.3, 0.3, 1.53], [0.28, 0.52, 1.53], [-0.28, 0.52, 1.53]], 0xd8dadb)];
  for (const s of [-1, 1]) parts.push(leaf([[s * 0.53, 0.32, 0.35], [s * 0.53, 0.32, -0.7], [s * 0.54, 0.76, -0.7], [s * 0.54, 0.76, 0.35]]));
  return join(parts);
});

/** Whoever drives when it is not the player: overall and helmet. */
const pilot = (): THREE.BufferGeometry => once('pilot', () => join([
  blob(0.21, 0.3, 0.15, [0, 0.8, -0.44], 0x26415f, 10), blob(0.14, 0.15, 0.16, [0, 1.24, -0.4], 0xf4f2ec, 12), box(0.2, 0.08, 0.05, 0, 1.25, -0.25, 0x101317),
  stick([0.2, 0.95, -0.42], [0.15, 0.88, 0.04], 0.055, 0.045, 0x26415f), stick([-0.2, 0.95, -0.42], [-0.15, 0.88, 0.04], 0.055, 0.045, 0x26415f), stick([0.1, 0.5, -0.4], [0.13, 0.5, 0.2], 0.08, 0.06, 0x26415f), stick([-0.1, 0.5, -0.4], [-0.13, 0.5, 0.2], 0.08, 0.06, 0x26415f),
]));

export const numbers = new Map<string, THREE.MeshLambertMaterial>();
/** Start number on a white disc. */
export function numberPlate(no: string): THREE.Mesh {
  let mat = numbers.get(no);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f8f7f2';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#111317';
    g.font = `900 ${no.length > 2 ? 30 : 44}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(no, 32, 35);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    numbers.set(no, (mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })));
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
}

export function buildBuggy(root: THREE.Group, paintwork: THREE.Material, trim: THREE.Material, no: string): THREE.Object3D {
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  };
  add(cage(), paintwork);
  add(panels(), paintwork);
  add(works(), trim);
  const top = numberPlate(no);
  top.rotation.set(-Math.PI / 2, 0, Math.PI);
  top.position.set(0, 1.545, -0.34);
  root.add(top);
  for (const s of [-1, 1]) {
    const p = numberPlate(no);
    p.position.set(s * 0.56, 0.55, -0.16);
    p.rotation.y = (s * Math.PI) / 2;
    root.add(p);
  }
  const driver = add(pilot(), trim);
  driver.visible = false;
  return driver;
}

/** What makes a race car of an old hatchback: cage, bars, numbers, lamp board on the roof. `half` is half its width, `roof` its height. */
export function stripDown(root: THREE.Group, trim: THREE.Material, no: string, half: number, roof: number, nose: number): THREE.Object3D {
  const steel = 0xc9ced2, parts: THREE.BufferGeometry[] = [];
  parts.push(
    // Bars before bumper and tail, and along the sills
    stick([-half * 0.72, 0.42, nose + 0.1], [half * 0.72, 0.42, nose + 0.1], 0.035, 0.035, steel), stick([-half * 0.72, 0.68, nose + 0.06], [half * 0.72, 0.68, nose + 0.06], 0.03, 0.03, steel),
    stick([-half * 0.5, 0.42, nose + 0.1], [-half * 0.5, 0.68, nose + 0.06], 0.026, 0.026, steel), stick([half * 0.5, 0.42, nose + 0.1], [half * 0.5, 0.68, nose + 0.06], 0.026, 0.026, steel),
    stick([-half * 0.7, 0.5, -nose - 0.1], [half * 0.7, 0.5, -nose - 0.1], 0.035, 0.035, steel),
    box(0.9, 0.2, 0.05, 0, roof + 0.13, -0.5, 0x16181b), blob(0.05, 0.05, 0.03, [0.3, roof + 0.13, -0.54], 0xd21f1f), blob(0.05, 0.05, 0.03, [-0.3, roof + 0.13, -0.54], 0xd21f1f),
  );
  for (const s of [-1, 1]) parts.push(stick([s * (half + 0.03), 0.34, 0.95], [s * (half + 0.03), 0.34, -0.95], 0.035, 0.035, steel), box(0.24, 0.3, 0.02, s * half * 0.78, 0.26, -nose + 0.32, 0x101112));
  root.add(new THREE.Mesh(join(parts), trim));
  for (const s of [-1, 1]) {
    const p = numberPlate(no);
    p.position.set(s * (half + 0.025), 0.72, -0.05);
    p.rotation.y = (s * Math.PI) / 2;
    root.add(p);
  }
  const top = numberPlate(no);
  top.scale.setScalar(1.6);
  top.rotation.set(-Math.PI / 2, 0, Math.PI);
  top.position.set(0, roof + 0.02, -0.05);
  root.add(top);
  const helmet = new THREE.Mesh(blob(0.14, 0.15, 0.16, [0.34, roof - 0.28, -0.2], 0xf4f2ec, 10), trim);
  helmet.visible = false;
  root.add(helmet);
  return helmet;
}
