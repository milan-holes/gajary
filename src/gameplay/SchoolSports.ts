import { tr } from '../i18n';
import { settings, setSettings } from '../settings';
import type { PanelState } from '../ui/GamePanel';
import type { Hint } from '../ui/Icons';
import { JUMP, LAP_LENGTH, lapAt, onTrack } from '../world/SchoolGrounds';

export interface SportsHost {
  banner(title: string, text: string, ms: number): void;
  sound(what: 'beep' | 'go' | 'done'): void;
  track(event: string, data?: Record<string, string | number>): void;
}

/** Seconds off the lanes before the run is over, and how far beside the middle lane still counts as on them. */
const PATIENCE = 1.2, WIDE = 2;
const secs = (t: number): string => t.toFixed(1).replace('.', tr(',', '.'));

/** Track by the school: one lap against the clock, and the long jump, which is measured whenever somebody lands in the sand. */
export class SchoolSports {
  /** Metres of the lap done, null when nobody runs. */
  private done: number | null = null;
  private count = 0;
  private last = 0;
  private time = 0;
  private astray = 0;
  /** Where the last jump left the ground, in metres before the board; negative is over it. */
  private leap: number | null = null;
  private up = false;

  constructor(private readonly host: SportsHost) {}

  public get running(): boolean {
    return this.done !== null;
  }

  private atStart(x: number, z: number): boolean {
    const { s, off } = lapAt(x, z);
    return Math.abs(off) < WIDE && (s < 1.6 || s > LAP_LENGTH - 2.5);
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.atStart(x, z)) return null;
    const best = settings.bestLap ? ` (${tr('rekord', 'best')} ${secs(settings.bestLap)} s)` : '';
    return { use: 'flag', text: `${tr('Kolo na školskom ovále, 120 m', 'One lap of the school track, 120 m')}${best}` };
  }

  public use(x: number, z: number): boolean {
    if (this.running || !this.atStart(x, z)) return false;
    Object.assign(this, { done: 0, count: 3, time: 0, astray: 0, last: lapAt(x, z).s });
    this.host.sound('beep');
    this.host.banner(tr('PRIPRAVIŤ SA…', 'ON YOUR MARKS…'), tr('Beží sa okolo ihriska, neskracuj si to', 'Run round the pitch and do not cut corners'), 1600);
    return true;
  }

  public stop(): void {
    this.done = null;
  }

  /** `y` is the height of the feet above the ground, `free` that the player moves on their own feet. */
  public update(dt: number, me: { x: number; z: number }, y: number, free: boolean): void {
    this.jump(me, y, free);
    if (this.done === null) return;
    if (!free) return this.stop();
    const { s, off } = lapAt(me.x, me.z);
    if (this.count > 0) {
      const before = Math.ceil(this.count);
      this.count -= dt * 1.4;
      // Off before the signal
      if (s > 2.2 && s < LAP_LENGTH / 2) {
        this.stop();
        return this.host.banner(tr('PREDČASNÝ ŠTART', 'FALSE START'), tr('Počkaj na pípnutie', 'Wait for the signal'), 1800);
      }
      this.last = s;
      if (Math.ceil(this.count) < before) this.host.sound(this.count > 0 ? 'beep' : 'go');
      if (this.count <= 0) this.done = s > LAP_LENGTH / 2 ? s - LAP_LENGTH : s;
      return;
    }
    this.time += dt;
    let step = s - this.last;
    if (step > LAP_LENGTH / 2) step -= LAP_LENGTH;
    else if (step < -LAP_LENGTH / 2) step += LAP_LENGTH;
    this.last = s;
    this.done += step;
    this.astray = Math.abs(off) > WIDE ? this.astray + dt : 0;
    // Nobody runs thirty metres in one frame: carried away, or across the middle
    if (this.astray > PATIENCE || Math.abs(step) > 8 || this.done < -8) {
      this.stop();
      return this.host.banner(tr('MIMO DRÁHY', 'OFF THE TRACK'), tr('Kolo sa neráta', 'The lap does not count'), 1900);
    }
    if (this.done < LAP_LENGTH) return;
    const t = Math.round(this.time * 10) / 10, record = !settings.bestLap || t < settings.bestLap;
    this.stop();
    if (record) setSettings({ bestLap: t });
    this.host.sound('done');
    this.host.track('school_lap', { seconds: t });
    this.host.banner(`${secs(t)} s`, record ? tr('Nový osobný rekord na školskom ovále!', 'A new personal best on the school track!') : `${tr('Rekord', 'Best')} ${secs(settings.bestLap)} s`, 3200);
  }

  private jump(me: { x: number; z: number }, y: number, free: boolean): void {
    const { u, v } = onTrack(me.x, me.z), lane = Math.abs(u - JUMP.x) < JUMP.half;
    const air = y > 0.12;
    if (air && !this.up) this.leap = free && lane && v < JUMP.from && v > JUMP.z1 ? v - JUMP.board : null;
    if (!air && this.up && this.leap !== null) {
      const from = this.leap;
      this.leap = null;
      if (free && lane && v <= JUMP.z1 && v >= JUMP.z0 - 0.3) {
        if (from < -0.1) this.host.banner(tr('PREŠĽAP', 'FOUL'), tr('Odraz musí byť pred doskou', 'Take off before the board'), 1900);
        else {
          const far = Math.round((JUMP.board - v) * 100) / 100, record = far > settings.bestJump;
          if (record) setSettings({ bestJump: far });
          this.host.sound(record ? 'done' : 'beep');
          this.host.track('long_jump', { metres: far });
          const m = (n: number) => n.toFixed(2).replace('.', tr(',', '.'));
          this.host.banner(`${tr('SKOK', 'JUMP')} ${m(far)} m`, record ? tr('Nový osobný rekord!', 'A new personal best!') : `${tr('Rekord', 'Best')} ${m(settings.bestJump)} m`, 2600);
        }
      }
    }
    this.up = air;
  }

  public panel(): PanelState | null {
    if (this.done === null) return null;
    return {
      title: tr('ŠKOLSKÝ OVÁL', 'SCHOOL TRACK'),
      line: this.count > 0 ? String(Math.ceil(this.count)) : `${secs(this.time)} s`,
      note: `${Math.max(0, Math.min(120, Math.round((this.done / LAP_LENGTH) * 120)))} / 120 m${settings.bestLap ? ` • ${tr('rekord', 'best')} ${secs(settings.bestLap)} s` : ''}`,
    };
  }
}
