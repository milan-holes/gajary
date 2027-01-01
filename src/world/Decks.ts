import type { GajaryMapData, RoadData } from '../types';
import type { AddWall } from './Fences';
import { closestOnSegment, type MapIndex } from './Footprint';
import type { Kit } from './Kit';

type Pt = [number, number];
type LandAt = (x: number, z: number) => number;

/** A way that leaves the ground, as the map gives it. */
interface Way { id: string; pts: Pt[]; up: (number | null)[]; open: Set<number>; half: number; road: RoadData | null }

/** One straight piece of it, between two points whose height is known. */
interface Piece { way: Way; a: Pt; b: Pt; from: number; to: number; open: boolean; quad: [Pt, Pt, Pt, Pt] }

const CELL = 24;
const key = (x: number, z: number): number => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
/** What one still steps or rolls onto, m: less than that above the feet is a slope or a kerb, more is a ceiling. */
const STEP = 0.75;
/** Thickness of a bridge, and height of its railing. */
export const SLAB = 0.6, RAIL = 1;
/** From this height on a bank has a railing and stops whoever comes from the side. */
const EDGE = 0.45;

/** The edge of a way `o` metres beside its middle, of the same width round bends. */
function edge(pts: Pt[], o: number): Pt[] {
  const way = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  return pts.map((p, i) => {
    const into = way(pts[Math.max(0, i - 1)], pts[Math.max(1, i)]), on = i + 1 < pts.length ? way(p, pts[i + 1]) : into, x = into[1] + on[1], z = -into[0] - on[0], l = Math.hypot(x, z) || 1;
    const k = o / Math.max(0.5, (x * into[1] - z * into[0]) / l);
    return [p[0] + (x / l) * k, p[1] + (z / l) * k];
  });
}

const inside = (x: number, z: number, [p, q, r, s]: Piece['quad']): boolean => {
  let sign = 0;
  for (const [[ax, az], [bx, bz]] of [[p, q], [q, r], [r, s], [s, p]]) {
    const side = (bx - ax) * (z - az) - (bz - az) * (x - ax);
    if (Math.abs(side) < 1e-6) continue;
    if (sign && Math.sign(side) !== sign) return false;
    sign = Math.sign(side);
  }
  return sign !== 0;
};

/**
 * The second level: bridges one can pass under, and the banks that lead up to them. Every place may have several floors, so whoever asks for a height says how high they are already
 * (`y`, metres above the plain everything is reckoned on): under a bridge one stays on the ground, on it one stays on the bridge. Who does not say stands on the ground, or on a bank,
 * which has nothing beneath it. So nobody has to remember on which level they are; it follows from where they came from.
 *
 * The heights come from scripts/place_levels.py and count from the zero of the terrain, as a bridge is straight whatever the land below it does.
 */
export class Decks {
  private readonly cells = new Map<number, Piece[]>();
  private readonly ways: { way: Way; pieces: Piece[] }[] = [];
  private readonly byRoad = new Map<number, Piece[]>();

  constructor(map: Pick<GajaryMapData, 'roads' | 'trams'>, private readonly land: LandAt) {
    const ways: Way[] = map.roads.flatMap((r) => (r.up ? [{ id: `${r.id}`, pts: r.pts, up: r.up, open: new Set(r.open), half: r.drivable ? r.width / 2 : Math.max(0.9, r.width / 2), road: r }] : []));
    for (const [i, t] of Object.entries(map.trams?.up ?? {})) if (t.up) ways.push({ id: `tram${i}`, pts: map.trams!.tracks[Number(i)], up: t.up, open: new Set(t.open), half: 1.6, road: null });
    for (const way of ways) {
      const left = edge(way.pts, way.half), right = edge(way.pts, -way.half), pieces: Piece[] = [];
      for (let i = 1; i < way.pts.length; i++) {
        if (way.up[i - 1] === null && way.up[i] === null) continue;
        const [a, b] = [way.pts[i - 1], way.pts[i]], piece: Piece = { way, a, b, from: way.up[i - 1] ?? land(...a), to: way.up[i] ?? land(...b), open: way.open.has(i - 1), quad: [left[i - 1], left[i], right[i], right[i - 1]] };
        pieces.push(piece);
        const xs = piece.quad.map((p) => p[0]), zs = piece.quad.map((p) => p[1]);
        for (let x = Math.floor(Math.min(...xs) / CELL); x <= Math.floor(Math.max(...xs) / CELL); x++) for (let z = Math.floor(Math.min(...zs) / CELL); z <= Math.floor(Math.max(...zs) / CELL); z++) {
          const k = x * 65536 + z, list = this.cells.get(k);
          if (list) list.push(piece);
          else this.cells.set(k, [piece]);
        }
      }
      if (way.road) this.byRoad.set(way.road.id, [...(this.byRoad.get(way.road.id) ?? []), ...pieces]);
      this.ways.push({ way, pieces });
    }
  }

  public get any(): boolean {
    return this.ways.length > 0;
  }

  /** Height of a piece over the plain at a point of it. */
  private rise(p: Piece, x: number, z: number): number {
    const ex = p.b[0] - p.a[0], ez = p.b[1] - p.a[1], t = Math.max(0, Math.min(1, ((x - p.a[0]) * ex + (z - p.a[1]) * ez) / (ex * ex + ez * ez || 1)));
    return Math.max(0, p.from + (p.to - p.from) * t - this.land(x, z));
  }

  private *here(x: number, z: number): Generator<Piece> {
    for (const p of this.cells.get(key(x, z)) ?? []) if (inside(x, z, p.quad)) yield p;
  }

  /** Height of what carries somebody who is `y` above the plain; 0 where that is the ground. */
  public at(x: number, z: number, y = 0): number {
    let best = 0;
    for (const p of this.here(x, z)) {
      const h = this.rise(p, x, z);
      if (h > best && (!p.open || h <= y + STEP)) best = h;
    }
    return best;
  }

  /** Underside of the lowest bridge over somebody at height `y`. */
  public ceiling(x: number, z: number, y = 0): number {
    let low = Infinity;
    for (const p of this.here(x, z)) if (p.open) {
      const h = this.rise(p, x, z);
      if (h > y + STEP) low = Math.min(low, h - SLAB);
    }
    return low;
  }

  /** How high this very road lies here, whatever passes over or under it. */
  public of(road: RoadData | number, x: number, z: number): number {
    let near = 3, h = 0;
    for (const p of this.byRoad.get(typeof road === 'number' ? road : road.id) ?? []) {
      if (Math.min(p.a[0], p.b[0]) > x + 12 || Math.max(p.a[0], p.b[0]) < x - 12 || Math.min(p.a[1], p.b[1]) > z + 12 || Math.max(p.a[1], p.b[1]) < z - 12) continue;
      const d = Math.max(0, closestOnSegment(x, z, p.a, p.b).d - p.way.half);
      if (d < near) [near, h] = [d, this.rise(p, x, z)];
    }
    return h;
  }

  /** Heights every `step` metres along a path: what a bus or a tram drives over. */
  public along(path: Pt[], step = 4): (s: number) => number {
    if (!this.any) return () => 0;
    const found: number[] = [];
    let y = 0, total = 0;
    // It may begin on a bridge that runs the same way
    if (path.length > 1) for (const p of this.here(...path[0])) {
      const ax = p.b[0] - p.a[0], az = p.b[1] - p.a[1], bx = path[1][0] - path[0][0], bz = path[1][1] - path[0][1];
      if (Math.abs(ax * bx + az * bz) > 0.9 * Math.hypot(ax, az) * Math.hypot(bx, bz)) y = Math.max(y, this.rise(p, ...path[0]));
    }
    // A closed path ends where it began: once round first, so that it may begin on a bridge
    const shut = path.length > 2 && Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 1;
    for (let turn = shut ? 0 : 1; turn < 2; turn++) {
      let next = 0, at = 0;
      found.length = 0;
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (; next <= at + l; next += step) {
          const t = l ? (next - at) / l : 0;
          y = this.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, y);
          found.push(y);
        }
        at += l;
      }
      total = at;
    }
    if (!found.some((h) => h > 0)) return () => 0;
    return (s) => {
      const k = Math.max(0, Math.min(total, s)) / step, i = Math.min(found.length - 1, Math.floor(k));
      return found[i] + ((found[i + 1] ?? found[i]) - found[i]) * (k - i);
    };
  }

  /** The same path cut so fine that a road drawn along it follows bridge and ground, with the height of each edge point over the plain. */
  public drape(r: RoadData): { left: Pt; right: Pt; yl: number; yr: number }[] {
    const own = this.ways.find((w) => w.way.road === r);
    if (!own) return [];
    const { way } = own, left = edge(way.pts, r.width / 2), right = edge(way.pts, -r.width / 2), out: { left: Pt; right: Pt; yl: number; yr: number }[] = [];
    let p = 0;
    for (let i = 1; i < way.pts.length; i++) {
      const piece = own.pieces[p]?.a === way.pts[i - 1] ? own.pieces[p++] : null, n = Math.max(1, Math.ceil(Math.hypot(way.pts[i][0] - way.pts[i - 1][0], way.pts[i][1] - way.pts[i - 1][1]) / 6));
      for (let k = out.length ? 1 : 0; k <= n; k++) {
        const mix = (q: Pt[]): Pt => [q[i - 1][0] + ((q[i][0] - q[i - 1][0]) * k) / n, q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * k) / n], l = mix(left), s = mix(right);
        out.push({ left: l, right: s, yl: piece ? this.rise(piece, ...l) : 0, yr: piece ? this.rise(piece, ...s) : 0 });
      }
    }
    return out;
  }

  /** Banks, slabs, pillars and railings, and the walls that go with them. */
  public build(kit: Kit, index: MapIndex, addWall: AddWall, clear: (x: number, z: number) => boolean, wet: (x: number, z: number) => boolean): void {
    const g = kit.at(0, 0, 0), CONCRETE = 0xaaa69c, UNDER = 0x8f8b82, EARTH = 0x74804f, STEEL = 0x8d979c;
    for (const { way, pieces } of this.ways) {
      let post = 12, gone = 0;
      pieces.forEach((p, m) => {
        const long = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), n = Math.max(1, Math.round(long / 7)), [l0, l1, r1, r0] = p.quad;
        const mix = (q: Pt, r: Pt, t: number): Pt => [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t], height = (q: Pt) => this.rise(p, ...q);
        const slab = way.road && !way.road.drivable ? 0.35 : SLAB, [ux, uz] = [(p.b[0] - p.a[0]) / (long || 1), (p.b[1] - p.a[1]) / (long || 1)];
        for (let k = 0; k < n; k++) {
          if (!p.open) continue;
          const [a, b, c, d] = [mix(l0, l1, k / n), mix(l0, l1, (k + 1) / n), mix(r0, r1, (k + 1) / n), mix(r0, r1, k / n)];
          kit.quad([a[0], height(a) - slab, a[1]], [b[0], height(b) - slab, b[1]], [c[0], height(c) - slab, c[1]], [d[0], height(d) - slab, d[1]], UNDER);
        }
        for (const [q0, q1, s] of [[l0, l1, 1], [r0, r1, -1]] as const) for (const [from, to] of this.edges(p, q0, q1)) {
          const a = mix(q0, q1, from), b = mix(q0, q1, to), ha = height(a), hb = height(b), top = Math.max(ha, hb);
          if (top < 0.12) continue;
          const side = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = ((b[1] - a[1]) / side) * s, oz = (-(b[0] - a[0]) / side) * s, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          if (p.open) {
            kit.quad([a[0], ha - slab, a[1]], [b[0], hb - slab, b[1]], [b[0], hb + 0.2, b[1]], [a[0], ha + 0.2, a[1]], CONCRETE);
          } else {
            // A slope of earth where there is room for one, else a wall
            const out = top > 0.5 && way.road?.drivable !== false ? Math.min(top * 1.3, 7) : 0, free = out > 0 && [0.5, 1].every((o) => clear(mx + ox * out * o, mz + oz * out * o));
            if (free) kit.quad([a[0] + ox * ha * 1.3, 0, a[1] + oz * ha * 1.3], [b[0] + ox * hb * 1.3, 0, b[1] + oz * hb * 1.3], [b[0], hb + 0.06, b[1]], [a[0], ha + 0.06, a[1]], EARTH);
            else kit.quad([a[0], -0.3, a[1]], [b[0], -0.3, b[1]], [b[0], hb + 0.14, b[1]], [a[0], ha + 0.14, a[1]], CONCRETE);
          }
          if (top < EDGE || this.crossed(way, a, b, top, index)) continue;
          for (const [y, d] of way.road?.drivable ? [[0.72, 0.28]] : [[RAIL, 0.08], [0.55, 0.06]]) kit.quad([a[0], ha + y - d, a[1]], [b[0], hb + y - d, b[1]], [b[0], hb + y, b[1]], [a[0], ha + y, a[1]], STEEL);
          g.box(0.1, way.road?.drivable ? 0.7 : RAIL, 0.1, a[0], ha, a[1], STEEL);
          const wall = addWall(a[0], a[1], b[0], b[1], 0.2, top + RAIL);
          wall.deck = true;
          if (p.open) wall.base = Math.min(ha, hb) - slab;
        }
        if (!p.open) return;
        // Where the bridge begins one stands before the wall it lies on
        for (const [near, q, r] of [[pieces[m - 1], l0, r0], [pieces[m + 1], l1, r1]] as const) {
          const h = Math.min(height(q), height(r)), x = (q[0] + r[0]) / 2, z = (q[1] + r[1]) / 2, out = q === l0 ? -1 : 1;
          if (h < 1.2 || near?.open || (!near && this.passable(x + ux * out, z + uz * out, h))) continue;
          kit.quad([q[0], -0.3, q[1]], [r[0], -0.3, r[1]], [r[0], height(r), r[1]], [q[0], height(q), q[1]], CONCRETE);
          addWall(q[0], q[1], r[0], r[1], 0.3, h - slab).deck = true;
        }
        for (; post < long; post += 22) {
          const x = p.a[0] + ux * post, z = p.a[1] + uz * post, h = this.rise(p, x, z), spread = way.half > 2.4 ? way.half * 0.55 : 0;
          // A river is crossed in long spans, and Most SNP hangs on its pylon without any pier in the water (main span 303 m: published)
          if (h < 2.4 || (wet(x, z) && (Math.round((post + gone) / 22) % 4 || Math.hypot(x - 13329, z - 36560) < 170))) continue;
          for (const o of spread ? [spread, -spread] : [0]) {
            const px = x - uz * o, pz = z + ux * o;
            // Not on what passes below
            if (index.nearestRoad(px, pz, 14, (q) => q !== way.road && this.of(q, px, pz) < h - 1.5, 0.7) || !clear(px, pz) && index.buildingAt(px, pz, 0.5)) continue;
            g.cyl(0.45, 0.45, h - slab + 0.05, px, -0.05, pz, CONCRETE, 7);
            addWall(px - 0.4, pz, px + 0.4, pz, 0.8, h - slab).deck = true;
          }
        }
        post -= long;
        gone += long;
      });
    }
  }

  /** Where a piece has an edge along one side, in parts of its length: not where another road lies beside it or turns off at the same height. */
  private edges(p: Piece, from: Pt, to: Pt): [number, number][] {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.ceil(long / 1.4)), ex = (to[0] - from[0]) / (long || 1), ez = (to[1] - from[1]) / (long || 1), out: [number, number][] = [];
    const joined = (t: number) => {
      const x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t, h = this.rise(p, x, z);
      return [[0, 0], [-ez * 0.5, ex * 0.5], [ez * 0.5, -ex * 0.5]].some(([dx, dz]) => [...this.here(x + dx, z + dz)].some((q) => q.way !== p.way && Math.abs(this.rise(q, x + dx, z + dz) - h) < 0.7));
    };
    for (let k = 0; k < n; k++) {
      if (joined((k + 0.5) / n) || joined((k + 0.1) / n) || joined((k + 0.9) / n)) continue;
      const last = out[out.length - 1];
      if (last && Math.abs(last[1] - k / n) < 1e-6 && ((k + 1) / n - last[0]) * long < 7.1) last[1] = (k + 1) / n;
      else out.push([k / n, (k + 1) / n]);
    }
    return out;
  }

  /** Does the middle of another road run through this stretch of an edge, or so close that one would scrape along it? Then there is a gap in the railing. */
  private crossed(way: Way, a: Pt, b: Pt, h: number, index: MapIndex): boolean {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      for (const p of this.here(x, z)) if (p.way !== way && closestOnSegment(x, z, p.a, p.b).d < (p.way.road?.drivable === false ? 0.5 : 1.25) && Math.abs(this.rise(p, x, z) - h) < 1.6) return true;
      if (h < 1.6 && index.nearestRoad(x, z, 0.5, (r) => r !== way.road && !r.up, 0.5)) return true;
    }
    return false;
  }

  /** Does a bridge go on here at the height `h`? */
  private passable(x: number, z: number, h: number): boolean {
    for (const p of this.here(x, z)) if (p.open && Math.abs(this.rise(p, x, z) - h) < 1) return true;
    return false;
  }
}
