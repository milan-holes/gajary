import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { VehicleSystem } from '../../src/entities/VehicleSystem';
import { createTextureBundle } from '../../src/textures';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { BARE } from '../../src/world/Paving';
import { village } from './map';

let world: GajaryWorld, fleet: VehicleSystem, scenery: THREE.Object3D;
beforeAll(async () => {
  ({ world, built: scenery } = await village());
  fleet = new VehicleSystem(world, createTextureBundle());
}, 90_000);

/** Every drawn triangle whose box touches one of these spots, as corners in metres. Looks at the finished scenery, not at the lookup under test. */
function trianglesNear(spots: { x: number; z: number }[], r: number, found: (spot: number, tri: THREE.Triangle) => void): void {
  const cells = new Map<string, number[]>(), C = 4;
  spots.forEach((s, i) => {
    for (let x = Math.floor((s.x - r) / C); x <= Math.floor((s.x + r) / C); x++) for (let z = Math.floor((s.z - r) / C); z <= Math.floor((s.z + r) / C); z++) cells.set(`${x},${z}`, [...(cells.get(`${x},${z}`) ?? []), i]);
  });
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], box = new THREE.Box3(), M = new THREE.Matrix4(), I = new THREE.Matrix4();
  scenery.updateMatrixWorld(true);
  scenery.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.userData.live) return;
    const mesh = o as THREE.Mesh, pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    const copies = o instanceof THREE.InstancedMesh ? (o as THREE.InstancedMesh).count : 1;
    for (let c = 0; c < copies; c++) {
      M.copy(mesh.matrixWorld);
      if (o instanceof THREE.InstancedMesh) {
        (o as THREE.InstancedMesh).getMatrixAt(c, I);
        M.multiply(I);
        if (!cells.has(`${Math.floor(M.elements[12] / C)},${Math.floor(M.elements[14] / C)}`)) continue;
      }
      for (let i = 0; i < (idx ? idx.count : pos.count); i += 3) {
        p.forEach((v, k) => v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(M));
        box.setFromPoints(p);
        if (box.min.y > 1.2) continue;
        if (box.max.x - box.min.x < C && box.max.z - box.min.z < C && !cells.has(`${Math.floor(p[0].x / C)},${Math.floor(p[0].z / C)}`) && !cells.has(`${Math.floor(p[1].x / C)},${Math.floor(p[1].z / C)}`)) continue;
        spots.forEach((s, n) => {
          if (box.min.x < s.x + r && box.max.x > s.x - r && box.min.z < s.z + r && box.max.z > s.z - r) found(n, new THREE.Triangle(p[0].clone(), p[1].clone(), p[2].clone()));
        });
      }
    }
  });
}

describe('what stands in the village stands on the drawn ground', () => {
  it('wheels of parked bicycles and mopeds are neither sunk nor floating, and nothing runs through the bikes', () => {
    const bikes = fleet.vehicles.filter((v) => v.spec.bike);
    expect(bikes.length).toBeGreaterThan(20);
    const near: THREE.Triangle[][] = bikes.map(() => []);
    trianglesNear(bikes, 1.3, (n, t) => near[n].push(t));
    const wrong: string[] = [];
    const ray = new THREE.Ray(), hit = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
    bikes.forEach((v, n) => {
      const name = `${v.spec.kind} ${v.x.toFixed(1)}, ${v.z.toFixed(1)}`;
      const a = v.spec.length * 0.29;
      for (const o of [-a, a]) {
        const at = new THREE.Vector3(0, 0, o).applyEuler(v.mesh.rotation).add(v.mesh.position);
        ray.set(new THREE.Vector3(at.x, 1.2, at.z), down);
        let ground = BARE;
        for (const t of near[n]) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit) && hit.y < 0.32) ground = Math.max(ground, hit.y);
        if (Math.abs(at.y - ground) > 0.03) wrong.push(`${name}: wheel at ${at.y.toFixed(2)}, ground at ${ground.toFixed(2)}`);
      }
      // Rays along the length of the bike at three heights and on both sides
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), half = v.spec.length / 2;
      for (const h of [0.32, 0.5, 0.8]) for (const side of [-0.12, 0, 0.12]) {
        ray.set(new THREE.Vector3(v.x - s * half + c * side, h, v.z - c * half - s * side), new THREE.Vector3(s, 0, c));
        if (near[n].some((t) => ray.intersectTriangle(t.a, t.b, t.c, false, hit) && hit.distanceTo(ray.origin) < v.spec.length)) wrong.push(`${name}: something drawn at ${hit.x.toFixed(1)}, ${hit.z.toFixed(1)}, height ${h}`);
      }
      // And from above: low walls, planters, tables
      for (let u = -0.75; u <= 0.76; u += 0.25) for (const side of [-0.15, 0, 0.15]) {
        ray.set(new THREE.Vector3(v.x + s * u + c * side, 1.1, v.z + c * u - s * side), down);
        for (const t of near[n]) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit) && hit.y > 0.2) wrong.push(`${name}: stands in something ${hit.y.toFixed(2)} high at ${hit.x.toFixed(1)}, ${hit.z.toFixed(1)}`);
      }
    });
    expect([...new Set(wrong)]).toEqual([]);
  });

  it('cars too', () => {
    for (const v of fleet.vehicles.filter((q) => !q.spec.bike && !q.spec.boat && q.parked)) {
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), a = v.spec.length * 0.3, b = v.spec.width * 0.4;
      for (const [u, w] of [[a, b], [a, -b], [-a, b], [-a, -b]]) {
        const wheel = new THREE.Vector3(w, 0, u).applyEuler(v.mesh.rotation).add(v.mesh.position);
        expect(Math.abs(wheel.y - world.pavingHeight(v.x + s * u + c * w, v.z + c * u - s * w)), `${v.spec.kind} ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`).toBeLessThan(0.09);
      }
    }
  });

  it('streets, pavements and grass have their own height', () => {
    const road = world.drivableRoads.find((r) => r.name === 'Hlavná')!;
    const [x, z] = road.pts[Math.floor(road.pts.length / 2)];
    expect(world.floorHeight(x, z)).toBeGreaterThan(0.12);
    expect(world.floorHeight(x, z)).toBeLessThan(0.2);
    expect(world.floorHeight(-700, -500)).toBe(BARE);
  });
});
