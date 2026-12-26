import type { AreaData, GajaryMapData } from '../types';
import { closestOnSegment, pointInPolygon } from './Footprint';

type Pt = [number, number];

/** Height of the sheet of water, see GajaryWorld.buildAreasAndWater. */
export const WATER_LEVEL = 0.095;
/** Half the width of a canal as drawn. */
export const CANAL_HALF = 1.6;
/** From this depth on the feet leave the ground. */
export const SWIM_DEPTH = 1.05;

/**
 * Where the ponds are and how deep. Outlines are from OpenStreetMap; the depth is a guess: a bank that falls by 60 cm per metre down to 1.6 m.
 * Canals are ditches one can wade through: drawn 3.2 m wide, and knee to hip deep (both guessed). Under roads and paths they run in a pipe.
 */
export class Lakes {
  public readonly waters: AreaData[];
  /** Edges with land on the other side; where two pieces of water meet there is none. */
  private readonly shore: [Pt, Pt][] = [];
  /** Middle lines of the canals where they lie open. */
  public readonly canals: [Pt, Pt][] = [];

  /** `road`: is there a road or a path within this many metres of its edge? */
  constructor(map: GajaryMapData, road: (x: number, z: number, beside: number) => boolean = () => false) {
    const { bounds } = map.meta;
    for (const w of map.waterways) for (let i = 1; i < w.pts.length; i++) {
      const [a, b] = [w.pts[i - 1], w.pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])));
      const at = (k: number): Pt => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      let from: number | null = null;
      for (let k = 0; k <= n; k++) {
        const [x, z] = at(Math.min(n, k + 0.5));
        const open = k < n && x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ && !road(x, z, 0.3);
        if (open) from ??= k;
        else if (from !== null) {
          this.canals.push([at(from), at(k)]);
          from = null;
        }
      }
    }
    this.waters = map.areas.filter((a) => a.kind === 'water' && a.pts.length > 2);
    for (const w of this.waters) w.pts.forEach((a, i) => {
      const b = w.pts[(i + 1) % w.pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.05) return;
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [nx, nz] = [((b[1] - a[1]) / len) * 0.4, (-(b[0] - a[0]) / len) * 0.4];
      if (!this.waters.some((o) => o !== w && (pointInPolygon(mx + nx, mz + nz, o.pts) || pointInPolygon(mx - nx, mz - nz, o.pts)))) this.shore.push([a, b]);
    });
  }

  public under(x: number, z: number): AreaData | null {
    return this.waters.find((w) => pointInPolygon(x, z, w.pts)) ?? null;
  }

  /** Metres to the nearest bank, from either side. */
  public toShore(x: number, z: number): number {
    let d = Infinity;
    for (const [a, b] of this.shore) d = Math.min(d, closestOnSegment(x, z, a, b).d);
    return d;
  }

  /** 0 on land. */
  public depth(x: number, z: number): number {
    return this.under(x, z) ? Math.min(1.6, 0.12 + this.toShore(x, z) * 0.6) : this.inCanal(x, z);
  }

  private inCanal(x: number, z: number): number {
    let d = CANAL_HALF;
    for (const [a, b] of this.canals) {
      if (x < Math.min(a[0], b[0]) - d || x > Math.max(a[0], b[0]) + d || z < Math.min(a[1], b[1]) - d || z > Math.max(a[1], b[1]) + d) continue;
      d = Math.min(d, closestOnSegment(x, z, a, b).d);
    }
    return d < CANAL_HALF ? Math.min(0.85, 0.12 + (CANAL_HALF - d) * 0.8) : 0;
  }

  /** Where a float would land when cast from here, as close to the wanted direction as possible. `null` when there is no water within reach. */
  public cast(x: number, z: number, yaw: number): { x: number; z: number } | null {
    if (this.toShore(x, z) > 4.5) return null;
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7]) for (const far of [12, 10, 8, 6, 4.5, 3]) {
      const at = (d: number) => ({ x: x + Math.sin(yaw + turn) * d, z: z + Math.cos(yaw + turn) * d }), p = at(far);
      // Not over a strip of land into the next pond
      if (this.under(p.x, p.z) && this.toShore(p.x, p.z) > 1.2 && [0.85, 0.7, 0.55].every((k) => far * k < 4.6 || this.under(at(far * k).x, at(far * k).z))) return p;
    }
    return null;
  }

  /** A place in the open water of this pond. */
  public somewhere(w: AreaData, rand: () => number, off = 1.6): { x: number; z: number } {
    const xs = w.pts.map((p) => p[0]), zs = w.pts.map((p) => p[1]);
    const [x0, z0, x1, z1] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    for (let i = 0; i < 40; i++) {
      const [x, z] = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
      if (pointInPolygon(x, z, w.pts) && this.toShore(x, z) > off) return { x, z };
    }
    return { x: w.cx, z: w.cz };
  }
}
