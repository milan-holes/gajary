import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import { GRASS, PITCH } from '../world/Stadium';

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

/** One ball on the pitch of ŠK Gajary: dribble by walking into it, shoot by running or jumping into it. */
export class Football {
  public readonly mesh: THREE.Mesh;
  public goals = 0;
  public readonly pos = new THREE.Vector3(PITCH.x + 6, R, PITCH.z + 4);
  public readonly vel = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private rest = 0;
  private touched = 0;

  constructor(private readonly world: GajaryWorld) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 16, 12), new THREE.MeshLambertMaterial({ map: ballTexture() }));
    this.mesh.castShadow = true;
    this.mesh.position.set(this.pos.x, this.pos.y + GRASS, this.pos.z);
  }

  /** Is the ball at this player's feet? */
  public near(x: number, z: number, r: number): boolean {
    return Math.hypot(this.pos.x - x, this.pos.z - z) < r;
  }

  /** Hard shot along a direction. */
  public shoot(yaw: number, power = 17): void {
    this.vel.set(Math.sin(yaw) * power, power * 0.27, Math.cos(yaw) * power);
    this.touched = 0.3;
  }

  /** A kick by somebody else than the player. */
  public kick(vx: number, vy: number, vz: number): void {
    this.vel.set(vx, vy, vz);
    this.touched = 0.15;
  }

  /** Put the ball down somewhere on the pitch. */
  public place(x: number, z: number): void {
    this.pos.set(x, R, z);
    this.vel.set(0, 0, 0);
    this.rest = 0;
    this.mesh.position.set(this.pos.x, this.pos.y + GRASS, this.pos.z);
  }

  /** A goal was scored and the ball has not yet been brought back. */
  public get celebrating(): boolean {
    return this.rest > 0;
  }

  public kickOff(): void {
    this.pos.set(PITCH.x, R, PITCH.z);
    this.vel.set(0, 0, 0);
    this.rest = 0;
  }

  public update(dt: number, mover: { x: number; z: number; vx: number; vz: number; r: number; y: number }, onKick: () => void, onGoal: (goals: number, end: 1 | -1) => void): void {
    const far = Math.hypot(this.pos.x - mover.x, this.pos.z - mover.z);
    this.mesh.visible = far < 160;
    if (far > 160 && !this.rest) return;
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.kickOff();
    }
    this.touched = Math.max(0, this.touched - dt);
    const speed = Math.hypot(mover.vx, mover.vz);
    if (!this.touched && far < mover.r + R && this.pos.y < mover.y + 1.4 && speed > 0.4) {
      // Away from the body, mostly where the player is going
      const nx = (this.pos.x - mover.x) / (far || 1), nz = (this.pos.z - mover.z) / (far || 1);
      const dx = (mover.vx / speed) * 0.8 + nx * 0.2, dz = (mover.vz / speed) * 0.8 + nz * 0.2;
      const hard = speed > 8 ? 1.75 : 1.22;
      this.vel.set(dx * speed * hard, speed > 8 ? speed * 0.33 : 0.2, dz * speed * hard);
      this.touched = speed > 8 ? 0.3 : 0.12;
      onKick();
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
        const bounce = Math.abs(before.along) > PITCH.halfLength ? 1.15 : 1.55;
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
      if (!this.rest && Math.abs(before.along) <= PITCH.halfLength && Math.abs(after.along) > PITCH.halfLength
        && Math.abs(after.across) < PITCH.goalWidth / 2 && this.pos.y < PITCH.goalHeight) {
        this.goals++;
        this.rest = 3.5;
        onGoal(this.goals, after.along > 0 ? 1 : -1);
      }
    }
    if (Math.hypot(this.vel.x, this.vel.z) < 0.15 && this.pos.y <= R + 0.01) this.vel.set(0, 0, 0);
    // Lost somewhere behind the fence: back to the centre spot
    const s = this.side();
    if (!this.rest && (Math.abs(s.along) > 75 || Math.abs(s.across) > 58)) this.rest = 1.5;
    this.mesh.position.set(this.pos.x, this.pos.y + GRASS, this.pos.z);
    const v = Math.hypot(this.vel.x, this.vel.z);
    if (v > 0.05) this.mesh.rotateOnWorldAxis(this.axis.set(this.vel.z / v, 0, -this.vel.x / v), (v * dt) / R);
  }

  private side(): { along: number; across: number } {
    return onPitch(this.pos.x, this.pos.z);
  }
}

/** Position on the pitch: metres from the centre spot towards the goals and towards the touchlines. */
export function onPitch(x: number, z: number): { along: number; across: number } {
  const dx = x - PITCH.x, dz = z - PITCH.z;
  const s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

export function fromPitch(along: number, across: number): { x: number; z: number } {
  const s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw);
  return { x: PITCH.x + along * s + across * c, z: PITCH.z + along * c - across * s };
}
