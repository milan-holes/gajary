import type { RoadData } from '../types';

/** Rules and course of "Need for Tractor", free of any drawing so that they can be tested. */
export interface P2 {
  x: number;
  z: number;
}

/** Corners of the lap: Hlavná, Gráfova by the church, Skuteckého, the football ground, Športová, and back to Hlavná. Real streets; the race is invented. */
export const VIA: P2[] = [{ x: -172, z: -25 }, { x: -178, z: -426 }, { x: -187, z: -708 }, { x: 132, z: -493 }, { x: 152, z: -33 }, { x: -172, z: -25 }];

/** Shortest way along the streets through all the given places. */
export function routeAlong(roads: RoadData[], via: P2[]): P2[] {
  const nodes: P2[] = [], byKey = new Map<string, number>(), edges: [number, number][][] = [];
  const node = ([x, z]: [number, number]) => {
    const k = `${Math.round(x * 2)},${Math.round(z * 2)}`;
    let n = byKey.get(k);
    if (n === undefined) {
      byKey.set(k, (n = nodes.length));
      nodes.push({ x, z });
      edges.push([]);
    }
    return n;
  };
  for (const r of roads) {
    // Tractors keep to streets with a name: no yards, no field tracks
    if (!r.drivable || !r.name) continue;
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [node(r.pts[i - 1]), node(r.pts[i])];
      const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
      edges[a].push([b, d]);
      edges[b].push([a, d]);
    }
  }
  const nearest = (p: P2) => nodes.reduce((best, n, i) => (Math.hypot(n.x - p.x, n.z - p.z) < Math.hypot(nodes[best].x - p.x, nodes[best].z - p.z) ? i : best), 0);
  const out: P2[] = [];
  for (let leg = 1; leg < via.length; leg++) {
    const from = nearest(via[leg - 1]), to = nearest(via[leg]);
    const dist = new Map([[from, 0]]), prev = new Map<number, number>(), open = new Set([from]);
    while (open.size) {
      let n = -1;
      for (const o of open) if (n < 0 || dist.get(o)! < dist.get(n)!) n = o;
      open.delete(n);
      if (n === to) break;
      for (const [m, d] of edges[n]) {
        const total = dist.get(n)! + d;
        if (total < (dist.get(m) ?? Infinity)) {
          dist.set(m, total);
          prev.set(m, n);
          open.add(m);
        }
      }
    }
    if (from !== to && !prev.has(to)) throw new Error(`No street leads from place ${leg - 1} to place ${leg}`);
    const path = [to];
    while (path[0] !== from) path.unshift(prev.get(path[0])!);
    out.push(...path.slice(leg === 1 ? 0 : 1).map((i) => nodes[i]));
  }
  return out;
}

/** The course as a line one can measure along. */
export class Course {
  private readonly at: number[] = [0];

  constructor(public readonly pts: P2[]) {
    for (let i = 1; i < pts.length; i++) this.at.push(this.at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  }

  public get length(): number {
    return this.at[this.at.length - 1];
  }

  /** Place and heading `s` metres after the start, `side` metres to the left of the middle. */
  public point(s: number, side = 0): P2 & { yaw: number } {
    s = Math.max(0, Math.min(this.length, s));
    let i = 1;
    while (i < this.at.length - 1 && this.at[i] < s) i++;
    const [a, b] = [this.pts[i - 1], this.pts[i]], l = this.at[i] - this.at[i - 1] || 1, k = (s - this.at[i - 1]) / l;
    const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l];
    return { x: a.x + (b.x - a.x) * k + uz * side, z: a.z + (b.z - a.z) * k - ux * side, yaw: Math.atan2(ux, uz) };
  }

  /** How far along the course somebody is, looked for only near where they were before: the lap ends where it starts. */
  public progress(p: P2, before: number, ahead = 90): { s: number; off: number } {
    let best = { s: before, off: Infinity };
    for (let i = 1; i < this.pts.length; i++) {
      if (this.at[i] < before - 40 || this.at[i - 1] > before + ahead) continue;
      const [a, b] = [this.pts[i - 1], this.pts[i]], l = this.at[i] - this.at[i - 1] || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l)));
      const off = Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z);
      if (off < best.off) best = { s: this.at[i - 1] + l * t, off };
    }
    return best;
  }

  /** Sharpest turn within the next metres, in radians. */
  public bend(s: number, ahead: number): number {
    const from = this.point(s).yaw;
    let most = 0;
    for (let d = 6; d <= ahead; d += 6) {
      const to = this.point(s + d).yaw;
      most = Math.max(most, Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from))));
    }
    return most;
  }
}

/** Money for the first three. */
export const PRIZES = [500, 250, 100];
export const TURBOS = 3;
export const TURBO_TIME = 3.2;
/** Seconds of the countdown before the flag. */
export const COUNTDOWN = 4;
/** Further from the street than this, nothing counts until one is back on it. */
export const OFF_COURSE = 24;

export interface Racer {
  /** Metres driven along the course. */
  s: number;
  /** Seconds at the finish. */
  finished: number | null;
}

/** Places, first to last: those who have finished by time, the others by how far they are. */
export function ranking<T extends Racer>(racers: T[]): T[] {
  return [...racers].sort((a, b) => (a.finished ?? Infinity) - (b.finished ?? Infinity) || b.s - a.s);
}

/** Speed a farmer drives at: slower before corners; whoever is far ahead of the player waits a little, whoever is behind hurries. */
export function rivalSpeed(course: Course, r: Racer, skill: number, player: number, top: number): number {
  const corner = 1 - Math.min(0.62, course.bend(r.s, 34) * 0.55);
  const gap = Math.max(-60, Math.min(60, player - r.s));
  return top * skill * corner * (1 + gap * 0.0022);
}
