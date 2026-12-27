import { describe, expect, it } from 'vitest';
import { FEASTS } from '../../src/gameplay/Calendar';
import { ACROSS, ALONG, CELL, PLOTS, PlotState, RIPE, fromPlot, toPlot } from '../../src/gameplay/FieldRules';
import { MARKET, STALLS, goodAt, marketDay, marketOpen } from '../../src/gameplay/MarketRules';

const over = (s: PlotState, now: number, part = 1) => {
  let last = null;
  for (let k = 0; k < ACROSS * part; k++) for (let i = 0; i < ALONG; i++) {
    const p = fromPlot(s.plot, (i + 0.5 - ALONG / 2) * CELL, (k + 0.5 - ACROSS / 2) * CELL), hit = s.drive(p.x, p.z, now);
    if (hit?.finished) return hit.finished;
    last ??= hit;
  }
  return last && null;
};

describe('fields and market', () => {
  it('goes through the year on a plot: plough, sow, wait, reap, and again', () => {
    const s = new PlotState(PLOTS[0]);
    expect(over(s, 10, 0.5)).toBe(null);
    expect(s.share).toBe(0.5);
    expect(over(s, 10)).toBe('plough');
    expect(over(s, 11)).toBe('sow');
    expect([over(s, 12), s.tick(11 + RIPE / 2), s.growth(11 + RIPE / 2)]).toEqual([null, false, 0.5]);
    expect([s.tick(11 + RIPE), s.tick(12 + RIPE), s.work]).toEqual([true, false, 'reap']);
    expect(over(s, 30)).toBe('reap');
    expect(s.work).toBe('plough');
  });

  it('turns places on the plots back and forth, and works nowhere beside them', () => {
    for (const p of PLOTS) {
      const q = fromPlot(p, 11, -7), { a, b } = toPlot(p, q.x, q.z), out = fromPlot(p, 0, 40);
      expect([a, b].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([11, -7]);
      expect(new PlotState(p).drive(out.x, out.z, 0)).toBe(null);
    }
  });

  it('opens the market on some mornings, never while a feast is on by the hall', () => {
    const days = FEASTS.map((_, d) => d).filter(marketDay);
    expect(days.length).toBe(4);
    for (const d of days) {
      expect([marketOpen(d, 7.9), marketOpen(d, 8), marketOpen(d, 12.9), marketOpen(d, 13)]).toEqual([false, true, true, false]);
      if (Math.hypot(FEASTS[d].x - MARKET.x, FEASTS[d].z - MARKET.z) < 40) expect(FEASTS[d].from).toBeGreaterThanOrEqual(MARKET.to);
    }
  });

  it('sells every kind of goods at a spot of its own', () => {
    const at = STALLS.flatMap((s, i) => s.goods.map((_, k) => goodAt(i, k)));
    at.forEach((p, i) => at.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.8)));
  });
});
