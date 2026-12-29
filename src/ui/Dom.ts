import { rich } from './Rich';

/** One element with class and text. Text only, never HTML: names come from other people. Key caps and drawings: see Rich.ts. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  if (text) rich(e, text);
  return e;
}

export function button(id: string, className: string, text: string, press: () => void, off = false): HTMLButtonElement {
  const b = el('button', className, text);
  b.id = id;
  b.type = 'button';
  b.disabled = off;
  b.addEventListener('click', press);
  return b;
}

/** A row of choices of which one holds. */
export function choice<T extends string | number>(id: string, label: string, options: { value: T; text: string }[], now: T, pick: (v: T) => void): HTMLElement {
  const row = el('div', 'choice');
  row.append(el('span', '', label));
  for (const o of options) {
    const b = button(`${id}-${o.value}`, `mini-btn${o.value === now ? ' on' : ''}`, o.text, () => pick(o.value));
    b.setAttribute('aria-pressed', String(o.value === now));
    row.append(b);
  }
  return row;
}
