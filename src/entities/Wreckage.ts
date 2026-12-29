import * as THREE from 'three';
import type { Vehicle } from './VehicleSystem';

/** Seconds a wreck is in flames, and seconds its smoke stands over it. How long a car really burns is not what this shows: it is a game (guess). */
export const BURNS = { fire: 30, smoke: 48 };
const G = 9.81, FLAMES = 10, CLOUDS = 9, FIRES = 5, REST = 60;

interface Part { mesh: THREE.Object3D; v: THREE.Vector3; spin: THREE.Vector3; left: number; r: number; own?: THREE.BufferGeometry }
interface Tongue { sprite: THREE.Sprite; t: number; life: number; x: number; z: number; size: number; dark: boolean }
interface Fire { of: Vehicle | null; t: number; tongues: Tongue[] }

/** Soft drop of light, narrower towards the top: a flame, or with another colour a cloud of smoke. */
function drop(tall: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.translate(32, tall ? 40 : 32);
  if (tall) g.scale(0.62, 1);
  const r = g.createRadialGradient(0, 0, 1, 0, tall ? -6 : 0, tall ? 30 : 31);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(-60, -60, 120, 120);
  return new THREE.CanvasTexture(c);
}

const CORE = new THREE.Color(0xffc44d), EDGE = new THREE.Color(0xe03c0a);

/** What is left of a vehicle that was blown up: wheels and panels fly about, the rest burns and smokes. */
export class Wreckage {
  public readonly group = new THREE.Group();
  private readonly parts: Part[] = [];
  private readonly fires: Fire[] = [];
  private readonly floors = new Map<Vehicle, THREE.Mesh>();
  private textures: { flame: THREE.Texture; cloud: THREE.Texture } | null = null;
  private readonly soot = new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.9, metalness: 0.2, side: THREE.DoubleSide });

  constructor(private readonly floor: (x: number, z: number) => number) {}

  public burning(v: Vehicle): boolean {
    return this.fires.some((f) => f.of === v && f.t < BURNS.fire);
  }

  public add(v: Vehicle): void {
    v.mesh.updateWorldMatrix(true, true);
    const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    const throwIt = (mesh: THREE.Object3D, out: number, r: number, own?: THREE.BufferGeometry): void => {
      const side = out + (Math.random() - 0.5) * 0.9, on = (Math.random() - 0.5) * 1.6, fast = 2.6 + Math.random() * 3.4;
      this.group.add(mesh);
      this.parts.push({
        mesh, r, own, left: REST, v: new THREE.Vector3((c * side + s * on) * fast, 5 + Math.random() * 4.5, (-s * side + c * on) * fast),
        spin: new THREE.Vector3(6 + Math.random() * 7, Math.random() * 4, Math.random() * 6),
      });
    };
    // Two of its own wheels come off
    v.wheels.forEach((w, i) => {
      if (v.spec.bike ? i !== 0 : i !== v.id % 2 && i !== 2 + (v.id % 2)) return;
      const copy = w.clone();
      w.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
      copy.position.y += 0.3;
      w.visible = false;
      throwIt(copy, i % 2 ? -1 : 1, v.wheelR * 0.5);
    });
    if (!v.spec.bike) {
      const w = v.spec.width;
      for (const [out, wide, long] of [[1, 0.72, 1], [-1, 0.72, 1], [0, w * 0.8, 1.05]] as const) {
        const geo = new THREE.BoxGeometry(wide, 0.05, long, 3, 1, 3), pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + Math.sin(pos.getX(i) * 4 + out) * 0.05 + Math.cos(pos.getZ(i) * 5) * 0.04);
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, this.soot);
        m.castShadow = true;
        m.position.set(v.x + c * out * w * 0.6 + (out ? 0 : s * 1.4), v.y + 0.9, v.z - s * out * w * 0.6 + (out ? 0 : c * 1.4));
        throwIt(m, out, 0.06, geo);
      }
    }
    if (!v.spec.bike) {
      // The models have no bottom: on its roof one would look into an empty shell
      const floor = new THREE.Mesh(new THREE.BoxGeometry(v.spec.width * 0.88, 0.16, v.spec.length * 0.9), this.soot);
      floor.position.y = 0.34;
      v.mesh.add(floor);
      this.floors.set(v, floor);
    }
    this.ignite(v);
  }

  /** It has been towed away: its wheels are back, and what lay about is gone. */
  public clear(v: Vehicle): void {
    if (v.wreck === undefined) return;
    for (const w of v.wheels) w.visible = true;
    for (const f of this.fires) if (f.of === v) this.quench(f);
    const floor = this.floors.get(v);
    floor?.removeFromParent();
    floor?.geometry.dispose();
    this.floors.delete(v);
  }

  private quench(f: Fire): void {
    f.of = null;
    for (const t of f.tongues) t.sprite.visible = false;
  }

  private ignite(v: Vehicle): void {
    this.textures ??= { flame: drop(true), cloud: drop(false) };
    let f = this.fires.find((q) => !q.of);
    if (!f && this.fires.length < FIRES) {
      const tongues = Array.from({ length: FLAMES + CLOUDS }, (_, i): Tongue => {
        const dark = i >= FLAMES;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dark ? this.textures!.cloud : this.textures!.flame, color: dark ? 0x26231f : 0xffa040, transparent: true, depthWrite: false }));
        sprite.renderOrder = dark ? 1 : 2;
        this.group.add(sprite);
        return { sprite, t: 9, life: 0, x: 0, z: 0, size: 1, dark };
      });
      this.fires.push((f = { of: null, t: 0, tongues }));
    }
    // More than that at once: the oldest goes out
    f ??= this.fires.reduce((a, b) => (a.t > b.t ? a : b));
    Object.assign(f, { of: v, t: 0 });
    f.tongues.forEach((t, i) => Object.assign(t, { t: 0, life: t.dark ? 0.35 * (i - FLAMES) : 0.08 * i, size: 0 }));
  }

  public update(dt: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i], at = p.mesh.position, ground = this.floor(at.x, at.z) + p.r;
      p.left -= dt;
      if (p.left <= 0) {
        this.parts.splice(i, 1);
        this.group.remove(p.mesh);
        p.own?.dispose();
        continue;
      }
      if (at.y <= ground && p.v.lengthSq() < 0.5) continue;
      p.v.y -= G * dt;
      at.addScaledVector(p.v, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      if (at.y > ground) continue;
      at.y = ground;
      p.v.set(p.v.x * 0.5, Math.abs(p.v.y) * 0.32, p.v.z * 0.5);
      p.spin.multiplyScalar(0.5);
      if (p.v.y > 0.9) continue;
      // Lies flat: a panel on its face, a wheel on its side
      p.v.set(0, 0, 0);
      p.mesh.rotation.set(0, p.mesh.rotation.y, p.own ? 0 : Math.PI / 2);
    }
    for (const f of this.fires) if (f.of) this.burn(f, f.of, dt);
  }

  private burn(f: Fire, v: Vehicle, dt: number): void {
    f.t += dt;
    if (f.t > BURNS.smoke + 6) return this.quench(f);
    const { x, z } = v.mesh.position, wide = v.spec.width * 0.42, long = v.spec.length * 0.34, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    // The middle of the machine, whichever way up it lies
    const middle = v.y + (v.mesh.position.y - v.y) * (v.tossed && v.tossed.t < v.tossed.time ? 1 : 0.35), big = v.spec.bike ? 0.5 : 1;
    const strong = Math.min(1, Math.max(0, (BURNS.fire - f.t) / 8));
    for (const t of f.tongues) {
      t.t += dt;
      if (t.t >= t.life) {
        const on = t.dark ? f.t < BURNS.smoke : f.t < BURNS.fire;
        const a = (Math.random() - 0.5) * 2 * long, b = (Math.random() - 0.5) * 2 * wide;
        Object.assign(t, { t: 0, life: t.dark ? 2 + Math.random() * 0.8 : 0.4 + Math.random() * 0.4, x: x + s * a + c * b, z: z + c * a - s * b, size: on ? big * (0.8 + Math.random() * 0.7) : 0 });
      }
      const k = Math.min(1, t.t / (t.life || 1)), m = t.sprite.material;
      t.sprite.visible = t.size > 0;
      if (!t.sprite.visible) continue;
      if (t.dark) {
        t.sprite.position.set(t.x + k * 1.1, middle + 1.5 * big + k * 5.2, t.z + k * 0.5);
        t.sprite.scale.setScalar(t.size * (1.3 + k * 3.2));
        m.opacity = 0.8 * Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k);
      } else {
        const high = t.size * (0.6 + strong * 1.1);
        t.sprite.position.set(t.x, middle + 0.55 * big + high * (0.3 + k * 0.7), t.z);
        t.sprite.scale.set(high * (1.25 - k * 0.6), high * (1.5 + k * 0.7), 1);
        m.color.copy(CORE).lerp(EDGE, k);
        m.opacity = Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) * 0.95;
      }
    }
  }
}
