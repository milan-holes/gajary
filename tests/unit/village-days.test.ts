import { describe, expect, it } from 'vitest';
import { beds } from '../../src/entities/Drunks';
import { HEROES } from '../../src/entities/Characters';
import { DYE, STYLES, priceOf, readCuts, withHair, writeCuts } from '../../src/entities/Haircuts';
import { MapIndex } from '../../src/world/Footprint';
import { LUNCH, SOUPS, WEEK, lunchOn, serving } from '../../src/gameplay/daily/CanteenRules';
import { CLASSROOMS, chairs } from '../../src/gameplay/daily/Lessons';
import { MASS, onTheWay, partOf, waysToChurch } from '../../src/gameplay/daily/Mass';
import { isSunday, isWeekend, weekday } from '../../src/gameplay/league/LeagueRules';
import { LASTS, readPlaced, writePlaced } from '../../src/gameplay/outdoors/Graves';
import { STAGES, aimAt, fly, lob, readMen, writeMen } from '../../src/gameplay/outdoors/SnowRules';
import { churchFrame } from '../../src/world/ChurchInterior';
import { ENTERABLE } from '../../src/world/Interiors';
import { map } from './map';

describe('school', () => {
  it('cooks two dishes and a soup on every weekday and nothing at the weekend', () => {
    for (let day = 0; day < 14; day++) {
      const menu = lunchOn(day);
      expect(menu === null, `${day}`).toBe(isWeekend(day));
      expect(serving(day, 12)).toBe(!isWeekend(day));
      expect(serving(day, LUNCH.to + 1)).toBe(false);
      if (menu) expect(SOUPS[weekday(day)]).toBeDefined();
    }
    const names = Object.values(WEEK).flat().map((l) => l.sk);
    expect(new Set(names).size).toBe(10);
    for (const l of Object.values(WEEK).flat()) expect(l.plate.length).toBeGreaterThan(0);
  });

  it('has a chair in every classroom for each child, inside its walls', () => {
    for (const r of CLASSROOMS) {
      expect(chairs(r)).toHaveLength(r.desks.length * 6);
      for (const [x, z] of chairs(r)) expect(x > r.x0 + 0.5 && x < r.x1 - 1.5 && z > r.z0 + 0.5 && z < r.z1 - 0.5, r.id).toBe(true);
    }
  });
});

describe('Sunday', () => {
  it('is one day of seven', () => {
    expect([0, 1, 2, 3, 9].map(isSunday)).toEqual([false, false, true, false, true]);
  });

  it('brings couples from houses around to the church in time and home again', () => {
    const f = churchFrame(map.buildings.find((b) => b.id === ENTERABLE.church)!), door: [number, number] = [f.x + Math.sin(f.yaw) * (f.L + 2.6), f.z + Math.cos(f.yaw) * (f.L + 2.6)];
    const ways = waysToChurch(map, door);
    expect(ways.length).toBeGreaterThanOrEqual(6);
    for (const w of ways) expect(w[w.length - 1]).toEqual(door);
    for (let i = 0; i < 14; i++) for (const length of [80, 210]) {
      expect(onTheWay(MASS.first, length, i).there).toBe('home');
      expect(onTheWay(MASS.from, length, i)).toEqual({ s: length, there: 'seated' });
      expect(onTheWay(MASS.to - 0.01, length, i).there).toBe('seated');
      expect(onTheWay(MASS.last, length, i).there).toBe('home');
      // Nobody jumps on the way
      for (let h: number = MASS.first; h < MASS.last; h += 0.01) expect(Math.abs(onTheWay(h + 0.01, length, i).s - onTheWay(h, length, i).s)).toBeLessThan(6);
    }
    expect([9, 10.1, 10.3, 10.7, 11.2].map(partOf)).toEqual(['before', 'song', 'sermon', 'kneel', 'after']);
  });

  it('leaves at most one drunk asleep at the church by day', () => {
    expect(beds(map, new MapIndex(map))).toHaveLength(1);
  });
});

describe('barber', () => {
  it('keeps a haircut for each character and forgives rubbish in the settings', () => {
    const cuts = { driver: { style: 'mohawk', hair: 0x00ff10, beard: true }, granny: { style: 'bald', hair: 0xffffff, beard: false } };
    expect(readCuts(writeCuts(cuts))).toEqual(cuts);
    expect(readCuts('x;driver:wig:000000:1;driver:crop:zz:1;;')).toEqual({});
  });

  it('charges only for what changes', () => {
    const { look } = HEROES[0], now = { style: 'crop', hair: look.hair, beard: Boolean(look.beard) };
    expect(priceOf(now, { ...now }, look)).toBe(0);
    expect(priceOf(now, { ...now, hair: 0xffffff }, look)).toBe(DYE);
    expect(priceOf(null, { ...now, style: 'mohawk' }, look)).toBe(STYLES.find((s) => s.id === 'mohawk')!.price);
    expect(withHair(look, { ...now, style: 'long' })).toMatchObject({ hairStyle: 'long', cut: undefined, top: look.top });
    expect(withHair(look, undefined)).toBe(look);
  });
});

describe('cemetery and snow', () => {
  it('lets candles and flowers go after some days', () => {
    const list = [{ grave: 4, what: 'c' as const, day: 10 }, { grave: 5, what: 'f' as const, day: 10 }];
    expect(readPlaced(writePlaced(list), 10, 100)).toEqual(list);
    expect(readPlaced(writePlaced(list), 10 + LASTS.c, 100).map((p) => p.what)).toEqual(['f']);
    expect(readPlaced('9999.c.10,x.y.z,', 10, 100)).toEqual([]);
  });

  it('throws a snowball so that it lands where it was aimed', () => {
    const to = { x: 3, y: 1.4, z: 11 }, b = lob({ x: 0, y: 1.6, z: 0 }, to);
    let best = Infinity;
    for (let t = 0; t < 3; t += 1 / 60) {
      fly(b, 1 / 60);
      best = Math.min(best, Math.hypot(b.x - to.x, b.y - to.y, b.z - to.z));
    }
    expect(best).toBeLessThan(0.35);
    expect(aimAt({ x: 0, z: 0 }, 0, [{ x: 0, z: -5 }, { x: 0.4, z: 9 }])).toEqual({ x: 0.4, z: 9 });
  });

  it('remembers snowmen', () => {
    const men = [{ x: 12.5, z: -4.5, yaw: 1.25, stage: STAGES, n: 2 }];
    expect(readMen(writeMen(men))).toEqual(men);
    expect(readMen('a/b/c,')).toEqual([]);
  });
});
