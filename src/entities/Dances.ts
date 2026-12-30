import { BEAT, FIGURES, PHRASE, stance, mirror, mix, smooth, type Pose } from './Moves';

/**
 * Dances for the street: one key, another one each time. In the spirit of short videos, games and dance films; steps and names are our own, nobody's choreography is
 * copied. Pure numbers like Moves.ts, so that a test can look at them.
 */
const { sin, cos, PI, abs, floor, max } = Math;
const sway = (b: number): number => max(-1, Math.min(1, cos(b * PI) * 1.4));
const hit = (b: number): number => (0.5 + cos(b * PI * 2) / 2) ** 2;

/** Both arms swing past the hips, hips the other way, as if drying one's back. */
function towel(b: number): Pose {
  const w = sway(b * 2), front = floor(b) % 2 ? 1 : -1, p = stance(0.16, 0.16), t = p.turn;
  p.x = -w * 0.1;
  t.hips[2] = -w * 0.14;
  t.spine = [0.02, 0, w * 0.12];
  t.armL = [0.16 * front, 0, 0.12 + w * 0.62];
  t.armR = [-0.16 * front, 0, -0.12 + w * 0.62];
  t.foreL = t.foreR = [-0.08, 0, 0];
  return p;
}

/** Everything in jerks, one joint after the other: a combine harvester that has learned to walk. */
function combine(b: number): Pose {
  const n = floor(b * 2) % 8, k = smooth(((b * 2) % 1) / 0.25), was = (n + 7) % 8, p = stance(0.1, 0.12), t = p.turn;
  const L = [-1.5, -1.5, 0, 0, -0.8, -0.8, 0, -1.5], R = [0, -0.8, -1.5, -1.5, 0, -1.5, -0.8, 0], H = [0.5, 0.5, -0.5, -0.5, 0, 0.6, -0.6, 0];
  const at = (list: number[]) => list[was] + (list[n] - list[was]) * k;
  t.armL = [-0.05, 0, 0.75];
  t.armR = [-0.05, 0, -0.75];
  t.foreL = [-1.57 + at(L) * 0.9, 0, 0];
  t.foreR = [-1.57 + at(R) * 0.9, 0, 0];
  t.head = [0, at(H), 0];
  t.spine = [0.03, at(H) * -0.4, 0];
  t.hips[1] = at(H) * 0.25;
  return p;
}

/** Running on the spot, heels sliding back: late for the bus to Malacky. */
function lateForBus(b: number): Pose {
  const w = sin(b * PI), p = stance(0.22, 0.06), t = p.turn;
  p.y += abs(cos(b * PI)) * 0.05;
  t.thighL = [-0.3 - max(0, w) * 0.95, 0, 0.05];
  t.shinL = [0.5 + max(0, w) * 0.75, 0, 0];
  t.thighR = [-0.3 - max(0, -w) * 0.95, 0, -0.05];
  t.shinR = [0.5 + max(0, -w) * 0.75, 0, 0];
  t.spine = [0.16, -w * 0.22, 0];
  t.armL = [w * 0.85, 0, 0.14];
  t.armR = [-w * 0.85, 0, -0.14];
  t.foreL = t.foreR = [-1.5, 0, 0];
  return p;
}

/** One hand behind the head, the other arm goes round in jerks and back in one go: the sprinkler among the paprika. */
function sprinkler(b: number): Pose {
  const n = b % 4, round = n < 3 ? floor(n * 3) / 9 + smooth(((n * 3) % 1) / 0.4) / 9 : 1 - smooth((n - 3) / 0.9), p = stance(0.2 + hit(b) * 0.1, 0.2, 0.3 - round * 0.7), t = p.turn;
  t.armL = [-1.55, 0, 0.12];
  t.foreL = [-0.05, 0, 0];
  t.armR = [-1.5, 0, -1.15];
  t.foreR = [-2.3, 0, 0.5];
  t.spine = [0, 0.7 - round * 1.5, 0];
  t.head = [0, 0.1, 0];
  return p;
}

/** Bend, pull the cord twice, and off we go, pushing. */
function mower(b: number): Pose {
  const n = b % 8;
  if (n < 4) {
    const pull = smooth(((n % 2) - 0.7) / 0.35) * (1 - smooth(((n % 2) - 1.5) / 0.4)), p = stance(0.5 - pull * 0.2, 0.2), t = p.turn;
    t.spine = [0.75 - pull * 0.5, -pull * 0.55, 0];
    t.head = [-0.3 + pull * 0.1, 0, 0];
    t.armR = [-0.7 + pull * 1.6, 0, -0.1 - pull * 0.3];
    t.foreR = [-0.2 - pull * 1.7, 0, 0];
    t.armL = [-0.45, 0, 0.1];
    t.foreL = [-0.35, 0, 0];
    return p;
  }
  const w = sin(n * PI), p = stance(0.24 + hit(n) * 0.06, 0.08), t = p.turn;
  t.spine = [0.26, w * 0.12, w * 0.05];
  t.head = [-0.2, sin(n * PI / 2) * 0.4, 0];
  t.armL = t.armR = [-1.0 + sin(n * PI * 8) * 0.025, 0, 0];
  t.foreL = t.foreR = [-0.45, 0, 0];
  t.thighL[0] -= max(0, w) * 0.6;
  t.shinL[0] += max(0, w) * 0.6;
  t.thighR[0] -= max(0, -w) * 0.6;
  t.shinR[0] += max(0, -w) * 0.6;
  return p;
}

/** Beaks, wings, tail, and four claps. Every wedding after midnight. */
function hen(b: number): Pose {
  const n = b % 8, part = floor(n / 2), w = sin(b * PI * 4), p = stance(0.2, 0.16), t = p.turn;
  if (part === 0) {
    t.armL = [-0.85, 0, 0.5];
    t.armR = [-0.85, 0, -0.5];
    t.foreL = t.foreR = [-1.55 + w * 0.22, 0, 0];
  } else if (part === 1) {
    t.armL = [0.15, 0, 0.75 + w * 0.42];
    t.armR = [0.15, 0, -0.75 - w * 0.42];
    t.foreL = t.foreR = [-2.35, 0, 0];
    t.head[0] = -0.1 + w * 0.14;
  } else if (part === 2) {
    const low = stance(0.5 + sin((n - 4) / 2 * PI) * 0.4, 0.2);
    Object.assign(t, { thighL: low.turn.thighL, thighR: low.turn.thighR, shinL: low.turn.shinL, shinR: low.turn.shinR });
    p.y = low.y;
    p.x = w * 0.07;
    t.hips[1] = w * 0.3;
    t.spine = [0.4, -w * 0.3, 0];
    t.armL = [0.5, 0, 0.45];
    t.armR = [0.5, 0, -0.45];
    t.foreL = t.foreR = [-0.6, 0, 0];
  } else {
    const k = hit(b * 2);
    t.armL = [-0.95, 0, 0.3 - k * 0.42];
    t.armR = [-0.95, 0, -0.3 + k * 0.42];
    t.foreL = [-1.05, 0, -0.35];
    t.foreR = [-1.05, 0, 0.35];
  }
  return p;
}

/** Down on the heels with the arms crossed, one leg out, then the other: what grandfather could still do in 1974. */
function odzemok(b: number): Pose {
  const n = b % 8;
  if (n > 6.5) {
    // Up and a leap with the arms flung out
    const k = sin(smooth((n - 6.5) / 1.5) * PI), p = stance(0.3 - k * 0.2, 0.12 + k * 0.5), t = p.turn;
    p.y += k * 0.34;
    t.armL = [-0.2, 0, 0.4 + k * 1.9];
    t.armR = [-0.2, 0, -0.4 - k * 1.9];
    t.foreL = t.foreR = [-0.4 + k * 0.3, 0, 0];
    return p;
  }
  const out = smooth(sin(((n % 1) - 0.1) * PI) * 1.4), p = stance(1.06 - out * 0.06, 0.1), t = p.turn;
  p.y += hit(n) * 0.06;
  t.thighR = [-1.45 * out - 1.06 * (1 - out), 0, -0.1];
  t.shinR = [2.12 * (1 - out) + 0.05, 0, 0];
  t.spine = [0.16, 0, 0];
  t.armL = [-0.95, 0, 0.15];
  t.armR = [-1.1, 0, -0.15];
  t.foreL = [-1.35, 0, -1.25];
  t.foreR = [-1.35, 0, 1.25];
  return floor(n) % 2 ? mirror(p) : p;
}

/** A wave goes in at one hand and out at the other. */
function wave(b: number): Pose {
  const at = (place: number) => sin((b / 2 - place) * PI * 2) * 0.42, p = stance(0.18 + hit(b) * 0.06, 0.18), t = p.turn;
  t.armR = [-0.1, 0, -1.5 - at(0.15)];
  t.foreR = [-0.1, 0, at(0) * 1.6 - at(0.15)];
  t.armL = [-0.1, 0, 1.5 + at(0.5)];
  t.foreL = [-0.1, 0, at(0.5) - at(0.65) * 1.6];
  t.spine = [0, 0, at(0.32) * 0.35];
  t.head = [0, cos(b * PI) * 0.5, -at(0.32) * 0.3];
  t.hips[2] = -at(0.4) * 0.15;
  return p;
}

/** Long hair or not: the solo of the evening on a guitar that is not there. */
function guitar(b: number): Pose {
  const k = hit(b), n = floor(b / 4) % 2, p = stance(0.42 + k * 0.12, 0.34), t = p.turn;
  t.spine = [n ? -0.3 : 0.24 + k * 0.2, 0.15, -0.1];
  t.head = [n ? -0.35 : 0.1 + k * 0.4, 0.1, 0];
  t.armL = [-0.75, 0, 0.75 + sin(b * PI / 2) * 0.12];
  t.foreL = [-1.35, 0, 0.2 + sin(b * PI * 3) * 0.1];
  t.armR = [-0.2, 0, -0.42];
  t.foreR = [-1.35 + sin(b * PI * 4) * 0.2, 0, 0.75];
  t.thighL[0] -= n ? 0.3 : 0;
  return p;
}

/** Both reins in front, galloping, and now and then the rope overhead. */
function mare(b: number): Pose {
  const hop = abs(sin(b * PI)), w = sway(b), p = stance(0.44 - hop * 0.2, 0.26), t = p.turn, rope = floor(b / 4) % 2 === 1;
  p.y += hop * 0.05;
  p.x = w * 0.04;
  t.thighL[0] -= max(0, w) * 0.4;
  t.shinL[0] += max(0, w) * 0.4;
  t.thighR[0] -= max(0, -w) * 0.4;
  t.shinR[0] += max(0, -w) * 0.4;
  t.spine = [0.1, 0, 0];
  t.armL = [-0.8 + hop * 0.15, 0, -0.05];
  t.foreL = [-0.85, 0, -0.35];
  t.armR = rope ? [-0.3, 0, -2.45 + sin(b * PI * 2) * 0.2] : [-0.8 + hop * 0.15, 0, 0.05];
  t.foreR = rope ? [-0.5 + cos(b * PI * 2) * 0.35, 0, 0] : [-0.85, 0, 0.35];
  return p;
}

/** For the short videos: point, point, roll the arms, a heart, and the hips. */
function clip(b: number): Pose {
  const n = b % 8, k = hit(b), w = sway(b), p = stance(0.18 + k * 0.1, 0.15, w * 0.14), t = p.turn;
  p.x = w * 0.05;
  t.hips[2] = w * 0.1;
  t.spine[2] = -w * 0.07;
  if (n < 2) {
    const left = n < 1;
    t[left ? 'armL' : 'armR'] = [-0.7, 0, (left ? 1 : -1) * 1.5];
    t[left ? 'foreL' : 'foreR'] = [-0.05, 0, 0];
    t.head[1] = left ? 0.45 : -0.45;
  } else if (n < 4) {
    const a = n * PI * 3;
    t.armL = [-0.75 + sin(a) * 0.16, 0, 0.12];
    t.armR = [-0.75 - sin(a) * 0.16, 0, -0.12];
    t.foreL = [-1.35 + cos(a) * 0.25, 0, -0.95];
    t.foreR = [-1.35 - cos(a) * 0.25, 0, 0.95];
  } else if (n < 6) {
    // Hands meet over the breast
    t.armL = [-0.85 - k * 0.12, 0, 0.42];
    t.armR = [-0.85 - k * 0.12, 0, -0.42];
    t.foreL = [-1.5, 0, -0.78];
    t.foreR = [-1.5, 0, 0.78];
    t.head = [0.02, 0, w * 0.2];
  } else {
    t.armL = [0.25, 0, 0.72];
    t.foreL = [-0.45, 0, -1.5];
    t.armR = [0.25, 0, -0.72];
    t.foreR = [-0.45, 0, 1.5];
    p.x = w * 0.1;
    t.hips[2] = w * 0.17;
  }
  return p;
}

/** Face into one elbow, the other arm away, held, and to the other side. */
function sneeze(b: number): Pose {
  const n = b % 4, k = smooth((n - 1) / 0.3) * (1 - smooth((n - 3.3) / 0.6)), p = stance(0.18 + hit(b) * 0.1 * (1 - k) + k * 0.12, 0.14 + k * 0.1), t = p.turn;
  t.armR = [-0.25 - k * 1.25, 0, -0.25 + k * 0.55];
  t.foreR = [-1.1 - k * 0.95, 0, k * 0.7];
  t.armL = [-0.25 + k * 0.05, 0, 0.25 + k * 1.85];
  t.foreL = [-1.1 + k * 1.05, 0, 0];
  t.head = [k * 0.45, -k * 0.5, 0];
  t.spine = [0.04 + k * 0.12, -k * 0.2, 0];
  return floor(b / 4) % 2 ? mirror(p) : p;
}

/** Name in the banner, and what the body does at the so-manieth beat. The place in the list goes over the wire: only add at the end. */
export const DANCES: readonly { sk: string; en: string; at: (beat: number) => Pose }[] = [
  { sk: 'Utieranie chrbta', en: 'Drying one\'s back', at: towel }, { sk: 'Kombajn', en: 'The combine harvester', at: combine }, { sk: 'Behom na autobus', en: 'Late for the bus', at: lateForBus },
  { sk: 'Zavlažovač', en: 'The sprinkler', at: sprinkler }, { sk: 'Kosačka', en: 'The lawnmower', at: mower }, { sk: 'Sliepka po polnoci', en: 'Hen after midnight', at: hen },
  { sk: 'Odzemok', en: 'Odzemok', at: odzemok }, { sk: 'Vlna z Moravy', en: 'Wave from the Morava', at: wave }, { sk: 'Vzduchová gitara', en: 'Air guitar', at: guitar },
  { sk: 'Na kobyle', en: 'On the mare', at: mare }, { sk: 'Do videa', en: 'For the video', at: clip }, { sk: 'Kýchnutie do lakťa', en: 'Sneeze into the elbow', at: sneeze },
  { sk: 'Ručičky', en: 'Hand jive', at: FIGURES.handJive }, { sk: 'Prstom do neba', en: 'Finger to the sky', at: FIGURES.skyward }, { sk: 'Twist', en: 'The twist', at: FIGURES.twist },
  { sk: 'Kopačky', en: 'Kicks', at: FIGURES.kicks }, { sk: 'Točka na podpätku', en: 'Turn on the heel', at: FIGURES.spin }, { sk: 'Lusky', en: 'Finger snaps', at: FIGURES.strut }, { sk: 'S hrebeňom', en: 'With a comb', at: FIGURES.comb },
];

/** Seconds one dance lasts if nobody walks off: four rounds of eight beats. */
export const DANCING = BEAT * PHRASE * 4;

/** The dancer after `time` seconds; stands up into it and out of it again. */
export function danceAt(n: number, time: number, left = Infinity): Pose {
  const pose = DANCES[n % DANCES.length].at(time / BEAT), k = smooth(Math.min(time, left) / 0.35);
  return k >= 1 ? pose : mix(stance(0.08), pose, k);
}

/** Any of them but the last one. */
export const nextDance = (last: number, random = Math.random()): number => {
  const n = Math.min(DANCES.length - 2, floor(random * (DANCES.length - 1)));
  return last < 0 ? n : n >= last ? n + 1 : n;
};
