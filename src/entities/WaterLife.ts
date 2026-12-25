import * as THREE from 'three';
import type { AreaData } from '../types';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Fishing } from '../gameplay/Fishing';
import { WATER_LEVEL, type Lakes } from '../world/Lakes';
import { Ripples } from '../world/Water';
import { blob, Copies, join, leaf, stick } from './Shapes';

interface Fish {
  x: number;
  z: number;
  yaw: number;
  size: number;
  to: { x: number; z: number };
  hurry: number;
  /** Seconds since it left the water; below 0 it swims. */
  leap: number;
}

const FISH = 26;
/** One leap out of the water, in seconds. */
const LEAP = 0.75;

const fishShape = (): THREE.BufferGeometry => join([
  blob(0.07, 0.13, 0.32, [0, 0, 0]), leaf([[0, 0, -0.27], [0, 0.15, -0.46], [0, 0, -0.4], [0, -0.15, -0.46]]),
  leaf([[0, 0.1, 0.1], [0, 0.2, -0.06], [0, 0.1, -0.14]]), blob(0.012, 0.012, 0.012, [0.055, 0.03, 0.22], 0x101010, 5), blob(0.012, 0.012, 0.012, [-0.055, 0.03, 0.22], 0x101010, 5),
]);

/** Fish in the pond next to the player, rings on the water, and the rod with its line and float. */
export class WaterLife {
  public readonly group = new THREE.Group();
  public readonly ripples = new Ripples(WATER_LEVEL);
  private readonly solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private readonly shadows: Copies;
  private readonly leaping: Copies;
  private readonly lakes: Lakes;
  private pond: AreaData | null = null;
  private fish: Fish[] = [];
  private tick = 0;
  private nextLeap = 3;

  private readonly rod = new THREE.Group();
  private readonly line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly float: THREE.Mesh;
  private readonly prey: THREE.Mesh;
  private readonly boot: THREE.Mesh;
  private readonly preyColour = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  constructor(world: GajaryWorld) {
    this.lakes = world.lakes;
    // Dark backs just below the surface, seen from above
    const back = join([leaf([[0, 0, 0.34], [0.09, 0, 0.12], [0.07, 0, -0.12], [0, 0, -0.3], [-0.07, 0, -0.12], [-0.09, 0, 0.12]]), leaf([[0, 0, -0.26], [0.1, 0, -0.46], [0, 0, -0.38], [-0.1, 0, -0.46]])]);
    this.shadows = new Copies(back, new THREE.MeshBasicMaterial({ color: 0x0c1412, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }), FISH);
    this.leaping = new Copies(fishShape(), this.solid, 6);
    this.float = new THREE.Mesh(join([blob(0.05, 0.05, 0.05, [0, 0.02, 0], 0xf2f0ea), blob(0.052, 0.035, 0.052, [0, 0.045, 0], 0xd3262c), stick([0, 0.05, 0], [0, 0.17, 0], 0.008, 0.006, 0xd3262c)]), this.solid);
    this.rod.add(new THREE.Mesh(join([stick([0, 0, -0.35], [0, 0, 0.25], 0.017, 0.015, 0x2a201a), stick([0, 0, 0.25], [0, 0, 2.5], 0.011, 0.004, 0x6b4a22), blob(0.045, 0.045, 0.03, [0, -0.06, 0.12], 0x8d9296)]), this.solid));
    this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xe8edf0, transparent: true, opacity: 0.7 }));
    this.line.frustumCulled = false;
    this.prey = new THREE.Mesh(fishShape(), this.preyColour);
    this.boot = new THREE.Mesh(join([stick([0, 0, 0], [0, 0.3, 0], 0.07, 0.08, 0x2c2620, 8), blob(0.07, 0.06, 0.15, [0, 0, 0.08], 0x231e19), stick([0, 0.27, 0], [0, 0.31, 0], 0.086, 0.086, 0x4a3f34, 8)]), this.solid);
    this.group.add(this.ripples.group, this.shadows.mesh, this.leaping.mesh, this.rod, this.line, this.float, this.prey, this.boot);
    this.rod.visible = this.line.visible = this.float.visible = this.prey.visible = this.boot.visible = false;
  }

  /** `strain` of the rod for the pose of the one who holds it. */
  public update(dt: number, player: { x: number; y: number; z: number; yaw: number; swimming: boolean }, fishing: Fishing, light: number, leapt: (distance: number) => void): number {
    this.ripples.update(dt, light);
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.6;
      const near = this.lakes.waters.map((w) => ({ w, d: Math.hypot(w.cx - player.x, w.cz - player.z) - 40 })).sort((a, b) => a.d - b.d)[0];
      const pond = near && near.d < 90 ? near.w : null;
      if (pond !== this.pond) {
        this.pond = pond;
        this.fish = [];
        if (pond) {
          const xs = pond.pts.map((p) => p[0]), zs = pond.pts.map((p) => p[1]);
          const room = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs));
          for (let i = 0; i < Math.min(FISH, 4 + room / 160); i++) this.fish.push({ ...this.lakes.somewhere(pond, Math.random), yaw: Math.random() * 6.28, size: 0.6 + Math.random() ** 2 * 1.3, to: this.lakes.somewhere(pond, Math.random), hurry: 0, leap: -1 });
        }
      }
    }
    this.swim(dt, player, leapt);
    return this.tackle(dt, player, fishing);
  }

  private swim(dt: number, player: { x: number; z: number; swimming: boolean }, leapt: (distance: number) => void): void {
    this.shadows.begin();
    this.leaping.begin();
    this.nextLeap -= dt;
    for (const [i, f] of this.fish.entries()) {
      const d = Math.hypot(f.x - player.x, f.z - player.z);
      if (player.swimming && d < 4 && !f.hurry) {
        f.hurry = 2.5;
        f.to = this.lakes.somewhere(this.pond!, Math.random);
      }
      f.hurry = Math.max(0, f.hurry - dt);
      const dx = f.to.x - f.x, dz = f.to.z - f.z;
      if (Math.hypot(dx, dz) < 1) f.to = this.lakes.somewhere(this.pond!, Math.random);
      const turn = Math.atan2(dx, dz) - f.yaw;
      f.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * (f.hurry ? 5 : 1.1));
      const pace = f.hurry ? 2.6 : 0.35;
      // Never onto the bank
      const nx = f.x + Math.sin(f.yaw) * pace * dt, nz = f.z + Math.cos(f.yaw) * pace * dt;
      if (this.lakes.under(nx, nz) && this.lakes.toShore(nx, nz) > 0.6) [f.x, f.z] = [nx, nz];
      else f.yaw += dt * 3;
      if (f.leap < 0 && this.nextLeap <= 0 && d < 45 && i === Math.floor(Math.random() * this.fish.length)) {
        f.leap = 0;
        this.nextLeap = 4 + Math.random() * 9;
        this.ripples.add(f.x, f.z, 0.7 + f.size * 0.4);
        leapt(d);
      }
      const wag = Math.sin(performance.now() * 0.006 * (f.hurry ? 3 : 1) + i) * 0.16;
      if (f.leap >= 0) {
        f.leap += dt;
        const t = f.leap / LEAP;
        f.x += Math.sin(f.yaw) * dt;
        f.z += Math.cos(f.yaw) * dt;
        M.compose(P.set(f.x, WATER_LEVEL - 0.2 + 3.1 * t * (1 - t), f.z), Q.setFromEuler(E.set((t - 0.5) * 2.1, f.yaw, 0, 'YXZ')), S.setScalar(f.size));
        this.leaping.put(M, C.setHex(0x9fa58c));
        if (t >= 1) {
          f.leap = -1;
          this.ripples.add(f.x, f.z, 1 + f.size * 0.7, 1.9);
        }
        continue;
      }
      M.compose(P.set(f.x, WATER_LEVEL + 0.012, f.z), Q.setFromEuler(E.set(0, f.yaw + wag, 0, 'YXZ')), S.setScalar(f.size));
      this.shadows.put(M, C.setHex(0xffffff));
    }
    this.shadows.end();
    this.leaping.end();
  }

  private tackle(dt: number, player: { x: number; y: number; z: number; yaw: number }, fishing: Fishing): number {
    const on = fishing.active, { phase, left, at, prey } = fishing;
    this.rod.visible = this.line.visible = on;
    this.float.visible = on && phase !== 'landing';
    this.prey.visible = phase === 'landing' && prey !== null && prey.species.price > 0;
    this.boot.visible = phase === 'landing' && prey?.species.price === 0;
    if (!on) return 0;
    const now = performance.now() / 1000;
    const strain = phase === 'bite' ? 0.5 + Math.sin(now * 30) * 0.2 : phase === 'landing' ? 0.9 : phase === 'cast' ? Math.max(0, left / 0.7) * -0.9 : 0;
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    // The right hand is on the side of -x
    this.rod.position.set(player.x + s * 0.5 - c * 0.12, player.y + 1.14, player.z + c * 0.5 + s * 0.12);
    this.rod.rotation.set(-(0.42 + (phase === 'landing' ? 0.55 : phase === 'bite' ? -0.22 : 0) - (phase === 'cast' ? strain : 0)), player.yaw, 0, 'YXZ');
    this.rod.updateMatrixWorld(true);
    const tip = P.set(0, 0, 2.5).applyMatrix4(this.rod.matrixWorld);
    const end = V;
    if (phase === 'landing') {
      // Out of the water and to the angler
      const t = Math.min(1, (2.6 - left) / 0.8);
      end.set(at.x + (tip.x - at.x) * t, WATER_LEVEL + (tip.y - 0.75 - WATER_LEVEL) * t + Math.sin(t * Math.PI) * 0.5, at.z + (tip.z - at.z) * t);
      const it = prey!.species.price ? this.prey : this.boot;
      const size = prey!.species.price ? Math.min(2.6, Math.cbrt(prey!.kg) * 0.95) : 1;
      it.scale.setScalar(size);
      this.preyColour.color.setHex(prey!.species.colour);
      it.position.set(end.x, end.y - 0.3 * size, end.z);
      it.rotation.set(prey!.species.price ? -Math.PI / 2 : 0, now * 2, Math.sin(now * 17) * 0.25, 'YXZ');
    } else {
      const flown = phase === 'cast' ? 1 - Math.max(0, left / 0.7) : 1;
      const dip = phase === 'bite' ? -0.09 - Math.abs(Math.sin(now * 14)) * 0.05 : Math.sin(now * 2.1) * 0.012;
      end.set(tip.x + (at.x - tip.x) * flown, WATER_LEVEL + dip + (1 - flown) * (tip.y - WATER_LEVEL) + Math.sin(flown * Math.PI) * 1.6, tip.z + (at.z - tip.z) * flown);
      this.float.position.copy(end);
      if (phase === 'bite' && Math.random() < dt * 6) this.ripples.add(at.x, at.z, 0.6, 0.9);
      else if (phase === 'wait' && Math.random() < dt * 0.35) this.ripples.add(at.x, at.z, 0.35, 1.1);
    }
    const pos = this.line.geometry.attributes.position as THREE.BufferAttribute;
    const slack = phase === 'wait' ? 0.45 : 0.08;
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      pos.setXYZ(i, tip.x + (end.x - tip.x) * t, tip.y + (end.y - tip.y) * t - Math.sin(t * Math.PI) * slack, tip.z + (end.z - tip.z) * t);
    }
    pos.needsUpdate = true;
    return Math.max(0, strain);
  }
}

const M = new THREE.Matrix4(), P = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
