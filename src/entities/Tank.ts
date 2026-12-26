import * as THREE from 'three';
import { blob, join, paint, stick } from './Shapes';

/**
 * Light tank after the Czechoslovak LT vz. 35, the tank of the army that built the bunkers of 1938. Its outer size follows the real one (4.9 × 2.06 × 2.37 m, from general
 * knowledge, not measured); the plates are simplified. That one stands by the bunker in Gajary is invented, a wish of the user.
 */
export const TANK = { length: 4.9, width: 2.06, height: 2.37 };
/** Middle of the turret ring, and of the gun in the turret, in the tank's own space. */
const RING = { y: 1.55, z: 0.22 }, GUN = { y: 0.36, z: 0.72 }, BARREL = 1.62;
/** Paint of the vehicle, over which the patches are laid. */
export const TANK_PAINT = 0x5f6b3c;
const OLIVE = 0xffffff, SAND = 0xb59d6c, EARTH = 0x6b4a31, IRON = 0x2b2d2f, RUBBER = 0x1d1e20;

const plate = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), colour);

/** A patch of camouflage: the vehicle's paint multiplies every colour, so it is divided out here. */
const patch = (...a: Parameters<typeof plate>): THREE.BufferGeometry => {
  const g = plate(...a), c = g.attributes.color as THREE.BufferAttribute, base = new THREE.Color(TANK_PAINT);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) / base.r, c.getY(i) / base.g, c.getZ(i) / base.b);
  return g;
};

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};

/** Painted parts in white take the colour of the vehicle; patches of camouflage and the running gear have their own. */
const hull = (): THREE.BufferGeometry => once('hull', () => {
  const parts = [
    plate(1.32, 0.72, 4.3, 0, 0.78, -0.02, OLIVE), plate(2.02, 0.42, 3.1, 0, 1.3, -0.35, OLIVE), plate(1.96, 0.05, 3.06, 0, 1.53, -0.35, OLIVE),
    plate(1.34, 0.1, 1.05, 0, 1.12, 1.78, OLIVE, 0.28), plate(1.3, 0.55, 0.1, 0, 0.72, 2.18, OLIVE, -0.35), plate(1.34, 0.44, 0.1, 0, 1.34, 1.22, OLIVE),
    plate(1.7, 0.24, 1.3, 0, 1.5, -1.42, OLIVE, -0.1), plate(1.34, 0.6, 0.1, 0, 0.88, -2.2, OLIVE, 0.2),
    // Patches of the three-coloured paint
    patch(0.62, 0.43, 0.9, 0.71, 1.3, -0.1, SAND), patch(0.5, 0.43, 0.7, -0.77, 1.3, -1.2, EARTH), patch(0.6, 0.062, 0.8, -0.4, 1.53, 0.5, EARTH), patch(0.55, 0.062, 0.6, 0.6, 1.53, -0.8, SAND),
    // Driver's flap and the machine gun beside it
    plate(0.42, 0.16, 0.05, 0.34, 1.38, 1.28, IRON), blob(0.13, 0.13, 0.09, [-0.36, 1.36, 1.28], OLIVE, 10), stick([-0.36, 1.36, 1.3], [-0.36, 1.37, 1.72], 0.028, 0.022, IRON, 7),
    // Exhaust, spade, spare links, towing hooks
    stick([-0.72, 1.42, -2.14], [0.72, 1.42, -2.14], 0.085, 0.085, 0x6e4a34, 10), stick([0.98, 1.58, -1.2], [0.98, 1.58, 0.1], 0.018, 0.018, 0x8a6a3e, 6), plate(0.2, 0.02, 0.24, 0.98, 1.58, 0.2, IRON),
    plate(0.7, 0.16, 0.05, 0, 0.98, 2.24, IRON, -0.35), stick([-0.5, 0.55, 2.18], [-0.5, 0.55, 2.34], 0.04, 0.03, IRON, 7), stick([0.5, 0.55, 2.18], [0.5, 0.55, 2.34], 0.04, 0.03, IRON, 7),
  ];
  for (const s of [-1, 1]) {
    // Mudguards, side skirt with the springs
    parts.push(plate(0.36, 0.035, 4.5, s * 0.85, 1.08, -0.05, OLIVE), plate(0.36, 0.035, 0.42, s * 0.85, 0.98, 2.34, OLIVE, 0.5), patch(0.05, 0.3, 2.5, s * 0.99, 0.7, -0.1, s > 0 ? EARTH : SAND));
    for (const z of [-0.95, 0.35]) parts.push(stick([s * 1.0, 0.8, z], [s * 1.0, 0.5, z + 0.25], 0.045, 0.045, IRON, 6), stick([s * 1.0, 0.8, z], [s * 1.0, 0.5, z - 0.25], 0.045, 0.045, IRON, 6));
  }
  return join(parts);
});
const turret = (): THREE.BufferGeometry => once('turret', () => join([
  paint(new THREE.CylinderGeometry(0.62, 0.72, 0.62, 12).translate(0, 0.31, 0), OLIVE), paint(new THREE.CylinderGeometry(0.63, 0.63, 0.03, 12).translate(0, 0.63, 0), OLIVE),
  plate(0.92, 0.5, 0.36, 0, 0.33, 0.52, OLIVE), patch(0.5, 0.5, 0.4, 0.33, 0.33, 0.5, SAND), patch(0.6, 0.4, 0.3, 0, 0.3, -0.6, EARTH),
  // Commander's cupola with a lid that stands open, slits, aerial
  paint(new THREE.CylinderGeometry(0.27, 0.29, 0.18, 12).translate(0.2, 0.72, -0.14), OLIVE), paint(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 12).translate(0.2, 0.815, -0.14), 0x101112),
  paint(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 12).rotateX(Math.PI / 2 - 0.2).translate(0.2, 1.05, -0.42), OLIVE),
  ...[-1, 0, 1].map((i) => plate(0.14, 0.04, 0.02, 0.2 + i * 0.16, 0.73, 0.13 - Math.abs(i) * 0.04, IRON)), stick([-0.45, 0.6, -0.4], [-0.5, 1.75, -0.55], 0.009, 0.004, IRON, 4),
]));
const gun = (): THREE.BufferGeometry => once('gun', () => join([
  blob(0.2, 0.19, 0.12, [0, 0, 0], OLIVE, 12), stick([0, 0, 0.05], [0, 0, 0.55], 0.075, 0.062, OLIVE, 10), stick([0, 0, 0.5], [0, 0, BARREL], 0.042, 0.034, IRON, 10), paint(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10).rotateX(Math.PI / 2).translate(0, 0, BARREL - 0.04), IRON),
  stick([0, -0.13, 0.05], [0, -0.13, 0.9], 0.036, 0.03, OLIVE, 8), stick([-0.3, 0.02, 0], [-0.3, 0.02, 0.42], 0.026, 0.02, IRON, 7),
]));
const roller = (r: number, teeth: boolean): THREE.BufferGeometry => once(`roller${r}${teeth}`, () => {
  const parts = [paint(new THREE.CylinderGeometry(r, r, 0.2, 14).rotateZ(Math.PI / 2), RUBBER), paint(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.215, 12).rotateZ(Math.PI / 2), 0x5c6048)];
  for (let i = 0; i < (teeth ? 12 : 5); i++) {
    const a = (i / (teeth ? 12 : 5)) * Math.PI * 2, k = teeth ? r + 0.02 : r * 0.42;
    parts.push(plate(teeth ? 0.1 : 0.23, 0.05, 0.05, 0, Math.cos(a) * k, Math.sin(a) * k, IRON, a));
  }
  return join(parts);
});
const link = (): THREE.BufferGeometry => once('link', () => join([plate(0.31, 0.03, 0.115, 0, 0, 0, 0x3a3b3c), plate(0.33, 0.045, 0.03, 0, -0.012, 0.03, 0x4c4d4e)]));

/** Way of the track round the wheels, as seen from the side: [z, y], a closed loop; the lower run lies on the ground. */
const LOOP: [number, number][] = (() => {
  const out: [number, number][] = [], arc = (z: number, y: number, r: number, from: number, to: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8;
      out.push([z + Math.sin(a) * r, y + Math.cos(a) * r]);
    }
  };
  arc(2.02, 0.64, 0.33, 0, 2.5);
  arc(1.45, 0.24, 0.22, 2.5, Math.PI);
  arc(-1.5, 0.24, 0.22, Math.PI, 3.8);
  arc(-1.95, 0.66, 0.36, 3.8, Math.PI * 2);
  return out;
})();
const WAY = LOOP.map((p, i) => Math.hypot(LOOP[(i + 1) % LOOP.length][0] - p[0], LOOP[(i + 1) % LOOP.length][1] - p[1]));
const ROUND = WAY.reduce((a, b) => a + b, 0), LINKS = 84;

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);

/** Tracks, wheels, turret and gun of one tank. */
export class TankBody {
  private readonly turret = new THREE.Group();
  private readonly gun = new THREE.Group();
  private readonly links: THREE.InstancedMesh;
  private readonly rolls: { mesh: THREE.Mesh; r: number; side: 0 | 1 }[] = [];
  /** Metres each track has run, left and right. */
  private readonly run: [number, number] = [0, 0];
  private recoil = 0;
  /** Where the turret points in the world, and how far the gun is raised. */
  public yaw: number;
  public lift = 0;

  constructor(root: THREE.Group, paintwork: THREE.Material, iron: THREE.Material, yaw: number) {
    this.yaw = yaw;
    const add = (geo: THREE.BufferGeometry, to: THREE.Object3D, mat = paintwork): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      to.add(m);
      return m;
    };
    add(hull(), root);
    this.turret.position.set(0, RING.y, RING.z);
    this.gun.position.set(0, GUN.y, GUN.z);
    add(turret(), this.turret);
    add(gun(), this.gun);
    this.turret.add(this.gun);
    root.add(this.turret);
    this.links = new THREE.InstancedMesh(link(), iron, LINKS * 2);
    this.links.castShadow = true;
    this.links.frustumCulled = false;
    root.add(this.links);
    for (const side of [0, 1] as const) {
      const x = side ? -0.86 : 0.86, roll = (r: number, y: number, z: number, teeth = false) => {
        const mesh = add(roller(r, teeth), root, iron);
        mesh.position.set(x, y, z);
        this.rolls.push({ mesh, r, side });
      };
      roll(0.3, 0.64, 2.02);
      roll(0.33, 0.66, -1.95, true);
      for (let i = 0; i < 8; i++) roll(0.17, 0.235, 1.35 - i * 0.4);
      for (const z of [-0.9, 0.1, 1.1]) roll(0.09, 0.9, z);
    }
    this.lay();
  }

  private lay(): void {
    for (const side of [0, 1] as const) for (let i = 0; i < LINKS; i++) {
      let s = ((((i / LINKS) * ROUND + this.run[side]) % ROUND) + ROUND) % ROUND, k = 0;
      while (s > WAY[k] && k < WAY.length - 1) s -= WAY[k++];
      const a = LOOP[k], b = LOOP[(k + 1) % LOOP.length], t = s / (WAY[k] || 1);
      P.set(side ? -0.86 : 0.86, a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t);
      this.links.setMatrixAt(side * LINKS + i, M.compose(P, Q.setFromAxisAngle(X, Math.atan2(a[1] - b[1], b[0] - a[0])), ONE));
    }
    this.links.instanceMatrix.needsUpdate = true;
  }

  /** `turning`: radians a second to the left. Each track runs as fast as its side of the hull. */
  public update(dt: number, hullYaw: number, speed: number, turning: number): void {
    const moved = [(speed - turning * 0.86) * dt, (speed + turning * 0.86) * dt];
    if (Math.abs(moved[0]) + Math.abs(moved[1]) > 1e-4) {
      // Seen from the ground the lower run stands still: the links run round against the way of the tank
      this.run[0] += moved[0];
      this.run[1] += moved[1];
      for (const r of this.rolls) r.mesh.rotation.x += moved[r.side] / r.r;
      this.lay();
    }
    this.recoil = Math.max(0, this.recoil - dt * 1.7);
    this.gun.position.z = GUN.z - this.recoil ** 2 * 0.3;
    this.turret.rotation.y = this.yaw - hullYaw;
    this.gun.rotation.x = -this.lift;
  }

  public kick(): void {
    this.recoil = 1;
  }

  /** End of the barrel and where it points, in the world. */
  public muzzle(at: THREE.Vector3, along: THREE.Vector3): void {
    this.gun.updateWorldMatrix(true, false);
    at.set(0, 0, BARREL + 0.06).applyMatrix4(this.gun.matrixWorld);
    along.set(0, 0, 1).transformDirection(this.gun.matrixWorld);
  }
}
