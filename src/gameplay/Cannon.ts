import * as THREE from 'three';
import type { TankBody } from '../entities/Tank';
import type { Vehicle } from '../entities/VehicleSystem';

/** Metres a second of a shell, seconds to load the next one, and metres round the hit in which things fly. Slower and wider than real: one wants to see it. All a guess. */
export const SHELL = { speed: 62, load: 1.7, reach: 5.5, far: 190 };
const G = 9.81, STEP = 0.7;
/** How fast turret and gun follow the look, radians a second. */
const SLEW = 1.5, RAISE = 0.8;
export const LIFT = { min: -0.16, max: 0.4 };

/** What a shell can run into. */
export interface Target {
  /** Floor, house, wall or vehicle at this point. `own` is not in the way of its own shell. */
  solid: (x: number, y: number, z: number, own: Vehicle) => boolean;
}

const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const step = (from: number, to: number, most: number): number => from + THREE.MathUtils.clamp(near(to - from), -most, most);

/** Turns the turret towards where the player looks; it needs its time for that. */
export function aim(tank: Pick<TankBody, 'yaw' | 'lift'>, yaw: number, lift: number, dt: number): void {
  tank.yaw = near(step(tank.yaw, yaw, SLEW * dt));
  tank.lift = step(tank.lift, THREE.MathUtils.clamp(lift, LIFT.min, LIFT.max), RAISE * dt);
}

/** Where a shell fired like this comes down. */
export function flight(at: THREE.Vector3, along: THREE.Vector3, solid: (x: number, y: number, z: number) => boolean, out: THREE.Vector3): THREE.Vector3 {
  const v = along.clone().multiplyScalar(SHELL.speed), dt = STEP / SHELL.speed;
  out.copy(at);
  for (let s = 0; s < SHELL.far; s += STEP) {
    v.y -= G * dt;
    out.addScaledVector(v, dt);
    if (solid(out.x, out.y, out.z)) break;
  }
  return out;
}

interface Shell { x: number; y: number; z: number; v: THREE.Vector3; far: number; by: Vehicle; mesh: THREE.Mesh }
interface Bang { flash: THREE.Sprite; smoke: { sprite: THREE.Sprite; v: THREE.Vector3; size: number; colour: number }[]; bits: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; fly: Float32Array; t: number; size: number }

/** Soft round spot for fire and smoke. */
function puff(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Red ring with a dot, as wide on the screen near by as far away. */
function sight(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  for (const [colour, width] of [['rgba(20,10,8,0.75)', 15], ['#ff4a2e', 8]] as const) {
    g.strokeStyle = g.fillStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.arc(64, 64, 50, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(64, 64, width * 0.7, 0, 7);
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

const FIRE = new THREE.Color(0xff8a2a), TINT = new THREE.Color();
const BITS = 26, SMOKES = 7, LIFE = 2.6, SCARS = 12;

/** The gun of the tank: shells, flashes, smoke, scorched ground, and the ring that shows where the next one goes. */
export class Cannon {
  public readonly group = new THREE.Group();
  /** Seconds until the next shell is loaded. */
  public loading = 0;
  private readonly shells: Shell[] = [];
  private readonly bangs: Bang[] = [];
  private readonly scars: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; left: number }[] = [];
  private readonly ring: THREE.Sprite;
  private readonly spot = puff();
  private next = 0;
  private scar = 0;
  private readonly at = new THREE.Vector3();
  private readonly along = new THREE.Vector3();
  private readonly goal = new THREE.Vector3();

  constructor(private readonly target: Target, private readonly onHit: (at: THREE.Vector3, by: Vehicle) => void) {
    this.ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: sight(), transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false }));
    this.ring.visible = false;
    this.ring.renderOrder = 3;
    this.group.add(this.ring);
  }

  /** True when a shell has left the barrel. */
  public fire(v: Vehicle): boolean {
    if (!v.tank || this.loading > 0) return false;
    this.loading = SHELL.load;
    v.tank.muzzle(this.at, this.along);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.1, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    this.group.add(mesh);
    this.shells.push({ x: this.at.x, y: this.at.y, z: this.at.z, v: this.along.clone().multiplyScalar(SHELL.speed), far: 0, by: v, mesh });
    v.tank.kick();
    this.bang(this.at, 0.42);
    return true;
  }

  /** `v`: the tank the player sits in. */
  public update(dt: number, v: Vehicle | null): void {
    this.loading = Math.max(0, this.loading - dt);
    this.ring.visible = Boolean(v?.tank);
    if (v?.tank) {
      v.tank.muzzle(this.at, this.along);
      flight(this.at, this.along, (x, y, z) => this.target.solid(x, y, z, v), this.goal);
      this.ring.position.copy(this.goal);
      // Wide open while the next shell is being loaded
      this.ring.scale.setScalar(0.075 * (1 + this.loading * 0.5));
    }
    for (let i = this.shells.length - 1; i >= 0; i--) this.fly(this.shells[i], dt, i);
    for (const b of this.bangs) this.burn(b, dt);
    for (const s of this.scars) {
      s.left -= dt;
      s.mesh.material.opacity = THREE.MathUtils.clamp(s.left / 10, 0, 1) * 0.7;
      s.mesh.visible = s.left > 0;
    }
  }

  private fly(s: Shell, dt: number, i: number): void {
    // Small steps, or it would pass through a wall between two pictures
    const n = Math.max(1, Math.ceil((SHELL.speed * dt) / STEP)), h = dt / n;
    for (let k = 0; k < n; k++) {
      s.v.y -= G * h;
      s.x += s.v.x * h;
      s.y += s.v.y * h;
      s.z += s.v.z * h;
      s.far += SHELL.speed * h;
      const hit = this.target.solid(s.x, s.y, s.z, s.by);
      if (!hit && s.far < SHELL.far) continue;
      this.shells.splice(i, 1);
      this.group.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
      if (!hit) return;
      const at = new THREE.Vector3(s.x, Math.max(0.05, s.y), s.z);
      this.bang(at, 1.6);
      if (s.y < 1) this.scorch(at);
      this.onHit(at, s.by);
      return;
    }
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.lookAt(s.x + s.v.x, s.y + s.v.y, s.z + s.v.z);
  }

  private make(): Bang {
    const sprite = (colour: number, additive: boolean): THREE.Sprite => {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spot, color: colour, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      this.group.add(m);
      return m;
    };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BITS * 3), 3));
    const bits = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x4a3a2a, size: 0.16, transparent: true }));
    bits.frustumCulled = false;
    this.group.add(bits);
    return { flash: sprite(0xffb04a, true), smoke: Array.from({ length: SMOKES }, (_, i) => ({ sprite: sprite(i % 2 ? 0x55504a : 0x7d766c, false), v: new THREE.Vector3(), size: 1, colour: i % 2 ? 0x55504a : 0x7d766c })), bits, fly: new Float32Array(BITS * 3), t: 9, size: 1 };
  }

  private bang(at: THREE.Vector3, size: number): void {
    if (this.bangs.length < 5) this.bangs.push(this.make());
    const b = this.bangs[this.next++ % this.bangs.length], pos = b.bits.geometry.attributes.position;
    Object.assign(b, { t: 0, size });
    b.flash.position.copy(at);
    for (const s of b.smoke) {
      s.sprite.position.copy(at);
      s.v.set((Math.random() - 0.5) * 3.4, 0.9 + Math.random() * 2.6, (Math.random() - 0.5) * 3.4).multiplyScalar(size);
      s.size = (0.9 + Math.random() * 0.9) * size;
    }
    for (let i = 0; i < BITS; i++) {
      pos.setXYZ(i, at.x, at.y, at.z);
      b.fly.set([(Math.random() - 0.5) * 11 * size, (2 + Math.random() * 7) * size, (Math.random() - 0.5) * 11 * size], i * 3);
    }
  }

  /** What was hit goes up as well: petrol, tank and all. */
  public burst(at: THREE.Vector3): void {
    this.bang(at, 2.4);
  }

  private burn(b: Bang, dt: number): void {
    b.t += dt;
    const on = b.t < LIFE, k = b.t / LIFE;
    b.flash.visible = b.t < 0.22;
    b.flash.scale.setScalar(b.size * (2.2 + b.t * 16));
    b.flash.material.opacity = Math.max(0, 1 - b.t / 0.22);
    for (const s of b.smoke) {
      s.sprite.visible = on;
      if (!on) continue;
      s.v.multiplyScalar(Math.max(0, 1 - dt * 1.7));
      s.v.y += dt * 0.7;
      s.sprite.position.addScaledVector(s.v, dt);
      s.sprite.scale.setScalar(s.size * (0.8 + Math.sqrt(k) * 2.3));
      // A ball of fire first, then black smoke
      if (b.size > 2) s.sprite.material.color.copy(FIRE).lerp(TINT.setHex(0x2a2622), THREE.MathUtils.smoothstep(b.t, 0.12, 0.75));
      else s.sprite.material.color.setHex(s.colour);
      s.sprite.material.opacity = (b.size > 2 ? 0.95 : 0.72) * (1 - k) ** 1.4;
    }
    b.bits.visible = b.size > 1 && b.t < 1.3;
    if (!b.bits.visible) return;
    const pos = b.bits.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < BITS; i++) {
      b.fly[i * 3 + 1] -= G * dt;
      const y = pos.getY(i) + b.fly[i * 3 + 1] * dt;
      if (y < 0.05) b.fly[i * 3] = b.fly[i * 3 + 2] = 0;
      pos.setXYZ(i, pos.getX(i) + b.fly[i * 3] * dt, Math.max(0.05, y), pos.getZ(i) + b.fly[i * 3 + 2] * dt);
    }
    pos.needsUpdate = true;
  }

  private scorch(at: THREE.Vector3): void {
    if (this.scars.length < SCARS) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.spot, color: 0x14110e, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      this.group.add(mesh);
      this.scars.push({ mesh, left: 0 });
    }
    const s = this.scars[this.scar++ % this.scars.length];
    s.mesh.position.set(at.x, Math.max(0.09, at.y + 0.05), at.z);
    s.left = 60;
  }
}
