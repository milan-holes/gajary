type Pt = [number, number];

/** A bank of earth along a line: flat on top, falling evenly to both sides, round at its ends. */
export interface Ridge {
  pts: Pt[];
  /** Half the width of the flat top. */
  half: number;
  height: number;
  /** Height at each point, where it is not the same all along. */
  rise?: number[];
  /** Metres from the edge of the top down to the ground. */
  slope: number;
}

const CELL = 40;
const key = (cx: number, cz: number): number => cx * 65536 + cz;

/** The village is flat; embankments and the jumps of the race track are not. */
export class Relief {
  private readonly cells = new Map<number, { a: Pt; b: Pt; r: Ridge; from: number; to: number }[]>();

  constructor(public readonly ridges: Ridge[]) {
    for (const r of ridges) for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]], wide = r.half + r.slope, part = { a, b, r, from: r.rise?.[i - 1] ?? r.height, to: r.rise?.[i] ?? r.height };
      for (let x = Math.floor((Math.min(a[0], b[0]) - wide) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + wide) / CELL); x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - wide) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + wide) / CELL); z++) {
          const list = this.cells.get(key(x, z));
          if (list) list.push(part);
          else this.cells.set(key(x, z), [part]);
        }
    }
  }

  /** Metres above the plain. */
  public at(x: number, z: number): number {
    let top = 0, road = 0, near = Infinity;
    for (const { a, b, r, from, to } of this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
      const d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
      const height = from + (to - from) * t;
      if (r.rise) {
        // On a ramp the nearest piece counts, not the highest
        if (d < r.half + r.slope && d < near) [near, road] = [d, height * Math.min(1, 1 - (d - r.half) / r.slope)];
      } else if (d < r.half + r.slope) top = Math.max(top, d <= r.half ? height : height * (1 - (d - r.half) / r.slope));
    }
    return Math.max(top, road);
  }

  /** Does anything rise along this line? */
  public under(pts: Pt[]): boolean {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
      for (let k = 0; k <= n; k++) if (this.at(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) > 0) return true;
    }
    return false;
  }
}
