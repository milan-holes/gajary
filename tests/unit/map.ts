import fs from 'node:fs';
import type * as THREE from 'three';
import type { GajaryMapData } from '../../src/types';
import { createTextureBundle } from '../../src/textures';
import { GajaryWorld } from '../../src/world/GajaryWorld';
import { StaticScene } from '../../src/world/StaticScene';

/** The map the game ships. */
export const map = JSON.parse(fs.readFileSync(new URL('../../public/data/gajary-map.json', import.meta.url), 'utf8')) as GajaryMapData;

let shared: Promise<{ world: GajaryWorld; built: THREE.Object3D }> | null = null;

/** The whole village with every wall, without pictures, and everything that would be drawn of it. Takes four seconds, once per test file. */
export function village(): Promise<{ world: GajaryWorld; built: THREE.Object3D }> {
  return (shared ??= (async () => {
    let built!: THREE.Object3D;
    StaticScene.prototype.bakeAll = (source) => {
      built = source;
      return Promise.resolve();
    };
    const world = new GajaryWorld(structuredClone(map), createTextureBundle());
    await world.build(() => undefined);
    return { world, built };
  })());
}

/** Everything somebody of this width can get to from the church, on a grid of `S` metres. */
export function reachable(world: GajaryWorld, radius: number, S = 0.5): (x: number, z: number) => boolean {
  const b = world.mapData.meta.bounds;
  const nx = Math.ceil((b.maxX - b.minX) / S), nz = Math.ceil((b.maxZ - b.minZ) / S);
  const cell = (x: number, z: number) => Math.floor((z - b.minZ) / S) * nx + Math.floor((x - b.minX) / S);
  // Squares of one metre without any wall in or near them need no closer look
  const C = 1, cx = Math.ceil((b.maxX - b.minX) / C), busy = new Uint8Array(cx * Math.ceil((b.maxZ - b.minZ) / C));
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  for (const w of world.colliders) {
    const [x0, x1] = [w.minX, w.maxX].map((x, i) => clamp(Math.floor((x - b.minX + (i ? 1 : -1) * radius) / C), cx - 1));
    const [z0, z1] = [w.minZ, w.maxZ].map((z, i) => clamp(Math.floor((z - b.minZ + (i ? 1 : -1) * radius) / C), busy.length / cx - 1));
    for (let z = z0; z <= z1; z++) busy.fill(1, z * cx + x0, z * cx + x1 + 1);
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
  const start = cell(-24, 38);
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
