import { afterEach, describe, expect, it } from 'vitest';
import { climate } from '../../src/entities/Climate';
import { buildPeople, Humanoid, villagerLook, wrapped } from '../../src/entities/Humanoid';

const corners = (h: Humanoid) => (h as unknown as { mesh: { geometry: { attributes: { position: { count: number } } } } }).mesh.geometry.attributes.position.count;
const somebody = (outside: boolean) => {
  const h = new Humanoid({ ...villagerLook(4), hairStyle: 'short', sleeves: 'short', lower: 'shorts' });
  h.outside = outside;
  buildPeople(Infinity);
  return h;
};
const stand = (h: Humanoid, seconds = 1) => { for (let t = 0; t < seconds; t += 0.05) h.walk(0, 0, 0.05); };

afterEach(() => Object.assign(climate, { rain: 0, winter: false }));

describe('dressed for the weather', () => {
  it('opens an umbrella in the rain and puts it away afterwards', () => {
    const h = somebody(true), bare = h.root.children.length;
    stand(h);
    expect(h.dry).toBe(false);
    climate.rain = 1;
    stand(h);
    expect(h.dry).toBe(true);
    expect(h.root.children.length).toBe(bare + 1);
    climate.rain = 0;
    stand(h);
    expect(h.dry).toBe(false);
    expect(h.root.children.length).toBe(bare);
  });

  it('needs none indoors, on the run, or with both hands full', () => {
    climate.rain = 1;
    const inside = somebody(false), busy = somebody(true), runner = somebody(true);
    busy.handsFull = true;
    stand(inside);
    stand(busy);
    for (let t = 0; t < 1; t += 0.05) runner.walk(t * 9, 5, 0.05);
    expect([inside.dry, busy.dry, runner.dry]).toEqual([false, false, false]);
  });

  it('puts on hat, scarf and jacket in the snow, but nobody does so indoors', () => {
    const out = somebody(true), inside = somebody(false), before = corners(out);
    climate.winter = true;
    for (const h of [out, inside]) h.setDetail(false);
    buildPeople(Infinity);
    expect(corners(out)).toBeGreaterThan(before);
    expect(corners(inside)).toBe(before);
    climate.winter = false;
    out.setDetail(false);
    buildPeople(Infinity);
    expect(corners(out)).toBe(before);
    expect(wrapped(villagerLook(4))).toMatchObject({ sleeves: 'long', socks: undefined });
  });
});

describe('making people', () => {
  it('spreads the work over the frames, and does it at once where that is asked for', () => {
    const crowd = Array.from({ length: 30 }, (_, i) => new Humanoid(villagerLook(i)));
    const ready = () => crowd.filter((h) => (h as unknown as { mesh: { visible: boolean } }).mesh.visible).length;
    expect(ready()).toBe(0);
    buildPeople(0);
    expect(ready()).toBe(1);
    crowd[29].setDetail(true, true);
    expect(ready()).toBe(2);
    buildPeople(Infinity);
    expect(ready()).toBe(30);
  });
});
