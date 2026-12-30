import type { Bone } from './Moves';

/**
 * What people do with their hands and heads while they stand, walk or talk. Pure numbers, laid over standing or walking by `Humanoid.gesture`. Negative X swings an arm
 * forward and bends the elbow; Z lifts it sideways, away from the body for the left with plus and for the right with minus. All angles were tried out by eye.
 */
export type Gesture =
  | 'wave' | 'nod' | 'no' | 'shrug' | 'point' | 'crossed' | 'akimbo' | 'scratch' | 'watch' | 'call' | 'text' | 'laugh' | 'tell' | 'size' | 'finger' | 'fist'
  | 'behind' | 'pockets' | 'palm' | 'bless' | 'stretch' | 'cover' | 'hat' | 'aside' | 'facetime' | 'back';
type Turn = [x: number, y: number, z: number];
/** Bones it moves; the others go on as they were. */
export type Part = Partial<Record<Bone, Turn>>;

const { sin, abs, max, min } = Math;
const step = (t: number, at: number, takes = 0.25): number => { const k = max(0, min(1, (t - at) / takes)); return k * k * (3 - 2 * k); };
const mix = (a: Turn, b: Turn, k: number): Turn => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Seconds each lasts; the ones people settle into are longer. */
export const LASTS: Record<Gesture, number> = {
  wave: 1.9, nod: 1.3, no: 1.5, shrug: 1.5, point: 1.8, crossed: 7, akimbo: 6, scratch: 2.4, watch: 2.2, call: 8, text: 7, laugh: 2.2, tell: 3.2, size: 2.4, finger: 2, fist: 2.2,
  behind: 7, pockets: 7, palm: 1.8, bless: 2.4, stretch: 2.6, cover: 3, hat: 1.5, aside: 2.4, facetime: 12, back: 4.6,
};

/** Forehead, breast, one shoulder, the other: where the right hand goes, `[arm, forearm]`. */
const BLESS: [Turn, Turn][] = [[[-1.15, 0, -0.35], [-2.15, 0, 0.35]], [[-0.45, 0, -0.1], [-1.75, 0, 0.55]], [[-0.75, 0, 0.25], [-1.95, 0, 0.75]], [[-0.75, 0, -0.35], [-2.2, 0, 0.1]]];

export function gesture(what: Gesture, t: number): Part {
  switch (what) {
    case 'wave': return { armR: [-0.35, 0, -2.25], foreR: [-0.45, 0, sin(t * 11) * 0.42], head: [-0.05, 0, -0.07], spine: [0, 0, 0.04] };
    case 'nod': return { head: [0.1 + sin(t * 9) * 0.16, 0, 0] };
    case 'no': return { head: [0.08, sin(t * 8) * 0.34, 0] };
    case 'shrug': {
      const k = abs(sin(min(t, 1.2) * 2.6));
      return { armL: [-0.35, 0, 0.2 + k * 0.3], armR: [-0.35, 0, -0.2 - k * 0.3], foreL: [-1.35, 0, 0.75 * k], foreR: [-1.35, 0, -0.75 * k], head: [-0.05, 0, k * 0.2] };
    }
    case 'point': return { armR: [-1.45, 0, -0.32], foreR: [-0.1 - abs(sin(t * 6)) * 0.12, 0, 0], head: [0, -0.3, 0], spine: [0, -0.14, 0] };
    case 'crossed': return { armL: [-0.55, 0, 0.08], foreL: [-1.5, 0, -1.15], armR: [-0.68, 0, -0.08], foreR: [-1.5, 0, 1.15], spine: [-0.05, 0, 0] };
    case 'akimbo': return { armL: [0.25, 0, 0.72], foreL: [-0.45, 0, -1.5], armR: [0.25, 0, -0.72], foreR: [-0.45, 0, 1.5], spine: [-0.05, 0, sin(t * 0.9) * 0.02] };
    case 'scratch': return { armR: [-1.05, 0, -0.85], foreR: [-2.25 + sin(t * 14) * 0.07, 0, 0.3], head: [0.14, 0.12, 0.13] };
    case 'watch': return { armL: [-0.75, 0, 0.12], foreL: [-1.45, 0, -0.95], head: [0.42, 0.22, 0] };
    case 'call': return { armR: [-0.82, 0, -0.78], foreR: [-2.35, 0, 0.22], armL: [-0.3, 0, 0.12], foreL: [-1 - abs(sin(t * 2.4)) * 0.5, 0, -0.1], head: [sin(t * 3.1) * 0.05, sin(t * 0.8) * 0.25, 0.14] };
    case 'text': return { armL: [-0.5, 0, 0.05], foreL: [-1.55, 0, -0.42], armR: [-0.5, 0, -0.05], foreR: [-1.55 + sin(t * 13) * 0.02, 0, 0.42], head: [0.5, 0, 0], spine: [0.08, 0, 0] };
    case 'laugh': {
      const h = sin(t * 15) * 0.045;
      return { spine: [-0.13 + h, 0, 0], head: [-0.28 + h, 0, 0.06], armR: [-0.35, 0, -0.12], foreR: [-1.4 - h, 0, 0.95], armL: [-0.1, 0, 0.16], foreL: [-0.5, 0, -0.2] };
    }
    case 'tell': {
      const a = sin(t * 3.7), b = sin(t * 2.9 + 1.3);
      return { armR: [-0.5 - a * 0.22, 0, -0.22 - max(0, a) * 0.2], foreR: [-1.3 - a * 0.32, 0, -b * 0.4], armL: [-0.4 + b * 0.18, 0, 0.18 + max(0, -b) * 0.22], foreL: [-1.2 + b * 0.3, 0, a * 0.35], head: [sin(t * 5) * 0.06, b * 0.12, a * 0.05] };
    }
    case 'size': {
      // The fish that got away, growing while one speaks of it
      const w = step(t, 0.1, 1.5);
      return { armL: [-1.05, 0, 0.08 + w * 0.72], armR: [-1.05, 0, -0.08 - w * 0.72], foreL: [-0.55, 0, -0.2 * w], foreR: [-0.55, 0, 0.2 * w], head: [-0.06, sin(t * 3) * 0.2, 0], spine: [-0.04, 0, 0] };
    }
    case 'finger': return { armR: [-0.95, 0, -0.18], foreR: [-1.45, 0, sin(t * 10) * 0.28], armL: [0.25, 0, 0.72], foreL: [-0.45, 0, -1.5], spine: [0.1, 0, 0], head: [0.1, 0, 0] };
    case 'fist': return { armR: [-1.5, 0, -0.35], foreR: [-1.35 + sin(t * 13) * 0.38, 0, 0], head: [-0.05, 0, 0], spine: [0.07, 0, 0] };
    case 'behind': return { armL: [0.5, 0, 0.16], foreL: [-0.25, 0, -1.05], armR: [0.5, 0, -0.16], foreR: [-0.25, 0, 1.05], spine: [0.03, 0, 0] };
    case 'pockets': return { armL: [0.1, 0, 0.25], foreL: [-0.55, 0, -0.42], armR: [0.1, 0, -0.25], foreR: [-0.55, 0, 0.42] };
    case 'palm': return { armR: [-1.12, 0, -0.12], foreR: [-2.1, 0, 0.42], head: [0.36, sin(t * 4) * 0.1, 0], spine: [0.1, 0, 0] };
    case 'bless': {
      let [arm, fore] = BLESS[0];
      BLESS.slice(1).forEach(([a, f], i) => { const k = step(t, 0.55 + i * 0.42); arm = mix(arm, a, k); fore = mix(fore, f, k); });
      return { armR: arm, foreR: fore, head: [0.2, 0, 0], spine: [0.05, 0, 0] };
    }
    case 'stretch': {
      const k = sin(min(1, t / 2.4) * Math.PI);
      return { armL: [-0.4, 0, 0.2 + k * 2.3], armR: [-0.4, 0, -0.2 - k * 2.3], foreL: [-0.7, 0, -0.3], foreR: [-0.7, 0, 0.3], spine: [-0.2 * k, 0, 0], head: [-0.3 * k, 0, 0] };
    }
    case 'cover': return { armL: [-2.2, 0, 0.35], foreL: [-1.35, 0, -0.75], armR: [-2.2, 0, -0.35], foreR: [-1.35, 0, 0.75], head: [0.24, 0, 0], spine: [0.16, 0, 0] };
    case 'hat': {
      const k = sin(min(1, t / 1.4) * Math.PI);
      return { armR: [-1.15, 0, -0.65], foreR: [-2.15 + k * 0.4, 0, 0.2], head: [0.1 + k * 0.14, 0, 0], spine: [k * 0.1, 0, 0] };
    }
    // Telephone held out in front of the face; the other hand talks along
    case 'facetime': return {
      armR: [-1.22, 0, 0.06], foreR: [-0.72 + sin(t * 1.3) * 0.03, 0, 0.12], head: [-0.05 + sin(t * 3.4) * 0.05, sin(t * 0.9) * 0.1 - 0.06, sin(t * 1.7) * 0.07], spine: [-0.05, 0, 0],
      armL: sin(t * 0.8) > 0.35 ? [-0.5, 0, 1.0] : [-0.25, 0, 0.12], foreL: sin(t * 0.8) > 0.35 ? [-1.9, 0, sin(t * 10) * 0.35] : [-0.6 - abs(sin(t * 2.1)) * 0.5, 0, -0.1],
    };
    case 'back': {
      // Bent, one hand on the loins and one on the thigh; then slowly upright with both, and it cracks
      const up = step(t, 1.5, 1.1) * (1 - step(t, 3.5, 0.8));
      return {
        spine: [0.62 - up * 0.86 + sin(t * 7) * 0.012, 0, 0.06 * (1 - up)], head: [-0.22 - up * 0.2, sin(t * 2.2) * 0.12, 0.08], armR: [0.62, 0, -0.42], foreR: [-0.55, 0, 1.3],
        armL: [-0.5 + up * 1.12, 0, 0.1 + up * 0.32], foreL: [-0.18 - up * 0.37, 0, -0.1 - up * 1.2],
      };
    }
    case 'aside': return { head: [0.34, 0.5, 0.05], armL: [-0.2, 0, 0.04], foreL: [-0.75, 0, -0.75], armR: [-0.2, 0, -0.04], foreR: [-0.75, 0, 0.75], spine: [0.07, 0.1, 0] };
  }
}
