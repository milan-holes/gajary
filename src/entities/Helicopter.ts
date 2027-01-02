import * as THREE from 'three';
import { blob, join, leaf, paint, stick, type P3 } from './Shapes';
import type { Vehicle } from './VehicleSystem';

/**
 * A light four-seat helicopter: its size is that of the machines flying schools use (fuselage about 9 m, main rotor about 10 m, from general knowledge, not measured), its
 * look is our own. That one stands unlocked at the airport of Bratislava is invented, a wish of the user.
 */
export const HELI = { width: 2.1, length: 8.9, height: 3.1 };
/** Where the pilot sits, on the floor of the cabin. */
export const PILOT = { x: 0.34, y: 0.42, z: 1.05 };
const { clamp } = THREE.MathUtils;
const MAST = { y: 2.9, z: 0.15 }, TAIL = { x: 0.24, y: 2.02, z: -5.45 };
const WHITE = 0xffffff, DARK = 0x24282c, STEEL = 0x9aa1a7;

/** How it flies. All of it a guess that feels right: a real one of this size goes about 200 km/h. */
export const FLIGHT = {
  /** Highest above the ground, m. */
  ceiling: 220,
  /** Metres a second up and down. */
  climb: 9, sink: 7,
  /** Backwards, m/s. */
  back: 9,
  /** Seconds until the rotor carries it. */
  spool: 3.2,
  /** Coming down faster than this hurts, m/s. */
  soft: 4.5,
  /** Below this part of its strength the engine gives up, and it can only go down. */
  spent: 0.15,
};

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  const known = cache.get(key);
  if (known) return known;
  const g = make();
  cache.set(key, g);
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), colour);

/** In the colour of the machine: floor pan, back of the cabin, engine housing, tail boom, fins. */
const shell = (): THREE.BufferGeometry => once('shell', () => join([
  blob(0.78, 0.5, 1.75, [0, 0.95, 0.75], WHITE, 18), blob(0.76, 0.86, 1.15, [0, 1.35, -0.35], WHITE, 18), blob(0.42, 0.4, 1.1, [0, 2.12, -0.15], WHITE, 14),
  stick([0, 1.55, -1.1], [0, 1.95, -5.5], 0.36, 0.13, WHITE, 14), box(0.06, 1.05, 0.62, 0, 2.45, -5.5, WHITE, -0.45), box(0.05, 0.62, 0.5, 0, 1.55, -5.45, WHITE, 0.4), box(1.5, 0.05, 0.42, 0, 1.93, -4.7, WHITE),
  // Frames of doors and windscreen
  ...[-1, 1].flatMap((s) => [stick([s * 0.74, 1.1, 1.35], [s * 0.5, 2.02, 0.62], 0.035, 0.035, WHITE, 6), stick([s * 0.77, 1.1, 0.3], [s * 0.56, 2.05, 0.1], 0.045, 0.045, WHITE, 6)]),
  stick([0, 1.12, 2.3], [0, 2.06, 0.75], 0.025, 0.025, WHITE, 6), blob(0.58, 0.16, 0.95, [0, 2.05, 0.1], WHITE, 14),
]));
/** Skids, mast, seats, board with the instruments, exhaust, lamps. */
const gear = (): THREE.BufferGeometry => once('gear', () => join([
  ...[-1, 1].flatMap((s) => [
    stick([s * 1, 0.06, -1.35], [s * 1, 0.06, 1.85], 0.05, 0.05, DARK, 8), stick([s * 1, 0.06, 1.85], [s * 1, 0.3, 2.25], 0.05, 0.03, DARK, 8),
    stick([s * 1, 0.06, 1.1], [s * 0.35, 0.72, 1.0], 0.04, 0.05, STEEL, 7), stick([s * 1, 0.06, -0.7], [s * 0.35, 0.72, -0.6], 0.04, 0.05, STEEL, 7),
    box(0.5, 0.12, 0.5, s * 0.34, 0.98, 1.0, DARK), box(0.5, 0.75, 0.12, s * 0.34, 1.35, 0.72, DARK, -0.12), box(0.5, 0.12, 0.45, s * 0.34, 1.05, 0.15, DARK),
  ]),
  stick([0, 2.3, MAST.z], [0, MAST.y, MAST.z], 0.085, 0.06, STEEL, 10), box(0.72, 0.34, 0.16, 0, 1.28, 1.86, DARK, -0.3), stick([0, 0.9, 1.35], [0.34, 1.42, 1.42], 0.018, 0.018, STEEL, 5),
  stick([0.2, 1.05, -1.25], [0.2, 0.95, -1.7], 0.06, 0.06, 0x6e4a34, 8), stick([0, 1.95, -5.45], [TAIL.x, TAIL.y, TAIL.z], 0.05, 0.05, STEEL, 6),
]));
/** The bubble: windscreen and doors, one curved pane each. */
const glass = (): THREE.BufferGeometry => once('glass', () => join([-1, 1].flatMap((s) => {
  const low: P3[] = [[0, 1.12, 2.34], [s * 0.45, 1.12, 2.12], [s * 0.74, 1.1, 1.4]], high: P3[] = [[0, 2.08, 0.78], [s * 0.3, 2.07, 0.75], [s * 0.5, 2.03, 0.62]];
  const panes = [0, 1].map((i) => leaf([low[i], low[i + 1], high[i + 1], high[i]]));
  return [...panes, leaf([low[2], [s * 0.78, 1.1, 0.3], [s * 0.56, 2.05, 0.1], high[2]]), leaf([[s * 0.78, 1.15, 0.24], [s * 0.72, 1.2, -0.55], [s * 0.5, 2.0, -0.5], [s * 0.56, 2.05, 0.04]])];
})));
const blades = (): THREE.BufferGeometry => once('blades', () => join([
  paint(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 10), STEEL), box(0.24, 0.035, 9.9, 0, 0.05, 0, DARK), box(0.25, 0.037, 0.5, 0, 0.05, 4.7, 0xf2c230), box(0.25, 0.037, 0.5, 0, 0.05, -4.7, 0xf2c230),
]));
const fan = (): THREE.BufferGeometry => once('fan', () => join([paint(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8).rotateZ(Math.PI / 2), STEEL), box(0.03, 1.45, 0.13, 0, 0, 0, 0xe9e9e6)]));

const BLUR = new THREE.MeshBasicMaterial({ color: 0x20262b, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

/** Rotors of one machine, and how far the big one has come up to speed. */
export class Rotor {
  private readonly main = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly disc: THREE.Mesh;
  /** 0 stands still … 1 carries. */
  public spool = 0;
  /** Nose down and to the side, as it lies in the air. */
  public pitch = 0;
  public roll = 0;

  constructor(root: THREE.Group, paintwork: THREE.Material, trim: THREE.Material, pane: THREE.Material) {
    const add = (g: THREE.BufferGeometry, to: THREE.Object3D, mat: THREE.Material, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(g, mat);
      m.castShadow = shadow;
      to.add(m);
      return m;
    };
    add(shell(), root, paintwork);
    add(gear(), root, trim);
    add(glass(), root, pane, false).userData.glass = true;
    this.main.position.set(0, MAST.y, MAST.z);
    this.tail.position.set(TAIL.x, TAIL.y, TAIL.z);
    add(blades(), this.main, trim);
    add(fan(), this.tail, trim);
    this.disc = add(once('disc', () => new THREE.CircleGeometry(4.95, 40).rotateX(-Math.PI / 2)), root, BLUR, false);
    this.disc.position.set(0, MAST.y + 0.05, MAST.z);
    root.add(this.main, this.tail);
    this.main.rotation.y = 0.5;
    this.turn(0);
  }

  /** `running`: the engine is on. */
  public turn(dt: number, running = false): void {
    this.spool = clamp(this.spool + (running ? dt / FLIGHT.spool : -dt / 6), 0, 1);
    this.main.rotation.y = (this.main.rotation.y + dt * 27 * this.spool ** 2) % (Math.PI * 2);
    this.tail.rotation.x = (this.tail.rotation.x + dt * 61 * this.spool ** 2) % (Math.PI * 2);
    this.disc.visible = this.spool > 0.6;
  }
}

export interface Stick {
  throttle: number;
  steer: number;
  /** Up and down, -1 … 1. */
  lift: number;
}

/** What is under it and in its way. */
export interface Air {
  /** Height of the roof at this point, or 0. */
  roof: (x: number, z: number) => number;
  /** Ground, bridge or ramp under this height. */
  ground: (x: number, z: number, y: number) => number;
  /** Underside of a bridge above this height. */
  cover: (x: number, z: number, y: number) => number;
  /** Walls, fences and posts while it is this low; `null` when there is nothing. */
  wall: (x: number, z: number, y: number) => { x: number; z: number } | null;
}

/** Strong enough to stay up? */
export const spent = (v: Pick<Vehicle, 'hp' | 'spec'>): boolean => v.hp <= v.spec.maxHp * FLIGHT.spent;

/** What it stands on or would come down on here: roofs carry it like the ground does. */
export const floorUnder = (air: Air, x: number, z: number, y: number): number => Math.max(air.roof(x, z), air.ground(x, z, y));

/** One step of flight. Returns how hard it hit something, m/s; 0 when it did not. */
export function fly(v: Vehicle, dt: number, stick: Stick, air: Air): number {
  const { spec } = v, rotor = v.rotor!, weak = spent(v), ready = rotor.spool > 0.92;
  let floor = floorUnder(air, v.x, v.z, v.y), hit = 0;
  const landed = v.y <= floor + 0.03;
  const ease = (rate: number) => 1 - Math.exp(-dt * rate);

  // Done for it only goes down; from a roof it still hops off, or the player would be caught up there
  const hop = weak && air.roof(v.x, v.z) > 0 && v.y < floor + 1.4 && stick.lift > 0;
  const up = ready ? (weak ? (hop ? 0.4 : Math.min(stick.lift, 0) * 0.5 - (landed ? 0 : 0.5)) : stick.lift) : landed ? 0 : -0.6;
  const room = clamp((FLIGHT.ceiling - v.y) / 12, 0, 1);
  v.vy += ((up > 0 ? up * FLIGHT.climb * room : up * FLIGHT.sink) - v.vy) * ease(2.4);

  v.steerAngle += (stick.steer - v.steerAngle) * ease(4.5);
  if (landed && v.vy <= 0.2) {
    // Skids do not roll
    v.speed *= Math.exp(-dt * 5);
    v.lateralSpeed *= Math.exp(-dt * 5);
    if (Math.abs(v.speed) < 0.1) v.speed = 0;
  } else {
    const want = stick.throttle > 0 ? stick.throttle * spec.maxSpeed : stick.throttle * FLIGHT.back;
    // It leans into the wind for a while and then floats on
    v.speed += clamp(want - v.speed, -spec.accel * dt, spec.accel * dt) * (stick.throttle === 0 ? 0.55 : 1);
    v.yaw += v.steerAngle * spec.turnSpeed * dt;
    v.lateralSpeed += (-v.steerAngle * v.speed * 0.16 - v.lateralSpeed) * ease(1.6);
  }

  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), nx = v.x + (s * v.speed + c * v.lateralSpeed) * dt, nz = v.z + (c * v.speed - s * v.lateralSpeed) * dt;
  // Nose, middle and tail: a house in the way, or a wall while it is low
  const into = [0, 2, -3.5].some((d) => air.roof(nx + s * d, nz + c * d) > v.y + 0.6), low = into || landed ? null : air.wall(nx, nz, v.y);
  if (into) {
    hit = Math.hypot(v.speed, v.lateralSpeed);
    // Away from the house: where the nose or the tail is free, otherwise straight back
    v.speed *= -0.35;
    v.lateralSpeed *= -0.35;
    if (Math.abs(v.speed) < 1) v.speed = air.roof(nx + s * 2.5, nz + c * 2.5) > v.y + 0.6 ? -1.2 : 1.2;
  } else if (low) {
    hit = Math.hypot(v.speed, v.lateralSpeed) * 0.6;
    v.x = low.x;
    v.z = low.z;
    v.speed *= Math.exp(-dt * 6);
  } else [v.x, v.z] = [nx, nz];

  floor = floorUnder(air, v.x, v.z, v.y);
  const was = v.y;
  v.y += v.vy * dt;
  const cover = air.cover(v.x, v.z, was) - spec.height;
  if (v.y > cover && was <= cover + 0.5) {
    v.y = Math.max(floor, cover);
    v.vy = Math.min(0, v.vy);
  }
  if (v.y <= floor) {
    v.y = floor;
    if (!landed) hit = Math.max(hit, Math.max(0, -v.vy - FLIGHT.soft) * 2.2, Math.max(0, Math.hypot(v.speed, v.lateralSpeed) - 9) * 0.8);
    v.vy = Math.max(0, v.vy);
  }

  const flying = v.y > floor + 0.03 ? 1 : 0;
  rotor.pitch += (flying * clamp((stick.throttle * 0.2 + (v.speed / spec.maxSpeed) * 0.1), -0.16, 0.3) - rotor.pitch) * ease(2.6);
  rotor.roll += (-flying * v.steerAngle * (0.06 + (Math.abs(v.speed) / spec.maxSpeed) * 0.38) - rotor.roll) * ease(3);
  return hit;
}
