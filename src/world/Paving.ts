import * as THREE from 'three';

/** Side of a lookup cell in metres. */
const CELL = 4;
/** Anything flat up to this height is stood on; higher things are steps, stages and walls with their own rules. */
const TOP = 0.32;

/** The aerial photo and its speckle, the lowest thing that is seen. */
export const BARE = 0.05;

const key = (cx: number, cz: number): number => cx * 65536 + cz;

/**
 * How high the drawn ground is. Roads, pavements, kerbs and yards lie up to 18 cm above the aerial photo so that they do not flicker
 * through each other; without this everybody would stand in them up to the ankles, and bicycles up to a third of the wheel.
 * The heights are read from the finished scenery, so whatever is drawn is also what one stands on.
 */
export class Paving {
  /** Nine numbers per triangle: x, y, z of three corners. */
  private readonly tri: number[] = [];
  private readonly cells = new Map<number, number[]>();

  /** Take over every flat, low surface below `source`. */
  public read(source: THREE.Object3D): void {
    source.updateMatrixWorld(true);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const visit = (o: THREE.Object3D): void => {
      if (o.userData.live) return;
      for (const child of o.children) visit(child);
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
      const geo = (o as THREE.Mesh).geometry, pos = geo.attributes.position, idx = geo.index;
      // Upright and high things first: the box is much cheaper than all the corners
      geo.computeBoundingBox();
      const box = geo.boundingBox!.clone().applyMatrix4(o.matrixWorld);
      if (box.min.y > TOP || box.max.y < 0.03) return;
      const n = idx ? idx.count : pos.count;
      for (let i = 0; i < n; i += 3) {
        const [p, q, r] = idx ? [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)] : [i, i + 1, i + 2];
        a.fromBufferAttribute(pos, p).applyMatrix4(o.matrixWorld);
        if (a.y > TOP || a.y < 0.03) continue;
        b.fromBufferAttribute(pos, q).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(pos, r).applyMatrix4(o.matrixWorld);
        if (b.y > TOP || c.y > TOP || Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y) > 0.06) continue;
        const area = Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
        // Leaves, stones and other small things are not ground
        if (area > 0.15) this.add(a, b, c);
      }
    };
    visit(source);
  }

  private add(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void {
    const id = this.tri.length;
    this.tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const x1 = Math.floor(Math.max(a.x, b.x, c.x) / CELL), z1 = Math.floor(Math.max(a.z, b.z, c.z) / CELL);
    for (let x = Math.floor(Math.min(a.x, b.x, c.x) / CELL); x <= x1; x++) for (let z = Math.floor(Math.min(a.z, b.z, c.z) / CELL); z <= z1; z++) {
      const list = this.cells.get(key(x, z));
      if (list) list.push(id);
      else this.cells.set(key(x, z), [id]);
    }
  }

  /** Height of the topmost paving here, or of the bare ground. */
  public at(x: number, z: number): number {
    const list = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return BARE;
    const t = this.tri;
    let top = BARE;
    for (const i of list) {
      const ax = t[i], az = t[i + 2], bx = t[i + 3] - ax, bz = t[i + 5] - az, cx = t[i + 6] - ax, cz = t[i + 8] - az;
      const det = bx * cz - cx * bz, px = x - ax, pz = z - az;
      const u = (px * cz - cx * pz) / det, v = (bx * pz - px * bz) / det;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      top = Math.max(top, t[i + 1] + u * (t[i + 4] - t[i + 1]) + v * (t[i + 7] - t[i + 1]));
    }
    return top;
  }

  public get size(): number {
    return this.tri.length / 9;
  }
}
