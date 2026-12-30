import { afterEach, describe, expect, it, vi } from 'vitest';

const ID = 'G-TEST1234';

/** The module as a fresh page would load it, with the player's earlier answer. */
async function page(answer: 'ask' | 'yes' | 'no', id = ID) {
  vi.resetModules();
  vi.stubEnv('VITE_GA_ID', id);
  const click: Record<string, () => void> = {}, loaded: string[] = [], shown = { box: false }, win: Record<string, unknown> = {};
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    getElementById: (name: string) => ({ classList: { toggle: (_: string, hidden: boolean) => (shown.box = !hidden) }, addEventListener: (_: string, f: () => void) => (click[name] = f) }),
    createElement: () => ({}),
    head: { appendChild: (s: { src: string }) => loaded.push(s.src) },
  });
  const { settings } = await import('../../src/settings'), analytics = await import('../../src/analytics');
  settings.analytics = answer;
  analytics.bindAnalytics();
  const events = () => ((win.dataLayer ?? []) as ArrayLike<unknown>[]).filter((a) => a[0] === 'event').length;
  return { ...analytics, click, loaded, shown, win, events };
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('Google Analytics', () => {
  it('counts by default and says so, until the player switches it off', async () => {
    const p = await page('ask');
    expect([p.loaded.length, p.shown.box]).toEqual([1, true]);
    p.track('beer');
    expect(p.events()).toBe(1);
    p.click['consent-no']();
    p.track('beer');
    expect([p.events(), p.shown.box, p.win[`ga-disable-${ID}`]]).toEqual([1, false, true]);
  });

  it('loads nothing for somebody who has refused before, or without an id', async () => {
    for (const p of [await page('no'), await page('ask', '')]) {
      p.track('beer');
      expect([p.loaded, p.shown.box, p.events()]).toEqual([[], false, 0]);
    }
  });
});
