import { HEROES, hero, portrait } from '../entities/Characters';
import { tr } from '../i18n';
import { NAME_MAX, tidyName } from '../names';
import { setSettings, settings } from '../settings';

/** Row of portraits and a box for the name; stands on the start screen and in the settings. */
export function heroPicker(prefix: string): HTMLElement {
  const box = document.createElement('div');
  box.className = 'hero-picker';

  const row = document.createElement('div');
  row.className = 'hero-row';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', tr('Postava', 'Character'));
  for (const h of HEROES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = `${prefix}-${h.id}`;
    const on = h.id === hero().id;
    b.className = on ? 'hero-card on' : 'hero-card';
    b.setAttribute('aria-pressed', String(on));
    const img = document.createElement('img');
    img.alt = '';
    img.width = 72;
    img.height = 96;
    if (portrait(h.id)) img.src = portrait(h.id);
    else img.className = 'waiting';
    const label = document.createElement('span');
    label.textContent = tr(h.sk, h.en);
    b.append(img, label);
    b.addEventListener('click', () => setSettings({ hero: h.id }));
    row.appendChild(b);
  }

  const name = document.createElement('input');
  Object.assign(name, { type: 'text', id: `${prefix}-name`, maxLength: NAME_MAX, value: settings.name, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  name.placeholder = tr('Meno postavy', "Character's name");
  name.setAttribute('aria-label', name.placeholder);
  name.addEventListener('change', () => {
    name.value = tidyName(name.value);
    setSettings({ name: name.value });
  });
  name.addEventListener('keydown', (e) => e.key === 'Enter' && name.blur());

  const own = document.createElement('button');
  Object.assign(own, { type: 'button', id: `${prefix}-own`, className: 'mini-btn wide open-avatar', textContent: tr('Upraviť postavu: vlasy, oblečenie, postavu', 'Change the character: hair, clothes, build') });
  box.append(row, own, name);
  return box;
}
