import { born, hero, mirrorImage, wear } from '../entities/Characters';
import { COLOURS } from '../entities/Haircuts';
import type { Look } from '../entities/Humanoid';
import { FABRICS, HAIRDOS, SIZES, SKINS, anyLook, hairdoOf } from '../entities/Wardrobe';
import { tr } from '../i18n';
import { button, choice, el } from './Dom';

type Colour = 'skin' | 'hair' | 'top' | 'accent' | 'bottoms' | 'shoes';
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Here players put their character together: body, hair and clothes. Shown in a mirror drawn by the game itself; kept only with "Hotovo". */
export class AvatarEditor {
  private readonly modal = document.getElementById('avatar-modal')!;
  private readonly body = document.getElementById('avatar-body')!;
  private look: Look = hero().look;
  private changed = false;
  /** The look the character came with is wanted back. */
  private plain = false;
  private turn = 0.3;

  constructor(private readonly closed: () => void) {
    document.getElementById('btn-close-avatar')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => e.target === this.modal && this.close());
  }

  public isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  public open(): void {
    this.look = { ...hero().look };
    this.changed = this.plain = false;
    this.turn = 0.3;
    this.modal.classList.remove('hidden');
    document.exitPointerLock?.();
    this.draw();
    this.body.scrollTop = 0;
  }

  /** Without keeping anything. */
  public close(): void {
    this.modal.classList.add('hidden');
    this.closed();
  }

  private set(what: Partial<Look>): void {
    this.look = { ...this.look, ...what };
    this.changed = true;
    this.plain = false;
    this.draw();
  }

  private colours(key: Colour, label: string, list: readonly number[]): HTMLElement {
    const now = this.look[key], row = el('div', 'choice');
    row.append(el('span', '', label));
    for (const c of list) {
      const b = button(`avatar-${key}-${c.toString(16)}`, `barber-dye${c === now ? ' on' : ''}`, '', () => this.set({ [key]: c }));
      b.style.background = css(c);
      b.setAttribute('aria-pressed', String(c === now));
      b.setAttribute('aria-label', `${label}: ${css(c)}`);
      row.append(b);
    }
    // Any other colour there is
    const own = el('input', `barber-dye own${list.includes(now) ? '' : ' on'}`);
    Object.assign(own, { type: 'color', id: `avatar-${key}-own`, value: css(now), title: tr('Vlastná farba', 'A colour of your own') });
    own.setAttribute('aria-label', `${label}: ${own.title}`);
    own.addEventListener('change', () => this.set({ [key]: parseInt(own.value.slice(1), 16) }));
    row.append(own);
    return row;
  }

  private size(key: 'height' | 'girth', label: string): HTMLElement {
    const row = el('div', 'choice'), i = el('input'), [min, max] = SIZES[key];
    Object.assign(i, { type: 'range', id: `avatar-${key}`, min, max, step: 0.02, value: this.look[key] });
    i.setAttribute('aria-label', label);
    i.addEventListener('change', () => this.set({ [key]: +i.value }));
    row.append(el('span', '', label), i);
    return row;
  }

  private draw(): void {
    // The control under the player's finger is made anew: give it back
    const held = document.activeElement?.id, at = this.body.querySelector('.avatar-picks')?.scrollTop ?? 0;
    const { look } = this, side = el('div', 'avatar-side'), picks = el('div', 'avatar-picks'), img = el('img', 'avatar-mirror');
    img.src = mirrorImage(look, this.turn);
    img.alt = tr('Tvoja postava v zrkadle', 'Your character in the mirror');
    const spin = (by: number) => () => {
      this.turn += by;
      this.draw();
    };
    const turns = el('div', 'avatar-turns');
    turns.append(button('avatar-left', 'mini-btn', '<', spin(-Math.PI / 4)), button('avatar-right', 'mini-btn', '>', spin(Math.PI / 4)));
    turns.children[0].setAttribute('aria-label', tr('Otočiť doľava', 'Turn left'));
    turns.children[1].setAttribute('aria-label', tr('Otočiť doprava', 'Turn right'));
    side.append(img, turns);
    const wearing = look.tank ? 'tank' : look.sleeves;
    picks.append(
      choice('avatar-build', tr('Postava', 'Build'), [{ value: 'm', text: tr('Chlap', 'Man') }, { value: 'f', text: tr('Žena', 'Woman') }], look.build, (build) => this.set({ build, beard: build === 'm' && look.beard })),
      this.size('height', tr('Výška', 'Height')), this.size('girth', tr('Koľko halušiek', 'How much halušky')),
      this.colours('skin', tr('Pleť', 'Skin'), SKINS),
      choice('avatar-hair', tr('Vlasy', 'Hair'), HAIRDOS.map((h) => ({ value: h.id, text: tr(h.sk, h.en) })), hairdoOf(look), (id) => this.set({ hairStyle: 'short', cut: undefined, ...HAIRDOS.find((h) => h.id === id)!.look })),
      this.colours('hair', tr('Farba vlasov', 'Hair colour'), COLOURS.map((c) => c.hex)),
    );
    if (look.build === 'm') picks.append(choice('avatar-beard', tr('Brada', 'Beard'), [{ value: 0, text: tr('Bez', 'None') }, { value: 1, text: tr('S bradou', 'Beard') }], look.beard ? 1 : 0, (b) => this.set({ beard: b === 1 })));
    picks.append(
      choice('avatar-glasses', tr('Okuliare', 'Glasses'), [{ value: 0, text: tr('Bez', 'None') }, { value: 1, text: tr('S okuliarmi', 'Glasses') }], look.glasses ? 1 : 0, (g) => this.set({ glasses: g === 1 })),
      choice('avatar-top', tr('Hore', 'Top'), [{ value: 'short', text: tr('Tričko', 'T-shirt') }, { value: 'long', text: tr('Dlhý rukáv', 'Long sleeves') }, { value: 'tank', text: tr('Tielko a svaly', 'Tank top and muscles') }], wearing,
        (t) => this.set(t === 'tank' ? { tank: true, sleeves: 'short' } : { tank: false, sleeves: t })),
      this.colours('top', tr('Farba hore', 'Colour of the top'), FABRICS), this.colours('accent', tr('Druhá farba', 'Second colour'), FABRICS),
      choice('avatar-lower', tr('Dole', 'Below'), [{ value: 'trousers', text: tr('Nohavice', 'Trousers') }, { value: 'shorts', text: tr('Kraťasy', 'Shorts') }, { value: 'skirt', text: tr('Sukňa', 'Skirt') }], look.lower, (lower) => this.set({ lower })),
      this.colours('bottoms', tr('Farba dole', 'Colour below'), FABRICS), this.colours('shoes', tr('Topánky', 'Shoes'), FABRICS),
    );
    const foot = el('div', 'avatar-foot');
    foot.append(
      button('avatar-any', 'mini-btn', tr('Prekvap ma', 'Surprise me'), () => this.set(anyLook())),
      button('avatar-plain', 'mini-btn', tr('Pôvodný vzhľad', 'Original look'), () => {
        this.set({ cut: undefined, tank: undefined, beard: undefined, glasses: undefined, ...born().look });
        this.plain = true;
      }),
      button('avatar-done', 'mini-btn go', tr('Hotovo', 'Done'), () => {
        if (this.changed) wear(this.plain ? null : this.look);
        this.close();
      }),
    );
    this.body.replaceChildren(side, picks, foot);
    picks.scrollTop = at;
    if (held) document.getElementById(held)?.focus();
  }
}
