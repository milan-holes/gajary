import * as THREE from 'three';
import type { ColliderBox } from '../types';
import { settings } from '../settings';
import { closestOnSegment } from './Footprint';

type Pt = [number, number];

/** A gate or a small door in a plot fence, as the fence builder leaves it. */
export interface GateSpec {
  a: Pt;
  b: Pt;
  leaves: 1 | 2;
  /** Slats in a low front fence, or sheet metal between houses. */
  low: boolean;
  top: number;
  colour: THREE.Color;
  /** What stops people and cars while it is shut. */
  wall: ColliderBox;
}

export interface Gate extends GateSpec {
  /** 0 shut … 1 wide open. */
  swing: number;
  wanted: 0 | 1;
  /** Side the opener stood on; the leaves turn away from them. */
  side: number;
  /** A car stands behind it: it is left open. The way towards the street, from where it was opened. */
  host?: { x: number; z: number };
}

/** Leaves turn a little further than a right angle. */
const WIDE = 1.75;
/** An open gate left behind falls shut again once its opener is this far away. */
const FORGOTTEN = 70;

/** Unit leaf: hinge at the origin, one metre along X, one metre high. */
function leaf(low: boolean, wide: number): THREE.BufferGeometry {
  const g: THREE.BufferGeometry = low ? new THREE.PlaneGeometry(1, 1) : new THREE.BoxGeometry(1, 1, 0.05);
  g.translate(0.5, 0.5, 0);
  const uv = g.attributes.uv;
  // As many slats or ribs as the fence beside it has
  const k = wide / (low ? 1.1 : 6);
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * k);
  return g;
}

/**
 * All gates of the village. Closed or open they are drawn as instances, because a baked fence cannot move; only those near the
 * player are in the picture.
 */
export class Gates {
  public readonly group = new THREE.Group();
  public readonly list: Gate[];
  private readonly meshes: Record<string, THREE.InstancedMesh> = {};
  private readonly moving = new Set<Gate>();
  private readonly open = new Set<Gate>();
  private last = { x: Infinity, z: Infinity, reach: 0 };
  private readonly put = new THREE.Object3D();

  constructor(specs: GateSpec[], maps: { picket: THREE.Texture; sheet: THREE.Texture }) {
    this.group.name = 'Gates';
    this.group.userData.live = true;
    this.list = specs.map((s) => ({ ...s, swing: 0, wanted: 0, side: 1 }));
    const looks = {
      low: new THREE.MeshLambertMaterial({ map: maps.picket, alphaTest: 0.5, side: THREE.DoubleSide }),
      high: new THREE.MeshLambertMaterial({ map: maps.sheet, side: THREE.DoubleSide }),
    };
    for (const low of [true, false]) for (const leaves of [1, 2] as const) {
      const n = this.list.filter((g) => g.low === low && g.leaves === leaves).length * leaves;
      const m = new THREE.InstancedMesh(leaf(low, leaves === 2 ? 1.7 : 1), low ? looks.low : looks.high, Math.max(1, n));
      // The colours must be there before the mesh is first drawn: three.js does not look for new ones in a frame without shadows,
      // and the gates would stay black
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      this.meshes[`${low}${leaves}`] = m;
      this.group.add(m);
    }
  }

  /** The gate within reach, if any: the nearest one in front of somebody looking along `yaw`. */
  public near(x: number, z: number, yaw: number, reach = 1.9): Gate | null {
    let best: Gate | null = null, dist = reach;
    for (const g of this.list) {
      if (Math.abs(g.wall.cx - x) > 5 || Math.abs(g.wall.cz - z) > 5) continue;
      const c = closestOnSegment(x, z, g.a, g.b);
      if (c.d >= dist) continue;
      // Not the one behind one's back; an open one is found wherever one looks
      if (!g.wanted && c.d > 0.5 && ((c.x - x) * Math.sin(yaw) + (c.z - z) * Math.cos(yaw)) / c.d < 0.2) continue;
      best = g;
      dist = c.d;
    }
    return best;
  }

  /** Open or shut it. False when somebody stands in the way of shutting. */
  public toggle(g: Gate, x: number, z: number): boolean {
    if (g.wanted) {
      if (closestOnSegment(x, z, g.a, g.b).d < 0.6) return false;
      g.wanted = 0;
    } else {
      g.wanted = 1;
      g.side = Math.sign((x - g.a[0]) * -(g.b[1] - g.a[1]) + (z - g.a[1]) * (g.b[0] - g.a[0])) || 1;
      this.open.add(g);
    }
    this.moving.add(g);
    // Free as soon as it opens, solid as soon as it shuts: nobody is caught between the leaves
    g.wall.off = g.wanted === 1;
    return true;
  }

  /** Leave those open behind which a car stands, so that it gets out. */
  public leaveOpen(): void {
    for (const g of this.list) {
      if (!g.host || g.wanted) continue;
      const mx = (g.a[0] + g.b[0]) / 2, mz = (g.a[1] + g.b[1]) / 2;
      this.toggle(g, mx + g.host.x, mz + g.host.z);
      g.swing = 1;
    }
  }

  public update(dt: number, x: number, z: number): void {
    for (const g of this.open) {
      if (g.wanted && !g.host && Math.hypot(g.wall.cx - x, g.wall.cz - z) > FORGOTTEN) this.toggle(g, x, z);
    }
    for (const g of this.moving) {
      g.swing = THREE.MathUtils.clamp(g.swing + (g.wanted ? dt : -dt) * 1.8, 0, 1);
      if (g.swing === g.wanted) {
        this.moving.delete(g);
        if (!g.wanted) this.open.delete(g);
      }
    }
    const reach = Math.min(settings.view, settings.detail * 2), l = this.last;
    if (!this.moving.size && Math.hypot(x - l.x, z - l.z) < 10 && l.reach === reach && !this.stale) return;
    this.stale = this.moving.size > 0;
    this.last = { x, z, reach };
    for (const m of Object.values(this.meshes)) m.count = 0;
    for (const g of this.list) {
      if (Math.hypot(g.wall.cx - x, g.wall.cz - z) > reach) continue;
      const m = this.meshes[`${g.low}${g.leaves}`];
      const [dx, dz] = [g.b[0] - g.a[0], g.b[1] - g.a[1]], len = Math.hypot(dx, dz);
      const t = g.swing * g.swing * (3 - 2 * g.swing) * WIDE * g.side;
      for (let k = 0; k < g.leaves; k++) {
        const [hx, hz] = k ? g.b : g.a;
        this.put.position.set(hx, 0.08, hz);
        this.put.rotation.y = -Math.atan2(k ? -dz : dz, k ? -dx : dx) + (k ? -t : t);
        this.put.scale.set(len / g.leaves - 0.02, g.top - 0.12, 1);
        this.put.updateMatrix();
        m.setMatrixAt(m.count, this.put.matrix);
        m.setColorAt(m.count, g.colour);
        m.count++;
      }
    }
    for (const m of Object.values(this.meshes)) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private stale = true;
}
