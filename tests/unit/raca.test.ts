import * as THREE from 'three';
import { expect, it } from 'vitest';
import { pointInPolygon } from '../../src/world/Footprint';
import { TABLE } from '../../src/world/landmarks/RailMuseum';
import { VINES } from '../../src/world/places/Raca';
import { Vineyards } from '../../src/world/Vineyards';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['raca']);
checkRooms(['raca']);

it('vines stand in rows around whoever walks there, and only there', async () => {
  const w = await townOnce('raca'), { areas } = w.mapData, planted = areas.filter((a) => a.kind === 'vineyard' && a.rows !== undefined);
  expect(planted.length).toBeGreaterThan(120);
  const v = new Vineyards(areas, new THREE.MeshBasicMaterial(), () => 0, () => true), m = new THREE.Matrix4(), rows = v.group.children[0] as THREE.InstancedMesh;
  v.update(VINES.x, VINES.z);
  expect(v.count).toBeGreaterThan(1500);
  for (let i = 0; i < v.count; i += 37) {
    rows.getMatrixAt(i, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    expect(planted.some((a) => pointInPolygon(p.x, p.z, a.pts)), `${p.x}, ${p.z}`).toBe(true);
  }
  // Streets of the estate have none
  v.update(17620, 27894);
  expect(v.count).toBe(0);
}, 60000);

it('the culture house has three wings with roofs, and the turntable is free of houses', async () => {
  const { buildings } = (await townOnce('raca')).mapData, wings = buildings.filter((b) => b.name === 'Nemecký kultúrny dom');
  expect(wings.map((b) => b.roof)).toEqual(['hip', 'hip', 'hip']);
  expect(buildings.filter((b) => Math.hypot(b.cx - TABLE.x, b.cz - TABLE.z) < TABLE.r)).toEqual([]);
}, 60000);
