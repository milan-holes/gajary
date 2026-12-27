import * as THREE from 'three';
import { blob, join, leaf, paint, stick } from '../entities/Shapes';

/**
 * The kľakanica: in the folklore of Moravia and western Slovakia a bogey who goes about after the evening bell and catches those who are still outside. The entry in
 * Encyclopaedia Beliana could not be read; the source found says nothing about her looks, so figure, speed and what she does with her catch are invented.
 */
export type Mood = 'none' | 'hunting' | 'waiting' | 'leaving';

/** Share of the nights she comes, and between which hours. */
export const NIGHTLY = 0.4, FROM = 0.2, TILL = 3.2;
/** m/s: faster than walking (5.6), slower than running (10.5). She tires of it after so many seconds, or of waiting before a door. */
export const PACE = 7.4, PATIENCE = 75, AT_DOOR = 9;
/** Metres: where she appears, where she lays hands on somebody, and where she has lost them. */
const APPEARS = 34, CATCHES = 1.25, LOST = 95;

export interface Prey {
  x: number;
  z: number;
  yaw: number;
  /** Outside and on foot; a room, a car or the bus is a refuge. */
  outside: boolean;
  /** Playing, on a mission or in custody: she does not come. */
  busy: boolean;
}

/** `null`: this night she stays away. Otherwise the hour at which she comes. */
export const appointment = (rand: () => number): number | null => (rand() < NIGHTLY ? FROM + rand() * 2 : null);
/** One night has one number, before and after midnight. */
export const nightOf = (day: number, hour: number): number => (hour < 12 ? day - 1 : day);

export class Klakanica {
  public readonly group = new THREE.Group();
  public mood: Mood = 'none';
  public x = 0;
  public z = 0;
  private night = NaN;
  private hour: number | null = null;
  private hunt = 0;
  private door = 0;
  private time = 0;
  private fade = 0;
  private veil: THREE.Mesh | null = null;
  private readonly cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, emissive: 0x1c2230 });
  private readonly glow = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, fog: false });
  private arms: THREE.Object3D[] = [];

  constructor(private readonly on: { comes(): void; caught(): void; gone(escaped: boolean): void; wail(distance: number): void }, private readonly rand: () => number = Math.random) {
    this.group.visible = false;
  }

  /** Dark cloth down to the ground in tatters, a hood without a face, long pale hands. Built when she comes for the first time. */
  private build(): void {
    const N = 18, H = 9, rows: [number, number][] = [[0.52, 0.12], [0.44, 0.35], [0.35, 0.7], [0.29, 1.05], [0.27, 1.3], [0.29, 1.5], [0.2, 1.66], [0.185, 1.8], [0.16, 1.95], [0.02, 2.06]];
    const at = (r: number, i: number): [number, number, number] => {
      const [w, y] = rows[r], a = (i / N) * Math.PI * 2, fold = 1 + Math.sin(i * 2.6) * 0.1 * (1 - r / H), rag = r === 0 ? Math.abs(Math.sin(i * 7.3)) * 0.22 - 0.1 : 0;
      return [Math.sin(a) * w * fold, y + rag, Math.cos(a) * w * fold * 0.85 - (r > 6 ? 0.02 : 0)];
    };
    const parts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < H; r++) for (let i = 0; i < N; i++) {
      // The hood is open in front
      if (r === 7 && (i === 0 || i === N - 1)) continue;
      parts.push(leaf([at(r, i), at(r, i + 1), at(r + 1, i + 1), at(r + 1, i)], r > 5 ? 0x17161c : i % 3 ? 0x1f1e26 : 0x2a2833));
    }
    parts.push(blob(0.13, 0.16, 0.1, [0, 1.84, 0.01], 0x050506, 10), stick([0, 1.42, 0.2], [0, 0.75, 0.34], 0.07, 0.02, 0x3a3640, 6));
    // A string of bones or keys at the belt: she rattles
    for (let i = 0; i < 5; i++) parts.push(stick([-0.12 + i * 0.06, 1.12, 0.29], [-0.13 + i * 0.065, 0.96 - (i % 2) * 0.04, 0.33], 0.009, 0.012, 0xc9bfa5, 5));
    this.veil = new THREE.Mesh(join(parts), this.cloth);
    this.veil.castShadow = true;
    const arm = join([
      stick([0, 0, 0], [0, -0.05, 0.36], 0.09, 0.12, 0x1f1e26, 9), stick([0, -0.05, 0.34], [0, -0.08, 0.56], 0.028, 0.02, 0xb9b6a8, 6), paint(new THREE.SphereGeometry(0.035, 7, 5).scale(1, 0.5, 1.2).translate(0, -0.08, 0.58), 0xb9b6a8),
      ...[-1.5, -0.5, 0.5, 1.5].map((k) => stick([k * 0.014, -0.08, 0.6], [k * 0.03, -0.12, 0.76], 0.008, 0.003, 0xb9b6a8, 4)),
    ]);
    this.arms = [-1, 1].map((s) => {
      const m = new THREE.Mesh(arm, this.cloth);
      m.position.set(s * 0.24, 1.46, 0.05);
      this.group.add(m);
      return m;
    });
    const eyes = new THREE.Mesh(join([blob(0.014, 0.009, 0.008, [0.045, 1.86, 0.108], 0xffffff, 6), blob(0.014, 0.009, 0.008, [-0.045, 1.86, 0.108], 0xffffff, 6)]), this.glow);
    this.group.add(this.veil, eyes);
  }

  /** She stands here now. */
  public appear(x: number, z: number): void {
    if (!this.veil) this.build();
    Object.assign(this, { x, z, mood: 'hunting', hunt: 0, door: 0, fade: 0 });
    this.group.visible = true;
    this.on.comes();
  }

  private leave(escaped: boolean): void {
    this.mood = 'leaving';
    this.on.gone(escaped);
  }

  /** Something else is happening to the player: she simply is not there any more. */
  public vanish(): void {
    this.mood = 'none';
    this.group.visible = false;
  }

  public update(dt: number, day: number, hour: number, me: Prey): void {
    const night = nightOf(day, hour);
    if (night !== this.night) {
      this.night = night;
      this.hour = appointment(this.rand);
    }
    if (this.mood === 'none') {
      if (this.hour === null || hour < this.hour || hour > TILL || !me.outside || me.busy) return;
      this.hour = null;
      // Behind the back
      return this.appear(me.x - Math.sin(me.yaw) * APPEARS, me.z - Math.cos(me.yaw) * APPEARS);
    }
    this.time += dt;
    this.fade += ((this.mood === 'leaving' ? 0 : 1) - this.fade) * Math.min(1, dt * 1.5);
    const dx = me.x - this.x, dz = me.z - this.z, d = Math.hypot(dx, dz) || 1;
    if (this.mood === 'leaving') {
      if (this.fade < 0.04) this.vanish();
    } else if (me.busy) this.leave(true);
    else {
      this.hunt += dt;
      this.mood = me.outside ? 'hunting' : 'waiting';
      this.door = me.outside ? 0 : this.door + dt;
      if (this.hunt > PATIENCE || this.door > AT_DOOR || d > LOST || (hour > 4 && hour < 20)) this.leave(true);
      else if (me.outside && d < CATCHES) {
        this.vanish();
        return this.on.caught();
      } else {
        // Walls are no hindrance to her, but she never crosses a threshold
        const v = d < (me.outside ? 0 : 5) ? 0 : PACE * Math.min(1, 0.35 + this.hunt / 4);
        this.x += (dx / d) * v * dt;
        this.z += (dz / d) * v * dt;
        if (Math.floor(this.hunt / 6) !== Math.floor((this.hunt - dt) / 6)) this.on.wail(d);
      }
    }
    this.group.position.set(this.x, 0.12 + Math.sin(this.time * 1.7) * 0.07, this.z);
    this.group.rotation.set(0.16, Math.atan2(dx, dz), Math.sin(this.time * 2.3) * 0.05, 'YXZ');
    this.cloth.opacity = this.fade;
    this.glow.opacity = this.fade;
    // Arms rise the nearer she is
    const reach = THREE.MathUtils.clamp(1 - (d - 3) / 14, 0, 1);
    this.arms.forEach((o, i) => o.rotation.set(1.1 - reach * 1.15 + Math.sin(this.time * 3 + i * 2) * 0.12, (i ? -1 : 1) * 0.12, 0));
    this.veil!.scale.set(1 + Math.sin(this.time * 3.1) * 0.035, 1, 1 + Math.sin(this.time * 2.3 + 1) * 0.05);
  }
}
