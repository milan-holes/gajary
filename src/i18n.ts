import { settings } from './settings';
import { zah } from './zahoractina';

export type { Lang } from './settings';

/** Pick the text for the current language: `tr('Mapa', 'Map')`. Slovak is the original; Záhoráčtina is made from it, see zahoractina.ts. */
export function tr(sk: string, en: string): string {
  return settings.lang === 'en' ? en : settings.lang === 'zah' ? zah(sk, settings.name) : sk;
}

const originals = new WeakMap<Element, string>();
const titles = new WeakMap<Element, string>();

/**
 * Static page texts: the markup holds the Slovak text and `data-en` the English one
 * (`data-en-title` for tooltips). Both are written by us, so they may contain simple tags.
 */
export function translatePage(): void {
  // The dialect has no code of its own
  document.documentElement.lang = settings.lang === 'en' ? 'en' : 'sk';
  document.querySelectorAll<HTMLElement>('[data-en]').forEach((el) => {
    if (!originals.has(el)) originals.set(el, el.innerHTML);
    el.innerHTML = tr(originals.get(el)!, el.dataset.en!);
  });
  document.querySelectorAll<HTMLElement>('[data-en-title]').forEach((el) => {
    if (!titles.has(el)) titles.set(el, el.title);
    el.title = tr(titles.get(el)!, el.dataset.enTitle!);
  });
}
