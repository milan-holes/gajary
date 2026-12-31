import fs from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { HEROES, heroName } from '../../src/entities/Characters';
import { GAJARY_MISSIONS, missionInLanguage } from '../../src/gameplay/MissionSystem';
import { tr } from '../../src/i18n';
import { SPAWNS, TRAVEL } from '../../src/towns/gajary';
import { NAME_MAX, tidyName } from '../../src/names';
import { PRESETS, setSettings, settings } from '../../src/settings';
import { ICONS } from '../../src/ui/Icons';
import { ISSUES, reportUrl } from '../../src/ui/Report';

const page = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
beforeEach(() => setSettings({ lang: 'sk', name: '', quality: 'auto' }));

describe('languages', () => {
  it('switch', () => {
    expect(tr('Mapa', 'Map')).toBe('Mapa');
    setSettings({ lang: 'en' });
    expect(tr('Mapa', 'Map')).toBe('Map');
  });

  it('missions are translated completely', () => {
    for (const m of GAJARY_MISSIONS) {
      setSettings({ lang: 'en' });
      const en = missionInLanguage(m);
      expect(en.title, m.id).not.toBe(m.title);
      expect(en.steps.map((s) => s.hint).filter((h, i) => h === m.steps[i].hint), m.id).toEqual([]);
      expect(en.steps.map((s) => [s.x, s.z])).toEqual(m.steps.map((s) => [s.x, s.z]));
    }
  });
});

describe('start screen', () => {
  it('has a button for every starting place and no other', () => {
    expect([...page.matchAll(/data-spawn="(\w+)"/g)].map((m) => m[1]).sort()).toEqual(SPAWNS.map((s) => s.id).sort());
  });

  it('offers the school, the football ground and Špek', () => {
    for (const id of ['school', 'stadium', 'spek']) expect(SPAWNS.some((s) => s.id === id), id).toBe(true);
    for (const id of ['school', 'gym', 'match', 'spek']) expect(TRAVEL.some((s) => s.id === id), id).toBe(true);
  });

  it('keeps the map credits', () => expect(page).toMatch(/splash-credits[\s\S]*OpenStreetMap/));
});

describe('signs', () => {
  const files = (fs.readdirSync(new URL('../../src', import.meta.url), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'))
    .map((f) => [f, fs.readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8')] as const);

  it('are drawings of our own, never emoji', () => {
    const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{2604}\u{2614}-\u{265F}\u{2668}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FF}]/u;
    for (const [f, text] of [...files, ['index.html', page] as const]) for (const line of text.split('\n')) if (emoji.test(line.replaceAll('★', ''))) expect.fail(`${f}: ${line.trim().slice(0, 120)}`);
  });

  it('named in a text exist', () => {
    let seen = 0;
    for (const [f, text] of files) for (const m of text.matchAll(/(?<!\$)\{([a-z][a-zA-Z]+)\}(?=[ '`])/g)) {
      if (!/['`].*$/.test(text.slice(text.lastIndexOf('\n', m.index), m.index))) continue;
      seen++;
      expect(Object.keys(ICONS), `${f}: ${m[0]}`).toContain(m[1]);
    }
    expect(seen).toBeGreaterThan(20);
    for (const m of page.matchAll(/data-ico="?(\w+)/g)) expect(Object.keys(ICONS)).toContain(m[1]);
  });
});

describe('settings', () => {
  it('a single detail makes the quality custom, a preset sets all', () => {
    setSettings({ quality: 'low' });
    expect(settings.view).toBe(PRESETS.low.view);
    setSettings({ view: 999 });
    expect(settings.quality).toBe('custom');
  });

  it('names are tidied', () => {
    expect(tidyName('  Jano \n z  Gajár ')).toBe('Jano z Gajár');
    expect(tidyName('x'.repeat(99)).length).toBe(NAME_MAX);
  });

  it('a character without a name uses its own', () => {
    expect(heroName()).toBe(HEROES.find((h) => h.id === settings.hero)?.sk);
    setSettings({ name: 'Ferko' });
    expect(heroName()).toBe('Ferko');
  });
});

describe('report on GitHub', () => {
  const place = { street: 'Hlavná', x: 12.4, z: -3.2, lat: 48.4667, lon: 16.924 };

  it('opens the form of this project, filled in', () => {
    const url = new URL(reportUrl('bug', place));
    expect(url.origin + url.pathname).toBe(`${ISSUES}/new`);
    expect(url.searchParams.get('labels')).toBe('bug');
    expect(url.searchParams.get('body')).toContain('Hlavná');
    expect(new URL(reportUrl('idea', null)).searchParams.get('labels')).toBe('enhancement');
  });

  it('never gives away the name typed for the character', () => {
    setSettings({ name: 'Tajomstvo' });
    for (const kind of ['bug', 'idea'] as const) expect(decodeURIComponent(reportUrl(kind, place))).not.toContain('Tajomstvo');
  });
});
