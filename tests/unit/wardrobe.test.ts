import { describe, expect, it } from 'vitest';
import { HEROES } from '../../src/entities/Characters';
import { DANCES, DANCING, danceAt, nextDance } from '../../src/entities/Dances';
import { STYLES } from '../../src/entities/Haircuts';
import { BEAT } from '../../src/entities/Moves';
import { HAIRDOS, SIZES, anyLook, isLook, packLook, readLook, readLooks, writeLooks } from '../../src/entities/Wardrobe';

describe('wardrobe', () => {
  it('writes a look down and reads the same one again', () => {
    for (let i = 0; i < 200; i++) {
      const text = packLook(anyLook());
      expect(text.length).toBeLessThanOrEqual(90);
      expect(packLook(readLook(text)!)).toBe(text);
    }
    for (const h of HEROES) expect(readLook(packLook(h.look)), h.id).toMatchObject({ build: h.look.build, top: h.look.top, lower: h.look.lower, hairStyle: h.look.hairStyle });
    // The barber only sells what the wardrobe knows
    expect(STYLES.every((s) => HAIRDOS.some((h) => h.id === s.id))).toBe(true);
  });

  it('believes nothing that comes from outside', () => {
    const good = packLook(HEROES[0].look);
    for (const bad of ['', 'granny', `${good}x`, good.replace(/^m/, 'x'), good.replace(/-[a-z]+-/, '-nohair-'), '<b>']) expect(readLook(bad), bad).toBeNull();
    expect(readLook(good.replace(/^m-\d+-\d+/, 'm-999-999'))).toMatchObject({ height: SIZES.height[1], girth: SIZES.girth[1] });
    expect(isLook(good)).toBe(true);
    expect(readLooks(writeLooks({ driver: good, granny: good }))).toEqual({ driver: good, granny: good });
    expect(readLooks(`driver:rubbish;:${good};granny:${good}`)).toEqual({ granny: good });
  });
});

describe('dances in the street', () => {
  it('moves every joint only as far as a body can', () => {
    for (const d of DANCES) {
      let last = d.at(0), moved = 0;
      for (let b = 0.02; b < 16; b += 0.02) {
        const p = d.at(b), t = p.turn;
        for (const [bone, [x, y, z]] of Object.entries(t)) {
          expect([x, y, z].every((v, i) => Number.isFinite(v) && (Math.abs(v) < 3.3 || (bone === 'hips' && i === 1))), `${d.en} ${bone} at ${b}`).toBe(true);
          // Knees bend back, elbows forward
          if (bone.startsWith('shin')) expect(x, `${d.en} ${bone}`).toBeGreaterThan(-0.05);
          if (bone.startsWith('fore')) expect(x, `${d.en} ${bone}`).toBeLessThan(0.35);
          moved += Math.abs(x - last.turn[bone as keyof typeof t][0]);
        }
        last = p;
      }
      expect(moved, d.en).toBeGreaterThan(3);
    }
  });

  it('starts and ends standing', () => {
    const n = DANCES.findIndex((d) => d.en === 'Odzemok');
    expect(danceAt(n, 0).turn.thighL[0]).toBeCloseTo(danceAt(n, DANCING, 0).turn.thighL[0]);
    expect(danceAt(n, 2 * BEAT).turn.thighL[0]).toBeLessThan(-0.9);
  });

  it('never dances the same thing twice in a row, and knows them all', () => {
    const seen = new Set<number>();
    for (let last = -1, i = 0; i < 2000; i++) {
      const n = nextDance(last);
      expect(n !== last && n >= 0 && n < DANCES.length).toBe(true);
      seen.add(last = n);
    }
    expect(seen.size).toBe(DANCES.length);
  });
});
