import type { PlaceSite } from '../places/Rooms';
import type { Pt } from './Landmark';

const WHITE = 0xe9edee;

/** Middle line of the steel part after the map, and the two gates with the stays, all seen in the aerial photo. */
const LINE: Pt[] = [[2740.98, 28418.87], [2792.07, 28425.93], [2925.14, 28444.31], [2990.44, 28453.33], [3043.37, 28460.64], [3308.68, 28497.29]];
const GATES: Pt[] = [[2925.14, 28444.31], [3043.37, 28460.64]];

/**
 * Cyklomost slobody, the bridge for cyclists over the Morava to Schlosshof, opened in September 2012 (published). Course, the two white gates on the banks and their stays, which meet the deck
 * about 29 m away, are observed in the aerial photo; the height of the gates is estimated.
 */
export function cyklomost(site: PlaceSite): void {
  const kit = site.out, yaw = Math.atan2(118.23, 16.33), H = 17, half = 2.1;
  for (const [x, z] of GATES) {
    const g = kit.at(x, z, yaw, 0), on = (d: number) => { const p = g.p(0, 0, d); return site.deck(p[0], p[2]); }, y = on(0), top = (s: number): [number, number, number] => [s * 9.6, y + H, 0];
    for (const s of [-1, 1]) {
      g.bar([s * 4.2, -3, 0], top(s), 0.38, WHITE, 8).ball(0.55, s * 9.6, y + H, 0, WHITE, 1, 8);
      for (const way of [-1, 1]) g.bar(top(s), [s * half, on(way * 29) + 0.3, way * 29], 0.07, WHITE, 5).bar(top(s), [s * half, on(way * 15) + 0.3, way * 15], 0.05, WHITE, 5);
      const foot = g.p(s * 4.6, 0, 0);
      site.addWall(foot[0] - 0.3, foot[2], foot[0] + 0.3, foot[2], 0.6, H);
    }
    g.bar([-4.6, y - 0.9, 0], [4.6, y - 0.9, 0], 0.3, WHITE, 8);
  }
  // The deck itself and its railing are those of every bridge of the map, see Decks.ts
  for (let i = 1; i < LINE.length; i++) {
    const [a, b] = [LINE[i - 1], LINE[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 12);
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, z = a[1] + ((b[1] - a[1]) * (k + 0.5)) / n;
      kit.at(x, z, turn).box(0.12, 0.012, 1.6, 0, site.deck(x, z) + 0.16, 0, 0xffffff);
    }
  }
}
