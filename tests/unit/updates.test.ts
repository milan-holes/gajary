import { describe, expect, it } from 'vitest';
import { CHECK_EVERY, app, due, later } from '../../src/offline';

describe('updates', () => {
  it('are looked for every hour by the clock, also after a sleep', () => {
    expect(CHECK_EVERY).toBe(3_600_000);
    const at = 1_000_000_000;
    expect(due(at + CHECK_EVERY - 1000, at)).toBe(false);
    expect(due(at + CHECK_EVERY, at)).toBe(true);
    expect(due(at + 9 * CHECK_EVERY, at)).toBe(true);
  });

  it('are asked about once', () => {
    app.fresh = true;
    later();
    expect(app.fresh).toBe(false);
  });
});
