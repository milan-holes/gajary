import * as THREE from 'three';
import type { Guest, Pedestrian, Speech } from '../../entities/PlayerAndPeds';
import type { PanelState } from '../../ui/GamePanel';
import { feastNow, type Feast, type FeastId } from '../Calendar';
import { Basa } from './Basa';
import { Easter } from './Easter';
import { Ficak } from './Ficak';
import { Hody } from './Hody';
import { Maypole } from './Maypole';
import type { FeastHost, Scene } from './Scene';

const SCENES: Record<FeastId, new (host: FeastHost) => Scene> = { sibacka: Easter, maj: Maypole, hody: Hody, ficak: Ficak, basa: Basa };

/** The traditions of the village: at most one is going on, the one the calendar gives for this day. Each is built the first time it is needed. */
export class Feasts {
  public readonly group = new THREE.Group();
  public now: Scene | null = null;
  private readonly made = new Map<FeastId, Scene>();
  /** The day the current one belongs to: a feast of the next round begins anew. */
  private day = -1;

  constructor(private readonly host: FeastHost) {
    host.peds.guests = () => this.now?.guests() ?? [];
    host.peds.onStir = (who: Guest): Pedestrian => this.now!.stir(who);
  }

  /** Returns the feast that has just begun. */
  public update(dt: number, day: number, hour: number, me: { x: number; z: number }): Feast | null {
    const due = feastNow(day, hour);
    let begun: Feast | null = null;
    if (this.now && (this.now.feast !== due || this.day !== day)) {
      this.now.close();
      this.now = null;
    }
    if (due && !this.now) {
      let s = this.made.get(due.id);
      if (!s) {
        this.made.set(due.id, (s = new SCENES[due.id](this.host)));
        this.group.add(s.group);
      }
      this.now = s;
      this.day = day;
      begun = due;
    }
    this.now?.update(dt, hour, me);
    return begun;
  }

  public get busy(): boolean {
    return this.now?.busy ?? false;
  }

  /** Space or the jump button. */
  public heave(): void {
    if (this.now instanceof Ficak) this.now.heave();
  }

  /** The player pulls the lorry. */
  public get pulling(): boolean {
    return this.now instanceof Ficak && this.now.pulling;
  }

  /** The cars of the parade are on the streets, and traffic is not. */
  public get driving(): boolean {
    return this.now instanceof Ficak && this.now.driving;
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return this.now?.speeches(me) ?? [];
  }

  public panel(): PanelState | null {
    return this.now?.panel() ?? null;
  }
}
