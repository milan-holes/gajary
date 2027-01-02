import * as THREE from 'three';
import type { Humanoid } from '../../entities/Humanoid';
import type { Guest, Pedestrian, PlayerAndPeds, Speech } from '../../entities/PlayerAndPeds';
import type { VehicleKind, VehicleSystem } from '../../entities/VehicleSystem';
import type { ColliderBox } from '../../types';
import type { Hint } from '../../ui/Icons';
import type { PanelState } from '../../ui/GamePanel';
import type { GajaryWorld } from '../../world/GajaryWorld';
import type { Feast } from '../Calendar';
import type { Foe } from '../duel/DuelScene';
import { deed, type Deed } from '../Standing';
import { Podium, type Part } from './Podium';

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
  sound(what: 'scream' | 'swish' | 'lash' | 'squeal' | 'splash' | 'heave' | 'done' | 'chime' | 'horn' | 'drink' | 'doorbell' | 'beep' | 'bells' | 'clink' | 'lost' | 'thud' | 'whistle' | 'kiss'): void;
  /** What the player steers with at the moment: `x` counts to the left, `space` while it is held. */
  readonly keys: { x: number; z: number; space: boolean };
  /** One against one with somebody of the feast. */
  duel(foe: Foe, ended: (won: boolean) => void): void;
  /** The player drives off in this vehicle, which belongs to somebody of the feast; `owner` climbs out and runs after it. */
  steal(kind: VehicleKind, colour: number, x: number, z: number, yaw: number, owner: Humanoid | null): void;
  /** A mouthful this strong. */
  drink(strong: number): void;
  /** A rocket goes up or bursts there. */
  bang(what: 'whizz' | 'bang', x: number, z: number, size: number): void;
  /** One note of a band, `semitone` above C (C3 for bass and chords, C4 for the tune). */
  music(part: Part, semitone: number, away: number): void;
}

export type Act = 'sip' | 'relax' | 'rod' | 'seesaw' | 'stand' | 'chat' | 'clap' | 'dance' | 'groove' | 'cheer' | 'play' | 'bass' | 'lift' | 'swish' | 'weep' | 'sit' | 'walk' | 'sing' | 'strum' | 'keys' | 'drum' | 'dig' | 'steer' | 'up' | 'groan';

/** Metres around a blow within which people run or step in, and how many of them step in. */
const PANIC = 16, HELPERS = 2;
/** Seconds of peace after which they come back, and after which they are simply there again. */
const PEACE = 9, PATIENCE = 45;

/** Somebody taking part. Moves only as its scene says, until a fight breaks out. `y` is the floor under the feet. */
export interface Actor extends Guest {
  act: Act;
  /** Instrument that stands beside them; it stays behind when they run. */
  thing: THREE.Object3D | null;
  /** Fighting, running or on the way back: the scene goes on moving their place, but not them. */
  away: Pedestrian | null;
  /** Seconds of peace since. */
  calm: number;
  /** Walking speed for the picture. */
  pace: number;
  phase: number;
  /** Last word on how they hold themselves, after `act`. */
  pose?: (body: Humanoid, time: number) => unknown;
  /** How far they lean to their right, radians. */
  lean?: number;
}

/** Where the bass stands, seen from its player. */
const BESIDE = new THREE.Vector3(-0.42, 0, 0.28);

const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** One feast, or something that goes on every day (gameplay/daily): things that are there all day, and people who are there while the player is near enough to see them. */
export abstract class Scene<F extends Feast | null = Feast> {
  public readonly group = new THREE.Group();
  protected readonly cast: Actor[] = [];
  protected readonly walls: ColliderBox[] = [];
  protected time = 0;
  private peopled = false;
  private line = 0;
  private said: { who: Actor; text: string; left: number } | null = null;

  /** `middle`: where it happens; people appear when the player comes within `reach` of it. */
  constructor(protected readonly host: FeastHost, public readonly feast: F, protected readonly middle: { x: number; z: number }, private readonly reach = 125) {}

  /** Stage by the community hall, at the feasts that are held there. */
  public podium: Podium | null = null;

  protected raisePodium(this: Scene): void {
    this.podium = new Podium(this.host, this.feast.id, {
      actor: (...a) => this.actor(...a), dismiss: (a) => this.dismiss(a), wall: (...a) => this.wall(...a),
    });
    this.group.add(this.podium.group);
  }

  protected abstract people(): void;
  protected abstract step(dt: number, hour: number, me: { x: number; z: number }): void;
  public abstract prompt(x: number, z: number): Hint | null;
  /** True if there was something to do here. */
  public abstract use(x: number, z: number): boolean;
  /** What the button for blows does here instead of a blow: look first, then do it. */
  public swinging(_x: number, _z: number, _yaw: number): Hint | null {
    return null;
  }

  /** True if the blow was something else here. */
  public swing(_x: number, _z: number, _yaw: number): boolean {
    return false;
  }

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

  /** Space or the jump button, once a press; and what it does here, for the button. */
  public heave(): void {}

  public get pressing(): Hint | null {
    return null;
  }

  /** Where to go next, for the radar. */
  public get goal(): { x: number; z: number } | null {
    return null;
  }

  protected readonly spot = new THREE.Object3D();

  /** The player stays here and does something, until `free`. */
  protected hold(x: number, z: number, yaw: number, pose: (body: Humanoid, time: number) => void): void {
    if (!this.spot.parent) this.group.add(this.spot);
    this.spot.position.set(x, this.host.world.floorHeight(x, z), z);
    this.spot.rotation.y = yaw;
    this.host.peds.perch = this.spot;
    this.host.peds.perched = pose;
  }

  protected get held(): boolean {
    return this.host.peds.perch === this.spot;
  }

  protected free(): void {
    if (!this.held) return;
    this.host.peds.perch = this.host.peds.perched = null;
    this.host.place(this.spot.position.x, this.spot.position.z, this.spot.rotation.y);
  }

  /** The end of something well done: money, health, and the village has seen it. */
  protected reward(title: string, text: string, euros: number, hp = 0, what: Deed = 'custom', ms = 3600): void {
    deed(what);
    if (hp) this.host.heal(hp);
    if (euros) this.host.earn(euros);
    this.host.sound('done');
    this.host.banner(title, `${text}${hp ? ` • {heart} + ${hp}` : ''}${euros > 0 ? ` • + €${euros}` : ''}`, ms);
  }

  /** Walk somebody there; true once they have arrived. */
  protected go(a: Actor, x: number, z: number, pace: number, dt: number): boolean {
    const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), step = pace * dt;
    if (d <= Math.max(step, 0.06)) {
      Object.assign(a, { x, z, pace: 0 });
      return true;
    }
    Object.assign(a, { x: a.x + (dx / d) * step, z: a.z + (dz / d) * step, act: 'walk', pace });
    a.y = this.host.world.floorHeight(a.x, a.z);
    a.yaw += near(Math.atan2(dx, dz) - a.yaw) * Math.min(1, dt * 8);
    return false;
  }

  protected wall(...a: Parameters<GajaryWorld['addWall']>): void {
    this.walls.push(this.host.world.addWall(...a));
  }

  /** Ordinary clothes under the open sky: they dress for the weather. */
  protected readonly outdoor: boolean = false;

  protected actor(body: Humanoid, x: number, z: number, yaw: number, act: Act = 'stand', y?: number): Actor {
    const n = this.cast.length, child = body.root.scale.y < 0.85;
    const a: Actor = { body, x, z, y: y ?? this.host.world.floorHeight(x, z), yaw, act, pace: 0, phase: n * 1.37, brave: !child && n % 5 < 2, child, thing: null, away: null, calm: 0 };
    this.cast.push(a);
    this.group.add(body.root);
    body.outside = this.outdoor;
    body.handsFull = child;
    return a;
  }

  /** Somebody goes home before the feast is over. */
  protected dismiss(a: Actor): void {
    const i = this.cast.indexOf(a);
    if (i < 0) return;
    this.cast.splice(i, 1);
    if (this.said?.who === a) this.said = null;
    this.group.remove(a.body.root);
    a.body.dispose();
  }

  /** The double bass beside its player. */
  protected instrument(a: Actor, thing: THREE.Object3D): void {
    a.thing = thing;
    thing.position.copy(BESIDE);
    a.body.root.add(thing);
  }

  /** Those the player could pick a fight with. */
  public *guests(): Iterable<Guest> {
    if (this.group.visible) for (const a of this.cast) if (!a.away && Math.abs(a.y - this.host.peds.state.y) < 3) yield a;
  }

  /** The player has struck one of them: that one leaves the scene, and everybody around runs or steps in. */
  public stir(who: Guest): Pedestrian {
    const hit = this.release(who as Actor);
    this.host.sound('scream');
    let helpers = 0;
    for (const a of this.cast) {
      if (a.away || Math.hypot(a.x - who.x, a.z - who.z) > PANIC) continue;
      const p = this.release(a), join = p.brave && helpers < HELPERS;
      if (join) helpers++;
      this.host.peds.alarm(p, join);
    }
    return hit;
  }

  private release(a: Actor): Pedestrian {
    if (a.thing) this.group.attach(a.thing);
    a.calm = 0;
    if (this.said?.who === a) this.said = null;
    return (a.away = this.host.peds.enlist(a));
  }

  /** Back in their place, wherever the scene has moved it meanwhile. */
  private rejoin(a: Actor): void {
    this.host.peds.discharge(a.away!);
    a.away = null;
    this.group.add(a.body.root);
    if (!a.thing) return;
    // Exactly as `instrument` had it
    a.body.root.position.set(a.x, a.y, a.z);
    a.body.root.rotation.set(0, a.yaw, 0);
    a.body.root.add(a.thing);
    a.thing.position.copy(BESIDE);
    a.thing.rotation.set(0, 0, 0);
    a.thing.scale.setScalar(1);
  }

  /** Once it is quiet again they walk back; whoever cannot find the way is there again when nobody looks, or at the latest after a while. */
  private comeBack(a: Actor, dt: number, me: { x: number; z: number }): void {
    const p = a.away!;
    a.calm = p.mood === 'calm' && p.fleeing <= 0 && p.knockedDown <= 0 && !p.robbed ? a.calm + dt : 0;
    if (a.calm < PEACE) {
      p.post = null;
      return;
    }
    p.post = { x: a.x, z: a.z, yaw: a.yaw };
    const unseen = Math.min(Math.hypot(p.x - me.x, p.z - me.z), Math.hypot(a.x - me.x, a.z - me.z)) > 45;
    if (unseen || Math.hypot(p.x - a.x, p.z - a.z) < 1.4 || a.calm > PATIENCE) this.rejoin(a);
  }

  private empty(): void {
    this.podium?.empty();
    for (const a of this.cast) {
      if (a.away) {
        // The feast is over for them: they go home like anybody else and are gone once out of sight
        Object.assign(a.away, { post: null, passer: true, homeX: a.away.x, homeZ: a.away.z });
        if (a.thing) this.group.remove(a.thing);
        continue;
      }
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
    this.podium?.close();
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
      this.podium?.gather();
    } else if (this.peopled && away > this.reach + 30) this.empty();
    this.step(dt, hour, me);
    this.podium?.update(dt, hour, me, this.peopled);
    if (this.peopled) this.animate(dt, me);
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    if (!this.said && this.peopled && away < 40) {
      const all = this.lines(hour).filter((l) => !l.who.away);
      if (all.length) this.said = { ...all[this.line++ % all.length], left: 4.2 };
    }
  }

  protected say(who: Actor, text: string, left = 3.4): void {
    if (who.away) return;
    this.said = { who, text, left };
  }

  private animate(dt: number, me: { x: number; z: number }): void {
    for (const a of this.cast) {
      if (a.away) this.comeBack(a, dt, me);
      if (a.away) continue;
      const { body } = a, d = Math.hypot(a.x - me.x, a.z - me.z), t = this.time + a.phase;
      body.setDetail(d < 14);
      if (a.act === 'walk' || a.act === 'steer') a.phase += dt * (4 + a.pace);
      if (a.act === 'sit') body.sit(t, 0.47, Math.max(0, Math.sin(t * 0.6)), Math.sin(t * 0.4) * 0.6);
      else if (a.act === 'relax' || a.act === 'rod' || a.act === 'seesaw') body.sit(t, a.act === 'rod' ? 0.42 : 0.47, a.act === 'relax' ? Math.max(0, Math.sin(t * 0.7)) : 0, Math.sin(t * 0.37) * 0.6);
      else body.walk(a.phase, a.act === 'walk' || a.act === 'steer' ? a.pace : 0, dt);
      if (a.act === 'relax' || a.act === 'sip') {
        // Every now and then a mouthful
        const sip = Math.max(0, Math.sin(t * 0.5) - 0.8) * 5;
        if (a.act === 'sip') body.chat(t, Math.max(0, Math.sin(t * 0.9)));
        body.drink(sip);
      } else if (a.act === 'chat') body.chat(t, Math.max(0, Math.sin(t * 0.7)));
      else if (a.act === 'clap') body.clap(t);
      else if (a.act === 'dance') body.dance(this.time);
      else if (a.act === 'groove') body.groove(this.time, a.phase % 3 < 1.5 ? 0 : 5);
      else if (a.act === 'cheer') body.dance(this.time, true);
      else if (a.act === 'play') body.play(t);
      else if (a.act === 'bass') body.play(t, true);
      else if (a.act === 'lift') body.lift(1, this.time);
      else if (a.act === 'swish') body.swish((this.time * 1.4 + a.phase * 0.3) % 1.6);
      else if (a.act === 'weep') body.weep(t);
      else if (a.act === 'sing') body.sing(t);
      else if (a.act === 'strum') body.strum(t);
      else if (a.act === 'keys') body.keys(t);
      else if (a.act === 'drum') body.drum(t);
      else if (a.act === 'dig') body.dig(t);
      else if (a.act === 'steer') body.steer();
      else if (a.act === 'up') body.dance(t, true);
      else if (a.act === 'groan') body.weep(t * 0.3);
      a.pose?.(body, t);
      body.root.position.set(a.x, a.y, a.z);
      body.root.rotation.set(0, a.yaw, a.lean ?? 0);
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
