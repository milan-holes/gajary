/** Chain carousel: seats on arms of 4 m and chains of 3.9 m; `w` is the full speed in radians a second, `top` the height of the crown. */
export const SWING = { arm: 4, long: 3.9, n: 16, top: 5.05, w: 1.12 };

/** How far a seat hangs outwards at that speed, in radians: gravity against centrifugal force, solved by repetition because the circle grows with the angle. */
export function tilt(w: number, { arm, long } = SWING): number {
  let a = 0;
  for (let i = 0; i < 24; i++) a = (a + Math.atan((w * w * (arm + long * Math.sin(a))) / 9.81)) / 2;
  return a;
}

export interface Bumper { x: number; z: number; yaw: number; v: number; vx: number; vz: number; jolt: number; stuck: number; bend: number }

/** Radius of a dodgem with its rubber ring. */
export const RUBBER = 0.84;
const TOP = 2.9;

/** Dodgems on a floor of `hw` × `hd` metres (half sizes). The first car is the player's while somebody drives it. */
export class Bumpers {
  public readonly cars: Bumper[];

  constructor(n: number, private readonly hw: number, private readonly hd: number, private readonly random: () => number = Math.random) {
    this.cars = Array.from({ length: n }, (_, i) => ({ x: (i % 2 ? 1 : -1) * hw * 0.55, z: -hd * 0.8 + (Math.floor(i / 2) + 0.5) * ((hd * 1.6) / Math.ceil(n / 2)), yaw: i % 2 ? -1.57 : 1.57, v: 0, vx: 0, vz: 0, jolt: 0, stuck: 0, bend: 0 }));
  }

  /** `speed` 0 … 1 is the current in the netting. Returns how hard the first car was hit, in metres a second. */
  public update(dt: number, speed: number, drive: { throttle: number; steer: number } | null): number {
    let felt = 0;
    this.cars.forEach((c, i) => {
      let throttle = 0, steer = 0;
      if (i === 0) {
        if (drive) [throttle, steer] = [drive.throttle, drive.steer];
      } else {
        // The others wander, turn away from the edge and back out when they are stuck
        c.stuck = Math.max(0, c.stuck - dt);
        if (this.random() < dt * 0.6) c.bend = (this.random() - 0.5) * 1.6;
        const ahead = { x: c.x + Math.sin(c.yaw) * 2.2, z: c.z + Math.cos(c.yaw) * 2.2 }, out = Math.abs(ahead.x) > this.hw - 0.6 || Math.abs(ahead.z) > this.hd - 0.6;
        const home = Math.atan2(-c.x, -c.z), off = Math.atan2(Math.sin(home - c.yaw), Math.cos(home - c.yaw));
        throttle = c.stuck > 0 ? -0.8 : 0.85;
        steer = out ? Math.sign(off || 1) : c.bend;
      }
      c.v += (throttle * TOP * speed - c.v) * Math.min(1, dt * 2.2);
      c.yaw += steer * 2.3 * dt * Math.min(1, Math.abs(c.v) / 0.9) * Math.sign(c.v || 1);
      // Thrown aside by a hit; the rubber wheels stop that quickly
      const fade = Math.exp(-dt * 3.2);
      c.vx *= fade;
      c.vz *= fade;
      c.jolt = Math.max(0, c.jolt - dt * 2.4);
      c.x += (Math.sin(c.yaw) * c.v + c.vx) * dt;
      c.z += (Math.cos(c.yaw) * c.v + c.vz) * dt;
      for (const [k, half] of [['x', this.hw], ['z', this.hd]] as const) {
        const most = half - RUBBER;
        if (Math.abs(c[k]) <= most) continue;
        const into = (k === 'x' ? Math.sin(c.yaw) * c.v + c.vx : Math.cos(c.yaw) * c.v + c.vz) * Math.sign(c[k]);
        c[k] = Math.sign(c[k]) * most;
        if (into < 0.5) continue;
        c[k === 'x' ? 'vx' : 'vz'] = -Math.sign(c[k]) * into * 0.8;
        c.v *= 0.2;
        c.jolt = 1;
        c.stuck = 0.7;
        if (i === 0) felt = Math.max(felt, into);
      }
    });
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) {
      const a = this.cars[i], b = this.cars[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
      if (d >= RUBBER * 2) continue;
      const nx = dx / d, nz = dz / d, push = (RUBBER * 2 - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const va = (Math.sin(a.yaw) * a.v + a.vx) * nx + (Math.cos(a.yaw) * a.v + a.vz) * nz, vb = (Math.sin(b.yaw) * b.v + b.vx) * nx + (Math.cos(b.yaw) * b.v + b.vz) * nz;
      const hit = va - vb;
      if (hit < 0.4) continue;
      a.vx -= nx * hit * 0.6; a.vz -= nz * hit * 0.6; b.vx += nx * hit * 0.6; b.vz += nz * hit * 0.6;
      a.v *= 0.45; b.v *= 0.45;
      a.jolt = b.jolt = Math.min(1, hit / 2);
      a.stuck = Math.max(a.stuck, 0.5);
      if (i === 0) felt = Math.max(felt, hit);
    }
    return felt;
  }
}
