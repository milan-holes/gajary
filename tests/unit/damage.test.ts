import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Damage, dent, refine, type Blow } from '../../src/entities/Damage';
import type { Vehicle } from '../../src/entities/VehicleSystem';

const front: Blow = { x: 0, y: 0.62, z: 2, dx: 0, dz: -1, force: 0.8 };

describe('bodywork', () => {
  it('gives way where it was hit and nowhere else, deeper the harder the blow', () => {
    const at = (force: number) => { let sum = 0; for (let x = -0.6; x <= 0.6; x += 0.1) sum += dent(x, 0.62, 2, { ...front, force }); return sum; };
    expect(at(0.9)).toBeGreaterThan(at(0.4) * 1.5);
    expect(dent(0, 0.62, -2, front)).toBe(0);
  });

  it('is split finely enough to crumple, without tearing or changing its size', () => {
    const box = new THREE.BoxGeometry(1.8, 0.8, 4.2), fine = refine(box, 0.17), p = fine.attributes.position, area = (g: THREE.BufferGeometry) => {
      const q = g.index ? g.toNonIndexed().attributes.position : g.attributes.position, [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let sum = 0;
      for (let i = 0; i < q.count; i += 3) sum += b.fromBufferAttribute(q, i + 1).sub(a.fromBufferAttribute(q, i)).cross(c.fromBufferAttribute(q, i + 2).sub(a)).length() / 2;
      return sum;
    };
    expect(area(fine)).toBeCloseTo(area(box), 2);
    // Every edge has its neighbour: a corner on the edge of another triangle would open a gap once it moves
    const edges = new Map<string, number>(), key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    for (let t = 0; t < p.count; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      const e = [key(t + i), key(t + j)].sort().join('|');
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
    expect([...edges.values()].filter((n) => n % 2)).toEqual([]);
  });
});

describe('a car', () => {
  /** A plain body with a lamp and a number plate. */
  function car(): Vehicle {
    const mesh = new THREE.Group(), bodyMat = new THREE.MeshPhongMaterial(), headlights = new THREE.MeshBasicMaterial(), taillights = new THREE.MeshBasicMaterial();
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.1), headlights), plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.11), new THREE.MeshBasicMaterial());
    lamp.position.set(0.6, 0.65, 2.1);
    plate.position.set(0, 0.45, 2.15);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4.2), bodyMat);
    body.position.y = 0.7;
    mesh.add(body, lamp, plate);
    return { id: 3, mesh, bodyMat, headlights, taillights, wheels: [], frontWheels: [], x: 0, y: 0, z: 0, yaw: 0, spec: { kind: 'tractor', width: 1.8, length: 4.2, bike: false } } as unknown as Vehicle;
  }
  const reach = (v: Vehicle) => {
    const p = (v.mesh.children[0] as THREE.Mesh).geometry.attributes.position;
    let front = 0, back = 0;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.3 && Math.abs(p.getY(i)) < 0.2) { front = Math.max(front, p.getZ(i)); back = Math.min(back, p.getZ(i)); }
    return { front, back };
  };

  it('is dented in front after a crash, not behind; a repair makes it whole', () => {
    const d = new Damage(), v = car(), whole = (v.mesh.children[0] as THREE.Mesh).geometry;
    d.strike(v, 0, 1, 0.9);
    expect(d.has(v)).toBe(true);
    expect(reach(v).front).toBeLessThan(2.1 - 0.1);
    expect(reach(v).back).toBeCloseTo(-2.1);
    for (let i = 0; i < 12; i++) d.strike(v, 0, 1, 1);
    // Half a metre at most, however often
    expect(reach(v).front).toBeGreaterThan(2.1 - 0.56);
    d.repair(v);
    expect(d.has(v)).toBe(false);
    expect((v.mesh.children[0] as THREE.Mesh).geometry).toBe(whole);
  });

  it('is hit on the side it turns to the other', () => {
    const d = new Damage(), v = car();
    v.yaw = Math.PI / 2;
    v.mesh.rotation.y = v.yaw;
    // It looks east; the blow comes from the east
    d.strike(v, 1, 0, 0.9);
    expect(reach(v).front).toBeLessThan(2);
  });

  it('does not mind a touch, and a bicycle has no bodywork', () => {
    const d = new Damage(), v = car(), bike = car();
    d.strike(v, 0, 1, 0.05);
    Object.assign(bike.spec, { bike: true });
    d.strike(bike, 0, 1, 1);
    expect([d.has(v), d.has(bike)]).toEqual([false, false]);
  });
});
