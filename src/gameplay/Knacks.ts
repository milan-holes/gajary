import type { PanelState } from '../ui/GamePanel';

/**
 * The small tests of skill the feasts share. Each is a rule without a picture: the scene feeds it time and the button, and shows its `gauge`.
 */
type Gauge = NonNullable<PanelState['gauge']>;

/** A hand swings to and fro; press while it is in the green. `speed`: radians a second. */
export class Swing {
  public mark = -1;
  private phase = -Math.PI / 2;

  constructor(public speed: number, public zone: number) {}

  public update(dt: number): void {
    this.phase += dt * this.speed;
    this.mark = Math.sin(this.phase);
  }

  /** 1 in the very middle, 0 at the edge of the green, -1 beside it. */
  public press(): number {
    const off = Math.abs(this.mark);
    return off <= this.zone ? 1 - off / this.zone : -1;
  }

  public get gauge(): Gauge {
    return { mark: this.mark, zone: this.zone, ready: true };
  }
}

/** Hold to fill, let go at the right moment: too early is thin, too late bursts. */
export class Fill {
  /** 0 empty, 1 exactly right. */
  public level = 0;
  private filling = false;

  constructor(private readonly pace: number, private readonly zone: number) {}

  public update(dt: number, held: boolean): 'thin' | 'good' | 'burst' | null {
    if (held) {
      this.filling = true;
      this.level += dt * this.pace;
      return this.level > 1 + this.zone ? this.done('burst') : null;
    }
    if (!this.filling) return null;
    return this.done(this.level >= 1 - this.zone ? 'good' : 'thin');
  }

  private done<T>(how: T): T {
    this.level = 0;
    this.filling = false;
    return how;
  }

  public get gauge(): Gauge {
    return { mark: Math.max(-1, Math.min(1, this.level - 1)), zone: this.zone, ready: true };
  }
}

/** Something that falls over by itself: push against it. `push` and the mark share their sign. */
export class Steady {
  public mark = 0;
  private v = 0;
  private time = 0;

  constructor(private readonly wild: number, private readonly random: () => number = Math.random) {}

  /** `false` once it has fallen. */
  public update(dt: number, push: number): boolean {
    this.time += dt;
    // Falls faster the further it leans, and every now and then something knocks against it
    this.v += dt * (this.mark * 1.6 + Math.sin(this.time * 1.7) * this.wild + push * 3.2) + (this.random() < dt * 0.6 ? (this.random() - 0.5) * this.wild : 0);
    this.v *= Math.exp(-dt * 0.9);
    this.mark += this.v * dt;
    return Math.abs(this.mark) < 1;
  }

  public get gauge(): Gauge {
    return { mark: Math.max(-1, Math.min(1, this.mark)), zone: 0.45, ready: true };
  }
}

/** A dance: the hand goes over the middle once a beat, and each beat wants one press in the green. */
export class Dance {
  public readonly swing: Swing;
  public beat = 0;
  public hits = 0;
  private side = -1;
  private pressed = false;

  constructor(speed: number, zone: number, public readonly beats: number) {
    this.swing = new Swing(speed, zone);
  }

  /** True once the music stops. */
  public update(dt: number): boolean {
    this.swing.update(dt);
    // A beat is over once the hand has turned round
    const { mark } = this.swing;
    if (Math.sign(mark) !== this.side && Math.abs(mark) > this.swing.zone) {
      this.side = Math.sign(mark);
      this.beat++;
      this.pressed = false;
    }
    return this.beat >= this.beats;
  }

  /** `null` if this beat has had its press. */
  public press(): boolean | null {
    if (this.pressed) return null;
    this.pressed = true;
    const good = this.swing.press() >= 0;
    if (good) this.hits++;
    return good;
  }

  /** 0 … 1. */
  public get grace(): number {
    return this.hits / this.beats;
  }
}
