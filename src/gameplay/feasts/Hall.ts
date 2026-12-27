import type { Humanoid } from '../../entities/Humanoid';
import { accordion, bass, inKroj } from '../../entities/Kroj';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { ENTERABLE } from '../../world/Interiors';
import { BANDS, playStep, type BandId } from './Podium';
import type { Act, Actor, FeastHost } from './Scene';

/** The hall of the community house, from its north-west corner: metres along it towards the stage, and across it. `yaw` looks at the stage. Free floor: 11 to 26 by 6 to 14. */
export function hallOf(world: GajaryWorld): { at: (along: number, across: number) => { x: number; z: number }; yaw: number } {
  const [, NE, NW] = world.mapData.buildings.find((b) => b.id === ENTERABLE.hall)!.pts;
  const l = Math.hypot(NE[0] - NW[0], NE[1] - NW[1]), ux = (NE[0] - NW[0]) / l, uz = (NE[1] - NW[1]) / l;
  return { at: (x, z) => ({ x: NW[0] + ux * x - uz * z, z: NW[1] + uz * x + ux * z }), yaw: Math.atan2(ux, uz) };
}

type Put = (body: Humanoid, x: number, z: number, yaw: number, act: Act, y?: number) => Actor;

/** Village band on the stage of the hall. Tunes are those of the podium. */
export class HallBand {
  public players: Actor[] = [];
  private step = 0;
  private due = 0;

  constructor(private readonly host: FeastHost, private readonly put: Put, private readonly beside: (a: Actor, thing: ReturnType<typeof bass>) => void) {}

  public gather(): void {
    const { at, yaw } = hallOf(this.host.world), body = [0, 1, 2, 3].map((i) => inKroj(150 + i, i === 3));
    body[0].attach('spine', accordion());
    this.players = body.map((b, i) => {
      const p = at(29.2, 7 + i * 2);
      return this.put(b, p.x, p.z, yaw + Math.PI, (['play', 'bass', 'play', 'sing'] as const)[i], 1.07);
    });
    body[2].attach('spine', accordion());
    this.beside(this.players[1], bass());
  }

  public update(dt: number, away: number, tune: BandId): void {
    if (this.players.some((a) => a.away) || !this.players.length) return;
    this.due -= dt;
    if (this.due > 0) return;
    this.due = Math.max(this.due + 30 / BANDS[tune].bpm, 0);
    if (away < 60) playStep(BANDS[tune], this.step, (part, semitone) => this.host.music(part, semitone, away));
    this.step++;
  }
}
