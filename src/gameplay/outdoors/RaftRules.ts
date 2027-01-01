import { pointInPolygon } from '../../world/Footprint';

type Pt = [number, number];

/** Two metres between the points of a course. */
const STEP = 2;
/** Nothing is as broad as the place where two channels meet: beyond this many metres on each side the raft does not go. */
const REACH = 7;
/** Half the width of a gate as the raft has to pass it, half the raft, and a boulder with half the raft. */
const GATE = 1.7, HALF = 1.2, STONE = 1.75;
/** Who sits in it at the start, with the player. */
export const CREW = 6;

export interface Reach { x: number; z: number; yaw: number; half: number; fall: number }
export interface Gate { s: number; o: number; green: boolean }

/** A channel of wild water: its middle and breadth after the outline on the map, gates and boulders by rule (made up). `o` is metres to the left of the middle. */
export class Course {
  private readonly list: Reach[] = [];
  public readonly gates: Gate[] = [];
  public readonly stones: { s: number; o: number }[] = [];
  public readonly length: number;

  constructor(guide: Pt[], ring: Pt[], height: (x: number, z: number) => number = () => 0) {
    const mid: { x: number; z: number; half: number }[] = [];
    for (let i = 1; i < guide.length; i++) {
      const [a, b] = [guide[i - 1], guide[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), [nx, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      for (let d = 0; d < l - STEP / 2 || (i === guide.length - 1 && d <= l); d += STEP) {
        const x = a[0] + ((b[0] - a[0]) * d) / l, z = a[1] + ((b[1] - a[1]) * d) / l, left = reach(ring, x, z, nx, nz), right = reach(ring, x, z, -nx, -nz), off = (left - right) / 2;
        mid.push({ x: x + nx * off, z: z + nz * off, half: (left + right) / 2 });
      }
    }
    // The outline has corners, the current has none
    const smooth = mid.map((_, i) => {
      const near = mid.slice(Math.max(0, i - 4), i + 5), n = near.length, sum = near.reduce((t, p) => ({ x: t.x + p.x, z: t.z + p.z, half: Math.min(t.half, p.half) }), { x: 0, z: 0, half: REACH });
      return { x: sum.x / n, z: sum.z / n, half: sum.half };
    });
    let along = 0;
    for (const [i, p] of smooth.entries()) {
      const a = smooth[Math.max(0, i - 1)], b = smooth[Math.min(smooth.length - 1, i + 1)], far = smooth[Math.min(smooth.length - 1, i + 4)], back = smooth[Math.max(0, i - 4)];
      this.list.push({ ...p, yaw: Math.atan2(b.x - a.x, b.z - a.z), fall: Math.max(0, (height(back.x, back.z) - height(far.x, far.z)) / (Math.hypot(far.x - back.x, far.z - back.z) || 1)) });
      if (i) along += Math.hypot(p.x - smooth[i - 1].x, p.z - smooth[i - 1].z);
    }
    this.length = along;
    const n = Math.max(2, Math.floor((along - 30) / 26));
    for (let i = 0; i < n; i++) {
      const s = 26 + i * ((along - 44) / (n - 1)), room = Math.max(0, this.at(s).half - 2.2), o = (i % 2 ? -1 : 1) * Math.min(room, 1.2 + ((i * 7) % 5) * 0.5);
      this.gates.push({ s, o, green: i % 3 > 0 });
      // A boulder where the straight way from gate to gate would go
      if (i) this.stones.push({ s: s - 13, o: Math.min(0.5, this.at(s - 13).half * 0.1) * (i % 2 ? 1 : -1) });
    }
  }

  public at(s: number): Reach {
    const k = Math.max(0, Math.min(this.list.length - 1.001, (s / this.length) * (this.list.length - 1))), i = Math.floor(k), f = k - i, a = this.list[i], b = this.list[i + 1];
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * f, half: a.half + (b.half - a.half) * f, fall: a.fall + (b.fall - a.fall) * f };
  }

  /** The spot `o` metres to the left of the middle. */
  public spot(s: number, o: number): Reach {
    const p = this.at(s);
    return { ...p, x: p.x + Math.cos(p.yaw) * o, z: p.z - Math.sin(p.yaw) * o };
  }
}

/** How far it is to the bank in this direction. */
function reach(ring: Pt[], x: number, z: number, dx: number, dz: number): number {
  for (let d = 0.5; d < REACH; d += 0.5) if (!pointInPolygon(x + dx * d, z + dz * d, ring)) return Math.max(0, d - 0.25);
  return REACH;
}

export type RaftEvent = 'gate' | 'missed' | 'stone' | 'bank' | 'over' | 'done';

/** One ride: the current takes the raft along, the player pushes it aside, ahead or holds it back. */
export class RaftRun {
  public s = 2;
  public o = 0;
  public v = 2;
  /** Sideways, to the left. */
  public side = 0;
  /** How far it has turned out of the current. */
  public spin = 0;
  public crew = CREW;
  public clean = 0;
  public time = 0;
  public over = false;
  private passed = 0;
  private shaken = 0;

  constructor(public readonly course: Course) {}

  public step(dt: number, turn: number, push: number): RaftEvent[] {
    if (this.over) return [];
    const { course } = this, out: RaftEvent[] = [], here = course.at(this.s), ahead = course.at(this.s + 4);
    this.time += dt;
    this.shaken = Math.max(0, this.shaken - dt);
    const current = Math.max(2.6, Math.min(6.5, 2.4 + here.fall * 95));
    this.v += (current * (1 + push * (push > 0 ? 0.4 : 0.45)) - this.v) * Math.min(1, dt * 1.3);
    // In a bend it is carried towards the outer bank, and the waves push it about
    const bend = Math.atan2(Math.sin(ahead.yaw - here.yaw), Math.cos(ahead.yaw - here.yaw)) / 4, wave = Math.sin(this.s * 0.31 + this.time * 0.9) * current * 0.22;
    this.side += (turn * 7.5 + wave - bend * this.v * this.v - this.side * 1.7) * dt;
    this.o += this.side * dt;
    this.s += this.v * dt;
    this.spin += (Math.atan2(this.side, Math.max(1.5, this.v)) - this.spin) * Math.min(1, dt * 2.5);
    const room = Math.max(0.2, course.at(this.s).half - HALF);
    if (Math.abs(this.o) > room) {
      const hard = Math.abs(this.side) > 1.4;
      this.o = Math.sign(this.o) * room;
      this.side *= -0.45;
      if (hard && this.shaken <= 0) {
        this.shaken = 0.8;
        this.v *= 0.7;
        out.push('bank');
      }
    }
    for (const b of course.stones) if (this.shaken <= 0 && Math.abs(b.s - this.s) < STONE && Math.abs(b.o - this.o) < STONE) {
      const way = this.o < b.o ? -1 : 1;
      this.shaken = 1.6;
      this.v *= 0.35;
      this.side = way * 3;
      this.spin += way * 0.9;
      this.crew--;
      out.push('stone');
      if (this.crew < 1) {
        this.over = true;
        return [...out, 'over'];
      }
    }
    while (this.passed < course.gates.length && course.gates[this.passed].s <= this.s) {
      const ok = Math.abs(course.gates[this.passed++].o - this.o) < GATE;
      if (ok) this.clean++;
      out.push(ok ? 'gate' : 'missed');
    }
    if (this.s >= course.length - 3) {
      this.over = true;
      out.push('done');
    }
    return out;
  }
}
