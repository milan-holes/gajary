import type { AreaData, GajaryMapData, RoadData } from '../types';
import { closestOnSegment, pointInPolygon } from './Footprint';
import { insideWorld } from './Bounds';

type Pt = [number, number];

/** Height of the sheet of water, see GajaryWorld.buildAreasAndWater. */
export const WATER_LEVEL = 0.095;
/** Half the width of a canal as drawn. */
export const CANAL_HALF = 1.6;
/** Name of the areas that make up the river, cut into pieces of 320 m. */
export const RIVER = 'Morava';
/** Flows through Bratislava: deep, with a current, and never frozen. */
export const DANUBE = 'Dunaj';
/** Its arm through Vrakuňa, some 25 m wide. */
export const LITTLE_DANUBE = 'Malý Dunaj';
/** The course for wild water at the dam of Čunovo: it runs downhill with the ground instead of lying level. */
export const WILD_WATER = 'Areál vodných športov';
const FLOWING: ReadonlySet<string> = new Set([RIVER, DANUBE, LITTLE_DANUBE, WILD_WATER]);
/** Square metres from which on scripts/build_terrain.py levels a water. */
const BROAD = 150_000;
/** From this depth on the feet leave the ground. */
export const SWIM_DEPTH = 1.05;

/**
 * Where the ponds are and how deep. Outlines are from OpenStreetMap; the depth is a guess: a bank that falls by 60 cm per metre down to 1.6 m,
 * in the river 3.2 m.
 * Canals are ditches one can wade through: drawn 3.2 m wide, and knee to hip deep (both guessed). Under roads and paths they run in a pipe.
 */
export class Lakes {
  public readonly waters: AreaData[];
  private readonly broad = new Set<AreaData>();
  /** Edges with land on the other side; where two pieces of water meet there is none. */
  private readonly shore: [Pt, Pt][] = [];
  /** Middle of the river, in the direction it flows. */
  private readonly flow: Pt[];
  /** Middle lines of the canals where they lie open. */
  public readonly canals: [Pt, Pt][] = [];
  /** Bridges over the Danube and its little arm, and over the Morava where the ground is measured, each from some metres before the bank on. */
  public readonly bridges: RoadData[];

  /** Winter: the ponds bear, the river and the canals go on flowing. */
  public frozen = false;

  /** `road`: is there a road or a path within this many metres of its edge? */
  constructor(map: GajaryMapData, road: (x: number, z: number, beside: number) => boolean = () => false) {
    this.flow = map.morava?.flow ?? [];
    this.waters = map.areas.filter((a) => a.kind === 'water' && a.pts.length > 2);
    for (const w of map.waterways) if (!this.broadly(w)) for (let i = 1; i < w.pts.length; i++) {
      const [a, b] = [w.pts[i - 1], w.pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])));
      const at = (k: number): Pt => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      let from: number | null = null;
      for (let k = 0; k <= n; k++) {
        const [x, z] = at(Math.min(n, k + 0.5));
        const open = k < n && insideWorld(map.meta, x, z) && !road(x, z, 0.3);
        if (open) from ??= k;
        else if (from !== null) {
          this.canals.push([at(from), at(k)]);
          from = null;
        }
      }
    }
    if (map.terrain?.river) for (const w of this.waters) if (w.level !== undefined || Math.abs(w.pts.reduce((n, [x, z], i) => { const [u, v] = w.pts[(i + 1) % w.pts.length]; return n + x * v - u * z; }, 0)) / 2 > BROAD) this.broad.add(w);
    const danube = this.waters.filter((w) => w.name !== RIVER ? FLOWING.has(w.name) || w.level !== undefined : map.terrain?.river !== undefined);
    this.bridges = danube.length ? map.roads.filter((r) => r.bridge && !r.up && r.pts.some(([x, z], i) => { const [u, v] = r.pts[Math.max(0, i - 1)]; return danube.some((w) => pointInPolygon(x, z, w.pts) || pointInPolygon((x + u) / 2, (z + v) / 2, w.pts)); })) : [];
    for (const w of this.waters) for (const ring of [w.pts, ...(w.holes ?? [])]) ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.05) return;
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [nx, nz] = [((b[1] - a[1]) / len) * 0.4, (-(b[0] - a[0]) / len) * 0.4];
      if (!this.waters.some((o) => o !== w && (pointInPolygon(mx + nx, mz + nz, o.pts) || pointInPolygon(mx - nx, mz - nz, o.pts)))) this.shore.push([a, b]);
    });
  }

  /** The middle line of a river whose banks are mapped too: no canal of its own. */
  public broadly(w: GajaryMapData['waterways'][number]): boolean {
    return w.name !== RIVER && FLOWING.has(w.name) && this.waters.some((a) => a.name === w.name);
  }

  /** Lies level whatever the ground does; all the other waters follow it. */
  public level(w: AreaData): boolean {
    return this.broad.has(w) || (FLOWING.has(w.name) && w.name !== WILD_WATER);
  }

  /** A pond, not part of the river or of a canal. A lake as broad as the Danube has the level of its own that build_terrain.py gives it, and does not freeze (guess). */
  public still(w: AreaData): boolean {
    return !this.broad.has(w) && !FLOWING.has(w.name) && w.name !== 'Zohorský kanál';
  }

  /** The frozen pond at this place. */
  public icy(x: number, z: number): AreaData | null {
    const w = this.frozen ? this.under(x, z) : null;
    return w && this.still(w) ? w : null;
  }

  public under(x: number, z: number): AreaData | null {
    return this.waters.find((w) => pointInPolygon(x, z, w.pts) && !w.holes?.some((h) => pointInPolygon(x, z, h))) ?? null;
  }

  /** Metres to the nearest bank, from either side. */
  public toShore(x: number, z: number): number {
    let d = Infinity;
    for (const [a, b] of this.shore) d = Math.min(d, closestOnSegment(x, z, a, b).d);
    return d;
  }

  /** 0 on land. */
  public depth(x: number, z: number): number {
    if (this.bridged(x, z)) return 0;
    const water = this.under(x, z);
    if (water && this.frozen && this.still(water)) return 0;
    return water ? Math.min(water.name !== WILD_WATER && (FLOWING.has(water.name) || water.level !== undefined) ? 3.2 : 1.6, 0.12 + this.toShore(x, z) * 0.6) : this.inCanal(x, z);
  }

  /** On a bridge over one of the rivers. */
  public bridged(x: number, z: number): boolean {
    return this.bridges.some((r) => r.pts.some((p, i) => i > 0 && closestOnSegment(x, z, r.pts[i - 1], p).d < r.width / 2 + 0.6));
  }

  /** The nearest point on a bank, and the way from there out over the water. */
  public bank(x: number, z: number): { x: number; z: number; nx: number; nz: number; d: number } | null {
    let best: { x: number; z: number; d: number; a: Pt; b: Pt } | null = null;
    for (const [a, b] of this.shore) {
      const p = closestOnSegment(x, z, a, b);
      if (!best || p.d < best.d) best = { x: p.x, z: p.z, d: p.d, a, b };
    }
    if (!best) return null;
    const { a, b } = best, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
    const side = this.under(best.x + nx * 0.4, best.z + nz * 0.4) ? 1 : -1;
    return { x: best.x, z: best.z, nx: nx * side, nz: nz * side, d: best.d };
  }

  /** Keeps a hull of radius `r` afloat: it is pushed off the bank. */
  public afloat(x: number, z: number, r: number): { x: number; z: number; hit: boolean } {
    const wet = this.under(x, z) !== null;
    if (wet && this.toShore(x, z) >= r) return { x, z, hit: false };
    const p = this.bank(x, z);
    if (!p) return { x, z, hit: false };
    // Away from the point of the bank, which also works round a headland; from dry land simply out over the water
    const [ux, uz] = wet && p.d > 0.01 ? [(x - p.x) / p.d, (z - p.z) / p.d] : [p.nx, p.nz];
    return { x: p.x + ux * r, z: p.z + uz * r, hit: true };
  }

  /** What the current does to anything that floats here, in m/s. Half a metre a second in the middle, less at the banks: a guess. */
  public current(x: number, z: number): { x: number; z: number } {
    if (this.under(x, z)?.name !== RIVER) return { x: 0, z: 0 };
    let best = Infinity, ux = 0, uz = 0;
    for (let i = 1; i < this.flow.length; i++) {
      const [a, b] = [this.flow[i - 1], this.flow[i]], d = closestOnSegment(x, z, a, b).d;
      if (d >= best) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      [best, ux, uz] = [d, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
    }
    const v = 0.55 * Math.max(0.15, 1 - (best / 36) ** 2);
    return { x: ux * v, z: uz * v };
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
      if (this.under(p.x, p.z) && !this.icy(p.x, p.z) && this.toShore(p.x, p.z) > 1.2 && [0.85, 0.7, 0.55].every((k) => far * k < 4.6 || this.under(at(far * k).x, at(far * k).z))) return p;
    }
    return null;
  }

  /** A place in the open water of this pond. */
  public somewhere(w: AreaData, rand: () => number, off = 1.6): { x: number; z: number } {
    const xs = w.pts.map((p) => p[0]), zs = w.pts.map((p) => p[1]);
    const [x0, z0, x1, z1] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    for (let i = 0; i < 40; i++) {
      const [x, z] = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
      if (this.under(x, z) && pointInPolygon(x, z, w.pts) && this.toShore(x, z) > off) return { x, z };
    }
    return { x: w.cx, z: w.cz };
  }
}
