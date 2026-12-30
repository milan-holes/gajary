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
    createElement: () => ({ dataset: {} }),
    head: { querySelector: () => null, appendChild: (s: { src: string }) => loaded.push(s.src) },
  });
  const { settings } = await import('../../src/settings'), analytics = await import('../../src/analytics');
  settings.analytics = answer;
  analytics.bindAnalytics();
  const events = () => ((win.dataLayer ?? []) as ArrayLike<unknown>[]).filter((a) => a[0] === 'event').length;
  return { ...analytics, click, loaded, shown, win, events };
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('Google Analytics', () => {
  it('loads nothing before a yes, and stops after a no', async () => {
    const p = await page('ask');
    p.track('beer');
    expect([p.loaded, p.shown.box, p.events()]).toEqual([[], true, 0]);
    p.click['consent-yes']();
    p.track('beer');
    expect([p.loaded.length, p.shown.box, p.events(), p.win[`ga-disable-${ID}`]]).toEqual([1, false, 1, false]);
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

  it('lets the hosting count visits without asking, only in its own builds', async () => {
    vi.stubEnv('VITE_VISITS', 'vercel');
    const p = await page('no'), [what, change] = (p.win.vaq as [string, (e: { type: string; url: string }) => object][])[0];
    expect(p.loaded).toEqual(['/_vercel/insights/script.js']);
    // The code of an invitation stays here
    expect([what, change({ type: 'pageview', url: 'https://gajary.example/?hra=sach-abcdefghij#x' })]).toEqual(['beforeSend', { type: 'pageview', url: 'https://gajary.example/' }]);
  });
});
