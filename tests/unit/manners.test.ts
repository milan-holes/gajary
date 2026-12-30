import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Humanoid, villagerLook } from '../../src/entities/Humanoid';
import { LASTS, gesture, type Gesture } from '../../src/entities/Gestures';
import { CHARACTERS, CHATS, personOf } from '../../src/entities/Personality';
import { PlayerAndPeds, type Pedestrian } from '../../src/entities/PlayerAndPeds';
import { setSettings } from '../../src/settings';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import * as THREE from 'three';
import { village } from './map';

let world: GajaryWorld, people: PlayerAndPeds;
const STEP = 1 / 20, WHERE = { x: -16, z: 32 };
const ALL = Object.keys(LASTS) as Gesture[];
beforeAll(async () => void ({ world } = await village()), 180_000);
beforeEach(() => {
  setSettings({ people: 4, lang: 'sk' });
  people = new PlayerAndPeds(world);
  Object.assign(people.state, WHERE);
});
/** Everybody who is not needed goes far away. */
function only(...at: [number, number][]): Pedestrian[] {
  const all = (people as unknown as { peds: Pedestrian[] }).peds;
  all.forEach((p, i) => Object.assign(p, at[i] ? { x: WHERE.x + at[i][0], z: WHERE.z + at[i][1], idle: 5, turnTimer: 99 } : { gone: true }));
  for (const p of all) p.manner.rest = 99;
  return all.slice(0, at.length);
}
function pass(seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += STEP) {
    people.updatePedestrians(STEP, null, () => undefined, () => undefined);
    each?.();
  }
}

describe('gestures', () => {
  it('keep elbows and heads as people have them, at every moment', () => {
    for (const g of ALL) for (let t = 0; t <= LASTS[g]; t += 0.05) for (const [bone, turn] of Object.entries(gesture(g, t))) {
      expect(turn.every(Number.isFinite), `${g} ${bone}`).toBe(true);
      if (bone.startsWith('fore')) expect(turn[0], `${g}: the elbow bends one way only`).toBeLessThanOrEqual(0.001);
      if (bone === 'head') expect(Math.hypot(...turn), g).toBeLessThan(0.8);
      // Only granny bends that low, and it hurts
      if (bone === 'spine') expect(Math.hypot(...turn), g).toBeLessThan(g === 'back' ? 0.65 : 0.35);
    }
  });

  it('put the hands where they belong', () => {
    const body = new Humanoid({ ...villagerLook(0), height: 1.78 }), hand = new THREE.Vector3();
    const at = (g: Gesture, side: 'L' | 'R', t = 0.5) => {
      body.walk(0, 0, 0.1);
      body.gesture(gesture(g, t), 1);
      body.root.updateMatrixWorld(true);
      return body.hand(side, hand).clone();
    };
    expect(at('wave', 'R').y, 'above the head').toBeGreaterThan(1.7);
    expect(at('call', 'R').distanceTo(new THREE.Vector3(-0.12, 1.62, 0.05)), 'phone at the ear').toBeLessThan(0.22);
    expect(at('palm', 'R').distanceTo(new THREE.Vector3(0, 1.6, 0.15)), 'hand on the face').toBeLessThan(0.24);
    for (const s of ['L', 'R'] as const) {
      expect(at('behind', s).z, 'behind the back').toBeLessThan(-0.05);
      expect(at('text', s).z, 'in front of the breast').toBeGreaterThan(0.2);
      expect(at('cover', s).y, 'over the head').toBeGreaterThan(1.6);
    }
    expect(at('size', 'L', 2).x - at('size', 'R', 2).x, 'as long as the fish').toBeGreaterThan(0.8);
    body.dispose();
  });
});

describe('characters', () => {
  it('are of every kind in a small crowd, and stay who they are', () => {
    const crowd = Array.from({ length: 28 }, (_, i) => personOf(i, villagerLook(i)));
    expect(new Set(crowd.map((p) => p.kind)).size).toBeGreaterThanOrEqual(7);
    expect(new Set(crowd.map((p) => p.name)).size).toBeGreaterThan(14);
    expect(personOf(5, villagerLook(5))).toEqual(crowd[5]);
    for (const c of Object.values(CHARACTERS)) expect([c.talks.length, c.habits.length > 2, c.pace > 0.5 && c.pace < 1.6]).toEqual([3, true, true]);
    expect(CHATS.every((c) => c.length >= 3)).toBe(true);
  });
});

describe('villagers', () => {
  it('stop for a chat, face each other, take turns, and go on', () => {
    const [a, b] = only([2, 6], [5, 6]);
    a.manner.rest = b.manner.rest = 0;
    a.soul!.kind = b.soul!.kind = 'chatty';
    const said = new Set<string>();
    let close = 9, facing = 9;
    pass(26, () => {
      if (!a.manner.chat) return;
      if (a.saying > 0) said.add(`a ${a.says}`);
      if (b.saying > 0) said.add(`b ${b.says}`);
      close = Math.min(close, Math.hypot(a.x - b.x, a.z - b.z));
      facing = Math.min(facing, Math.cos(a.yaw - b.yaw));
    });
    expect(close).toBeLessThan(1.6);
    expect(close).toBeGreaterThan(0.7);
    expect(facing, 'eye to eye').toBeLessThan(-0.9);
    expect([...said].some((s) => s.startsWith('a')) && [...said].some((s) => s.startsWith('b'))).toBe(true);
    expect(a.manner.chat).toBeNull();
    expect(a.manner.rest).toBeGreaterThan(0);
  });

  it('tell the player a story in two parts, and look at them', () => {
    const [p] = only([1.2, 0]);
    people.talkTo(p);
    const first = p.says;
    expect(people.manners.told(p)).toBe(false);
    pass(1);
    expect(Math.cos(p.yaw - Math.atan2(people.state.x - p.x, people.state.z - p.z))).toBeGreaterThan(0.95);
    pass(3);
    expect(p.says).not.toBe(first);
    expect(people.manners.told(p), 'now one may ask for a fight').toBe(true);
    const next = p.soul!.story;
    people.talkTo(p);
    expect(p.soul!.story).toBe(next + 1);
  });

  it('remember who hit them', () => {
    const [p] = only([1, 0]);
    p.manner.grudge = true;
    people.talkTo(p);
    expect(p.manner.punch).toBeNull();
    expect(p.manner.doing?.what).toMatch(/finger|aside/);
  });

  it('complain when somebody walks into them', () => {
    const [p] = only([3, 0]);
    p.saying = 0;
    for (let i = 0; i < 40 && p.saying <= 0; i++) {
      people.state.x += 0.1;
      pass(STEP / 2);
    }
    expect(CHARACTERS[p.soul!.kind].bumped.map((l) => l[0])).toContain(p.says);
  });

  it('turn their head to the player, but never like an owl', () => {
    const [p] = only([0, 3]);
    // Whoever reads a message looks up at nobody
    Object.assign(p.manner, { next: 99, doing: null });
    p.soul!.kind = 'chatty';
    let most = 0;
    for (const yaw of [0, 1, 2, 3, 4, 5, 6]) {
      p.yaw = yaw;
      pass(0.6);
      most = Math.max(most, Math.abs(p.manner.gaze));
    }
    expect(most).toBeGreaterThan(0.3);
    expect(most).toBeLessThan(1.2);
  });

  it('hurry in the rain and drop a chat', () => {
    const [a, b] = only([2, 6], [4, 6]);
    a.manner.rest = b.manner.rest = 0;
    a.soul!.kind = b.soul!.kind = 'chatty';
    pass(8);
    people.manners.rain = true;
    const { x, z } = a;
    pass(3);
    expect(a.manner.chat).toBeNull();
    expect(Math.hypot(a.x - x, a.z - z)).toBeGreaterThan(1.5);
  });
});
