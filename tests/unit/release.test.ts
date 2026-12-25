import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { format, markdown, nextVersion, release, stepFor } from '../../scripts/release.mjs';
import { released, releases } from '../../src/changelog';

const read = (name: string) => fs.readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
const log = JSON.parse(read('changelog.json')) as { next: { type: string; sk: string; en: string }[]; releases: { version: string; date: string; changes: { type: string; sk: string; en: string }[] }[] };

describe('releases', () => {
  it('the newest version is the one of the package', () => {
    const p = JSON.parse(read('package.json')) as { version: string }, lock = JSON.parse(read('package-lock.json')) as { version: string };
    expect([p.version, lock.version, released]).toEqual([log.releases[0].version, log.releases[0].version, log.releases[0].version]);
  });

  it('every entry is there in both languages and of a known kind', () => {
    for (const c of [...log.next, ...releases.flatMap((r) => r.changes)]) {
      expect(['feat', 'fix']).toContain(c.type);
      expect(c.sk.length).toBeGreaterThan(8);
      expect(c.en.length).toBeGreaterThan(8);
      expect(c.sk).not.toBe(c.en);
    }
  });

  it('CHANGELOG.md and the layout of changelog.json are up to date (npm run release -- changelog)', () => {
    expect(read('CHANGELOG.md')).toBe(markdown(log));
    expect(read('changelog.json')).toBe(format(log));
  });

  it('counts versions by the kind of changes', () => {
    expect(['patch', 'minor', 'major', '3.1.4'].map((h) => nextVersion('1.2.3', h))).toEqual(['1.2.4', '1.3.0', '2.0.0', '3.1.4']);
    expect(stepFor([{ type: 'fix' }])).toBe('patch');
    expect(stepFor([{ type: 'fix' }, { type: 'feat' }])).toBe('minor');
    const one = { type: 'fix', sk: 'oprava', en: 'repair' }, before = { next: [one], releases: [{ version: '1.0.0', date: '2026-01-01', changes: [] }] };
    const after = release(before, '2026-02-02');
    expect(after).toMatchObject({ next: [], releases: [{ version: '1.0.1', date: '2026-02-02', changes: [one] }, { version: '1.0.0' }] });
    expect(() => release(after, '2026-02-03')).toThrow(/Nothing to release/);
    expect(() => release(before, '2026-02-02', '0.9.0')).toThrow(/not newer/);
  });
});
