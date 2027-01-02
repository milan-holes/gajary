import * as THREE from 'three';
import { PILOT } from './Helicopter';
import { BUS, carModel } from './VehicleModels';
import { CAR_BODY, type Vehicle } from './VehicleSystem';

interface Place {
  /** Eyes of the driver in the vehicle's own space: x to the left, y up, z ahead. */
  eye: [number, number, number];
  /** Middle of the steering wheel; none for passengers. */
  wheel?: [number, number, number];
  /** Dashboard: half width, height of its top, front and rear edge. */
  dash: [number, number, number, number];
  /** Rear end of the dark lining over the bodywork that runs through the cabin. */
  lining?: number;
  /** Meshes to leave out: tinted windows are nearly black from inside. */
  glass: boolean;
}

/** Passengers of the bus sit in the first row, on the right-hand side. */
function placeOf(v: Vehicle, passenger: boolean): Place {
  const { kind, length } = v.spec, body = CAR_BODY[kind];
  if (body) {
    const s = carModel(body).shape, front = s.cab[0];
    return { eye: [0.36, s.roof - 0.21, front - 0.95], wheel: [0.36, s.belt + 0.05, front - 0.5], dash: [s.wid * 0.43, s.belt + 0.05, front - 0.06, front - 0.42], lining: s.cab[3], glass: true };
  }
  // These have no modelled inside: the eyes are just behind an imagined windscreen at the very front
  if (kind === 'bus') return { eye: [passenger ? -0.55 : 0.6, 2.1, BUS.len / 2 + 0.06], wheel: passenger ? undefined : [0.6, 1.5, BUS.len / 2 + 0.5], dash: [1.15, 1.42, BUS.len / 2 + 0.95, BUS.len / 2 + 0.5], glass: false };
  // The commander looks out of the hatch, over the gun
  if (kind === 'tank') return { eye: [0.2, 2.72, 0.02], dash: [0, 0, 0, 0], glass: false };
  if (kind === 'helicopter') return { eye: [PILOT.x, 1.92, 1.25], dash: [0, 0, 0, 0], glass: true };
  // Its model has a wheel and a bonnet of its own
  if (kind === 'tractor') return { eye: [0, 2.2, -0.78], dash: [0.5, 1.62, 0.1, -0.08], glass: false };
  if (kind === 'garbage') return { eye: [0.5, 2.25, 3.15], wheel: [0.5, 1.75, 3.5], dash: [1.1, 1.66, 3.85, 3.5], glass: false };
  if (kind === 'saloon' || kind === 'beetle') return { eye: [0, 1.36, 0.62], wheel: [0, 1.05, 1], dash: [0.62, 1.02, 1.3, 1.05], glass: false };
  if (kind === 'hvan') return { eye: [0.4, 1.75, 2.05], wheel: [0.4, 1.3, 2.4], dash: [0.9, 1.25, 2.75, 2.45], glass: false };
  return { eye: [0.6, 1.98, length / 2 + 0.1], wheel: [0.6, 1.45, length / 2 + 0.52], dash: [1.1, 1.38, length / 2 + 0.95, length / 2 + 0.55], glass: false };
}

/** What the driver sees in the first-person view: dashboard, steering wheel, no tinted glass. The insides are invented. */
export class Cockpit {
  private readonly group = new THREE.Group();
  private readonly rim = new THREE.Group();
  private readonly dash: THREE.Mesh;
  private readonly hood: THREE.Mesh;
  private readonly lining: THREE.Mesh;
  private readonly column = new THREE.Group();
  private inside: Vehicle | null = null;
  private hidden: THREE.Object3D[] = [];

  constructor() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.85 }), grip = new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.6 });
    this.dash = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), dark);
    this.lining = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 1 }));
    // Instruments behind the wheel
    this.hood = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), dark);
    const spokes = [0, 2.1, -2.1].map((a) => new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.014).translate(0, -0.085, 0).rotateZ(a), grip));
    this.rim.add(new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.015, 8, 30), grip), new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateX(Math.PI / 2), grip), ...spokes);
    this.column.add(this.rim);
    this.column.rotation.x = 0.42;
    this.group.add(this.dash, this.lining, this.hood, this.column);
  }

  /** Furnish this vehicle; `null` puts everything back. */
  public enter(v: Vehicle | null, passenger = false): void {
    if (v) this.rim.rotation.z = -v.steerAngle * 1.7;
    if (v === this.inside) return;
    for (const o of this.hidden) o.visible = true;
    this.hidden = [];
    this.group.removeFromParent();
    this.inside = v;
    if (!v || v.spec.bike || v.spec.open || v.tank) return;
    if (v.rotor) {
      this.hidden = v.mesh.children.filter((o) => o.userData.glass);
      for (const o of this.hidden) o.visible = false;
      return;
    }
    const p = placeOf(v, passenger), [half, top, front, rear] = p.dash;
    this.dash.scale.set(half * 2, 0.16, front - rear);
    this.dash.position.set(0, top - 0.08, (front + rear) / 2);
    this.lining.visible = p.lining !== undefined;
    if (p.lining !== undefined) {
      this.lining.scale.set(half * 2, 0.03, rear - p.lining);
      this.lining.position.set(0, top - 0.025, (rear + p.lining) / 2);
    }
    this.column.visible = this.hood.visible = Boolean(p.wheel);
    if (p.wheel) {
      this.column.position.set(...p.wheel);
      this.hood.position.set(p.wheel[0], top - 0.03, p.wheel[2] + 0.2);
    }
    v.mesh.add(this.group);
    if (p.glass || v.spec.kind === 'tractor') this.hidden = v.mesh.children.filter((o) => o.userData.glass);
    for (const o of this.hidden) o.visible = false;
  }

  /** Where the eyes are, in the world. */
  public eyes(v: Vehicle, passenger: boolean, out: THREE.Vector3): THREE.Vector3 {
    v.mesh.updateMatrixWorld();
    return v.mesh.localToWorld(out.set(...placeOf(v, passenger).eye));
  }
}
