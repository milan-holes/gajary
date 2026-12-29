import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint } from '../../entities/Shapes';
import { gendered } from '../../entities/Characters';
import { tr } from '../../i18n';
import type { PanelState } from '../../ui/GamePanel';
import { GRASS, PITCH } from '../../world/Stadium';
import { type Football, fromPitch, onPitch } from '../Football';
import type { Spot } from '../MatchRules';

/** Slalom with the ball: cones in a row, passed left and right in turn. Then five shots at a keeper. */
export const CONES = 8, SHOTS = 5;
const STEP = 4.2, SLALOM = 26;
const cone = (i: number): Spot => ({ along: 6 - i * STEP, across: -16 });
export const gate = (i: number): Spot => ({ along: cone(i).along, across: cone(i).across + (i % 2 ? 1.25 : -1.25) });
const SPOTS: Spot[] = [{ along: 32, across: 0 }, { along: 31, across: -9 }, { along: 31, across: 9 }, { along: 27, across: -4 }, { along: 26, across: 5 }];

/** Points of a hundred. */
export const score = (gates: number, goals: number): number => Math.round((gates / CONES) * 50 + (goals / SHOTS) * 50);

type Told = { what: 'gate' | 'shots' | 'goal' | 'saved' | 'wide' } | { what: 'end'; gates: number; goals: number };

/** One training session on the real pitch, with the ball that is always there. */
export class Training {
  public readonly group = new THREE.Group();
  public running = false;
  private phase: 'slalom' | 'shots' = 'slalom';
  private gates = 0;
  private goals = 0;
  private shot = 0;
  private left = 0;
  /** Seconds since the ball was hit, and until the next one lies ready. */
  private flying = -1;
  private ready = 0;
  private keeper: { body: Humanoid; across: number; phase: number; dive: number } | null = null;
  private readonly ring: THREE.Mesh;
  private cones: THREE.Mesh | null = null;

  constructor(private readonly ball: Football) {
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
    this.group.add(this.ring);
    this.group.visible = false;
  }

  /** Returns where the player begins. */
  public start(): { x: number; z: number; yaw: number } {
    if (!this.cones) {
      this.cones = new THREE.Mesh(join(Array.from({ length: CONES }, (_, i) => {
        const p = fromPitch(cone(i).along, cone(i).across);
        return join([paint(new THREE.ConeGeometry(0.15, 0.42, 10).translate(p.x, GRASS + 0.23, p.z), 0xf0671e), paint(new THREE.BoxGeometry(0.36, 0.04, 0.36).translate(p.x, GRASS + 0.02, p.z), 0xd9551a)]);
      })), new THREE.MeshLambertMaterial({ vertexColors: true }));
      this.group.add(this.cones);
      const body = new Humanoid({ ...villagerLook(671), build: 'm', girth: 1.02, hairStyle: 'short', top: 0xe0b31f, bottoms: 0x1b1b1d, lower: 'shorts', sleeves: 'long' });
      this.keeper = { body, across: 0, phase: 0, dive: 0 };
      this.group.add(body.root);
    }
    Object.assign(this, { running: true, phase: 'slalom', gates: 0, goals: 0, shot: 0, left: SLALOM, flying: -1, ready: 0 });
    this.group.visible = true;
    const at = fromPitch(cone(0).along + 5, cone(0).across), b = fromPitch(cone(0).along + 4, cone(0).across);
    this.ball.place(b.x, b.z);
    return { ...at, yaw: PITCH.yaw + Math.PI };
  }

  public stop(): void {
    this.running = this.group.visible = false;
  }

  /** The ball has crossed a goal line. */
  public goal(end: 1 | -1): Told | null {
    if (this.phase !== 'shots' || end < 0 || this.ready > 0) return null;
    this.goals++;
    this.next();
    return { what: 'goal' };
  }

  private next(): void {
    this.shot++;
    this.flying = -1;
    this.ready = 1.5;
  }

  private lay(): void {
    const s = SPOTS[this.shot], p = fromPitch(s.along, s.across);
    this.ball.place(p.x, p.z);
    this.left = 14;
  }

  public update(dt: number, me: { x: number; z: number }): Told | null {
    if (!this.running) return null;
    const b = onPitch(this.ball.pos.x, this.ball.pos.z);
    this.guard(dt, b, me);
    const told = this.phase === 'slalom' ? this.weave(dt, onPitch(me.x, me.z), b) : this.shoot(dt, b);
    const mark = this.phase === 'slalom' ? gate(this.gates) : SPOTS[Math.min(this.shot, SHOTS - 1)], p = fromPitch(mark.along, mark.across);
    this.ring.position.set(p.x, GRASS + 0.05, p.z);
    this.ring.visible = this.running && (this.phase === 'slalom' || this.flying < 0);
    return told;
  }

  private weave(dt: number, me: Spot, b: Spot): Told | null {
    this.left -= dt;
    const g = gate(this.gates), here = Math.hypot(me.along - g.along, me.across - g.across) < 1.15 && Math.hypot(b.along - me.along, b.across - me.across) < 3;
    if (here) this.gates++;
    if (this.gates < CONES && this.left > 0) return here ? { what: 'gate' } : null;
    this.phase = 'shots';
    this.ready = 1.5;
    return { what: 'shots' };
  }

  private shoot(dt: number, b: Spot): Told | null {
    if (this.ready > 0) {
      if ((this.ready -= dt) > 0) return null;
      if (this.shot >= SHOTS) {
        this.stop();
        return { what: 'end', gates: this.gates, goals: this.goals };
      }
      this.lay();
      return null;
    }
    this.left -= dt;
    const speed = Math.hypot(this.ball.vel.x, this.ball.vel.z);
    if (this.flying < 0 && !this.ball.held && speed > 7) this.flying = 0;
    if (this.flying >= 0) this.flying += dt;
    const k = this.keeper!;
    if (this.flying >= 0 && b.along > PITCH.halfLength - 2 && Math.abs(b.across - k.across) < 1.05 && this.ball.pos.y < 2.1 && b.along < PITCH.halfLength) {
      const away = fromPitch(PITCH.halfLength - 14, b.across * 3);
      this.ball.kick((away.x - this.ball.pos.x) * 0.8, 3, (away.z - this.ball.pos.z) * 0.8);
      k.dive = 0.9;
      this.next();
      return { what: 'saved' };
    }
    if (this.flying > 2.6 || (this.flying > 0.4 && b.along > PITCH.halfLength + 0.6) || this.left <= 0) {
      this.next();
      return { what: 'wide' };
    }
    return null;
  }

  /** The keeper shuffles along his line towards the ball; he is a substitute and not the fastest. */
  private guard(dt: number, b: Spot, me: { x: number; z: number }): void {
    const k = this.keeper!, want = Math.max(-2.9, Math.min(2.9, this.flying >= 0 ? b.across : b.across * 0.2)), d = want - k.across, pace = Math.min(Math.abs(d) * 4, this.flying >= 0 ? 3.1 : 1.5);
    k.across += Math.sign(d) * pace * dt;
    k.phase += dt * (1.6 + pace * 3.4);
    k.dive = Math.max(0, k.dive - dt);
    const p = fromPitch(PITCH.halfLength - 0.7, k.across);
    k.body.root.position.set(p.x, GRASS, p.z);
    k.body.root.rotation.set(0, PITCH.yaw + Math.PI, 0);
    k.body.setDetail(Math.hypot(p.x - me.x, p.z - me.z) < 14);
    k.body.walk(k.phase, pace, dt);
    if (k.dive > 0) k.body.airborne(0.6);
    else k.body.guard(k.phase);
  }

  public get goalAt(): { x: number; z: number } {
    const m = this.phase === 'slalom' ? gate(Math.min(this.gates, CONES - 1)) : { along: PITCH.halfLength, across: 0 };
    return fromPitch(m.along, m.across);
  }

  public panel(): PanelState | null {
    if (!this.running) return null;
    return this.phase === 'slalom'
      ? { title: tr('TRÉNING — slalom', 'TRAINING — slalom'), line: `${this.gates} / ${CONES} • ${Math.max(0, Math.ceil(this.left))} s`, note: tr('S loptou okolo kužeľov, vždy cez zelený kruh', 'With the ball round the cones, always through the green ring') }
      : { title: tr('TRÉNING — strely', 'TRAINING — shooting'), line: `⚽ ${this.goals} • ${Math.min(this.shot + 1, SHOTS)} / ${SHOTS}`, note: tr('Drž dlhšie = silnejšia strela. Brankár je náhradník.', 'Hold longer = harder shot. The keeper is a substitute.') };
  }

  /** What the trainer says at the end. */
  public static verdict(points: number): string {
    return points >= 80 ? tr(gendered('Ty si hral aj inde ako na lúke!', 'Ty si hrala aj inde ako na lúke!'), 'You have played elsewhere than in a meadow!') : points >= 45 ? tr('Dobre. V nedeľu to isté, len rýchlejšie.', 'Good. The same on Sunday, only faster.') : tr(gendered('No… hlavne, že si prišiel. Klobásu?', 'No… hlavne, že si prišla. Klobásu?'), 'Well… at least you came. Sausage?');
  }
}
