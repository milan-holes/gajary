import * as THREE from 'three';
import type { Speech } from '../../entities/PlayerAndPeds';
import type { Hint } from '../../ui/Icons';
import type { PanelState } from '../../ui/GamePanel';
import { feastAt, type Feast, type FeastId } from '../Calendar';
import { Basa } from './Basa';
import { Easter } from './Easter';
import { Ficak } from './Ficak';
import { Halloween } from './Halloween';
import { Hody } from './Hody';
import { Maypole } from './Maypole';
import type { FeastHost, Scene } from './Scene';
import { Hasici } from './Hasici';
import { Silvester } from './Silvester';
import { Svadba } from './Svadba';
import { Zabijacka } from './Zabijacka';

const NONE: { x: number; y: number; z: number }[] = [];
const SCENES: Record<FeastId, new (host: FeastHost) => Scene> = { sibacka: Easter, maj: Maypole, hody: Hody, ficak: Ficak, halloween: Halloween, silvester: Silvester, basa: Basa, hasici: Hasici, svadba: Svadba, zabijacka: Zabijacka };

/** The traditions of the village: at most one is going on, the one the calendar gives for this day. Each is built the first time it is needed. */
export class Feasts {
  public readonly group = new THREE.Group();
  public now: Scene | null = null;
  private readonly made = new Map<FeastId, Scene>();
  /** The day the current one belongs to: a feast of the next round begins anew. */
  private day = -1;

  constructor(private readonly host: FeastHost) {}

  /** Returns the feast that has just begun. */
  public update(dt: number, day: number, hour: number, me: { x: number; z: number }): Feast | null {
    const at = this.host.world.town.home ? feastAt(day, hour) : null, due = at?.feast ?? null;
    if (at) ({ day, hour } = at);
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

  /** Where children carry lanterns, and the lamps over the podium. */
  public get lanterns(): { x: number; y: number; z: number }[] {
    return this.now instanceof Halloween ? this.now.lights : this.now?.podium?.playing ? this.now.podium.lights : NONE;
  }

  /** Light of fireworks, 0 … 1. */
  public get flash(): number {
    return this.now instanceof Silvester ? this.now.flash : 0;
  }

  public get busy(): boolean {
    return (this.now?.busy || this.now?.podium?.dancing) ?? false;
  }

  /** What there is to do here: the feast itself first, then the dance floor. */
  public prompt(x: number, z: number): Hint | null {
    return this.now?.prompt(x, z) ?? this.now?.podium?.prompt(x, z) ?? null;
  }

  public use(x: number, z: number): boolean {
    if (this.now?.podium?.dancing) return this.now.podium.use(x, z);
    return (this.now?.use(x, z) || this.now?.podium?.use(x, z)) ?? false;
  }

  public leave(): void {
    this.now?.podium?.leave();
    this.now?.leave();
  }

  /** Space or the jump button. */
  public heave(): void {
    if (this.now?.podium?.dancing) this.now.podium.heave();
    else this.now?.heave();
  }

  /** What that button does at the moment. */
  public get pressing(): Hint | null {
    return this.now?.podium?.pressing ?? this.now?.pressing ?? null;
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
