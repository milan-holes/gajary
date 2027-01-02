import type { RoadData } from '../types';

type Pt = [number, number];
/** One piece of a road and the way it is driven: from point `seg` towards point `seg + dir`. */
export interface Leg {
  road: RoadData;
  seg: number;
  dir: 1 | -1;
}

/** An end of a road this close to another one joins it. */
const JOIN = 4;
/** One number per quarter of a metre: a city asks for it millions of times. */
const key = ([x, z]: Pt): number => Math.round(x * 4) * 1048576 + Math.round(z * 4);

/**
 * The streets as cars use them: joined at the junctions, and without anything that leads to a dead end. A car that had to turn round there
 * used to do it across lawns and pavements; on this net it always finds a way on.
 */
export class RoadNet {
  /** Copies of the streets, with a point of their own wherever another one joins. */
  public readonly roads: RoadData[];
  private readonly at = new Map<number, Leg[]>();
  private readonly known = new Set<RoadData>();

  constructor(roads: RoadData[]) {
    this.roads = roads.map((r) => ({ ...r, pts: r.pts.map(([x, z]): Pt => [x, z]) }));
    for (const r of this.roads) this.join(r);
    for (const r of this.roads) this.known.add(r);
    // Cut off dead ends until none is left
    const gone = new Set<string>(), id = (r: number, i: number) => `${r}/${i}`;
    for (let cut = true; cut;) {
      cut = false;
      const degree = new Map<number, number>();
      const each = (what: (r: RoadData, n: number, i: number) => void) => this.roads.forEach((r, n) => { for (let i = 0; i + 1 < r.pts.length; i++) if (!gone.has(id(n, i))) what(r, n, i); });
      each((r, _, i) => { for (const p of [r.pts[i], r.pts[i + 1]]) degree.set(key(p), (degree.get(key(p)) ?? 0) + 1); });
      each((r, n, i) => {
        if (degree.get(key(r.pts[i]))! > 1 && degree.get(key(r.pts[i + 1]))! > 1) return;
        gone.add(id(n, i));
        cut = true;
      });
    }
    this.roads.forEach((road, n) => {
      for (let i = 0; i + 1 < road.pts.length; i++) {
        if (gone.has(id(n, i))) continue;
        for (const leg of [{ road, seg: i, dir: 1 }, { road, seg: i + 1, dir: -1 }] as Leg[]) {
          const k = key(road.pts[leg.seg]), list = this.at.get(k);
          if (list) list.push(leg);
          else this.at.set(k, [leg]);
        }
      }
    });
  }

  /** Put the ends of a road onto the road they meet. */
  private join(r: RoadData): void {
    for (const e of [0, r.pts.length - 1]) {
      const end = r.pts[e], here = key(end);
      if (this.roads.some((o) => o !== r && o.pts.some((p) => key(p) === here))) continue;
      let best = JOIN, into: { o: RoadData; i: number; p: Pt } | null = null;
      // The bank of a bridge in the way is no street to turn into
      for (const o of this.roads) for (let i = 0; o !== r && i + 1 < o.pts.length && (r.up || !o.up); i++) {
        const [ax, az] = o.pts[i], [bx, bz] = o.pts[i + 1];
        if (Math.min(ax, bx) > end[0] + JOIN || Math.max(ax, bx) < end[0] - JOIN || Math.min(az, bz) > end[1] + JOIN || Math.max(az, bz) < end[1] - JOIN) continue;
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((end[0] - ax) * dx + (end[1] - az) * dz) / (dx * dx + dz * dz || 1))), p: Pt = [ax + dx * t, az + dz * t], d = Math.hypot(p[0] - end[0], p[1] - end[1]);
        if (d < best) [best, into] = [d, { o, i, p }];
      }
      if (!into) continue;
      const { o, i, p } = into, corner = [i, i + 1].find((k) => Math.hypot(o.pts[k][0] - p[0], o.pts[k][1] - p[1]) < 1);
      if (corner === undefined) o.pts.splice(i + 1, 0, p);
      r.pts[e] = [...(corner === undefined ? p : o.pts[corner])];
    }
  }

  public has(road: RoadData): boolean {
    return this.known.has(road);
  }

  /** All pieces one can start on, in both directions. */
  public legs(): Leg[] {
    return [...this.at.values()].flat();
  }

  /** Where to go on at point `i` of a road, reached in direction `dir`. Mostly straight on, never straight back. */
  public onward(road: RoadData, i: number, dir: number, chance = Math.random()): Leg | null {
    const p = road.pts[i], from = road.pts[i - dir], head = Math.atan2(p[0] - from[0], p[1] - from[1]);
    const ways = (this.at.get(key(p)) ?? []).flatMap((l) => {
      const q = l.road.pts[l.seg + l.dir], a = Math.atan2(q[0] - p[0], q[1] - p[1]) - head, turn = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      return turn > 2.3 ? [] : [{ l, w: turn < 0.5 ? 2 : 1 }];
    });
    let left = chance * ways.reduce((s, w) => s + w.w, 0);
    for (const { l, w } of ways) if ((left -= w) <= 0) return l;
    return ways[0]?.l ?? null;
  }
}
