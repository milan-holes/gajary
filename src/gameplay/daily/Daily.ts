import * as THREE from 'three';
import type { Guest, Pedestrian, Speech } from '../../entities/PlayerAndPeds';
import type { Hint } from '../../ui/Icons';
import { RINKS } from '../../world/Ice';
import type { Feast } from '../Calendar';
import { Anglers } from './Anglers';
import { Barber } from './Barber';
import { Canteen } from './Canteen';
import { Challengers } from './Challengers';
import { Confession } from './Confession';
import type { DailyHost, DailyScene } from './DailyScene';
import { Disko } from './Disko';
import { Kindergarten } from './Kindergarten';
import { Mass } from './Mass';
import { HAUNTS, NightOwls } from './NightOwls';
import { CLASSROOMS, Lesson } from './Lessons';
import { PlaceScene } from './PlaceScene';
import { SchoolKids } from './SchoolKids';
import { Supporters } from './Supporters';
import { Zabava } from './Zabava';
import { FireTrack } from '../fire/FireTrack';
import type { Dating } from '../dating/Dating';
import type { TableWindow } from '../../ui/TableWindow';
import type { Friends } from '../../friends/Friends';
import type { PanelState } from '../../ui/GamePanel';

/** Within this distance nobody appears or vanishes in front of the player. */
const SEEN = 60;

/** The everyday life of the village: children at school, anglers at the ponds, and at night people with a bottle. */
export class Daily {
  public readonly group = new THREE.Group();
  public readonly scenes: DailyScene[];
  public readonly supporters: Supporters;
  public readonly track: FireTrack;
  private readonly open = new Set<DailyScene>();
  private hour = -1;

  constructor(host: DailyHost, dating: Dating, tables: TableWindow, friends: Friends) {
    const ponds = host.world.lakes.waters.filter((w) => (w.name === 'Habán' && w.cx > -1000) || w.name === 'Špek');
    this.supporters = new Supporters(host);
    this.track = new FireTrack(host, tables, friends);
    this.scenes = !host.world.town.home ? host.world.venues.map((v) => new PlaceScene(host, v)) : [
      new SchoolKids(host),
      new Kindergarten(host),
      ...CLASSROOMS.map((r, i) => new Lesson(host, r, i)),
      ...[Canteen.of(host)].flatMap((c) => (c ? [c] : [])),
      ...[Mass.of(host)].flatMap((m) => (m ? [m] : [])),
      ...[Confession.of(host)].flatMap((c) => (c ? [c] : [])),
      ...(host.world.barber ? [new Barber(host, host.world.barber, tables)] : []),
      new Challengers(host),
      this.supporters,
      this.track,
      new Disko(host),
      new Zabava(host, dating),
      ...ponds.flatMap((w) => [false, true].map((ice) => new Anglers(host, w, ice, RINKS))),
      ...HAUNTS.map((h) => new NightOwls(host, h)),
    ];
    for (const s of this.scenes) {
      s.close();
      this.group.add(s.group);
    }
  }

  public update(dt: number, hour: number, me: { x: number; z: number }, feast: Feast | null): void {
    // Somebody has slept or turned the clock: then everything may be different at once
    const jump = this.hour < 0 || Math.abs(hour - this.hour) > 0.3;
    this.hour = hour;
    for (const s of this.scenes) {
      const due = s.due(hour, feast), on = this.open.has(s);
      if (due !== on && !s.busy && (jump || s.sudden || s.away(me) > SEEN)) {
        if (due) this.open.add(s);
        else {
          this.open.delete(s);
          s.close();
        }
      }
      if (this.open.has(s)) s.update(dt, hour, me);
    }
  }

  private find<T>(what: (s: DailyScene) => T | null): T | null {
    for (const s of this.open) {
      const r = what(s);
      if (r) return r;
    }
    return null;
  }

  public *guests(): Iterable<Guest> {
    for (const s of this.open) yield* s.guests();
  }

  /** The player strikes one of them; `null` if they belong to something else. */
  public stir(who: Guest): Pedestrian | null {
    return this.find((s) => ([...s.guests()].includes(who) ? s.stir(who) : null));
  }

  /** Lamps of those who sit outside at night. */
  public get lamps(): { x: number; y: number; z: number }[] {
    return [...this.open].flatMap((s) => (s instanceof NightOwls ? [s.lamp] : []));
  }

  public prompt(x: number, z: number): Hint | null {
    return this.find((s) => s.prompt(x, z));
  }

  public use(x: number, z: number): boolean {
    return this.find((s) => s.use(x, z) || null) ?? false;
  }

  /** The one that keeps the player busy: a dance, the fire attack. */
  private get holding(): DailyScene | null {
    return this.find((s) => (s.busy ? s : null));
  }

  public get busy(): boolean {
    return this.holding !== null;
  }

  /** Nobody is led away from the confessional. */
  public get sanctuary(): boolean {
    return this.holding?.sanctuary ?? false;
  }

  public leave(): void {
    this.holding?.leave();
  }

  public heave(): void {
    this.holding?.heave();
  }

  public get pressing(): Hint | null {
    return this.holding?.pressing ?? null;
  }

  public panel(): PanelState | null {
    return this.holding?.panel() ?? null;
  }

  public get goal(): { x: number; z: number } | null {
    return this.holding?.goal ?? null;
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return [...this.open].flatMap((s) => s.speeches(me));
  }
}
