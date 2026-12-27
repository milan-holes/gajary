import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import { GRASS, PITCH } from '../world/Stadium';

/** Where a ball is played: middle, direction and size of the pitch, and how far off it the ball counts as lost. */
export interface Pitch { x: number; z: number; yaw: number; halfLength: number; goalWidth: number; goalHeight: number; lost?: { along: number; across: number } }

const R = 0.15;

/** White ball with dark patches. */
function ballTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6f6f3';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1b1d20';
  for (const [x, y] of [[0, 64], [51, 34], [102, 94], [128, 40], [154, 94], [205, 34], [256, 64], [77, 64], [179, 64], [26, 100], [230, 100]]) {
    g.beginPath();
    for (let i = 0; i < 5; i++) g.lineTo(x + Math.sin(i * 1.2566) * 13, y - Math.cos(i * 1.2566) * 11);
    g.fill();
  }
  g.fillRect(0, 0, 256, 7);
  g.fillRect(0, 121, 256, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Whatever can meet the ball: the player on foot, or the vehicle they drive. */
export interface Mover {
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  y: number;
  yaw: number;
  /** Slides, kneels or gets up: the ball rolls past. */
  grounded?: boolean;
  /** On their own feet and able to play: takes the ball along instead of bumping into it. */
  feet: boolean;
}

/** How close the ball has to come to be taken, m, and from where on it has got away. */
const TAKE = 1.15, LOST = 2.3;
/** Seconds of holding the button for the hardest shot, and the speeds of the softest and the hardest, m/s. */
export const WINDUP = 0.85;
const SOFT = 10, HARD = 27;

/** Speed and rise of a shot after so many seconds with the button held. All of it a guess, tried out in the game. */
export function shotAfter(seconds: number): { power: number; lift: number } {
  const k = Math.min(1, Math.max(0, seconds / WINDUP));
  return { power: SOFT + (HARD - SOFT) * k, lift: 0.1 + 0.16 * k };
}

/** How far ahead of the feet the ball rolls at this speed: close when walking, pushed ahead when running, and with every other step a little further. */
export const ahead = (speed: number, step: number): number => 0.42 + Math.min(11, speed) * 0.05 + Math.max(0, Math.sin(step)) * Math.min(11, speed) * 0.022;

/** One ball on a pitch: that of ŠK Gajary, or the small one at the school. Whoever comes to it on foot has it at their feet until they shoot, pass or lose it; vehicles just push it. */
export class Football {
  public readonly mesh: THREE.Mesh;
  public goals = 0;
  public readonly pos: THREE.Vector3;
  public readonly vel = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private rest = 0;
  private touched = 0;
  /** Who has it at their feet: 0 the player, other numbers friends in the match, `null` nobody. */
  public holder: number | null = null;
  /** Friends in the match who can take it as the player can. */
  public friends: (Mover & { id: number })[] = [];
  /** In a match that runs in a friend's browser: this ball only shows what is reported, and what the player does to it is asked for there. */
  public ask: ((vx: number, vy: number, vz: number) => void) | null = null;
  /** Seconds a kick is shown at once, before the friend's browser has answered. */
  private ghost = 0;
  private step = 0;

  constructor(private readonly world: GajaryWorld, private readonly pitch: Pitch = PITCH) {
    this.pos = new THREE.Vector3(pitch.x + pitch.halfLength * 0.12, R, pitch.z + pitch.halfLength * 0.08);
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 16, 12), new THREE.MeshLambertMaterial({ map: ballTexture() }));
    this.mesh.castShadow = true;
    this.mesh.position.set(this.pos.x, this.pos.y + GRASS, this.pos.z);
  }

  /** The player has it at their feet. */
  public get held(): boolean {
    return this.holder === 0;
  }

  /** Is the ball at this player's feet? */
  public near(x: number, z: number, r: number): boolean {
    return Math.hypot(this.pos.x - x, this.pos.z - z) < r;
  }

  /** Hard shot along a direction. */
  public shoot(yaw: number, power = 17, lift = 0.27): void {
    this.kick(Math.sin(yaw) * power, power * lift, Math.cos(yaw) * power);
    this.touched = 0.45;
  }

  /** A kick by somebody else than the player. */
  public kick(vx: number, vy: number, vz: number): void {
    this.vel.set(vx, vy, vz);
    this.touched = 0.3;
    this.holder = null;
    if (!this.ask) return;
    this.ask(vx, vy, vz);
    this.ghost = 0.35;
  }

  /** What the friend's browser says about the ball; `me` is where the player stands, for whoever has it at their own feet. */
  public show(dt: number, at: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }, holder: number | null, me: Mover): void {
    const { pos } = this, x = pos.x, z = pos.z;
    if ((this.ghost -= dt) > 0) {
      this.vel.y -= 9.8 * dt;
      pos.addScaledVector(this.vel, dt);
      pos.y = Math.max(R, pos.y);
    } else {
      this.holder = holder;
      this.vel.set(v.x, v.y, v.z);
      const far = Math.hypot(at.x - x, at.z - z), k = far > 6 ? 1 : Math.min(1, dt * 14);
      if (this.held) {
        // At one's own feet without waiting for the answer from far away
        const speed = Math.hypot(me.vx, me.vz), yaw = speed > 0.6 ? Math.atan2(me.vx, me.vz) : me.yaw, reach = ahead(speed, (this.step += dt * (4 + speed)));
        pos.set(x + (me.x + Math.sin(yaw) * reach - x) * k, R, z + (me.z + Math.cos(yaw) * reach - z) * k);
      } else pos.set(x + (at.x - x) * k, pos.y + (at.y - pos.y) * k, z + (at.z - z) * k);
    }
    this.mesh.visible = true;
    this.turn(Math.hypot(pos.x - x, pos.z - z), pos.x - x, pos.z - z);
  }

  /** Put the picture where the ball is, rolled on by `d` metres. */
  private turn(d: number, dx: number, dz: number): void {
    this.mesh.position.set(this.pos.x, this.pos.y + GRASS, this.pos.z);
    if (d > 0.0005) this.mesh.rotateOnWorldAxis(this.axis.set(dz / d, 0, -dx / d), d / R);
  }

  /** Nobody may take it for so many seconds: a free kick for the others. */
  public shy(seconds: number): void {
    this.touched = seconds;
    this.holder = null;
  }

  /** After a goal: how long until the ball lies on the centre spot again. */
  public linger(seconds: number): void {
    this.rest = seconds;
  }

  /** Put the ball down somewhere on the pitch. */
  public place(x: number, z: number): void {
    this.pos.set(x, R, z);
    this.vel.set(0, 0, 0);
    this.rest = 0;
    this.holder = null;
    this.mesh.position.set(this.pos.x, this.pos.y + GRASS, this.pos.z);
  }

  /** A goal was scored and the ball has not yet been brought back. */
  public get celebrating(): boolean {
    return this.rest > 0;
  }

  public kickOff(): void {
    this.pos.set(this.pitch.x, R, this.pitch.z);
    this.vel.set(0, 0, 0);
    this.holder = null;
    this.rest = 0;
  }

  /** At the feet: taken when it comes near, then rolled along in front, round the player and not through them when they turn. */
  private carry(dt: number, m: Mover, id: number, onKick: (who: number) => void): void {
    const far = Math.hypot(this.pos.x - m.x, this.pos.z - m.z);
    if (!m.feet || m.grounded || this.rest > 0 || m.y > 0.6 || this.pos.y > 0.7 || far > LOST) {
      if (this.holder === id) this.holder = null;
      return;
    }
    if (this.holder !== id) {
      if (this.holder !== null || this.touched > 0 || far > TAKE) return;
      this.holder = id;
      onKick(id);
    }
    const speed = Math.hypot(m.vx, m.vz), want = speed > 0.6 ? Math.atan2(m.vx, m.vz) : m.yaw;
    this.step += dt * (4 + speed);
    const at = Math.atan2(this.pos.x - m.x, this.pos.z - m.z), turn = Math.atan2(Math.sin(want - at), Math.cos(want - at));
    // A runner who turns on the spot has to wait for the ball
    const yaw = at + turn * Math.min(1, dt * (speed > 7 ? 6 : 11)), reach = far + (ahead(speed, this.step) - far) * Math.min(1, dt * 9);
    let vx = (m.x + m.vx * dt + Math.sin(yaw) * reach - this.pos.x) / dt, vz = (m.z + m.vz * dt + Math.cos(yaw) * reach - this.pos.z) / dt;
    const v = Math.hypot(vx, vz), most = speed + 5;
    if (v > most) [vx, vz] = [(vx / v) * most, (vz / v) * most];
    this.vel.set(vx, Math.min(0, this.vel.y), vz);
  }

  public update(dt: number, mover: Mover, onKick: (who: number) => void, onGoal: (goals: number, end: 1 | -1) => void): void {
    if (this.ask) return;
    const far = Math.hypot(this.pos.x - mover.x, this.pos.z - mover.z);
    this.mesh.visible = far < 160;
    if (far > 160 && !this.rest) return;
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.kickOff();
    }
    this.touched = Math.max(0, this.touched - dt);
    const speed = Math.hypot(mover.vx, mover.vz);
    this.carry(dt, mover, 0, onKick);
    for (const f of this.friends) this.carry(dt, f, f.id, onKick);
    if (!mover.feet && !this.touched && far < mover.r + R && this.pos.y < mover.y + 1.4 && speed > 0.4) {
      // Away from the body, mostly where the player is going
      const nx = (this.pos.x - mover.x) / (far || 1), nz = (this.pos.z - mover.z) / (far || 1);
      const dx = (mover.vx / speed) * 0.8 + nx * 0.2, dz = (mover.vz / speed) * 0.8 + nz * 0.2;
      const hard = speed > 8 ? 1.75 : 1.22;
      this.vel.set(dx * speed * hard, speed > 8 ? speed * 0.33 : 0.2, dz * speed * hard);
      this.touched = speed > 8 ? 0.3 : 0.12;
      onKick(0);
    }
    if (this.vel.lengthSq() < 0.0004 && this.pos.y <= R + 0.001) return;

    // Small steps, so that a hard shot cannot pass through a net or a wall
    const n = Math.max(1, Math.ceil((this.vel.length() * dt) / 0.12));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const before = this.side();
      this.vel.y -= 9.8 * h;
      const nx = this.pos.x + this.vel.x * h, nz = this.pos.z + this.vel.z * h;
      this.pos.y += this.vel.y * h;
      const col = this.pos.y > 2.6 ? { x: nx, z: nz, hit: false, nx: 0, nz: 0 } : this.world.resolveCircleCollision(nx, nz, R, this.pos.y);
      this.pos.x = col.x;
      this.pos.z = col.z;
      if (col.hit) {
        const into = this.vel.x * col.nx + this.vel.z * col.nz;
        // Nets swallow the ball, walls give it back
        const bounce = Math.abs(before.along) > this.pitch.halfLength ? 1.15 : 1.55;
        if (into < 0) {
          this.vel.x -= into * bounce * col.nx;
          this.vel.z -= into * bounce * col.nz;
        }
      }
      if (this.pos.y < R) {
        this.pos.y = R;
        this.vel.y = this.vel.y < -1 ? -this.vel.y * 0.55 : 0;
        const roll = Math.max(0, 1 - h * 0.75);
        this.vel.x *= roll;
        this.vel.z *= roll;
      }
      const after = this.side();
      if (!this.rest && Math.abs(before.along) <= this.pitch.halfLength && Math.abs(after.along) > this.pitch.halfLength
        && Math.abs(after.across) < this.pitch.goalWidth / 2 && this.pos.y < this.pitch.goalHeight) {
        this.goals++;
        this.rest = 3.5;
        onGoal(this.goals, after.along > 0 ? 1 : -1);
      }
    }
    if (Math.hypot(this.vel.x, this.vel.z) < 0.15 && this.pos.y <= R + 0.01) this.vel.set(0, 0, 0);
    // Lost somewhere behind the fence: back to the centre spot
    const s = this.side(), { along, across } = this.pitch.lost ?? { along: 75, across: 58 };
    if (!this.rest && (Math.abs(s.along) > along || Math.abs(s.across) > across)) this.rest = 1.5;
    this.turn(Math.hypot(this.vel.x, this.vel.z) * dt, this.vel.x * dt, this.vel.z * dt);
  }

  private side(): { along: number; across: number } {
    return onPitch(this.pos.x, this.pos.z, this.pitch);
  }
}

/** Position on the pitch: metres from the centre spot towards the goals and towards the touchlines. */
export function onPitch(x: number, z: number, pitch: Pitch = PITCH): { along: number; across: number } {
  const dx = x - pitch.x, dz = z - pitch.z;
  const s = Math.sin(pitch.yaw), c = Math.cos(pitch.yaw);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

export function fromPitch(along: number, across: number): { x: number; z: number } {
  const s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw);
  return { x: PITCH.x + along * s + across * c, z: PITCH.z + along * c - across * s };
}
