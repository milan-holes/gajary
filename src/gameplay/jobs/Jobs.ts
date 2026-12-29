import * as THREE from 'three';
import type { Speech } from '../../entities/PlayerAndPeds';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { Garbage } from './Garbage';
import type { JobHost } from './Job';
import { Pizza } from './Pizza';

/** Honest work: pizza and rubbish. One job at a time; the player goes on driving and walking as always. */
export class Jobs {
  public readonly group = new THREE.Group();
  public readonly pizza: Pizza;
  public readonly garbage: Garbage;

  constructor(host: JobHost) {
    const { vehicles } = host, lorry = vehicles.vehicles.find((v) => v.spec.kind === 'garbage')!;
    this.pizza = new Pizza(host);
    this.garbage = new Garbage(host, { x: lorry.x, z: lorry.z, yaw: lorry.yaw }, () => (vehicles.vehicles.includes(lorry) && !lorry.wreck && lorry.sunk === undefined ? lorry : null));
    this.group.add(this.pizza.group, this.garbage.group);
  }

  public get busy(): boolean {
    return this.pizza.running || this.garbage.running;
  }

  public prompt(x: number, z: number): Hint | null {
    return (this.garbage.running ? null : this.pizza.prompt(x, z)) ?? (this.pizza.running ? null : this.garbage.prompt(x, z));
  }

  public use(x: number, z: number): boolean {
    return (!this.garbage.running && this.pizza.use(x, z)) || (!this.pizza.running && this.garbage.use(x, z));
  }

  public stop(quiet = false): void {
    this.pizza.stop(quiet);
    this.garbage.stop(quiet);
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.pizza.update(dt, me);
    this.garbage.update(dt, me);
  }

  public get goal(): { x: number; z: number } | null {
    return this.pizza.goal ?? this.garbage.goal;
  }

  public panel(): PanelState | null {
    return this.pizza.panel() ?? this.garbage.panel();
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return [...this.pizza.speeches(), ...this.garbage.speeches(me)];
  }
}
