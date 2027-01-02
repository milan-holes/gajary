import type { Humanoid, Look } from '../../entities/Humanoid';
import type { Act } from '../../gameplay/feasts/Scene';
import type { Icon } from '../../ui/Icons';

type Words = [sk: string, en: string];

/** How the player holds themselves meanwhile. */
export type Pose = 'stand' | 'sit' | 'lie' | 'kneel' | 'swim' | 'climb' | 'press' | 'milk' | 'write' | 'spoon' | 'photo' | 'throw' | 'skid';

/** Something to do at one spot: `F` pays, starts it, and after a while, or after so many well-timed presses, it is done. */
export interface Errand {
  x: number;
  z: number;
  /** Height of the floor, where there is another one below or above. */
  y?: number;
  /** Within this many metres; 1.3 if not given. */
  r?: number;
  icon: Icon;
  sk: string;
  en: string;
  price?: number;
  hp?: number;
  earn?: number;
  seconds?: number;
  pose?: Pose;
  /** Where one is meanwhile, if not here; and where one gets to in the course of it. */
  at?: { x: number; z: number; y?: number; yaw: number };
  to?: { x: number; z: number; y?: number };
  /** Afterwards one stands there and not where one began: a lift, stairs. */
  away?: { x: number; z: number; yaw: number };
  /** Good presses it takes. */
  strokes?: number;
  does?: 'forgive' | 'morning' | 'dress' | 'ticket';
  /** Banner at the end. Without a title nothing is shown. */
  title?: Words;
  text?: Words;
  /** Said by the first person of the place when it begins, one after the other. */
  says?: Words[];
}

/** Somebody who is there. */
export interface Person {
  x: number;
  z: number;
  yaw: number;
  seed: number;
  act?: Act;
  y?: number;
  look?: Partial<Look>;
  /** Pupil or player of this height. */
  child?: number;
  lines?: Words[];
  pose?: (body: Humanoid, time: number) => void;
  /** Where they are after `t` seconds, for whoever goes round, skates or swims. */
  move?: (t: number) => { x: number; z: number; yaw: number; y?: number; pace?: number };
}

/** People and errands of one place. */
export interface VenuePlan {
  id: string;
  middle: { x: number; z: number };
  reach?: number;
  /** When it is open; always if not given. A night that goes past midnight is written as 18 … 26. */
  hours?: [number, number];
  weekdays?: boolean;
  outdoor?: boolean;
  people: Person[];
  errands: Errand[];
}
