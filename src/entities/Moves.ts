/**
 * Dance figures in the spirit of the American fifties: hand jive, twist, pointing at the sky, kicks, a turn on the spot. Everybody in the village knows them from the
 * films; the steps here are our own and copy no choreography. Pure numbers, so that a test can look at them.
 */
export type Bone = 'hips' | 'spine' | 'head' | 'armL' | 'foreL' | 'armR' | 'foreR' | 'thighL' | 'shinL' | 'thighR' | 'shinR';
type Turn = [x: number, y: number, z: number];

/** How somebody holds themselves: angles of the bones, and how far the hips are out of their place, metres. */
export interface Pose { turn: Record<Bone, Turn>; x: number; y: number }

/** Seconds a beat lasts: 138 to the minute, twice as fast as the hop of the folk dance. */
export const BEAT = (Math.PI * 2) / 7.2 / 2;
/** Beats until the next figure, and those in which one runs into the other. */
export const PHRASE = 8;
const BLEND = 0.7;

const { sin, cos, PI, abs, floor } = Math;
export const smooth = (k: number): number => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
/** -1 … 1 in time with the music, one way on every beat, with a short rest at both ends. */
const sway = (b: number): number => Math.max(-1, Math.min(1, cos(b * PI) * 1.4));
/** 0 between the beats, 1 on them. */
const hit = (b: number): number => (0.5 + cos(b * PI * 2) / 2) ** 2;
const LEG = 0.84;

/** Standing with bent knees, feet a little apart: everything else is laid over it. `turned`: the hips, against which the feet stay. */
export function stance(bent: number, apart = 0.12, turned = 0): Pose {
  return {
    turn: {
      hips: [0, turned, 0], spine: [0.04, -turned * 0.6, 0], head: [-0.04, -turned * 0.4, 0],
      armL: [-0.25, 0, 0.25], foreL: [-1.1, 0, 0], armR: [-0.25, 0, -0.25], foreR: [-1.1, 0, 0],
      thighL: [-bent, 0, apart], shinL: [bent * 2, 0, -apart * 0.4], thighR: [-bent, 0, -apart], shinR: [bent * 2, 0, apart * 0.4],
    },
    x: 0, y: -LEG * (1 - cos(bent)),
  };
}

/** The same for the other side of the body. */
export function mirror(p: Pose): Pose {
  const flip = ([x, y, z]: Turn): Turn => [x, -y, -z], t = p.turn;
  return {
    turn: {
      hips: flip(t.hips), spine: flip(t.spine), head: flip(t.head), armL: flip(t.armR), foreL: flip(t.foreR), armR: flip(t.armL), foreR: flip(t.foreL),
      thighL: flip(t.thighR), shinL: flip(t.shinR), thighR: flip(t.thighL), shinR: flip(t.shinL),
    },
    x: -p.x, y: p.y,
  };
}

/** Thighs twice, clap twice, hands across each other twice, fist on fist, and the thumb over the shoulder. */
function handJive(b: number): Pose {
  const n = floor(b) % 8, k = hit(b), p = stance(0.26 + k * 0.16, 0.16), t = p.turn;
  p.x = sway(b / 2) * 0.05;
  t.hips[2] = sway(b / 2) * 0.05;
  t.head[2] = sway(b / 2) * 0.08;
  if (n < 2) {
    t.spine[0] = 0.24;
    t.armL = [-0.28 + k * 0.1, 0, 0.02];
    t.armR = [-0.28 + k * 0.1, 0, -0.02];
    t.foreL = t.foreR = [-0.5, 0, 0];
  } else if (n < 4) {
    t.armL = [-0.85, 0, 0.3 - k * 0.42];
    t.armR = [-0.85, 0, -0.3 + k * 0.42];
    t.foreL = [-1.05, 0, -0.35];
    t.foreR = [-1.05, 0, 0.35];
  } else if (n < 6) {
    const over = n === 4 ? 0.1 : -0.1, cut = sway(b * 2) * 0.24;
    t.armL = [-0.75 - over, 0, cut + 0.05];
    t.armR = [-0.75 + over, 0, -cut - 0.05];
    t.foreL = t.foreR = [-0.9, 0, 0];
  } else if (n === 6) {
    t.armL = [-0.8 + k * 0.22, 0, -0.06];
    t.armR = [-0.62, 0, 0.06];
    t.foreL = [-1.25, 0, -0.3];
    t.foreR = [-1.05, 0, 0.3];
  } else {
    t.armR = [-0.75, 0, -0.75];
    t.foreR = [-2.2 - k * 0.25, 0, 0];
    t.armL = [0.25, 0, 0.72];
    t.foreL = [-0.45, 0, -1.5];
    t.head[1] = -0.55;
  }
  return p;
}

/** One hand on the hip, the other arm sweeps from low across the body up to the sky, and the hips rock along. */
function skyward(b: number): Pose {
  const n = b % 4, up = smooth(n < 2 ? n / 1.6 : 1), k = hit(b), p = stance(0.2 + k * 0.12, 0.24, sway(b) * 0.16), t = p.turn;
  p.x = sway(b) * 0.06;
  t.hips[2] = sway(b) * 0.1;
  t.spine[2] = -sway(b) * 0.08 - up * 0.08;
  t.armR = [-0.55 - up * 0.35, 0, 0.45 - up * 2.75 - (n >= 2 ? k * 0.16 : 0)];
  t.foreR = [-0.12, 0, 0];
  t.armL = [0.25, 0, 0.72];
  t.foreL = [-0.45, 0, -1.5];
  t.head = [-0.12 - up * 0.2, -0.45 * up, 0];
  return floor(b / 4) % 2 ? mirror(p) : p;
}

/** Hips one way, arms the other, down to the ground and up again. */
function twist(b: number): Pose {
  const w = sway(b), low = 0.32 + 0.5 * (0.5 - cos((b / 8) * PI * 2) / 2), p = stance(low, 0.1, w * 0.62), t = p.turn;
  t.spine = [0.1 + low * 0.25, -w * 0.95, 0];
  t.head = [-0.1 - low * 0.2, w * 0.4, 0];
  t.armL = [-0.35 + w * 0.4, 0, 0.42];
  t.armR = [-0.35 - w * 0.4, 0, -0.42];
  t.foreL = [-1.45, 0, -0.35];
  t.foreR = [-1.45, 0, 0.35];
  // Heel up on the leg that follows
  t.shinL[0] += Math.max(0, w) * 0.22;
  t.shinR[0] += Math.max(0, -w) * 0.22;
  return p;
}

/** Step, kick, step, kick, and the arms swing against the legs. */
function kicks(b: number): Pose {
  const n = b % 4, side = n < 2, k = smooth(sin(((n % 2) / 2) * PI) * 1.3), p = stance(0.16 + hit(b) * 0.12, 0.08), t = p.turn;
  p.y += k * 0.02;
  t.thighR = [-k * 1.25, 0, -0.06 - k * 0.1];
  t.shinR = [0.35 + (1 - k) * 0.5, 0, 0];
  t.spine = [-0.06 - k * 0.12, k * 0.3, 0];
  t.armL = [-0.3 - k * 1.15, 0, 0.18];
  t.armR = [-0.1 + k * 0.75, 0, -0.35];
  t.foreL = [-0.55, 0, 0];
  t.foreR = [-0.75, 0, 0];
  return side ? p : mirror(p);
}

/** Two quiet beats, once round on the spot with the arms close, and then the pose at the end. */
function spin(b: number): Pose {
  const n = b % 8, round = smooth((n - 2) / 3), k = round > 0 && round < 1 ? 1 : 0, close = smooth((n - 1.4) / 0.6) * (1 - smooth((n - 4.8) / 0.6)), p = stance(0.16 + hit(b) * 0.1 * (1 - k), 0.12 - close * 0.08), t = p.turn, end = smooth((n - 4.8) / 0.5);
  t.hips[1] = round * PI * 2;
  t.armL = [-0.5 - close * 0.3, 0, 0.35 - close * 0.35 + end * 1.2];
  t.armR = [-0.5 - close * 0.3, 0, -0.35 + close * 0.35 - end * 2.1];
  t.foreL = [-1 - close * 0.9 + end * 0.8, 0, -close * 0.4];
  t.foreR = [-1 - close * 0.9 + end * 0.8, 0, close * 0.4];
  t.thighL[2] += end * 0.24;
  t.hips[2] = end * 0.1 * sway(b);
  t.head[2] = -end * 0.14;
  return p;
}

/** Side step with a snap of the fingers, shoulders shaking. */
function strut(b: number): Pose {
  const w = sway(b / 2), k = hit(b), p = stance(0.18 + k * 0.12, 0.17, w * 0.2), t = p.turn, shake = sin(b * PI * 4) * 0.12;
  p.x = w * 0.13;
  t.hips[2] = w * 0.07;
  t.thighL[2] -= w * 0.12;
  t.thighR[2] -= w * 0.12;
  t.spine = [-0.06, shake, -w * 0.12];
  t.head = [-0.08 + k * 0.12, w * 0.35, w * 0.1];
  t.armL = [-0.55 - k * 0.12, 0, 0.55 + w * 0.12];
  t.armR = [-0.55 - k * 0.12, 0, -0.55 + w * 0.12];
  t.foreL = [-1.5 + k * 0.4, 0, 0];
  t.foreR = [-1.5 + k * 0.4, 0, 0];
  return p;
}

/** The hand goes through the hair, front to back: nobody dances with a bad parting. */
function comb(b: number): Pose {
  const n = (b % 4) / 4, stroke = smooth((n - 0.2) / 0.5), p = stance(0.14 + hit(b) * 0.08, 0.2, 0.22), t = p.turn;
  t.hips[2] = 0.07;
  t.armR = [-1.75 - stroke * 0.55, 0, -0.35 - stroke * 0.3];
  t.foreR = [-2.05 - stroke * 0.2, 0, 0.35];
  t.armL = [0.25, 0, 0.72];
  t.foreL = [-0.45, 0, -1.5];
  t.head = [-0.05 + sin(n * PI) * 0.16, 0.25, 0.12];
  t.spine[0] = -0.08;
  return floor(b / 4) % 2 ? mirror(p) : p;
}

export const FIGURES = { handJive, skyward, twist, kicks, spin, strut, comb } as const;
export type Figure = keyof typeof FIGURES;
/** One evening on the dance floor, eight beats each. */
export const ROUTINE: Figure[] = ['strut', 'handJive', 'skyward', 'twist', 'kicks', 'spin', 'handJive', 'comb', 'twist', 'skyward', 'strut', 'spin'];

export function mix(a: Pose, b: Pose, k: number): Pose {
  const out = { turn: {} as Pose['turn'], x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  for (const n of Object.keys(a.turn) as Bone[]) {
    const p = a.turn[n], q = b.turn[n];
    // A turn on the spot ends where it began: never unwind it
    out.turn[n] = [0, 1, 2].map((i) => p[i] + (q[i] - (abs(q[i] - p[i]) > PI ? Math.sign(q[i] - p[i]) * PI * 2 : 0) - p[i]) * k) as Turn;
  }
  return out;
}

export const figureAt = (beat: number, from = 0): Figure => ROUTINE[(((floor(beat / PHRASE) + from) % ROUTINE.length) + ROUTINE.length) % ROUTINE.length];

/** The dancer `time` seconds into the song; `from` is where in the routine they begin, so that not everybody does the same. */
export function groove(time: number, from = 0): Pose {
  const beat = time / BEAT, into = ((beat % PHRASE) + PHRASE) % PHRASE, now = FIGURES[figureAt(beat, from)](into);
  if (into > BLEND) return now;
  return mix(FIGURES[figureAt(beat - PHRASE, from)](PHRASE - 0.001), now, smooth(into / BLEND));
}

/** A couple face to face, hand in hand: rock step, kicks, and every eight beats she turns under his arm. */
export function jive(time: number, leads: boolean): Pose {
  const beat = time / BEAT, n = ((beat % PHRASE) + PHRASE) % PHRASE, w = sway(beat), turning = smooth((n - 4) / 0.5) * (1 - smooth((n - 7) / 0.6)), p = kicks(leads ? n % 4 : (n + 2) % 4);
  const quiet = stance(0.2 + hit(beat) * 0.12, 0.12, w * 0.12), out = mix(p, quiet, turning);
  out.turn.spine = [0, w * 0.1, 0];
  // Small kicks, or they would hit each other's shins
  for (const leg of ['thighL', 'thighR'] as const) out.turn[leg][0] = Math.max(-0.42, out.turn[leg][0]);
  const [near, far, s]: ['armL' | 'armR', 'armL' | 'armR', number] = leads ? ['armL', 'armR', 1] : ['armR', 'armL', -1];
  const fore = (a: 'armL' | 'armR') => (a === 'armL' ? 'foreL' : 'foreR');
  // One pair of hands goes up for the turn, the other lets go
  out.turn[near] = [-0.75 - turning * 1.95 + w * 0.12 * (1 - turning), 0, s * 0.14];
  out.turn[fore(near)] = [-0.85 + turning * 0.35, 0, 0];
  out.turn[far] = [-0.75 + turning * 0.7 - w * 0.12 * (1 - turning), 0, -s * (0.14 + turning * 0.7)];
  out.turn[fore(far)] = [-0.85 + turning * 0.3, 0, 0];
  if (!leads) out.turn.hips = [0, smooth((n - 4.4) / 2.4) * PI * 2, 0];
  return out;
}
