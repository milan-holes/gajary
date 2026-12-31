import * as THREE from 'three';
import type { Speech } from '../../entities/PlayerAndPeds';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { DEPOT } from '../../entities/VehicleSystem';
import { Garbage } from './Garbage';
import type { JobHost } from './Job';
import { Pizza } from './Pizza';
import { Weeds } from './Weeds';

/** Honest work: pizza, rubbish and weeds. One job at a time; the player goes on driving and walking as always. */
export class Jobs {
  public readonly group = new THREE.Group();
  public readonly pizza: Pizza;
  public readonly garbage: Garbage;
  public readonly weeds: Weeds;

  constructor(host: JobHost) {
    const { vehicles } = host, lorry = vehicles.vehicles.find((v) => v.spec.kind === 'garbage');
    this.pizza = new Pizza(host);
    this.garbage = new Garbage(host, lorry ? { x: lorry.x, z: lorry.z, yaw: lorry.yaw } : DEPOT, () => (lorry && vehicles.vehicles.includes(lorry) && !lorry.wreck && lorry.sunk === undefined ? lorry : null));
    this.weeds = new Weeds(host);
    this.group.add(this.pizza.group, this.garbage.group, this.weeds.group);
  }

  public get busy(): boolean {
    return this.pizza.running || this.garbage.running || this.weeds.running;
  }

  public prompt(x: number, z: number): Hint | null {
    for (const j of this.open()) {
      const p = j.prompt(x, z);
      if (p) return p;
    }
    return null;
  }

  public use(x: number, z: number): boolean {
    return this.open().some((j) => j.use(x, z));
  }

  /** The one that is going on, otherwise all of them. */
  private open(): (Pizza | Garbage | Weeds)[] {
    const all = [this.pizza, this.garbage, this.weeds], now = all.find((j) => j.running);
    return now ? [now] : all;
  }

  public stop(quiet = false): void {
    this.pizza.stop(quiet);
    this.garbage.stop(quiet);
    this.weeds.stop(quiet);
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.pizza.update(dt, me);
    this.garbage.update(dt, me);
    this.weeds.update(dt, me);
  }

  public get goal(): { x: number; z: number } | null {
    return this.pizza.goal ?? this.garbage.goal ?? this.weeds.goal;
  }

  public panel(): PanelState | null {
    return this.pizza.panel() ?? this.garbage.panel() ?? this.weeds.panel();
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return [...this.pizza.speeches(), ...this.garbage.speeches(me)];
  }
}
