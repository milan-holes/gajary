import type { ColliderBox } from '../types';
import { closestOnSegment, pointInPolygon } from '../world/Footprint';

/** What climbing needs to know about the village. */
export interface Ground {
  collidersNear(x: number, z: number, r: number): Iterable<ColliderBox>;
  resolveCircleCollision(x: number, z: number, radius: number): { hit: boolean };
  roomAt(x: number, z: number): unknown;
  floorHeight(x: number, z: number): number;
  lakes: { depth(x: number, z: number): number };
}

export interface Climb {
  /** Top of the wall and where it is crossed. */
  top: number;
  edge: [number, number];
  over: [number, number];
  /** Free ground behind it. */
  land: [number, number];
  floor: number;
  yaw: number;
  /** Seconds it takes. */
  time: number;
}

/** The highest wall one gets over: a tall person's reach and a jump. */
export const CLIMB_TOP = 3.05;
/** Low fences are vaulted with a hand on top. */
export const VAULT_TOP = 1.35;
const REACH = 0.95;
/** Hedges and double fences may be this deep. */
const DEEP = 2.4;
const STEP = 0.06;

const holds = (b: ColliderBox, x: number, z: number): boolean => {
  if (x < b.minX - 0.06 || x > b.maxX + 0.06 || z < b.minZ - 0.06 || z > b.maxZ + 0.06) return false;
  if (!b.pts) return true;
  return pointInPolygon(x, z, b.pts) || b.pts.some((p, i) => closestOnSegment(x, z, p, b.pts![(i + 1) % b.pts!.length]).d < 0.06);
};

/** A wall, fence or hedge straight ahead that can be climbed, with a free place to come down behind it; otherwise null. */
export function wallAhead(ground: Ground, x: number, z: number, yaw: number): Climb | null {
  if (ground.roomAt(x, z)) return null;
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const near = [...ground.collidersNear(x + dx * 1.7, z + dz * 1.7, 2.6)].filter((b) => b.top === undefined || b.top >= 0.4);
  let from = -1, to = -1, top = 0;
  for (let t = 0.1; t < REACH + DEEP; t += STEP) {
    const px = x + dx * t, pz = z + dz * t;
    const here = near.filter((b) => holds(b, px, pz));
    if (from < 0 && t > REACH && !here.length) return null;
    if (here.length) {
      // Houses, trees and lamp posts have no top; rails at the water are there for a reason
      if (here.some((b) => b.top === undefined || b.top > CLIMB_TOP || b.wet)) return null;
      if (from < 0) from = t;
      to = t;
      top = Math.max(top, ...here.map((b) => b.top!));
    } else if (from >= 0 && t > to + 0.42 && !ground.resolveCircleCollision(px, pz, 0.42).hit) {
      if (ground.roomAt(px, pz) || ground.lakes.depth(px, pz) > 0.3) return null;
      const mid = (from + to) / 2, edge = Math.max(0, from - 0.36);
      return {
        top, yaw, land: [px, pz], floor: ground.floorHeight(px, pz),
        edge: [x + dx * edge, z + dz * edge], over: [x + dx * mid, z + dz * mid],
        time: top <= VAULT_TOP ? 0.75 : 0.75 + top * 0.36,
      };
    }
  }
  return null;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const soft = (t: number) => t * t * (3 - 2 * t);

/**
 * The climber at `k` (0 to 1): up to the wall, over the top, down on the other side. The height is that of the soles when
 * standing, so whoever crouches on top of a wall is about half a metre lower than it.
 */
export function climbAt(c: Climb, start: { x: number; y: number; z: number }, k: number): { x: number; y: number; z: number } {
  const low = c.top <= VAULT_TOP;
  const [up, across] = low ? [0.35, 0.6] : [0.56, 0.72];
  const crest = c.top - (low ? 0.35 : 0.46);
  const near = Math.min(1, (k / up) * 2.2);
  if (k < up) {
    let y = mix(start.y, crest, soft(k / up));
    if (!low) {
      // The hands are two metres up when stretched: hang from the edge, pull up to the chest, then get a foot on top
      const hang = Math.max(start.y, c.top - 2.05), chest = Math.max(hang, c.top - 1.15);
      y = k < 0.12 ? mix(start.y, hang, soft(k / 0.12)) : k < 0.4 ? mix(hang, chest, soft((k - 0.12) / 0.28)) : mix(chest, crest, soft((k - 0.4) / (up - 0.4)));
    }
    return { x: mix(start.x, c.edge[0], near), z: mix(start.z, c.edge[1], near), y };
  }
  if (k < across) {
    const t = (k - up) / (across - up);
    return { x: mix(c.edge[0], c.over[0], t), z: mix(c.edge[1], c.over[1], t), y: crest };
  }
  const t = Math.min(1, (k - across) / (1 - across));
  // A small push off the top, then the fall
  const push = Math.sin(Math.min(1, t * 2.5) * Math.PI) * 0.22;
  return { x: mix(c.over[0], c.land[0], Math.min(1, t * 1.5)), z: mix(c.over[1], c.land[1], Math.min(1, t * 1.5)), y: mix(crest, c.floor, t * t) + push };
}
