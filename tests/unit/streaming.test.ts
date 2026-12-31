import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GajaryMapData } from '../../src/types';
import { createTextureBundle } from '../../src/textures';
import { GajaryWorld } from '../../src/world/GajaryWorld';
import { Paving, BARE } from '../../src/world/Paving';
import { SatelliteGround } from '../../src/world/SatelliteGround';
import { PRESETS, setSettings } from '../../src/settings';

function readMap(name: string): GajaryMapData {
  return JSON.parse(readFileSync(resolve(process.cwd(), `public/data/${name}.json`), 'utf8')) as GajaryMapData;
}

describe('Paving compact index', () => {
  it('returns topmost flat surface height and falls back to bare ground', () => {
    const group = new THREE.Group();
    const road = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2));
    road.position.set(10, 0.14, 10);
    const higher = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2));
    higher.position.set(10, 0.18, 10);
    group.add(road, higher);

    const p = new Paving();
    p.read(group);
    expect(p.size).toBe(4);
    expect(p.at(10, 10)).toBeCloseTo(0.18, 4);
    expect(p.at(16, 16)).toBeCloseTo(0.14, 4);
    expect(p.at(50, 50)).toBe(BARE);
  });
});

describe('SatelliteGround streaming & eviction', () => {
  it('loads fine blocks near the camera and disposes them when moving far away', () => {
    const map = readMap('malacky-map');
    setSettings({ ...PRESETS.medium });
    const sat = new SatelliteGround(map.meta);
    // Only the tiny coarse base layer is active before near() is called
    expect(sat.getActiveBlocks()).toBe(0);
    const baseCount = sat.group.children.length;
    expect(baseCount).toBeGreaterThan(0);
    expect(baseCount).toBeLessThanOrEqual(9);

    const b = map.meta.bounds;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;

    sat.near(cx, cz);
    const loadedAtCenter = sat.getActiveBlocks();
    expect(loadedAtCenter).toBeGreaterThan(0);
    expect(loadedAtCenter).toBeLessThan(25);

    // Move 2 km away within the town: previous blocks are evicted so active block count stays bounded
    sat.near(cx + 1200, cz + 1400);
    const loadedFar = sat.getActiveBlocks();
    expect(loadedFar).toBeGreaterThan(0);
    expect(loadedFar).toBeLessThan(25);
    // Move far outside the town: all fine blocks are evicted
    sat.near(0, 0);
    expect(sat.getActiveBlocks()).toBe(0);
    expect(sat.group.children.length).toBe(baseCount);
  });
});

describe('RegionStreamer radius streaming & eviction', () => {
  it('builds only nearby cells at startup, streams new cells and evicts distant ones', async () => {
    const map = readMap('gajary-map');
    setSettings({ ...PRESETS.medium });
    const world = new GajaryWorld(map, createTextureBundle());
    await world.build(() => undefined, { x: 0, z: 0 });

    const streamer = world.streamer!;
    expect(streamer).not.toBeNull();
    const initial = streamer.stats();
    expect(initial.totalCells).toBeGreaterThan(initial.loadedCells);
    expect(initial.loadedCells).toBeGreaterThan(0);
    // Door bells and house benches in the central village are already populated at boot
    expect(world.bells.filter((b) => !b.gate).length).toBeGreaterThanOrEqual(12);
    expect(world.bells.filter((b) => b.gate).length).toBeGreaterThan(500);
    expect(world.houseBenches.length).toBeGreaterThan(5);
    // Global colliders still cover the entire village including distant plots
    expect(world.colliders.length).toBeGreaterThan(10000);

    // Move to another neighborhood: new cells stream in and discover additional door bells
    world.cull(-320, -280, true);
    expect(world.bells.filter((b) => !b.gate).length).toBeGreaterThan(20);

    // Move far outside the village: all loaded cells are evicted and disposed
    world.cull(5000, 5000, true);
    expect(streamer.stats().loadedCells).toBe(0);
    expect(streamer.stats().l1Cells).toBe(0);
    expect(streamer.stats().l2Cells).toBe(0);
    expect(streamer.stats().activeGeometries).toBe(0);

    // Return to center: cells reload cleanly without duplicating bells or benches
    const bellsBefore = world.bells.length;
    const benchesBefore = world.houseBenches.length;
    world.cull(0, 0, true);
    expect(streamer.stats().loadedCells).toBe(initial.loadedCells);
    expect(world.bells.length).toBe(bellsBefore);
    expect(world.houseBenches.length).toBe(benchesBefore);
  }, 45000);
});
