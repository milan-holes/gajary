import * as THREE from 'three';

/**
 * The roller coaster on Templ: a small travelling one, as fairs of this size bring. Its shape is invented; how the train runs is not: nothing but the
 * chain pulls it up and nothing but its own weight takes it round. Coordinates are metres in the frame of the ride: [along, height, across].
 */
const POINTS: [number, number, number][] = [
  [3, 1, 4.6], [7.4, 1.1, 3.5], [9.4, 1.3, 0], [7.4, 1.6, -3.6], [4, 2.5, -4.6], [0, 4.2, -4.6], [-4, 5.9, -4.6],
  [-7.6, 6.3, -3.9], [-9.4, 6.15, -1.2], [-6.6, 5.6, 1.7], [-3.4, 3.9, 2.2], [-0.8, 2.4, 2.2], [1.6, 2.3, 2.2],
  [4.4, 3.8, 2.1], [6.6, 4.8, 1.2], [6.6, 4.8, -1.2], [4.4, 4, -2.1], [1.6, 2.6, -2.2], [-0.8, 2, -2.2], [-3.6, 2.1, -2.1],
  [-7.6, 1.9, -1], [-9.6, 1.4, 1.7], [-8, 1.1, 4.1], [-4.6, 1, 4.6], [-1, 1, 4.6],
];
/** Cars of the train, metres from one to the next, and laps for one ticket. */
export const TRAIN = { cars: 5, gap: 1.56, laps: 3 };
const G = 9.81, N = 480;
/** The chain takes the train from the platform to the top; from there it rolls until the brakes before the platform. */
const CHAIN = 2.5, BRAKE = 14, CRAWL = 5;

export interface Rail { x: number; y: number; z: number; /** Along the track. */ ahead: THREE.Vector3; /** Away from the sleepers, leaning into the bends. */ up: THREE.Vector3 }

const curve = new THREE.CatmullRomCurve3(POINTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal');
curve.arcLengthDivisions = 1500;
/** Length of one lap in metres. */
export const LAP = curve.getLength();
const spots = Array.from({ length: N }, (_, i) => curve.getPointAt(i / N));
const heads = Array.from({ length: N }, (_, i) => curve.getTangentAt(i / N));
/** Where the chain lets go: a little past the highest point. */
const crest = spots.reduce((best, p, i) => (p.y > spots[best].y ? i : best), 0);
export const TOP = (crest / N) * LAP;
/** Half of the train is over the top by then. */
const RELEASE = TOP + 3;

const wrap = (s: number): number => ((s % LAP) + LAP) % LAP;
const heightAt = (s: number): number => {
  const t = (wrap(s) / LAP) * N, i = Math.floor(t) % N;
  return THREE.MathUtils.lerp(spots[i].y, spots[(i + 1) % N].y, t - Math.floor(t));
};

/** The train of the coaster. `s` is where its first car is, 0 at the platform. */
export class Train {
  public s = 0;
  public v = 0;
  public lap = 0;
  public home = true;

  public reset(): void {
    Object.assign(this, { s: 0, v: 0, lap: 0, home: true });
  }

  /** On the chain, being pulled up. */
  public get climbing(): boolean {
    return !this.home && this.s < RELEASE;
  }

  /** `true` in the moment the train is back at the platform for good. */
  public update(dt: number, go: boolean): boolean {
    if (this.home) {
      if (!go) return false;
      Object.assign(this, { home: false, lap: 1 });
    }
    // The weight of all cars together, each on its own piece of the slope
    let slope = 0;
    for (let i = 0; i < TRAIN.cars; i++) {
      const at = this.s - i * TRAIN.gap;
      slope += (heightAt(at + 0.4) - heightAt(at - 0.4)) / 0.8 / TRAIN.cars;
    }
    const left = LAP - this.s, last = this.lap >= TRAIN.laps;
    if (this.s < RELEASE) this.v += (CHAIN - this.v) * Math.min(1, dt * 1.6);
    else if (left > BRAKE) this.v = Math.max(1.4, this.v - (G * slope + 0.03 * G + 0.006 * this.v ** 2) * dt);
    else if (left > CRAWL || !last) this.v = Math.max(2, this.v - 5 * dt);
    else this.v = Math.max(0.25, Math.min(this.v, Math.sqrt(2 * 0.42 * left)));
    this.s += this.v * dt;
    if (this.s < LAP - (last ? 0.03 : 0)) return false;
    if (last) {
      this.reset();
      return true;
    }
    this.s -= LAP;
    this.lap++;
    return false;
  }
}

/** Speed at every point once round, to lean the track as far as the train needs. */
const speeds = ((): number[] => {
  const t = new Train(), out = new Array<number>(N).fill(CHAIN);
  while (!t.update(1 / 120, true)) out[Math.min(N - 1, Math.floor((t.s / LAP) * N))] = t.v;
  return out;
})();

const ups = ((): THREE.Vector3[] => {
  const lean = heads.map((h, i) => {
    const q = heads[(i + 1) % N], turn = Math.atan2(h.z * q.x - h.x * q.z, h.x * q.x + h.z * q.z);
    return THREE.MathUtils.clamp(Math.atan(((turn / (LAP / N)) * speeds[i] ** 2) / G), -0.95, 0.95);
  });
  return heads.map((h, i) => {
    // Rails do not twist at once: the mean of a metre and a half each way. At the platform the train stands upright
    let sum = 0;
    for (let k = -8; k <= 8; k++) sum += lean[(i + k + N) % N] / 17;
    const right = new THREE.Vector3(-h.z, 0, h.x).normalize(), up = new THREE.Vector3().crossVectors(right, h);
    return up.applyAxisAngle(h, -sum).normalize();
  });
})();

/** The track at `s` metres from the platform. */
export function rail(s: number, out: Rail = { x: 0, y: 0, z: 0, ahead: new THREE.Vector3(), up: new THREE.Vector3() }): Rail {
  const t = (wrap(s) / LAP) * N, i = Math.floor(t) % N, j = (i + 1) % N, f = t - Math.floor(t);
  out.x = THREE.MathUtils.lerp(spots[i].x, spots[j].x, f);
  out.y = THREE.MathUtils.lerp(spots[i].y, spots[j].y, f);
  out.z = THREE.MathUtils.lerp(spots[i].z, spots[j].z, f);
  out.ahead.lerpVectors(heads[i], heads[j], f).normalize();
  out.up.lerpVectors(ups[i], ups[j], f).normalize();
  return out;
}

/** Posts that carry the track: only where nothing of the track is in their way below. */
export function posts(every = 2.7): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = [], n = Math.round(LAP / every);
  for (let i = 0; i < n; i++) {
    for (const shift of [0, 0.7, -0.7, 1.3]) {
      const { x, y, z } = rail((i / n) * LAP + shift);
      if (spots.some((p) => p.y < y - 0.9 && Math.hypot(p.x - x, p.z - z) < 1.05)) continue;
      out.push({ x, y, z });
      break;
    }
  }
  return out;
}
