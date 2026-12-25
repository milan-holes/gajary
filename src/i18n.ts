import { settings } from './settings';

/** The two languages of the game. Slovak is the original; both texts stand side by side in the code. */
export type Lang = 'sk' | 'en';

/** Pick the text for the current language: `tr('Mapa', 'Map')`. */
export function tr(sk: string, en: string): string {
  return settings.lang === 'en' ? en : sk;
}

const originals = new WeakMap<Element, string>();
const titles = new WeakMap<Element, string>();

/**
 * Static page texts: the markup holds the Slovak text and `data-en` the English one
 * (`data-en-title` for tooltips). Both are written by us, so they may contain simple tags.
 */
export function translatePage(): void {
  document.documentElement.lang = settings.lang;
  document.querySelectorAll<HTMLElement>('[data-en]').forEach((el) => {
    if (!originals.has(el)) originals.set(el, el.innerHTML);
    el.innerHTML = settings.lang === 'en' ? el.dataset.en! : originals.get(el)!;
  });
  document.querySelectorAll<HTMLElement>('[data-en-title]').forEach((el) => {
    if (!titles.has(el)) titles.set(el, el.title);
    el.title = settings.lang === 'en' ? el.dataset.enTitle! : titles.get(el)!;
  });
}
