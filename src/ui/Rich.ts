import { ICONS, type Icon } from './Icons';

/** `[F]` is a key, `{bell}` a drawing from Icons.ts. Everything else is plain text and never HTML: names come from other people. */
const MARK = /\[([A-Z]|\d(?:[-–]\d)?|Space|Shift|Tab|Esc|Enter)\]|\{([a-zA-Z]+)\}/g;

const parts = new Map<string, HTMLElement>();

/** The drawing as an element of its own, as tall as the letters round it. */
export function picture(icon: Icon): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'ico');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[icon];
  return s;
}

/** Writes a text into an element, with key caps and drawings where they are asked for. */
export function rich(to: HTMLElement, text: string): void {
  if (!/[[{]/.test(text)) return void (to.textContent = text);
  const out: Node[] = [];
  let from = 0;
  for (const m of text.matchAll(MARK)) {
    const known = m[2] && m[2] in ICONS;
    if (m[2] && !known) continue;
    out.push(document.createTextNode(text.slice(from, m.index)));
    from = m.index + m[0].length;
    if (known) out.push(picture(m[2] as Icon));
    else {
      let k = parts.get(m[1]);
      if (!k) {
        k = document.createElement('kbd');
        k.textContent = m[1];
        parts.set(m[1], k);
      }
      out.push(k.cloneNode(true));
    }
  }
  out.push(document.createTextNode(text.slice(from)));
  to.replaceChildren(...out);
}

/** `<b data-ico="car">` in the page: puts the drawings in, once, before the texts are translated. */
export function drawIcons(root: ParentNode = document): void {
  for (const e of root.querySelectorAll<HTMLElement>('[data-ico]')) e.prepend(picture(e.dataset.ico as Icon));
  // The English markup is still text
  for (const e of root.querySelectorAll<HTMLElement>('[data-en*="data-ico"]')) e.dataset.en = e.dataset.en!.replace(/<b data-ico=(\w+)><\/b>/g, (_, i: Icon) => `<b>${picture(i).outerHTML}</b>`);
}

const drawn = new Map<string, HTMLImageElement>();

/** The same drawing on a canvas, once the browser has it ready. */
export function stamp(ctx: CanvasRenderingContext2D, icon: Icon, x: number, y: number, size: number, colour = '#ffffff'): void {
  const id = `${icon}${colour}`;
  let i = drawn.get(id);
  if (!i) {
    i = new Image();
    i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</svg>`)}`;
    drawn.set(id, i);
  }
  if (i.complete && i.naturalWidth) ctx.drawImage(i, x - size / 2, y - size / 2, size, size);
}
