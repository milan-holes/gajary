import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small painted solids for animals and tackle, merged into one geometry with vertex colours. White takes the colour of the instance. */
export type P3 = [number, number, number];

export function paint(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  const c = new THREE.Color(colour), n = flat.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return flat;
}

export const blob = (rx: number, ry: number, rz: number, [x, y, z]: P3, colour = 0xffffff, sides = 8): THREE.BufferGeometry =>
  paint(new THREE.SphereGeometry(1, sides, Math.max(4, sides - 2)).scale(rx, ry, rz).translate(x, y, z), colour);

export function stick(a: P3, b: P3, r0: number, r1: number, colour = 0xffffff, sides = 6): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, sides).translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return paint(g.translate(...a), colour);
}

/** Flat piece from corners, seen from both sides when the material allows. */
export function leaf(pts: P3[], colour = 0xffffff): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 1; i + 1 < pts.length; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, colour);
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return g;
}

/** Many copies of one shape in one draw call; filled anew every frame. */
export class Copies {
  public readonly mesh: THREE.InstancedMesh;
  private n = 0;

  constructor(geo: THREE.BufferGeometry, material: THREE.Material, private readonly most: number, shadow = false) {
    this.mesh = new THREE.InstancedMesh(geo, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  public begin(): void {
    this.n = 0;
  }

  public put(m: THREE.Matrix4, colour: THREE.Color): void {
    if (this.n >= this.most) return;
    this.mesh.setMatrixAt(this.n, m);
    this.mesh.setColorAt(this.n++, colour);
  }

  public end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
