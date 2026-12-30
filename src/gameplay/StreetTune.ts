import { BEAT } from '../entities/Moves';
import { TRACKS } from './daily/Disko';
import { playStep, type Band } from './feasts/Podium';

/** Something to dance to in the street: the tunes of the disco, always at the speed of the steps. */
export class StreetTune {
  private track = 0;
  private note = 0;
  private wait = 0;

  constructor(private readonly play: (part: Parameters<Parameters<typeof playStep>[2]>[0], semitone: number) => void) {}

  public begin(dance: number): void {
    this.track = dance % TRACKS.length;
    this.note = this.wait = 0;
  }

  public update(dt: number, on: boolean): void {
    if (!on || (this.wait -= dt) > 0) return;
    // After a long pause no salvo of missed notes
    this.wait = Math.max(this.wait + BEAT / 2, 0.02);
    const band: Omit<Band, 'roles'> = TRACKS[this.track];
    playStep(band, this.note++, this.play);
  }
}
