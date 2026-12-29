import type { PlayerAndPeds } from '../../entities/PlayerAndPeds';
import type { Vehicle, VehicleSystem } from '../../entities/VehicleSystem';
import type { GajaryWorld } from '../../world/GajaryWorld';

/** What a job needs from the game around it. */
export interface JobHost {
  readonly world: GajaryWorld;
  readonly vehicles: VehicleSystem;
  readonly peds: PlayerAndPeds;
  readonly day: number;
  readonly hour: number;
  /** What the player drives. */
  readonly vehicle: Vehicle | null;
  /** On their own feet and able to do something. */
  readonly free: boolean;
  /** A match, a mission, a minigame or the police keep the player busy. */
  readonly occupied: boolean;
  earn(euros: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'done' | 'lost' | 'chime' | 'doorbell' | 'thud' | 'heave' | 'pickup'): void;
  board(v: Vehicle): void;
  /** Show the way to a house; `null`: no more. */
  lead(to: { x: number; z: number; label: string; street?: string } | null): void;
  track(event: string, data?: Record<string, string | number>): void;
}
