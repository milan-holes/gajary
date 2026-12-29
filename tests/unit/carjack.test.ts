import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { tipped } from '../../src/entities/PlayerAndPeds';
import { wayRound } from '../../src/gameplay/Carjack';

describe('throwing the driver out', () => {
  it('walks round the car to the door and never through it', () => {
    const half: [number, number] = [0.9, 2.3];
    for (const side of [1, -1]) for (const from of [[-1.6, 0.4], [-1.5, -1.9], [0.3, 3.2], [-0.5, -3.1], [1.9, -1], [-1.4, 2]] as [number, number][]) {
      const door: [number, number] = [side * 1.52, 0.23], way = wayRound(from, door, half);
      expect(way[0]).toEqual(from);
      expect(way[way.length - 1]).toEqual(door);
      for (let i = 1; i < way.length; i++) for (let k = 0; k <= 1; k += 0.02) {
        const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * k, z = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * k;
        expect(Math.abs(x) < half[0] && Math.abs(z) < half[1], `${from.join()} to ${side} passes ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      }
    }
  });

  it('turns a flying body round its waist: upright on its feet, at the end flat on its back', () => {
    const root = new THREE.Object3D(), feet = () => root.position.clone(), head = () => new THREE.Vector3(0, 1.75, 0).applyQuaternion(root.quaternion).add(root.position);
    tipped(root, 3, 0, 5, 0.7, 0);
    expect(feet().distanceTo(new THREE.Vector3(3, 0, 5))).toBeLessThan(1e-6);
    // One turn more changes nothing
    for (const turn of [0, -Math.PI * 2]) {
      tipped(root, 3, 0, 5, 0.7, -Math.PI / 2 + turn);
      expect(feet().y).toBeCloseTo(0.16);
      expect(head().y).toBeCloseTo(0.16);
      expect(head().x).toBeLessThan(feet().x);
    }
    // Head down it does not dive into the ground
    tipped(root, 3, 0, 5, 0.7, -Math.PI);
    expect(head().y).toBeGreaterThan(-0.4);
  });
});
