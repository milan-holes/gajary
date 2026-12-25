import * as THREE from 'three';
import type { Humanoid } from '../../entities/Humanoid';
import type { PlayerAndPeds, Speech } from '../../entities/PlayerAndPeds';
import type { VehicleSystem } from '../../entities/VehicleSystem';
import type { ColliderBox } from '../../types';
import type { PanelState } from '../../ui/GamePanel';
import type { GajaryWorld } from '../../world/GajaryWorld';
import type { Feast } from '../Calendar';

/** What the feasts need from the game around them. */
export interface FeastHost {
  readonly world: GajaryWorld;
  readonly vehicles: VehicleSystem;
  readonly peds: PlayerAndPeds;
  readonly hour: number;
  setHour(hour: number): void;
  earn(euros: number): void;
  heal(hp: number): void;
  banner(title: string, text: string, ms: number): void;
  place(x: number, z: number, yaw?: number): void;
  sound(what: 'swish' | 'splash' | 'heave' | 'done' | 'chime' | 'horn' | 'drink'): void;
}

export type Act = 'stand' | 'chat' | 'clap' | 'dance' | 'cheer' | 'play' | 'bass' | 'lift' | 'swish' | 'weep' | 'sit' | 'walk';

/** Somebody taking part. Moves only as its scene says. */
export interface Actor {
  body: Humanoid;
  x: number;
  z: number;
  /** Floor under the feet. */
  y: number;
  yaw: number;
  act: Act;
  /** Walking speed for the picture. */
  pace: number;
  phase: number;
}

const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** One feast: things that are there all day, and people who are there while the player is near enough to see them. */
export abstract class Scene {
  public readonly group = new THREE.Group();
  protected readonly cast: Actor[] = [];
  protected readonly walls: ColliderBox[] = [];
  protected time = 0;
  private peopled = false;
  private line = 0;
  private said: { who: Actor; text: string; left: number } | null = null;

  /** `middle`: where it happens; people appear when the player comes within `reach` of it. */
  constructor(protected readonly host: FeastHost, public readonly feast: Feast, protected readonly middle: { x: number; z: number }, private readonly reach = 125) {}

  protected abstract people(): void;
  protected abstract step(dt: number, hour: number, me: { x: number; z: number }): void;
  public abstract prompt(x: number, z: number): string | null;
  /** True if there was something to do here. */
  public abstract use(x: number, z: number): boolean;
  /** What people there say, one after the other. */
  protected abstract lines(hour: number): { who: Actor; text: string }[];

  /** The player is held by it: pulls the lorry, sits in a car. */
  public get busy(): boolean {
    return false;
  }

  public panel(): PanelState | null {
    return null;
  }

  public leave(): void {}

  protected wall(...a: Parameters<GajaryWorld['addWall']>): void {
    this.walls.push(this.host.world.addWall(...a));
  }

  protected actor(body: Humanoid, x: number, z: number, yaw: number, act: Act = 'stand', y?: number): Actor {
    const a: Actor = { body, x, z, y: y ?? this.host.world.floorHeight(x, z), yaw, act, pace: 0, phase: this.cast.length * 1.37 };
    this.cast.push(a);
    this.group.add(body.root);
    return a;
  }

  private empty(): void {
    for (const a of this.cast) {
      this.group.remove(a.body.root);
      a.body.dispose();
    }
    this.cast.length = 0;
    this.said = null;
    this.peopled = false;
  }

  /** The day is over, or has not begun. */
  public close(): void {
    this.leave();
    this.empty();
    this.group.visible = false;
    for (const w of this.walls) w.off = true;
  }

  public update(dt: number, hour: number, me: { x: number; z: number }): void {
    this.time += dt;
    this.group.visible = true;
    for (const w of this.walls) w.off = false;
    const away = Math.hypot(this.middle.x - me.x, this.middle.z - me.z);
    if (!this.peopled && away < this.reach) {
      this.peopled = true;
      this.people();
    } else if (this.peopled && away > this.reach + 30) this.empty();
    this.step(dt, hour, me);
    if (this.peopled) this.animate(dt, me);
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    if (!this.said && this.peopled && away < 40) {
      const all = this.lines(hour);
      if (all.length) this.said = { ...all[this.line++ % all.length], left: 4.2 };
    }
  }

  protected say(who: Actor, text: string, left = 3.4): void {
    this.said = { who, text, left };
  }

  private animate(dt: number, me: { x: number; z: number }): void {
    for (const a of this.cast) {
      const { body } = a, d = Math.hypot(a.x - me.x, a.z - me.z), t = this.time + a.phase;
      body.setDetail(d < 14);
      if (a.act === 'walk') a.phase += dt * (4 + a.pace);
      if (a.act === 'sit') body.sit(t, 0.47, Math.max(0, Math.sin(t * 0.6)), Math.sin(t * 0.4) * 0.6);
      else body.walk(a.phase, a.act === 'walk' ? a.pace : 0, dt);
      if (a.act === 'chat') body.chat(t, Math.max(0, Math.sin(t * 0.7)));
      else if (a.act === 'clap') body.clap(t);
      else if (a.act === 'dance') body.dance(this.time);
      else if (a.act === 'cheer') body.dance(this.time, true);
      else if (a.act === 'play') body.play(t);
      else if (a.act === 'bass') body.play(t, true);
      else if (a.act === 'lift') body.lift(1, this.time);
      else if (a.act === 'swish') body.swish((this.time * 1.4 + a.phase * 0.3) % 1.6);
      else if (a.act === 'weep') body.weep(t);
      body.root.position.set(a.x, a.y, a.z);
      body.root.rotation.set(0, a.yaw, 0);
    }
  }

  /** Turn somebody towards a place, softly. */
  protected face(a: Actor, x: number, z: number, dt: number): void {
    a.yaw += near(Math.atan2(x - a.x, z - a.z) - a.yaw) * Math.min(1, dt * 5);
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    const s = this.said;
    if (!s || Math.hypot(s.who.x - me.x, s.who.z - me.z) > 26) return [];
    return [{ x: s.who.x, y: s.who.y + 2.15, z: s.who.z, text: s.text }];
  }
}
