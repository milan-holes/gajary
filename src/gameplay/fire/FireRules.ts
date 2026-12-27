import { Swing } from '../Knacks';

/** The fire attack, shortened: couple the hoses, run to the line, knock both targets down. Lengths and times are invented; the real one is run by seven on some 90 metres. */
export const ATTACK = { couplings: 3, line: 36, targets: [2.1, -2.1], reach: 0.62, soak: 1.7, slip: 1.1 };

/** Teams of the village contest, with the seconds they need. Invented, all of them. */
export const TEAMS: readonly { sk: string; en: string; time: number }[] = [
  { sk: 'Dorast', en: 'The youth team', time: 17.5 }, { sk: 'Susedia odvedľa', en: 'The neighbours', time: 22 }, { sk: 'Veteráni (spolu 412 rokov)', en: 'The veterans (412 years together)', time: 30 },
];
/** Place among them, 1 is the cup. */
export const placeOf = (time: number): number => 1 + TEAMS.filter((t) => t.time < time).length;
export const PRIZES = [0, 100, 50, 25, 0];

export type Phase = 'couple' | 'run' | 'aim' | 'done';

/** One run, from the signal to the second target. */
export class Attack {
  public phase: Phase = 'couple';
  public time = 0;
  public coupled = 0;
  public readonly swing = new Swing(3.4, 0.3);
  /** Seconds the hands are stuck after a coupling that did not catch. */
  public stuck = 0;
  /** Metres to the left the jet is aimed at, and how fast that changes. */
  public aim = 0;
  private drift = 0;
  /** How far each target has been filled, 0 … 1. */
  public readonly hits = ATTACK.targets.map(() => 0);
  public water = false;

  public press(): 'on' | 'slip' | null {
    if (this.phase !== 'couple' || this.stuck > 0) return null;
    if (this.swing.press() < 0) {
      this.stuck = ATTACK.slip;
      return 'slip';
    }
    if (++this.coupled === ATTACK.couplings) this.phase = 'run';
    return 'on';
  }

  /** `along`: metres run from the pump. Returns the target that has just gone down. */
  public update(dt: number, along: number, steer: number, water: boolean): number | null {
    if (this.phase === 'done') return null;
    this.time += dt;
    this.stuck = Math.max(0, this.stuck - dt);
    if (this.phase === 'couple' && this.stuck <= 0) this.swing.update(dt);
    if (this.phase === 'run' && along >= ATTACK.line) this.phase = 'aim';
    if (this.phase !== 'aim') return null;
    this.water = water;
    // The jet pushes back, and nobody holds it quite still
    this.drift += dt * (steer * 9 + (water ? Math.sin(this.time * 2.3) * 3.4 : 0));
    this.drift *= Math.exp(-dt * 2.6);
    this.aim = Math.max(-4, Math.min(4, this.aim + this.drift * dt));
    if (!water) return null;
    const i = ATTACK.targets.findIndex((t, k) => this.hits[k] < 1 && Math.abs(t - this.aim) < ATTACK.reach);
    if (i < 0) return null;
    this.hits[i] = Math.min(1, this.hits[i] + dt / ATTACK.soak);
    if (this.hits[i] < 1) return null;
    if (this.hits.every((h) => h >= 1)) this.phase = 'done';
    return i;
  }

  /** Which target comes next. */
  public get next(): number {
    return this.hits.findIndex((h) => h < 1);
  }
}

/** Results of a run among friends, the fastest first; whoever gave up comes last. */
export const ranking = (runs: { name: string; time: number | null }[]) => [...runs].sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
