import type { RoadData } from '../types';

type Pt = [number, number];
interface Edge { a: number; b: number; road: RoadData; length: number }
interface On { edge: Edge; t: number; x: number; z: number; off: number }

export interface Turn {
  /** Metres from the start of the route. */
  at: number;
  /** To the left is positive, in radians; `end` is the destination. */
  angle: number;
  end?: boolean;
  /** Street one turns into; may be empty. */
  street: string;
}
export interface Route {
  pts: Pt[];
  /** Metres from the start to each point. */
  far: number[];
  length: number;
  turns: Turn[];
}

/** An end of a road closer than this to another road is taken to join it: the parts of the map come from different extracts. */
const JOIN = 6;
/** How much longer a metre feels: field tracks are slow, and nobody wants to drive on a footpath. */
const slow = (r: RoadData, walking: boolean): number => (r.drivable ? (walking || r.surface === 'asphalt' ? 1 : r.type === 'track' ? 1.7 : 1.15) : walking ? 1.05 : 25);

const nearest = (x: number, z: number, [ax, az]: Pt, [bx, bz]: Pt) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return { t, x: ax + dx * t, z: az + dz * t, off: Math.hypot(ax + dx * t - x, az + dz * t - z) };
};

/** The roads of the map as a net, and the shortest way through it. */
export class Routes {
  private readonly nodes: Pt[] = [];
  private readonly out: Edge[][] = [];
  private readonly edges: Edge[] = [];
  private readonly cells = new Map<string, Edge[]>();

  constructor(roads: RoadData[]) {
    const known = new Map<string, number>(), lines = roads.filter((r) => r.pts.length > 1).map((r) => ({ road: r, pts: r.pts.map(([x, z]): Pt => [x, z]) }));
    const key = ([x, z]: Pt) => `${Math.round(x * 5)},${Math.round(z * 5)}`;
    const uses = new Map<string, number>();
    for (const l of lines) for (const p of l.pts) uses.set(key(p), (uses.get(key(p)) ?? 0) + 1);
    // Loose ends: put a point into the road they meet
    const joints: [Pt, Pt, RoadData][] = [];
    for (const l of lines) for (const end of [l.pts[0], l.pts[l.pts.length - 1]]) {
      if (uses.get(key(end))! > 1) continue;
      let best = JOIN, into: { pts: Pt[]; i: number; at: Pt } | null = null;
      for (const o of lines) for (let i = 1; o !== l && i < o.pts.length && (l.road.up || !o.road.up); i++) {
        const [p, q] = [o.pts[i - 1], o.pts[i]];
        if (Math.min(p[0], q[0]) > end[0] + JOIN || Math.max(p[0], q[0]) < end[0] - JOIN || Math.min(p[1], q[1]) > end[1] + JOIN || Math.max(p[1], q[1]) < end[1] - JOIN) continue;
        const n = nearest(end[0], end[1], p, q);
        if (n.off < best) [best, into] = [n.off, { pts: o.pts, i, at: [n.x, n.z] }];
      }
      if (!into) continue;
      into.pts.splice(into.i, 0, into.at);
      joints.push([end, into.at, l.road]);
    }
    const node = (p: Pt): number => {
      const k = key(p), have = known.get(k);
      if (have !== undefined) return have;
      known.set(k, this.nodes.push(p) - 1);
      this.out.push([]);
      return this.nodes.length - 1;
    };
    const add = (p: Pt, q: Pt, road: RoadData) => {
      const [a, b] = [node(p), node(q)];
      if (a === b) return;
      const e: Edge = { a, b, road, length: Math.hypot(this.nodes[a][0] - this.nodes[b][0], this.nodes[a][1] - this.nodes[b][1]) };
      this.edges.push(e);
      this.out[a].push(e);
      this.out[b].push(e);
    };
    for (const l of lines) for (let i = 1; i < l.pts.length; i++) add(l.pts[i - 1], l.pts[i], l.road);
    for (const [p, q, road] of joints) add(p, q, road);
    for (const e of this.edges) {
      const [[ax, az], [bx, bz]] = [this.nodes[e.a], this.nodes[e.b]];
      for (let i = Math.floor(Math.min(ax, bx) / 50); i <= Math.floor(Math.max(ax, bx) / 50); i++) for (let k = Math.floor(Math.min(az, bz) / 50); k <= Math.floor(Math.max(az, bz) / 50); k++) {
        const c = `${i},${k}`, list = this.cells.get(c);
        if (list) list.push(e);
        else this.cells.set(c, [e]);
      }
    }
  }

  /** The road next to a place. A house belongs to the street of its address, unless that is much further away. */
  private onto(x: number, z: number, walking: boolean, street = ''): On | null {
    for (const reach of [1, 4, 12]) {
      let best: On | null = null, least = Infinity;
      const [cx, cz] = [Math.floor(x / 50), Math.floor(z / 50)];
      for (let i = -reach; i <= reach; i++) for (let k = -reach; k <= reach; k++) for (const edge of this.cells.get(`${cx + i},${cz + k}`) ?? []) {
        if (!walking && !edge.road.drivable) continue;
        const n = nearest(x, z, this.nodes[edge.a], this.nodes[edge.b]), d = n.off - (street && edge.road.name === street ? 45 : 0);
        if (d < least) [least, best] = [d, { edge, ...n }];
      }
      if (best) return best;
    }
    return null;
  }

  /** The way from one place to another, along streets, or `null` if there is none. */
  public find(from: { x: number; z: number }, to: { x: number; z: number; street?: string }, walking: boolean): Route | null {
    const start = this.onto(from.x, from.z, walking), goal = this.onto(to.x, to.z, walking, to.street);
    if (!start || !goal) return null;
    const cost = (e: Edge, share = 1) => e.length * share * slow(e.road, walking);
    const n = this.nodes.length, best = new Float64Array(n + 1).fill(Infinity), by: (Edge | null)[] = [], prev = new Int32Array(n + 1).fill(-1), done = new Uint8Array(n + 1);
    const heap: [number, number][] = [];
    const push = (d: number, v: number) => {
      let i = heap.push([d, v]) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = (): [number, number] => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[i][0] <= heap[c][0]) break;
          [heap[i], heap[c]] = [heap[c], heap[i]];
          i = c;
        }
      }
      return top;
    };
    const reach = (d: number, v: number, from: number, e: Edge | null) => {
      if (d >= best[v]) return;
      [best[v], prev[v], by[v]] = [d, from, e];
      push(d, v);
    };
    // Node n is the destination
    if (start.edge === goal.edge) reach(cost(start.edge, Math.abs(start.t - goal.t)), n, -1, goal.edge);
    reach(cost(start.edge, start.t), start.edge.a, -1, start.edge);
    reach(cost(start.edge, 1 - start.t), start.edge.b, -1, start.edge);
    while (heap.length) {
      const [d, v] = pop();
      if (v === n) break;
      if (done[v]) continue;
      done[v] = 1;
      if (v === goal.edge.a) reach(d + cost(goal.edge, goal.t), n, v, goal.edge);
      if (v === goal.edge.b) reach(d + cost(goal.edge, 1 - goal.t), n, v, goal.edge);
      for (const e of this.out[v]) reach(d + cost(e), e.a === v ? e.b : e.a, v, e);
    }
    if (best[n] === Infinity) return null;
    const pts: Pt[] = [], roads: RoadData[] = [], ways: number[] = [];
    for (let v = n; v >= 0; v = prev[v]) {
      pts.unshift(v === n ? [goal.x, goal.z] : this.nodes[v]);
      roads.unshift(by[v]!.road);
      ways.unshift(v === n ? 2 : new Set(this.out[v].filter((e) => walking || e.road.drivable).map((e) => (e.a === v ? e.b : e.a))).size);
    }
    pts.unshift([start.x, start.z]);
    return this.describe(pts, roads, ways);
  }

  /** `roads[i]` leads to `pts[i + 1]`, where `ways[i]` roads meet. */
  private describe(pts: Pt[], roads: RoadData[], ways: number[]): Route {
    const far = [0], turns: Turn[] = [];
    for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    /** Direction over ten metres, so that a short kink at a junction does not count as a turn. */
    const toward = (i: number, way: 1 | -1): number => {
      let k = i + way;
      while (k > 0 && k < pts.length - 1 && Math.abs(far[k] - far[i]) < 10) k += way;
      return way > 0 ? Math.atan2(pts[k][0] - pts[i][0], pts[k][1] - pts[i][1]) : Math.atan2(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]);
    };
    for (let i = 1; i < pts.length - 1; i++) {
      if (ways[i - 1] < 3) continue;
      const a = toward(i, 1) - toward(i, -1), angle = Math.atan2(Math.sin(a), Math.cos(a));
      // The street after the junction itself
      let k = i;
      while (k < roads.length - 1 && far[k] - far[i] < 6) k++;
      if (Math.abs(angle) > 0.55 && far[i] - (turns.at(-1)?.at ?? -99) > 9) turns.push({ at: far[i], angle, street: roads[k].name });
    }
    turns.push({ at: far[far.length - 1], angle: 0, end: true, street: '' });
    return { pts, far, length: far[far.length - 1], turns };
  }
}

/** Where on the route somebody is: metres from its start, and how far beside it. Looks near `last` first, so that a route which crosses itself is followed in order. */
export function along(route: Route, x: number, z: number, last = 0): { at: number; off: number; i: number } {
  let best = { at: 0, off: Infinity, i: 0 }, least = Infinity;
  for (let i = 1; i < route.pts.length; i++) {
    const n = nearest(x, z, route.pts[i - 1], route.pts[i]), at = route.far[i - 1] + n.t * (route.far[i] - route.far[i - 1]);
    const d = n.off + Math.abs(at - last) * 0.02;
    if (d < least) [least, best] = [d, { at, off: n.off, i }];
  }
  return best;
}
