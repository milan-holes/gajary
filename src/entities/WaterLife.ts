import * as THREE from 'three';
import type { AreaData } from '../types';
import type { GajaryWorld } from '../world/GajaryWorld';
import { CAST, LANDING, lengthOf, type Fishing } from '../gameplay/Fishing';
import { WATER_LEVEL, type Lakes } from '../world/Lakes';
import { Ripples } from '../world/Water';
import { bent, fishShape, floatShape, GUIDES, handleShape, reelShape, ROD, rodShape } from './FishModels';
import type { RodPose } from './Humanoid';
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
  /** The blank as drawn and as built, for bending it. */
  private readonly blank: THREE.Mesh;
  private readonly straight: Float32Array;
  private readonly handle: THREE.Mesh;
  private readonly line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly float: THREE.Mesh;
  private readonly boot: THREE.Mesh;
  private readonly wet = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 55, specular: 0x4a5258 });
  private readonly preys = new Map<string, THREE.Mesh>();
  /** Angle of the rod above the horizon, how much it bends, and how far the handle has been turned; all of them follow softly. */
  private raised = 0.4;
  private load = 0;
  private wound = 0;
  private readonly left = new THREE.Vector3();

  constructor(world: GajaryWorld) {
    this.lakes = world.lakes;
    // Dark backs just below the surface, seen from above
    const back = join([leaf([[0, 0, 0.34], [0.09, 0, 0.12], [0.07, 0, -0.12], [0, 0, -0.3], [-0.07, 0, -0.12], [-0.09, 0, 0.12]]), leaf([[0, 0, -0.26], [0.1, 0, -0.46], [0, 0, -0.38], [-0.1, 0, -0.46]])]);
    this.shadows = new Copies(back, new THREE.MeshBasicMaterial({ color: 0x0c1412, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }), FISH + 1);
    this.leaping = new Copies(fishShape('Plotica'), this.solid, 6);
    this.float = new THREE.Mesh(floatShape(), this.solid);
    this.blank = new THREE.Mesh(rodShape(), this.solid);
    this.straight = Float32Array.from(this.blank.geometry.attributes.position.array);
    this.blank.frustumCulled = false;
    this.handle = new THREE.Mesh(handleShape(), this.solid);
    this.handle.position.set(0.018, -0.088, -0.012);
    this.rod.add(this.blank, new THREE.Mesh(reelShape(), this.solid), this.handle);
    this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE * 3), 3)), new THREE.LineBasicMaterial({ color: 0xe8edf0, transparent: true, opacity: 0.55 }));
    this.line.frustumCulled = false;
    this.boot = new THREE.Mesh(join([stick([0, 0, 0], [0, 0.3, 0], 0.07, 0.08, 0x2c2620, 8), blob(0.07, 0.06, 0.15, [0, 0, 0.08], 0x231e19), stick([0, 0.27, 0], [0, 0.31, 0], 0.086, 0.086, 0x4a3f34, 8)]), this.solid);
    this.group.add(this.ripples.group, this.shadows.mesh, this.leaping.mesh, this.rod, this.line, this.float, this.boot);
    this.rod.visible = this.line.visible = this.float.visible = this.boot.visible = false;
  }

  /** `hand`: where the hands of the angler are. Returns how they have to hold the rod. */
  public update(dt: number, player: Angler & { swimming: boolean }, fishing: Fishing, reeling: boolean, light: number, leapt: (distance: number) => void): RodPose | null {
    this.ripples.update(dt, light);
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.6;
      const near = this.lakes.waters.map((w) => ({ w, d: Math.hypot(w.cx - player.x, w.cz - player.z) - 40 })).sort((a, b) => a.d - b.d)[0];
      const pond = near && near.d < 90 && !(this.lakes.frozen && this.lakes.still(near.w)) ? near.w : null;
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
    this.shadows.begin();
    this.swim(dt, player, leapt);
    const pose = this.tackle(dt, player, fishing, reeling);
    this.shadows.end();
    return pose;
  }

  private swim(dt: number, player: { x: number; z: number; swimming: boolean }, leapt: (distance: number) => void): void {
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
        M.compose(P.set(f.x, WATER_LEVEL - 0.2 + 3.1 * t * (1 - t), f.z), Q.setFromEuler(E.set((t - 0.5) * 2.1, f.yaw, 0, 'YXZ')), S.setScalar(f.size * 0.36));
        this.leaping.put(M, C.setHex(0xffffff));
        if (t >= 1) {
          f.leap = -1;
          this.ripples.add(f.x, f.z, 1 + f.size * 0.7, 1.9);
        }
        continue;
      }
      M.compose(P.set(f.x, WATER_LEVEL + 0.012, f.z), Q.setFromEuler(E.set(0, f.yaw + wag, 0, 'YXZ')), S.setScalar(f.size * 0.55));
      this.shadows.put(M, C.setHex(0xffffff));
    }
    this.leaping.end();
  }

  /** The model of a kind of fish, built when the first one is caught. */
  private model(kind: string): THREE.Mesh {
    let m = this.preys.get(kind);
    if (!m) {
      this.preys.set(kind, (m = new THREE.Mesh(fishShape(kind), this.wet)));
      m.castShadow = true;
      m.visible = false;
      this.group.add(m);
    }
    return m;
  }

  private tackle(dt: number, player: Angler, fishing: Fishing, reeling: boolean): RodPose | null {
    const on = fishing.active, { phase, left, at, prey } = fishing, shown = phase === 'landing';
    this.rod.visible = this.line.visible = on;
    this.float.visible = on && phase !== 'fight' && !shown;
    this.boot.visible = shown && prey?.species.price === 0;
    for (const m of this.preys.values()) m.visible = false;
    if (!on) {
      this.raised = 0.4;
      this.load = 0;
      return null;
    }
    const now = performance.now() / 1000, fight = phase === 'fight';
    // Cast: slowly back over the shoulder, then whipped forward; the float leaves at the end of the whip
    const cast = phase === 'cast' ? 1 - Math.max(0, left / CAST) : 1, swing = cast < 0.45 ? THREE.MathUtils.smoothstep(cast, 0, 0.42) : Math.max(0, 1 - (cast - 0.45) / 0.13);
    const flown = Math.max(0, (cast - 0.53) / 0.47);
    const { tension } = fishing;
    // Pumping: up with the rod, then down while winding in
    const goal = phase === 'cast' ? 0.42 + swing * 1.75 : fight ? 0.95 + (fishing.running ? -0.2 : Math.sin(now * 1.5) * 0.14) : shown ? 0.02 : phase === 'bite' ? 0.36 : 0.3;
    this.raised += (goal - this.raised) * Math.min(1, dt * (phase === 'cast' ? 26 : 5));
    const load = phase === 'cast' ? (cast > 0.43 && cast < 0.6 ? -0.55 : swing * 0.12) : fight ? Math.min(1.1, tension * 1.05) + (fishing.running ? Math.sin(now * 23) * 0.03 : 0) : phase === 'bite' ? 0.13 + Math.abs(Math.sin(now * 11)) * 0.1 : fishing.nibbling ? 0.05 : 0.02;
    this.load += (load - this.load) * Math.min(1, dt * 14);
    const winding = fight && reeling && !shown;
    if (winding) this.wound += dt * (fishing.running ? 4 : 11);

    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    if (shown) this.rod.position.set(player.x - c * 0.62 + s * 0.1, player.y + 0.1, player.z + s * 0.62 + c * 0.1);
    else player.hand('R', this.rod.position);
    this.rod.rotation.set(-this.raised, player.yaw, 0, 'YXZ');
    this.handle.rotation.x = this.wound;
    this.bend();
    this.rod.updateMatrixWorld(true);
    const [down, back] = bent(ROD, this.load), tip = P.set(0, down - 0.008, ROD + back).applyMatrix4(this.rod.matrixWorld), end = V;

    if (shown) this.present(player, fishing, now, end);
    else if (fight) {
      // The fish itself is only a shadow under the surface; what it is shows when it is out
      end.set(at.x, WATER_LEVEL - 0.03, at.z);
      const long = lengthOf(prey!), yaw = fishing.running ? player.yaw + Math.sin(now * 1.9) * 0.7 : Math.atan2(player.x - at.x, player.z - at.z) + Math.sin(now * 2.3) * 0.5;
      M.compose(P2.set(at.x, WATER_LEVEL + 0.012, at.z), Q.setFromEuler(E.set(0, yaw + Math.sin(now * (fishing.running ? 17 : 8)) * 0.14, 0, 'YXZ')), S.setScalar(Math.max(0.25, long * 1.2)));
      this.shadows.put(M, C.setHex(0xffffff));
      if (Math.random() < dt * (fishing.running ? 9 : 2.5)) this.ripples.add(at.x, at.z, 0.5 + long * (fishing.running ? 1.6 : 0.8), 1.2);
    } else if (phase === 'cast') {
      // In a flat arc, the line behind it
      const k = flown * (2 - flown);
      end.set(tip.x + (at.x - tip.x) * k, tip.y - 0.55 * (1 - flown) + (WATER_LEVEL - tip.y) * flown ** 2 + Math.sin(flown * Math.PI) * 1.5, tip.z + (at.z - tip.z) * k);
      this.float.position.copy(end);
      this.float.rotation.set(flown > 0 && flown < 1 ? 1.1 : 0, player.yaw, 0, 'YXZ');
    } else {
      // The float stands in the water, trembles when something plays with the bait, and is pulled under and aside by a bite
      const bite = phase === 'bite', nibble = fishing.nibbling, drag = bite ? 0.12 + Math.sin(now * 3) * 0.1 : 0;
      const y = bite ? -0.13 - Math.abs(Math.sin(now * 6)) * 0.12 : nibble ? -0.035 - Math.abs(Math.sin(now * 13)) * 0.03 : Math.sin(now * 1.7) * 0.008;
      end.set(at.x + s * drag, WATER_LEVEL + y, at.z + c * drag);
      this.float.position.copy(end);
      this.float.rotation.set(bite ? 0.55 : Math.sin(now * 1.3) * 0.05 + (nibble ? Math.sin(now * 13) * 0.09 : 0), player.yaw, Math.sin(now * 1.1) * 0.05, 'YXZ');
      if (Math.random() < dt * (bite ? 6 : nibble ? 4 : 0)) this.ripples.add(at.x, at.z, bite ? 0.6 : 0.28, 0.9);
    }
    // Through the guides to the tip, and from there to float or fish; a loose line sags until it lies on the water
    const pos = this.line.geometry.attributes.position as THREE.BufferAttribute;
    const slack = phase === 'cast' ? 0.25 * (1 - flown) : fight ? Math.max(0, 0.35 - tension) * 1.6 : phase === 'bite' ? 0.35 : 0.75;
    pos.setXYZ(0, ...L.set(0, -0.06, 0.07).applyMatrix4(this.rod.matrixWorld).toArray());
    GUIDES.forEach((z, i) => {
      const [y, b] = bent(z, this.load);
      pos.setXYZ(i + 1, ...L.set(0, y - 0.018, z + b).applyMatrix4(this.rod.matrixWorld).toArray());
    });
    const first = GUIDES.length + 1;
    for (let i = first; i < LINE; i++) {
      const t = (i - first) / (LINE - 1 - first), y = tip.y + (end.y - tip.y) * t - Math.sin(t * Math.PI) * slack;
      // The rest of it lies on the ground with the rod
      if (shown) pos.setXYZ(i, tip.x, tip.y, tip.z);
      else pos.setXYZ(i, tip.x + (end.x - tip.x) * t, Math.max(y, Math.min(end.y, WATER_LEVEL) + 0.006), tip.z + (end.z - tip.z) * t);
    }
    pos.needsUpdate = true;
    // Knob of the crank, or the cork in front of the reel
    if (winding) this.handle.localToWorld(this.left.set(0.06, 0.045, 0));
    else this.rod.localToWorld(this.left.set(0.01, -0.015, 0.2));
    return { strain: fight ? Math.min(1, tension) : 0, swing, left: this.left, present: shown };
  }

  /** Bends the blank downwards, seen from the hand; the line does the pulling. */
  private bend(): void {
    const pos = this.blank.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const z = this.straight[i * 3 + 2], [y, b] = bent(z, this.load);
      pos.setY(i, this.straight[i * 3 + 1] + y);
      pos.setZ(i, z + b);
    }
    pos.needsUpdate = true;
  }

  /** Out of the water and across both hands, where it still beats its tail. */
  private present(player: Angler, fishing: Fishing, now: number, end: THREE.Vector3): void {
    const { at, left } = fishing, prey = fishing.prey!, long = lengthOf(prey), t = Math.min(1, (LANDING - left) / 0.55), fish = prey.species.price > 0;
    const it = fish ? this.model(prey.species.sk) : this.boot;
    // On top of the palms, small ones on one of them
    player.hand('L', end).lerp(player.hand('R', L), long < 0.42 ? 0.95 : 0.5);
    end.y += fish ? 0.035 + long * 0.1 : 0.05;
    end.x += Math.sin(player.yaw) * 0.05;
    end.z += Math.cos(player.yaw) * 0.05;
    end.set(at.x + (end.x - at.x) * t, WATER_LEVEL + (end.y - WATER_LEVEL) * t + Math.sin(t * Math.PI) * 0.35, at.z + (end.z - at.z) * t);
    it.visible = true;
    it.position.copy(end);
    it.scale.setScalar(fish ? long : 1);
    // It beats in fits, less and less
    const beat = Math.max(0, Math.sin(now * 2.6)) ** 3 * Math.min(1, left / LANDING + 0.2);
    it.rotation.set(Math.sin(now * 21) * 0.05 * beat, player.yaw + (fish ? Math.PI / 2 : 0.7) + Math.sin(now * 24) * 0.16 * beat, 0, 'YXZ');
  }
}

/** Points of the fishing line. */
const LINE = 24;

/** Whoever holds the rod. */
interface Angler {
  x: number;
  y: number;
  z: number;
  yaw: number;
  hand(side: 'L' | 'R', out: THREE.Vector3): THREE.Vector3;
}

const P2 = new THREE.Vector3(), L = new THREE.Vector3();
const M = new THREE.Matrix4(), P = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
