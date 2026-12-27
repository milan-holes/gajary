import * as THREE from 'three';
import { blob, join, stick } from '../../entities/Shapes';

const PINK = 0xe8a79a, DARK = 0xd48a80;

/** Karolína, in the round: about 1.1 m long. Looks towards +Z. */
export class Pig {
  public readonly root = new THREE.Group();
  private readonly legs: THREE.Mesh[] = [];
  private readonly head: THREE.Mesh;
  private phase = 0;
  private bow: THREE.Mesh | null = null;

  constructor() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const body = new THREE.Mesh(join([
      blob(0.23, 0.24, 0.4, [0, 0.5, 0], PINK, 12), blob(0.22, 0.23, 0.24, [0, 0.49, -0.24], PINK, 10), blob(0.2, 0.22, 0.22, [0, 0.51, 0.24], PINK, 10),
      // A curly tail and one black spot
      ...[0, 1, 2, 3, 4].map((i) => stick([Math.sin(i * 1.5) * 0.035, 0.56 + Math.cos(i * 1.5) * 0.035, -0.45 - i * 0.02], [Math.sin((i + 1) * 1.5) * 0.035, 0.56 + Math.cos((i + 1) * 1.5) * 0.035, -0.47 - i * 0.02], 0.012, 0.011, DARK, 5)),
      blob(0.1, 0.09, 0.12, [0.145, 0.6, -0.12], 0x4a3a38, 8),
    ]), mat);
    this.head = new THREE.Mesh(join([
      blob(0.16, 0.16, 0.17, [0, 0.02, 0.06], PINK, 10), stick([0, -0.02, 0.17], [0, -0.05, 0.3], 0.085, 0.07, PINK, 10), stick([0, -0.05, 0.3], [0, -0.052, 0.315], 0.075, 0.072, DARK, 10),
      blob(0.012, 0.018, 0.006, [0.025, -0.05, 0.318], 0x5a3230, 5), blob(0.012, 0.018, 0.006, [-0.025, -0.05, 0.318], 0x5a3230, 5),
      blob(0.018, 0.02, 0.015, [0.09, 0.07, 0.18], 0x16110f, 6), blob(0.018, 0.02, 0.015, [-0.09, 0.07, 0.18], 0x16110f, 6),
      blob(0.06, 0.09, 0.015, [0.11, 0.16, 0.07], DARK, 7), blob(0.06, 0.09, 0.015, [-0.11, 0.16, 0.07], DARK, 7),
    ]), mat);
    this.head.position.set(0, 0.56, 0.4);
    const leg = join([stick([0, 0.05, 0], [0, -0.2, 0.01], 0.07, 0.042, PINK, 8), stick([0, -0.2, 0.01], [0, -0.33, 0], 0.04, 0.045, 0x8a5a52, 8)]);
    for (const [x, z] of [[-0.12, 0.27], [0.12, 0.27], [-0.13, -0.27], [0.13, -0.27]]) {
      const l = new THREE.Mesh(leg, mat);
      l.position.set(x, 0.33, z);
      this.legs.push(l);
    }
    this.root.add(body, this.head, ...this.legs);
    this.root.traverse((o) => (o.castShadow = true));
  }

  public update(dt: number, speed: number): void {
    this.phase += dt * (speed * 2.6 + 0.6);
    const swing = Math.min(0.8, speed * 0.16);
    this.legs.forEach((l, i) => (l.rotation.x = Math.sin(this.phase * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * swing));
    this.head.rotation.x = speed > 1 ? Math.sin(this.phase * 2) * 0.08 : 0.35 + Math.sin(this.phase) * 0.25;
    this.root.position.y = Math.abs(Math.sin(this.phase * 2)) * Math.min(0.06, speed * 0.01);
  }

  /** A ribbon round the neck, once she has been pardoned. */
  public ribbon(on: boolean): void {
    if (this.bow) this.root.remove(this.bow);
    this.bow = null;
    if (!on) return;
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), new THREE.MeshLambertMaterial({ color: 0xc9302c }));
    c.position.set(0, 0.55, 0.32);
    this.root.add((this.bow = c));
  }
}
