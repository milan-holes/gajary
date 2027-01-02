import { hockeyGoal, type Rink } from '../Ice';
import type { PlaceSite } from './Rooms';
import type { Decor } from './Decor';

type Spot = [number, number];

/**
 * Ice with its lines, goals and boards in a hall, around the middle `cx`, `cz` of the room. The rink lies along the front wall, or with `deep` from the door into the hall; the gate for the
 * skaters is in the end towards +X, or towards the door, `across` metres beside the middle line.
 */
export function iceSheet(site: PlaceSite, d: Decor, rink: Rink, cx: number, cz: number, o: { across: number; band: number; deep?: boolean }): void {
  const { g } = d, [L, W] = [rink.halfLength, rink.halfWidth];
  const at = (u: number, v: number): Spot => (o.deep ? [cx - v, cz + u] : [cx + u, cz + v]);
  const oval = (k: number): { u: number; p: Spot }[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => Array.from({ length: 7 }, (_, i) => {
    const a = (q + i / 6) * (Math.PI / 2), r = 7, u = sx * (L - r) + Math.cos(a) * (r + k);
    return { u, p: at(u, sz * (W - r) + Math.sin(a) * (r + k)) };
  }));
  g.flat(oval(0).map((q) => q.p), 0.01, 0xeef6fa);
  for (const [u, w, col] of [[0, 0.3, 0xc8352c], [-9, 0.3, 0x2b5aa0], [9, 0.3, 0x2b5aa0], [-L + 3.6, 0.06, 0xc8352c], [L - 3.6, 0.06, 0xc8352c]] as const) g.flat([at(u - w / 2, -W + 0.6), at(u + w / 2, -W + 0.6), at(u + w / 2, W - 0.6), at(u - w / 2, W - 0.6)], 0.016, col);
  d.circle(cx, cz, 4.5, 0x2b5aa0, 0.08, 0.018);
  for (const u of [-18, 18]) for (const v of [-6.5, 6.5]) d.circle(...at(u, v), 3.6, 0xc8352c, 0.07, 0.018).circle(...at(u, v), 0.3, 0xc8352c, 0.3, 0.019);
  const goals = site.inn.at(rink.x, rink.z, rink.yaw, d.F);
  for (const s of [-1, 1]) hockeyGoal(goals, s * (L - 3.6), s);
  const board = (p: Spot, q: Spot) => {
    const n = Math.hypot(q[0] - p[0], q[1] - p[1]), turn = -Math.atan2(q[1] - p[1], q[0] - p[0]), [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    g.box(n + 0.05, 1.1, 0.08, mx, 0, mz, 0xf6f8f9, 0, turn).box(n + 0.05, 0.2, 0.1, mx, 0, mz, o.band, 0, turn).box(n + 0.05, 0.07, 0.12, mx, 1.1, mz, 0x2b5aa0, 0, turn);
    if (Math.abs(Math.sin(turn * 2)) < 0.01) g.pane(n, 0.9, mx, 1.17, mz, Math.abs(Math.sin(turn)) > 0.7);
    const [u, v] = [g.p(p[0], 0, p[1]), g.p(q[0], 0, q[1])];
    site.addWall(u[0], u[2], v[0], v[2], 0.14, 1.4);
  };
  const rim = oval(0.1);
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    // The gate: a gap in one end
    if (a.u > L - 0.5 && b.u > L - 0.5 && Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) > 5) {
      const s = Math.sign(o.deep ? a.p[0] - b.p[0] : b.p[1] - a.p[1]);
      board(a.p, at(a.u, o.across - s * 1.3));
      board(at(a.u, o.across + s * 1.3), b.p);
    } else board(a.p, b.p);
  });
}
