import * as THREE from 'three';

/** Side of a lookup cell in metres. 8 m cuts cell count ~3× vs 4 m while keeping lookups fast. */
const CELL = 8;
/** Anything flat up to this height is stood on; higher things are steps, stages and walls with their own rules. */
const TOP = 0.32;

/** The aerial photo and its speckle, the lowest thing that is seen. */
export const BARE = 0.05;

const key = (cx: number, cz: number): number => (cx + 32768) * 65536 + (cz + 32768);

/**
 * How high the drawn ground is. Roads, pavements, kerbs and yards lie up to 18 cm above the aerial photo so that they do not flicker
 * through each other; without this everybody would stand in them up to the ankles, and bicycles up to a third of the wheel.
 * The heights are read from the finished scenery, so whatever is drawn is also what one stands on.
 *
 * Stored as packed typed arrays (Float32Array triangles + single Int32Array cell index) to avoid hundreds of thousands of small JS arrays.
 */
export class Paving {
  /** Nine floats per triangle: x, y, z of three corners. */
  private tri = new Float32Array(0);
  private triCount = 0;
  /** Packed cell lists: at `offset`, `refs[offset]` is the count, followed by triangle offsets (already × 9). */
  private refs = new Int32Array(0);
  private cells = new Map<number, number>();

  /** Take over every flat, low surface below `source`. */
  public read(source: THREE.Object3D): void {
    source.updateMatrixWorld(true);
    let cap = Math.max(1024, this.triCount * 2);
    let buf = new Float32Array(cap * 9);
    if (this.triCount) buf.set(this.tri.subarray(0, this.triCount * 9));
    let count = this.triCount;

    const tempCells = new Map<number, number[]>();
    // Preserve previously read cells if `read()` is called more than once
    for (const [k, off] of this.cells) {
      const len = this.refs[off];
      const list = new Array<number>(len);
      for (let i = 0; i < len; i++) list[i] = this.refs[off + 1 + i];
      tempCells.set(k, list);
    }

    const add = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
      if (count >= cap) {
        cap *= 2;
        const next = new Float32Array(cap * 9);
        next.set(buf);
        buf = next;
      }
      const id = count * 9;
      count++;
      buf[id] = a.x; buf[id + 1] = a.y; buf[id + 2] = a.z;
      buf[id + 3] = b.x; buf[id + 4] = b.y; buf[id + 5] = b.z;
      buf[id + 6] = c.x; buf[id + 7] = c.y; buf[id + 8] = c.z;
      const x1 = Math.floor(Math.max(a.x, b.x, c.x) / CELL), z1 = Math.floor(Math.max(a.z, b.z, c.z) / CELL);
      for (let x = Math.floor(Math.min(a.x, b.x, c.x) / CELL); x <= x1; x++) {
        for (let z = Math.floor(Math.min(a.z, b.z, c.z) / CELL); z <= z1; z++) {
          const k = key(x, z);
          const list = tempCells.get(k);
          if (list) list.push(id);
          else tempCells.set(k, [id]);
        }
      }
    };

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
      const idxArr = idx?.array;
      const posArr = pos.array;
      const m = o.matrixWorld.elements;
      const identity =
        m[0] === 1 && m[5] === 1 && m[10] === 1 && m[15] === 1 &&
        m[1] === 0 && m[2] === 0 && m[3] === 0 &&
        m[4] === 0 && m[6] === 0 && m[7] === 0 &&
        m[8] === 0 && m[9] === 0 && m[11] === 0 &&
        m[12] === 0 && m[13] === 0 && m[14] === 0;
      for (let i = 0; i < n; i += 3) {
        const p = idxArr ? idxArr[i] : i;
        if (identity) {
          const ay = posArr[p * 3 + 1];
          if (ay > TOP || ay < 0.03) continue;
          const q = idxArr ? idxArr[i + 1] : i + 1;
          const r = idxArr ? idxArr[i + 2] : i + 2;
          const by = posArr[q * 3 + 1], cy = posArr[r * 3 + 1];
          if (by > TOP || cy > TOP || Math.max(ay, by, cy) - Math.min(ay, by, cy) > 0.06) continue;
          a.set(posArr[p * 3], ay, posArr[p * 3 + 2]);
          b.set(posArr[q * 3], by, posArr[q * 3 + 2]);
          c.set(posArr[r * 3], cy, posArr[r * 3 + 2]);
        } else {
          a.fromBufferAttribute(pos, p).applyMatrix4(o.matrixWorld);
          if (a.y > TOP || a.y < 0.03) continue;
          const q = idxArr ? idxArr[i + 1] : i + 1;
          const r = idxArr ? idxArr[i + 2] : i + 2;
          b.fromBufferAttribute(pos, q).applyMatrix4(o.matrixWorld);
          c.fromBufferAttribute(pos, r).applyMatrix4(o.matrixWorld);
          if (b.y > TOP || c.y > TOP || Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y) > 0.06) continue;
        }
        const area = Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
        // Leaves, stones and other small things are not ground
        if (area > 0.15) add(a, b, c);
      }
    };
    visit(source);

    // Trim triangles and pack all cell lists into one flat Int32Array
    this.triCount = count;
    this.tri = buf.slice(0, count * 9);
    let totalRefs = 0;
    for (const list of tempCells.values()) totalRefs += 1 + list.length;
    const refs = new Int32Array(totalRefs);
    const cells = new Map<number, number>();
    let offset = 0;
    for (const [k, list] of tempCells) {
      cells.set(k, offset);
      refs[offset++] = list.length;
      for (let i = 0; i < list.length; i++) refs[offset++] = list[i];
    }
    this.refs = refs;
    this.cells = cells;
  }

  /** Height of the topmost paving here, or of the bare ground. */
  public at(x: number, z: number): number {
    const off = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (off === undefined) return BARE;
    const t = this.tri, refs = this.refs, len = refs[off];
    let top = BARE;
    for (let k = 1; k <= len; k++) {
      const i = refs[off + k];
      const ax = t[i], az = t[i + 2], bx = t[i + 3] - ax, bz = t[i + 5] - az, cx = t[i + 6] - ax, cz = t[i + 8] - az;
      const det = bx * cz - cx * bz, px = x - ax, pz = z - az;
      const u = (px * cz - cx * pz) / det, v = (bx * pz - px * bz) / det;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      top = Math.max(top, t[i + 1] + u * (t[i + 4] - t[i + 1]) + v * (t[i + 7] - t[i + 1]));
    }
    return top;
  }

  public get size(): number {
    return this.triCount;
  }
}
