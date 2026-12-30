import { describe, expect, it } from 'vitest';
import { COLOURS, LONGEST, MOST, SIZE, readTags, sees, tidyWords, wallAt, writeTags, type Tag } from '../../src/gameplay/outdoors/TagRules';

const tag = (over: Partial<Tag> = {}): Tag => ({ x: 12.34, y: 1.4, z: -56.78, yaw: 1.571, what: '=ZÁHORÁCI', colour: 2, ...over });
const HOUSE = [[0, 0], [10, 0], [10, 6], [0, 6]] as const;

describe('tags on walls', () => {
  it('stay between visits, words with commas and slashes included', () => {
    const all = [tag(), tag({ what: 'pig', colour: COLOURS.length - 1 }), tag({ what: '=ČO JE?' })];
    expect(readTags(writeTags(all))).toEqual(all);
  });

  it('keep the newest when there are too many, and drop what cannot be read', () => {
    const many = Array.from({ length: MOST + 5 }, (_, i) => tag({ x: i }));
    expect(readTags(writeTags(many)).map((t) => t.x)).toEqual(many.slice(5).map((t) => t.x));
    for (const bad of ['', 'x', '1/2/3/4/99/pig', '1/2/3/4/0/cow', '1/2/3/4/0/%', '1//3/4/0/pig', '1/2/3/4/0/=', `1/2/3/4/0/${encodeURIComponent('=<b>')}`]) expect(readTags(bad), bad).toEqual([]);
  });

  it('take the player\'s own words, short and without odd signs', () => {
    expect(tidyWords('  jožo   <3 ')).toBe('JOŽO 3');
    expect(tidyWords('x'.repeat(40))).toHaveLength(LONGEST);
  });

  it('land where one looks, off the corners, facing away from the wall', () => {
    const w = wallAt({ x: 5, z: -1.5 }, 0, HOUSE)!;
    expect(w.x).toBeCloseTo(5);
    expect(w.z).toBeCloseTo(0);
    expect(Math.cos(w.yaw - Math.PI)).toBeCloseTo(1);
    expect(wallAt({ x: 0.2, z: -1.5 }, 0, HOUSE)!.x).toBeGreaterThan(SIZE.w / 2);
    // Too far away, with the back to it, along it
    expect(wallAt({ x: 5, z: -4 }, 0, HOUSE)).toBeNull();
    expect(wallAt({ x: 5, z: -1.5 }, Math.PI, HOUSE)).toBeNull();
    expect(wallAt({ x: 5, z: -1.5 }, Math.PI / 2, HOUSE)).toBeNull();
    // A shed too narrow for it
    expect(wallAt({ x: 0.6, z: -1 }, 0, [[0, 0], [1.2, 0], [1.2, 1.2], [0, 1.2]])).toBeNull();
  });

  it('are seen by whoever looks that way with nothing between, by night only from near', () => {
    const me = { x: 0, z: 0 }, open = () => true;
    expect(sees({ x: 0, z: 15, yaw: Math.PI }, me, 0, open)).toBe(true);
    expect(sees({ x: 0, z: 15, yaw: 0 }, me, 0, open)).toBe(false);
    expect(sees({ x: 0, z: 3, yaw: 0 }, me, 0, open)).toBe(true);
    expect(sees({ x: 0, z: 15, yaw: Math.PI }, me, 1, open)).toBe(false);
    expect(sees({ x: 0, z: 15, yaw: Math.PI }, me, 0, () => false)).toBe(false);
  });
});
