import * as THREE from 'three';
import type { Humanoid } from './Humanoid';
import { join, paint } from './Shapes';

const CASE = new THREE.MeshLambertMaterial({ vertexColors: true });

/** The torch from the drawer. It lies in the right hand, and the beam itself is that of DayNight.ts. */
export class Torch {
  public on = false;
  private readonly thing = new THREE.Group();
  private bearer: Humanoid | null = null;

  constructor() {
    const tube = (r: number, l: number, z: number, c: number, r1 = r) => paint(new THREE.CylinderGeometry(r1, r, l, 12).rotateX(Math.PI / 2).translate(0, 0, z), c);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.029, 14).translate(0, 0, 0.1561), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
    this.thing.add(new THREE.Mesh(join([tube(0.019, 0.16, 0, 0x24272b), tube(0.021, 0.02, -0.08, 0xc23a2e), tube(0.021, 0.055, 0.105, 0x24272b, 0.033), tube(0.034, 0.022, 0.144, 0xb9bdc3)]), CASE), glass);
    // Across the palm, along the forearm turned forward
    this.thing.position.set(0, -0.28, 0.015);
    this.thing.rotation.x = Math.PI / 2;
  }

  /** `hand`: whose right hand is free for it at the moment, or nobody's. */
  public carry(hand: Humanoid | null): void {
    const who = this.on ? hand : null;
    if (who === this.bearer) return;
    this.bearer = who;
    this.thing.removeFromParent();
    if (who) who.attach('foreR', this.thing);
  }
}
