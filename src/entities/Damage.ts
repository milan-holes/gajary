import * as THREE from 'three';
import { hash } from '../world/Decorations';
import { carModel, type CarBody } from './VehicleModels';
import type { Vehicle } from './VehicleSystem';

/** A blow against the bodywork in the frame of the vehicle: where, which way it pushes, and how hard (1 is a wall at 80 km/h). */
export interface Blow {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  force: number;
}

/** A mesh of one damaged vehicle with a shape of its own; the undamaged one is shared by all of its kind. */
interface Bent {
  mesh: THREE.Mesh;
  /** What it was before. */
  whole: THREE.BufferGeometry;
  /** Undented points in the frame of the vehicle, and the way back into the frame of the mesh. */
  home: Float32Array;
  now: Float32Array;
  back: THREE.Matrix4;
  light: boolean;
  paint: boolean;
}

/** Deepest dent in metres. */
const DEEPEST = 0.5;
const radius = (force: number): number => 0.45 + force * 0.95;

/** Smooth noise from 0 to 1 with folds about `cell` metres wide: sheet metal buckles, it does not splinter. */
function folds(x: number, y: number, z: number, cell: number, seed: number): number {
  const [gx, gy, gz] = [x / cell + 50, y / cell + 50, z / cell + 50], [ix, iy, iz] = [Math.floor(gx), Math.floor(gy), Math.floor(gz)];
  const ease = (t: number) => t * t * (3 - 2 * t), [u, v, w] = [ease(gx - ix), ease(gy - iy), ease(gz - iz)];
  let sum = 0;
  for (let k = 0; k < 8; k++) {
    const [a, b, c] = [k & 1, (k >> 1) & 1, k >> 2];
    sum += hash((ix + a) * 73 + (iy + b) * 7919 + (iz + c) * 104729, seed) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return sum;
}

/** How far a point of the bodywork gives way. Exported for the tests. */
export function dent(px: number, py: number, pz: number, b: Blow): number {
  const r = radius(b.force), d = Math.hypot(px - b.x, (py - b.y) * 0.8, pz - b.z) / r;
  if (d >= 1) return 0;
  // A function of the place alone, or seams would tear open
  const rough = 0.55 + 0.9 * folds(px, py, pz, 0.24, 4);
  return (0.04 + 0.4 * b.force) * (1 - d * d) ** 1.2 * rough;
}

/** Split long edges in the middle until none is longer than `limit`, so that a plain panel can crumple. Depends on nothing but the edge: neighbours stay joined. */
export function refine(source: THREE.BufferGeometry, limit: number): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  const names = Object.keys(g.attributes), sizes = names.map((n) => g.attributes[n].itemSize), from = names.map((n) => g.attributes[n].array);
  const out: number[][] = names.map(() => []);
  type Corner = number[][];
  const at = names.indexOf('position');
  const far = (a: Corner, b: Corner) => Math.hypot(a[at][0] - b[at][0], a[at][1] - b[at][1], a[at][2] - b[at][2]);
  const middle = (a: Corner, b: Corner): Corner => a.map((v, k) => v.map((n, i) => (n + b[k][i]) / 2));
  const put = (a: Corner, b: Corner, c: Corner, depth: number): void => {
    const [ab, bc, ca] = [far(a, b), far(b, c), far(c, a)], longest = Math.max(ab, bc, ca);
    if (longest <= limit || depth > 9) return [a, b, c].forEach((p) => p.forEach((v, k) => out[k].push(...v)));
    if (longest === ab) {
      const m = middle(a, b);
      put(a, m, c, depth + 1);
      put(m, b, c, depth + 1);
    } else if (longest === bc) {
      const m = middle(b, c);
      put(a, b, m, depth + 1);
      put(a, m, c, depth + 1);
    } else {
      const m = middle(c, a);
      put(a, b, m, depth + 1);
      put(m, b, c, depth + 1);
    }
  };
  const corner = (i: number): Corner => names.map((_, k) => Array.from({ length: sizes[k] }, (_v, j) => from[k][i * sizes[k] + j]));
  for (let i = 0; i < g.attributes.position.count; i += 3) put(corner(i), corner(i + 1), corner(i + 2), 0);
  const made = new THREE.BufferGeometry();
  names.forEach((n, k) => made.setAttribute(n, new THREE.Float32BufferAttribute(out[k], sizes[k])));
  g.dispose();
  return made;
}

let cracks: THREE.MeshBasicMaterial | null = null;
/** A stone's throw into a windscreen: rays and rings. */
function crackMaterial(): THREE.MeshBasicMaterial {
  if (cracks) return cracks;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(232,240,244,0.9)';
  const [cx, cy] = [190, 140], rays = 17;
  const point = (i: number, r: number): [number, number] => {
    const a = (i / rays) * Math.PI * 2 + hash(i % rays, 3) * 0.25, k = r * (0.85 + hash(i % rays, Math.round(r)) * 0.3);
    return [cx + Math.cos(a) * k * 1.4, cy + Math.sin(a) * k];
  };
  for (let i = 0; i < rays; i++) {
    g.lineWidth = 1.2 + hash(i, 5) * 1.6;
    g.beginPath();
    g.moveTo(cx, cy);
    for (let r = 25; r < 120 + hash(i, 8) * 160; r += 25) g.lineTo(...point(i, r));
    g.stroke();
  }
  for (const r of [14, 30, 52, 80, 118]) for (let i = 0; i < rays; i++) if (hash(i, r) > r / 190) {
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(...point(i, r));
    g.lineTo(...point(i + 1, r));
    g.stroke();
  }
  const m = g.createRadialGradient(cx, cy, 2, cx, cy, 46);
  m.addColorStop(0, 'rgba(240,246,248,0.95)');
  m.addColorStop(1, 'rgba(240,246,248,0)');
  g.fillStyle = m;
  g.fillRect(0, 0, 512, 256);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return (cracks = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}

/** Broken glass on the front (1) or rear (-1) window of a car. */
function crackedGlass(body: CarBody, end: 1 | -1): THREE.Mesh {
  const { cab: [c0, c1, c2, c3], wid, belt, roof } = carModel(body).shape;
  const wb = wid * 0.45, wr = wid * 0.35, yb = belt - 0.02, yr = roof - 0.05, o = 0.012;
  const [zb, zr] = end > 0 ? [c0 + o, c1 + o] : [c3 - o, c2 - o];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([wb, yb + o, zb, wr, yr + o, zr, -wr, yr + o, zr, wb, yb + o, zb, -wr, yr + o, zr, -wb, yb + o, zb], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.1, 1, 0.9, 1, 0, 0, 0.9, 1, 1, 0], 2));
  const m = new THREE.Mesh(g, crackMaterial());
  m.renderOrder = 2;
  return m;
}

/** What is lying on the road after a crash. */
const SHARDS = 90;
const LYING = 25;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();

/**
 * Damage one can see: panels give way where they were hit, the paint is scraped off, lamps go out, glass cracks, plates hang loose, and splinters fly.
 * Each damaged vehicle gets shapes of its own; a repair gives it back the shared ones.
 */
export class Damage {
  public readonly group = new THREE.Group();
  private readonly bent = new Map<Vehicle, { parts: Bent[]; glass: Set<number>; loose: { mesh: THREE.Object3D; at: THREE.Vector3; turn: THREE.Euler }[]; extra: THREE.Object3D[] }>();
  private readonly shards: THREE.InstancedMesh;
  private readonly bits = Array.from({ length: SHARDS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, size: 0, left: 0, floor: 0 }));
  private next = 0;

  constructor() {
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.06), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), SHARDS);
    this.shards.frustumCulled = false;
    this.shards.visible = false;
    for (let i = 0; i < SHARDS; i++) this.shards.setColorAt(i, C.setHex(0xffffff));
    this.group.add(this.shards);
  }

  public has(v: Vehicle): boolean {
    return this.bent.has(v);
  }

  /**
   * `nx, nz`: from the vehicle towards what it hit, in the world. The place on the body is where that direction leaves it.
   * `along`: metres from the middle, where the contact is known better than that.
   */
  public strike(v: Vehicle, nx: number, nz: number, force: number, along?: number): void {
    // Armour does not give way
    if (v.spec.bike || v.spec.tracks || v.spec.open || v.coat !== undefined || force < 0.08) return;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    const lx = nx * c - nz * s, lz = nx * s + nz * c, hw = v.spec.width / 2, hl = v.spec.length / 2;
    const k = Math.min(hw / Math.max(0.001, Math.abs(lx)), hl / Math.max(0.001, Math.abs(lz)));
    const z = along !== undefined && Math.abs(lx) > Math.abs(lz) ? THREE.MathUtils.clamp(along, -hl, hl) : lz * k;
    this.apply(v, { x: lx * k, y: 0.62, z, dx: -lx, dz: -lz, force: Math.min(1, force) });
    this.scatter(v, nx, nz, lx * k, z, force);
  }

  private apply(v: Vehicle, b: Blow): void {
    const own = this.bent.get(v) ?? this.take(v);
    for (const p of own.parts) this.bend(p, b);
    for (const l of own.loose) {
      const k = dent(l.at.x, l.at.y, l.at.z, b);
      if (!k) continue;
      l.mesh.position.x += b.dx * k;
      l.mesh.position.z += b.dz * k;
      // One screw holds
      if (b.force > 0.3) l.mesh.rotation.z += (hash(v.id, Math.round(b.force * 50)) - 0.5) * 1.3 * b.force;
    }
    const body = BODY[v.spec.kind];
    if (!body || b.force < 0.5) return;
    const end = b.z > v.spec.length * 0.3 ? 1 : b.z < -v.spec.length * 0.3 ? -1 : 0;
    if (!end || own.glass.has(end)) return;
    own.glass.add(end);
    const pane = crackedGlass(body, end);
    v.mesh.add(pane);
    own.extra.push(pane);
  }

  /** Shapes of its own for a vehicle, fine enough to crumple. */
  private take(v: Vehicle) {
    const own = { parts: [] as Bent[], glass: new Set<number>(), loose: [] as { mesh: THREE.Object3D; at: THREE.Vector3; turn: THREE.Euler }[], extra: [] as THREE.Object3D[] };
    v.mesh.updateWorldMatrix(true, true);
    const toCar = v.mesh.matrixWorld.clone().invert();
    const wheels = new Set<THREE.Object3D>([...v.wheels, ...v.frontWheels]);
    const visit = (o: THREE.Object3D): void => {
      if (wheels.has(o)) return;
      for (const child of o.children) visit(child);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.unbent) return;
      if (mesh.geometry.type === 'PlaneGeometry') {
        own.loose.push({ mesh, at: mesh.position.clone(), turn: mesh.rotation.clone() });
        return;
      }
      const into = toCar.clone().multiply(mesh.matrixWorld), whole = mesh.geometry;
      const light = mesh.material === v.headlights || mesh.material === v.taillights;
      const geo = refine(whole, 0.17), pos = geo.attributes.position, home = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) V.fromBufferAttribute(pos, i).applyMatrix4(into).toArray(home, i * 3);
      const paint = mesh.material === v.bodyMat;
      if (paint && !geo.attributes.color) geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
      mesh.geometry = geo;
      own.parts.push({ mesh, whole, home, now: home.slice(), back: into.clone().invert(), light, paint });
    };
    visit(v.mesh);
    v.bodyMat.vertexColors = true;
    v.bodyMat.needsUpdate = true;
    this.bent.set(v, own);
    return own;
  }

  private bend(p: Bent, b: Blow): void {
    const { home, now } = p, geo = p.mesh.geometry, pos = geo.attributes.position as THREE.BufferAttribute, nor = geo.attributes.normal as THREE.BufferAttribute;
    const col = p.paint ? (geo.attributes.color as THREE.BufferAttribute) : null;
    const moved = new Uint8Array(pos.count);
    let any = false;
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [home[i * 3], home[i * 3 + 1], home[i * 3 + 2]], k = dent(x, y, z, b);
      if (!k) continue;
      any = true;
      moved[i] = 1;
      if (p.light && b.force > 0.3 && k > 0.09) {
        // The lamp is gone; what is left is the hole
        now.set([Math.sign(x) * 0.3, 0.5, z * 0.7], i * 3);
      } else {
        const rise = (folds(x, y, z, 0.19, 9) - 0.42) * k * 0.9;
        const to = [now[i * 3] + b.dx * k, now[i * 3 + 1] + rise, now[i * 3 + 2] + b.dz * k];
        const off = Math.hypot(to[0] - x, to[1] - y, to[2] - z), hold = off > DEEPEST ? DEEPEST / off : 1;
        now.set([x + (to[0] - x) * hold, Math.max(0.1, y + (to[1] - y) * hold), z + (to[2] - z) * hold], i * 3);
      }
      if (col) {
        // Bare metal and dirt where it was scraped
        const worn = Math.max(0.35, col.getX(i) - Math.min(0.5, k * 1.9) * folds(x, y, z, 0.06, 2));
        col.setXYZ(i, worn, worn, worn);
      }
      V.fromArray(now, i * 3).applyMatrix4(p.back);
      pos.setXYZ(i, V.x, V.y, V.z);
    }
    if (!any) return;
    // Sharp folds: every triangle that has moved gets its own direction
    const [a, ab, ac] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let t = 0; nor && t < pos.count; t += 3) {
      if (!moved[t] && !moved[t + 1] && !moved[t + 2]) continue;
      a.fromBufferAttribute(pos, t);
      ab.fromBufferAttribute(pos, t + 1).sub(a);
      ac.fromBufferAttribute(pos, t + 2).sub(a);
      ab.cross(ac).normalize();
      for (let k = 0; k < 3; k++) nor.setXYZ(t + k, ab.x, ab.y, ab.z);
    }
    pos.needsUpdate = true;
    if (nor) nor.needsUpdate = true;
    if (col) col.needsUpdate = true;
  }

  /** Splinters of glass and plastic. */
  private scatter(v: Vehicle, nx: number, nz: number, lx: number, lz: number, force: number): void {
    if (force < 0.25) return;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), x = v.x + lx * c + lz * s, z = v.z - lx * s + lz * c;
    for (let i = 0; i < Math.round(6 + force * 22); i++) {
      const n = this.next++ % SHARDS, a = Math.atan2(-nx, -nz) + (Math.random() - 0.5) * 2.6, fast = (1 + Math.random() * 4) * (0.5 + force);
      Object.assign(this.bits[n], { x, y: v.y + 0.45 + Math.random() * 0.4, z, vx: Math.sin(a) * fast, vy: 1.2 + Math.random() * 3 * force, vz: Math.cos(a) * fast, turn: Math.random() * 6, size: 0.35 + Math.random() * 0.9, left: LYING, floor: v.y + 0.03 });
      const kind = Math.random();
      this.shards.setColorAt(n, kind < 0.5 ? C.setHex(0xcfdbe0) : kind < 0.7 ? C.setHex(0x1c1d20) : kind < 0.8 ? C.setHex(0xe08a1e) : C.copy(v.bodyMat.color));
    }
    this.shards.instanceColor!.needsUpdate = true;
  }

  public update(dt: number): void {
    let any = false;
    this.bits.forEach((b, i) => {
      if (b.left > 0) {
        b.left -= dt;
        any = true;
        if (b.y > b.floor || b.vy > 0) {
          b.vy -= 12 * dt;
          b.x += b.vx * dt;
          b.z += b.vz * dt;
          b.y = Math.max(b.floor, b.y + b.vy * dt);
          b.turn += dt * 9;
        }
      }
      M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.turn, b.turn * 0.7, 0)), S.setScalar(b.left > 0 ? b.size : 0));
      this.shards.setMatrixAt(i, M);
    });
    this.shards.visible = any;
    if (any) this.shards.instanceMatrix.needsUpdate = true;
  }

  /** As good as new. */
  public repair(v: Vehicle): void {
    const own = this.bent.get(v);
    if (!own) return;
    for (const p of own.parts) {
      p.mesh.geometry.dispose();
      p.mesh.geometry = p.whole;
    }
    for (const l of own.loose) {
      l.mesh.position.copy(l.at);
      l.mesh.rotation.copy(l.turn);
    }
    for (const e of own.extra) {
      e.removeFromParent();
      (e as THREE.Mesh).geometry.dispose();
    }
    v.bodyMat.vertexColors = false;
    v.bodyMat.needsUpdate = true;
    this.bent.delete(v);
  }
}

const BODY: Partial<Record<Vehicle['spec']['kind'], CarBody>> = {
  octavia: 'wagon', police: 'wagon', felicia: 'hatch', fabia: 'hatch', golf: 'hatch', sport: 'coupe', suv: 'suv', van: 'van', taxi: 'wagon', ambulance: 'transporter',
};
