import * as THREE from 'three';
import type { AreaData } from '../types';
import { pointInPolygon } from './Footprint';

/** Rows in the aerial photo lie two to three metres apart; one piece of a row is this long. */
const APART = 2.5, LONG = 3;
/** Rows are drawn this far around the player, and drawn anew after so many metres. Hills hold some 200 hectares of them: all at once would be a quarter of a million pieces. */
const REACH = 130, AGAIN = 22, MOST = 9000;

interface Vineyard { pts: [number, number][]; yaw: number; x0: number; z0: number; x1: number; z1: number }

/** Lumpy hedge between 0.6 m and 1.9 m, the height vines are tied up to (usual, not measured). */
function hedge(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.5, 1.3, LONG, 1, 2, 4), p = g.attributes.position, uv = g.attributes.uv, shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 0.75 + 0.5 * Math.abs(Math.sin(z * 2.1 + y * 3));
    p.setXYZ(i, x * k, y + 1.25 + 0.12 * Math.sin(z * 2.1 + x), z);
    uv.setXY(i, 0.02 + 0.46 * (z / LONG + 0.5), 0.02 + 0.46 * (y / 1.3 + 0.5) * 0.6);
    shade.fill(0.72 + 0.3 * (y / 1.3 + 0.5), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  return g;
}

/**
 * Vines. Where vineyards are is mapped and which way their rows run is read from the aerial photo (scripts/vineyard_rows.py); distance and height of the rows are usual ones.
 * Pieces in which the photo shows no rows lie fallow.
 */
export class Vineyards {
  public readonly group = new THREE.Group();
  private readonly all: Vineyard[];
  private readonly rows: THREE.InstancedMesh;
  private readonly posts: THREE.InstancedMesh;
  private at: [number, number] | null = null;

  constructor(areas: readonly AreaData[], leaves: THREE.Material, private readonly ground: (x: number, z: number) => number, private readonly free: (x: number, z: number) => boolean) {
    this.all = areas.filter((a) => a.rows !== undefined).map((a) => {
      const xs = a.pts.map((p) => p[0]), zs = a.pts.map((p) => p[1]);
      return { pts: a.pts, yaw: a.rows!, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
    });
    const most = this.all.length ? MOST : 1;
    this.rows = new THREE.InstancedMesh(hedge(), leaves, most);
    this.posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.9, 0.08).translate(0, 0.95, LONG / 2), new THREE.MeshLambertMaterial({ color: 0x8a7258 }), most);
    for (const m of [this.rows, this.posts]) {
      m.count = 0;
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.group.add(m);
    }
  }

  /** How many pieces of a row stand now. */
  public get count(): number { return this.rows.count; }

  /** Middles of the pieces around a point, nearest vineyard or not: each at a fixed place, so that nothing jumps when they are drawn anew. */
  private *near(x: number, z: number): Generator<[number, number, number]> {
    for (const v of this.all) {
      if (x < v.x0 - REACH || x > v.x1 + REACH || z < v.z0 - REACH || z > v.z1 + REACH) continue;
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), along = x * s + z * c, across = x * c - z * s;
      for (let i = Math.ceil((across - REACH) / APART); i * APART < across + REACH; i++) {
        const q = i * APART, half = Math.sqrt(Math.max(0, REACH ** 2 - (q - across) ** 2));
        for (let k = Math.ceil((along - half) / LONG); k * LONG < along + half; k++) {
          const px = k * LONG * s + q * c, pz = k * LONG * c - q * s;
          if (px < v.x0 || px > v.x1 || pz < v.z0 || pz > v.z1 || !pointInPolygon(px, pz, v.pts) || !this.free(px, pz)) continue;
          yield [px, pz, v.yaw];
        }
      }
    }
  }

  public update(x: number, z: number): void {
    if (!this.all.length || (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < AGAIN)) return;
    this.at = [x, z];
    const m = new THREE.Object3D(), tint = new THREE.Color();
    m.rotation.order = 'YXZ';
    let n = 0;
    for (const [px, pz, yaw] of this.near(x, z)) {
      if (n >= MOST) break;
      const s = Math.sin(yaw) * LONG * 0.5, c = Math.cos(yaw) * LONG * 0.5, a = this.ground(px - s, pz - c), b = this.ground(px + s, pz + c), some = Math.abs(Math.sin(px * 12.9 + pz * 78.2));
      m.position.set(px, (a + b) / 2, pz);
      m.rotation.set(-Math.atan2(b - a, LONG), yaw, 0);
      m.scale.set(1, 0.9 + some * 0.2, 1);
      m.updateMatrix();
      this.rows.setMatrixAt(n, m.matrix);
      this.rows.setColorAt(n, tint.setHSL(0.235 + some * 0.05, 0.42, 0.27 + some * 0.07));
      this.posts.setMatrixAt(n, m.matrix);
      n++;
    }
    for (const i of [this.rows, this.posts]) {
      i.count = n;
      i.visible = n > 0;
      i.instanceMatrix.needsUpdate = true;
    }
    if (this.rows.instanceColor) this.rows.instanceColor.needsUpdate = true;
  }
}
