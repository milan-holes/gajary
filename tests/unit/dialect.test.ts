import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';
import { FEASTS } from '../../src/gameplay/Calendar';
import { tr } from '../../src/i18n';
import { setSettings } from '../../src/settings';
import { bySound, known, zah } from '../../src/zahoractina';

const ROOT = new URL('../../', import.meta.url).pathname;

/** Every Slovak text a player can read: first argument of `tr`, properties called sk or …Sk, and what index.html translates. */
function texts(): string[] {
  const out: string[] = [];
  const grab = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n)) out.push(n.text);
    else if (ts.isTemplateExpression(n)) {
      out.push([n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join(' [] '));
      n.templateSpans.forEach((s) => grab(s.expression));
    } else if (!(ts.isCallExpression(n) && n.expression.getText() === 'tr')) ts.forEachChild(n, grab);
  };
  const look = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && n.expression.getText() === 'tr') grab(n.arguments[0]);
    // Lines written as [Slovak, English]
    if (/Personality\.ts$/.test(n.getSourceFile().fileName) && ts.isArrayLiteralExpression(n) && n.elements.length === 2 && n.elements.every((e) => ts.isStringLiteralLike(e) && / |[.!?]$/.test(e.text))) grab(n.elements[0]);
    if (ts.isPropertyAssignment(n) && /^sk$|Sk$/.test(n.name.getText())) grab(n.initializer);
    ts.forEachChild(n, look);
  };
  for (const f of fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }) as string[]) {
    if (f.endsWith('.ts')) look(ts.createSourceFile(f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), ts.ScriptTarget.Latest, true));
  }
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of page.matchAll(/<(\w+)[^>]*?data-en="[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)) out.push(m[2]);
  return out;
}

afterAll(() => setSettings({ lang: 'sk', name: '' }));

describe('Záhoráčtina', () => {
  it('is what a new player gets', async () => {
    localStorage.clear();
    const { settings } = await import('../../src/settings');
    // The module was loaded with an empty store
    expect(['zah', 'sk']).toContain(settings.lang);
    expect(fs.readFileSync(path.join(ROOT, 'src/settings.ts'), 'utf8')).toMatch(/lang: 'sk', langPicked: false/);
    setSettings({ lang: 'zah' });
    expect(tr('Teraz nie je čas.', 'Not now.')).toMatch(/^Fčil /);
  });

  it('knows every word of the game that sounds different, so that no text changes unread', () => {
    const all = texts();
    expect(all.length).toBeGreaterThan(500);
    const strange = new Set<string>();
    for (const t of all) for (const w of t.replace(/<[^>]*>|&\w+;|https?:\S+|\[[^\]]*\]|\{\w+\}/g, ' ').match(/\p{L}+/gu) ?? []) {
      // With a capital it may be the first word of a sentence, which stays Slovak unless the dictionary has it; names go into SAME
      const small = w.toLowerCase();
      if (bySound(small) !== small && !known(small)) strange.add(w);
    }
    expect([...strange]).toEqual([]);
  });

  it('leaves tags, keys, addresses and the name of the player alone', () => {
    expect(zah('<b class="hlava">[Dole]</b> https://www.gajary.sk/hlava')).toBe('<b class="hlava">[Dole]</b> https://www.gajary.sk/hlava');
    expect(zah('Vitaj, Teraz!', 'Teraz')).toContain('Teraz');
    expect(zah('Vitaj, Teraz!')).not.toContain('Teraz');
  });

  it('knows short phrases, and the first word of a sentence as well', () => {
    expect(zah('Rieka Morava')).toBe('Ríka Morava');
    expect(zah('NIE JE TVOJ')).toBe('NENI TVÚJ');
    expect(zah('zblízka uvidíš čísla domov')).toContain('čísla domú');
    expect(zah('Ten má výdrž!')).toBe('Ten má výdrž!');
  });

  it('turns no text into nothing, and has neither ř nor ě', () => {
    for (const f of FEASTS) for (const t of [f.sk, f.whatSk, f.placeSk, f.dateSk]) expect(zah(t).length).toBeGreaterThan(3);
    // The dialect of Gajary has neither
    for (const t of texts()) expect(zah(t.replace(/\p{Lu}\p{L}*/gu, ''))).not.toMatch(/[řě]/);
  });
});
