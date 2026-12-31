import fs from 'node:fs';
import type * as THREE from 'three';
import type { GajaryMapData } from '../../src/types';
import { createTextureBundle } from '../../src/textures';
import { GajaryWorld } from '../../src/world/GajaryWorld';
import { joinMorava, type MoravaData } from '../../src/world/Morava';
import { joinRange, type RangeData } from '../../src/world/ShootingRange';
import { StaticScene } from '../../src/world/StaticScene';

/** The map the game ships. */
const data = (name: string): unknown => JSON.parse(fs.readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url), 'utf8'));
export const map = data('gajary-map') as GajaryMapData;
/** The river, which the game adds to it. */
export const morava = data('morava') as MoravaData;
/** The land around the shooting range. */
export const range = data('range') as RangeData;
/** Everything together, as the game puts it together. */
export const whole = (): GajaryMapData => joinRange(joinMorava(structuredClone(map), structuredClone(morava)), structuredClone(range));

let shared: Promise<{ world: GajaryWorld; built: THREE.Object3D }> | null = null;

/** The whole village with every wall, without pictures, and everything that would be drawn of it. Takes four seconds, once per test file. */
export function village(): Promise<{ world: GajaryWorld; built: THREE.Object3D }> {
  return (shared ??= (async () => {
    let built!: THREE.Object3D;
    StaticScene.prototype.bakeAll = (source) => {
      built = source;
      return Promise.resolve();
    };
    const world = new GajaryWorld(whole(), createTextureBundle());
    await world.build(() => undefined);
    return { world, built };
  })());
}

/** One of the other places, built the same way. */
export async function place(id: string): Promise<GajaryWorld> {
  StaticScene.prototype.bakeAll = () => Promise.resolve();
  const world = new GajaryWorld(data(`${id}-map`) as GajaryMapData, createTextureBundle());
  await world.build(() => undefined);
  return world;
}

/** Everything somebody of this width can get to from the church, on a grid of `S` metres; or from another place, within some other area. */
export function reachable(world: GajaryWorld, radius: number, S = 0.5, from: [number, number] = [-24, 38], b = world.mapData.meta.bounds): (x: number, z: number) => boolean {
  const nx = Math.ceil((b.maxX - b.minX) / S), nz = Math.ceil((b.maxZ - b.minZ) / S);
  const cell = (x: number, z: number) => Math.floor((z - b.minZ) / S) * nx + Math.floor((x - b.minX) / S);
  // Squares of one metre without any wall in or near them need no closer look
  const C = 1, cx = Math.ceil((b.maxX - b.minX) / C), busy = new Uint8Array(cx * Math.ceil((b.maxZ - b.minZ) / C));
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  const near = (x0: number, z0: number, x1: number, z1: number): void => {
    const ax = clamp(Math.floor((x0 - radius - b.minX) / C), cx - 1), bx = clamp(Math.floor((x1 + radius - b.minX) / C), cx - 1);
    const az = clamp(Math.floor((z0 - radius - b.minZ) / C), busy.length / cx - 1), bz = clamp(Math.floor((z1 + radius - b.minZ) / C), busy.length / cx - 1);
    for (let z = az; z <= bz; z++) busy.fill(1, z * cx + ax, z * cx + bx + 1);
  };
  for (const w of world.colliders) {
    if (!w.pts) near(w.minX, w.minZ, w.maxX, w.maxZ);
    // Along the outline, metre by metre: the box around a slanted wall is mostly empty. Nobody gets inside without crossing it.
    else for (let i = 0; i < w.pts.length; i++) {
      const p = w.pts[i], q = w.pts[(i + 1) % w.pts.length], n = Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) / C) || 1;
      for (let k = 0; k < n; k++) {
        const x0 = p[0] + ((q[0] - p[0]) * k) / n, x1 = p[0] + ((q[0] - p[0]) * (k + 1)) / n;
        const z0 = p[1] + ((q[1] - p[1]) * k) / n, z1 = p[1] + ((q[1] - p[1]) * (k + 1)) / n;
        near(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
      }
    }
  }
  // Fifty million cells: plain loops over plain numbers, anything finer takes half a minute
  const colX = new Int32Array(nx), rowZ = new Int32Array(nz);
  for (let i = 0; i < nx; i++) colX[i] = Math.floor(((i + 0.5) * S) / C);
  for (let j = 0; j < nz; j++) rowZ[j] = Math.floor(((j + 0.5) * S) / C) * cx;
  const state = new Uint8Array(nx * nz), queue = new Int32Array(nx * nz);
  let head = 0, tail = 0;
  const look = (x: number, z: number): void => {
    const n = z * nx + x;
    if (state[n]) return;
    if (busy[rowZ[z] + colX[x]] && world.resolveCircleCollision(b.minX + (x + 0.5) * S, b.minZ + (z + 0.5) * S, radius).hit) state[n] = 2;
    else {
      state[n] = 1;
      queue[tail++] = n;
    }
  };
  const start = cell(...from);
  look(start % nx, Math.floor(start / nx));
  while (head < tail) {
    const k = queue[head++], x = k % nx, z = (k / nx) | 0;
    if (x > 0) look(x - 1, z);
    if (x + 1 < nx) look(x + 1, z);
    if (z > 0) look(x, z - 1);
    if (z + 1 < nz) look(x, z + 1);
  }
  return (x, z) => state[cell(x, z)] === 1;
}
