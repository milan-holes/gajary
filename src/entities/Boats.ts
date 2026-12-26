import * as THREE from 'three';
import { WATER_LEVEL } from '../world/Lakes';
import { join, leaf, paint, stick } from './Shapes';
import type { Vehicle } from './VehicleSystem';

/** The two boats on the Morava: a laminate motorboat and a flat wooden fishing boat with a small outboard. Both are of a common kind, no particular model. */
export type BoatKind = 'motorboat' | 'skiff';
export const isBoat = (kind: string): kind is BoatKind => kind === 'motorboat' || kind === 'skiff';

export const HULL: Record<BoatKind, { length: number; width: number; height: number }> = {
  motorboat: { length: 4.9, width: 1.95, height: 1.25 },
  skiff: { length: 4.4, width: 1.5, height: 0.75 },
};

/** Where the helmsman sits: height of the bench, how far ahead, and where the hands go. */
export const HELM: Record<BoatKind, { saddle: number; seatZ: number; grip: { x: number; y: number; ahead: number }; pegs: { x: number; y: number; z: number } }> = {
  motorboat: { saddle: 0.62, seatZ: -0.5, grip: { x: 0.17, y: 1.0, ahead: 0.42 }, pegs: { x: 0.14, y: 0.2, z: 0.45 } },
  skiff: { saddle: 0.46, seatZ: -1.1, grip: { x: 0.2, y: 0.72, ahead: 0.3 }, pegs: { x: 0.16, y: 0.14, z: 0.45 } },
};

type Section = [z: number, half: number, gunwale: number, chine: number, keel: number];
const SHAPE: Record<BoatKind, Section[]> = {
  motorboat: [[-2.45, 0.9, 0.72, 0.04, -0.12], [-1, 0.97, 0.74, 0.03, -0.16], [0.6, 0.92, 0.78, 0.05, -0.18], [1.6, 0.62, 0.84, 0.16, -0.1], [2.25, 0.26, 0.9, 0.4, 0.16], [2.5, 0.02, 0.93, 0.7, 0.6]],
  skiff: [[-2.2, 0.6, 0.46, -0.04, -0.06], [-0.8, 0.74, 0.44, -0.06, -0.08], [0.8, 0.72, 0.45, -0.05, -0.07], [1.8, 0.46, 0.52, 0.08, 0.06], [2.2, 0.3, 0.58, 0.24, 0.22]],
};

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c);

/** Outer skin: white, so it takes the paint of the boat. Inner skin, floor and fittings carry their own colours. */
const skin = (kind: BoatKind): THREE.BufferGeometry => once(`skin${kind}`, () => {
  const s = SHAPE[kind], parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < s.length; i++) {
    const [a, b] = [s[i - 1], s[i]];
    for (const e of [-1, 1]) {
      parts.push(leaf([[e * a[1], a[2], a[0]], [e * b[1], b[2], b[0]], [e * b[1] * 0.86, b[3], b[0]], [e * a[1] * 0.86, a[3], a[0]]], 0xffffff));
      parts.push(leaf([[e * a[1] * 0.86, a[3], a[0]], [e * b[1] * 0.86, b[3], b[0]], [0, b[4], b[0]], [0, a[4], a[0]]], 0xcfd4d6));
    }
  }
  const t = s[0];
  parts.push(leaf([[-t[1], t[2], t[0]], [t[1], t[2], t[0]], [t[1] * 0.86, t[3], t[0]], [0, t[4], t[0]], [-t[1] * 0.86, t[3], t[0]]], 0xffffff));
  return join(parts);
});

const inside = (kind: BoatKind): THREE.BufferGeometry => once(`inside${kind}`, () => {
  const s = SHAPE[kind], parts: THREE.BufferGeometry[] = [], big = kind === 'motorboat', lining = big ? 0xd9d6cc : 0x8a6a45, rim = big ? 0xf4f2ec : 0x5f4630;
  for (let i = 1; i < s.length; i++) {
    const [a, b] = [s[i - 1], s[i]], floor = big ? 0.16 : 0.06;
    for (const e of [-1, 1]) {
      // Broad gunwale, inner side, floor
      parts.push(leaf([[e * a[1], a[2], a[0]], [e * b[1], b[2], b[0]], [e * Math.max(0, b[1] - 0.13), b[2] + 0.01, b[0]], [e * Math.max(0, a[1] - 0.13), a[2] + 0.01, a[0]]], rim));
      parts.push(leaf([[e * Math.max(0, a[1] - 0.13), a[2], a[0]], [e * Math.max(0, b[1] - 0.13), b[2], b[0]], [e * Math.max(0, b[1] * 0.86 - 0.08), Math.max(floor, b[3]), b[0]], [e * Math.max(0, a[1] * 0.86 - 0.08), Math.max(floor, a[3]), a[0]]], lining));
      parts.push(leaf([[0, Math.max(floor, a[3]), a[0]], [0, Math.max(floor, b[3]), b[0]], [e * b[1] * 0.8, Math.max(floor, b[3]), b[0]], [e * a[1] * 0.8, Math.max(floor, a[3]), a[0]]], big ? 0x8c7a62 : 0x74593a));
    }
  }
  if (big) {
    parts.push(
      // Bow deck, bench at the stern, helmsman's seat, console
      leaf([[-0.62, 0.84, 1.6], [0.62, 0.84, 1.6], [0.26, 0.91, 2.25], [0, 0.94, 2.48], [-0.26, 0.91, 2.25]], 0xf4f2ec), leaf([[-0.88, 0.8, 0.8], [0.88, 0.8, 0.8], [0.62, 0.85, 1.6], [-0.62, 0.85, 1.6]], 0xe9e6dd),
      box(1.5, 0.4, 0.5, 0, 0.36, -1.85, 0xe9e6dd), box(1.5, 0.1, 0.5, 0, 0.58, -1.85, 0x7d2b2b), box(1.5, 0.42, 0.1, 0, 0.8, -2.12, 0x7d2b2b), box(0.5, 0.36, 0.42, 0, 0.36, -0.5, 0xe9e6dd), box(0.52, 0.09, 0.46, 0, 0.56, -0.5, 0x7d2b2b), box(0.52, 0.42, 0.08, 0, 0.8, -0.74, 0x7d2b2b),
      box(1.5, 0.55, 0.18, 0, 0.56, 0.72, 0xe9e6dd), box(0.6, 0.16, 0.12, 0, 0.86, 0.6, 0x1c1e21, 0.5),
      // Cleats, rail at the bow, stripe
      stick([-0.5, 0.9, 1.65], [-0.12, 1.12, 2.3], 0.014, 0.014, 0xc9ced2), stick([0.5, 0.9, 1.65], [0.12, 1.12, 2.3], 0.014, 0.014, 0xc9ced2), stick([-0.12, 1.12, 2.3], [0.12, 1.12, 2.3], 0.014, 0.014, 0xc9ced2),
    );
  } else {
    parts.push(
      box(1.2, 0.05, 0.3, 0, 0.42, -1.1, 0xa07c50), box(1.32, 0.05, 0.28, 0, 0.4, 0.35, 0xa07c50), box(0.6, 0.05, 0.4, 0, 0.5, 1.75, 0xa07c50),
      // Oars, bucket and tackle box
      stick([-0.45, 0.46, -0.9], [-0.5, 0.5, 1.5], 0.022, 0.018, 0xb99463), box(0.14, 0.02, 0.42, -0.5, 0.5, 1.6, 0xb99463), stick([0.45, 0.46, -0.9], [0.5, 0.5, 1.5], 0.022, 0.018, 0xb99463), box(0.14, 0.02, 0.42, 0.5, 0.5, 1.6, 0xb99463),
      paint(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 10).translate(0.32, 0.18, 0.75), 0x2f6fb0), box(0.36, 0.18, 0.22, -0.3, 0.15, 0.8, 0x3f5a45),
    );
  }
  return join(parts);
});

/** Outboard: hood, leg and propeller; turns with the helm. */
const outboard = (big: boolean): THREE.BufferGeometry => once(`motor${big}`, () => {
  const k = big ? 1 : 0.66;
  return join([
    box(0.36 * k, 0.42 * k, 0.5 * k, 0, 0.52 * k, -0.16 * k, big ? 0x16181b : 0xb8332b), box(0.37 * k, 0.06 * k, 0.51 * k, 0, 0.44 * k, -0.16 * k, 0xc9ced2), box(0.16 * k, 0.9 * k, 0.24 * k, 0, -0.1 * k, -0.12 * k, 0x2a2d30),
    paint(new THREE.CylinderGeometry(0.07 * k, 0.05 * k, 0.42 * k, 8).rotateX(Math.PI / 2).translate(0, -0.5 * k, -0.14 * k), 0x2a2d30), box(0.34 * k, 0.03, 0.05, 0, -0.5 * k, -0.38 * k, 0xc9ced2), box(0.03, 0.34 * k, 0.05, 0, -0.5 * k, -0.38 * k, 0xc9ced2),
    ...(big ? [] : [stick([0, 0.42, 0.05], [0.12, 0.44, 0.75], 0.022, 0.026, 0x2a2d30)]),
  ]);
});

/** Everything of a boat that one sees. `turns`: what follows the helm. */
export function buildBoat(root: THREE.Group, kind: BoatKind, paintwork: THREE.Material, trim: THREE.Material, glass: THREE.Material, light: THREE.Material): { motor: THREE.Group; wheel: THREE.Object3D | null } {
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, to: THREE.Object3D = root): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  };
  add(skin(kind), paintwork);
  add(inside(kind), trim);
  const motor = new THREE.Group(), big = kind === 'motorboat';
  motor.position.set(0, big ? 0.55 : 0.4, SHAPE[kind][0][0] - 0.05);
  add(outboard(big), trim, motor);
  root.add(motor);
  let wheel: THREE.Object3D | null = null;
  if (big) {
    const screen = add(once('screen', () => join([
      leaf([[-0.84, 0.8, 0.82], [0, 0.82, 1.02], [0, 1.2, 0.72], [-0.8, 1.16, 0.56]]), leaf([[0.84, 0.8, 0.82], [0, 0.82, 1.02], [0, 1.2, 0.72], [0.8, 1.16, 0.56]]),
    ])), glass);
    screen.userData.glass = true;
    wheel = new THREE.Group();
    wheel.position.set(0, 0.98, 0.5);
    wheel.rotation.x = -0.5;
    add(once('helm', () => join([paint(new THREE.TorusGeometry(0.17, 0.016, 6, 22), 0x16181b), ...[0, 2.1, 4.2].map((a) => paint(new THREE.BoxGeometry(0.02, 0.17, 0.012).translate(0, 0.085, 0).rotateZ(a), 0xc9ced2))])), trim, wheel);
    root.add(wheel);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), light);
  lamp.position.set(0, SHAPE[kind][SHAPE[kind].length - 1][2] + 0.06, SHAPE[kind][SHAPE[kind].length - 1][0] - 0.25);
  root.add(lamp);
  return { motor, wheel };
}

/** How a hull lies in the water: it rises at the bow when it speeds up, planes when fast, leans into bends and rocks at rest. */
export function float(v: Vehicle, dt: number, time: number): void {
  const fast = Math.min(1, Math.abs(v.speed) / v.spec.maxSpeed), f = (v.afloat ??= { pitch: 0, before: v.speed });
  const push = dt > 0 ? THREE.MathUtils.clamp((v.speed - f.before) / dt / 9, -0.7, 1) : 0;
  f.before = v.speed;
  // Highest bow just before the hull gets onto the plane
  const want = -(0.13 * push + 0.12 * Math.sin(Math.min(1, fast * 1.4) * Math.PI) + 0.025 * fast);
  f.pitch += (want - f.pitch) * Math.min(1, dt * 3.5);
  const lean = -v.steerAngle * fast * 0.34;
  v.roll += (lean - v.roll) * Math.min(1, dt * 4);
  const slap = fast > 0.35 ? Math.abs(Math.sin(time * 9 + v.id)) * 0.035 * fast : 0;
  v.mesh.position.set(v.x, WATER_LEVEL + 0.03 + fast * 0.13 + slap + Math.sin(time * 1.3 + v.id) * 0.018, v.z);
  v.mesh.rotation.set(f.pitch + Math.sin(time * 1.1 + v.id * 2) * 0.008, v.yaw, v.roll + Math.sin(time * 0.9 + v.id) * 0.014);
}

/** Points of a wake that are remembered, and seconds until one has spread out and gone. */
const TRAIL = 44, LAST = 5.5;

/** White water behind a boat: a strip that widens and fades, and spray at the bow. */
export class Wake {
  public readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  public readonly spray: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly trail: { x: number; z: number; nx: number; nz: number; age: number; force: number }[] = [];
  private readonly drops = Array.from({ length: 70 }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }));
  private next = 0;
  private owed = 0;

  constructor() {
    const geo = new THREE.BufferGeometry(), across = 5;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * across * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * across * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 1; i < TRAIL; i++) for (let k = 0; k < across - 1; k++) {
      const a = (i - 1) * across + k, b = i * across + k;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const points = new THREE.BufferGeometry();
    points.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.drops.length * 3).fill(-9), 3).setUsage(THREE.DynamicDrawUsage));
    this.spray = new THREE.Points(points, new THREE.PointsMaterial({ color: 0xeef4f6, size: 0.13, transparent: true, opacity: 0.8, depthWrite: false }));
    this.mesh.frustumCulled = this.spray.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** `boat` null: what is left of it runs out. `light` 0 … 1. */
  public update(dt: number, boat: Vehicle | null, light: number): void {
    const s = boat ? Math.sin(boat.yaw) : 0, c = boat ? Math.cos(boat.yaw) : 0;
    for (const t of this.trail) t.age += dt;
    while (this.trail.length && this.trail[this.trail.length - 1].age > LAST) this.trail.pop();
    if (boat && Math.abs(boat.speed) > 0.8) {
      const stern = boat.spec.length * 0.46, x = boat.x - s * stern, z = boat.z - c * stern, head = this.trail[0];
      const force = Math.min(1, Math.abs(boat.speed) / 9);
      if (!head || Math.hypot(head.x - x, head.z - z) > 0.9 + Math.abs(boat.speed) * 0.09) {
        // Carried far off: not one long stripe across the river
        if (head && Math.hypot(head.x - x, head.z - z) > 25) this.trail.length = 0;
        this.trail.unshift({ x, z, nx: c, nz: -s, age: 0, force });
        if (this.trail.length > TRAIL) this.trail.pop();
      } else Object.assign(head, { x, z, nx: c, nz: -s, age: 0, force });
      this.owed += dt * Math.max(0, Math.abs(boat.speed) - 3) * 7;
      for (; this.owed >= 1; this.owed--) {
        const d = this.drops[this.next++ % this.drops.length], side = this.next % 2 ? 1 : -1, bow = boat.spec.length * 0.2, w = boat.spec.width * 0.46;
        Object.assign(d, {
          x: boat.x + s * bow + c * side * w, y: WATER_LEVEL + 0.1, z: boat.z + c * bow - s * side * w, life: 0.5 + Math.random() * 0.3,
          vx: s * boat.speed * 0.5 + c * side * (1 + Math.random() * 2), vy: 1 + Math.random() * (0.6 + force * 1.6), vz: c * boat.speed * 0.5 - s * side * (1 + Math.random() * 2),
        });
      }
    }
    this.mesh.visible = this.trail.length > 1;
    if (this.mesh.visible) {
      const pos = this.mesh.geometry.attributes.position, col = this.mesh.geometry.attributes.color, tone = 0.25 + 0.75 * light;
      for (let i = 0; i < TRAIL; i++) {
        const t = this.trail[Math.min(i, this.trail.length - 1)], k = t.age / LAST, wide = 0.55 + Math.sqrt(t.age) * 1.7 * t.force;
        for (let q = 0; q < 5; q++) {
          const o = (q - 2) / 2;
          pos.setXYZ(i * 5 + q, t.x + t.nx * o * wide, WATER_LEVEL + 0.022, t.z + t.nz * o * wide);
          // Foam in the middle at first, later only the two waves at the edges
          const a = q === 0 || q === 4 ? 0 : q === 2 ? Math.max(0, 0.75 - k * 2.6) : 0.55 * (1 - k);
          col.setXYZW(i * 5 + q, 0.93 * tone, 0.96 * tone, 0.97 * tone, i >= this.trail.length ? 0 : a * t.force);
        }
      }
      pos.needsUpdate = col.needsUpdate = true;
    }
    const p = this.spray.geometry.attributes.position;
    let any = false;
    this.drops.forEach((d, i) => {
      if (d.life <= 0) return void p.setY(i, -9);
      any = true;
      d.life -= dt;
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y < WATER_LEVEL) d.life = 0;
      p.setXYZ(i, d.x, d.life > 0 ? d.y : -9, d.z);
    });
    p.needsUpdate = true;
    this.spray.visible = any;
    this.spray.material.color.setRGB(0.93, 0.96, 0.97).multiplyScalar(0.25 + 0.75 * light);
  }
}
