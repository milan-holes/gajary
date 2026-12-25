import { tr } from '../i18n';
import { autoPreset, onSettings, setSettings, settings, type Quality, type Settings } from '../settings';

type Choice = [value: string, sk: string, en: string];

/** Window with everything that can be configured; opens from the start screen and from the game. */
export class SettingsPanel {
  private readonly root = document.getElementById('settings-modal')!;
  private readonly body = document.getElementById('settings-body')!;

  constructor(private readonly onClose: () => void) {
    document.getElementById('btn-close-settings')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    for (const b of document.querySelectorAll('.open-settings')) b.addEventListener('click', () => this.open());
    onSettings(() => this.isOpen() && this.draw());
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(): void {
    document.exitPointerLock?.();
    this.draw();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    this.root.classList.add('hidden');
    this.onClose();
  }

  private draw(): void {
    const scroll = this.body.scrollTop;
    const focus = document.activeElement?.id;
    this.body.replaceChildren();
    this.pills('lang', tr('Jazyk', 'Language'), [['sk', 'Slovenčina', 'Slovenčina'], ['en', 'English', 'English']]);

    this.head(tr('Grafika', 'Graphics'));
    const auto = { low: tr('nízka', 'low'), medium: tr('stredná', 'medium'), high: tr('vysoká', 'high') }[autoPreset()];
    this.pills('quality', tr('Kvalita', 'Quality'), [
      ['auto', `Automaticky (${auto})`, `Automatic (${auto})`], ['low', 'Nízka', 'Low'], ['medium', 'Stredná', 'Medium'], ['high', 'Vysoká', 'High'],
      ...(settings.quality === 'custom' ? [['custom', 'Vlastná', 'Custom'] as Choice] : []),
    ]);
    this.slider('view', tr('Dohľad — domy a stromy', 'View distance — houses and trees'), 200, 1300, 50, (v) => `${v} m`);
    this.slider('detail', tr('Dohľad — drobnosti a ozdoby', 'View distance — small details'), 40, 300, 10, (v) => `${v} m`);
    this.slider('carDetail', tr('Podrobné autá do', 'Detailed cars up to'), 15, 90, 5, (v) => `${v} m`);
    this.pills('shadows', tr('Tiene', 'Shadows'), [['0', 'Vypnuté', 'Off'], ['1', 'Blízke', 'Near'], ['2', 'Ďaleké', 'Far']]);
    this.slider('pixels', tr('Ostrosť obrazu', 'Sharpness'), 0.75, 2, 0.25, (v) => `${Math.round(v * 100)} %`);
    this.slider('people', tr('Ľudia v obci', 'People in the village'), 0, 60, 4, String);
    this.slider('lights', tr('Skutočné svetlo lámp v noci', 'Real lamp light at night'), 0, 6, 1, String);
    this.check('fineGround', tr('Jemná letecká snímka na zemi', 'Fine aerial photo on the ground'));
    this.check('adaptive', tr('Znížiť ostrosť, keď hra seká', 'Lower the sharpness when the game stutters'));
    this.check('fps', tr('Ukázať počet snímok za sekundu', 'Show frames per second'));

    this.head(tr('Ovládanie', 'Controls'));
    this.pills('touch', tr('Gamepad na obrazovke', 'On-screen gamepad'), [['auto', 'Podľa zariadenia', 'By device'], ['on', 'Zapnutý', 'On'], ['off', 'Vypnutý', 'Off']]);
    this.slider('sensitivity', tr('Citlivosť kamery', 'Camera sensitivity'), 0.3, 2.5, 0.1, (v) => `${Math.round(v * 100)} %`);
    if (document.documentElement.requestFullscreen) {
      const b = document.createElement('button');
      b.className = 'mini-btn wide';
      b.textContent = document.fullscreenElement ? tr('Ukončiť celú obrazovku', 'Leave full screen') : tr('⛶ Celá obrazovka', '⛶ Full screen');
      b.addEventListener('click', () => {
        const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        done.catch(() => undefined).then(() => this.isOpen() && this.draw());
      });
      this.body.appendChild(b);
    }
    this.body.scrollTop = scroll;
    if (focus) document.getElementById(focus)?.focus();
  }

  private head(text: string): void {
    const h = document.createElement('h4');
    h.textContent = text;
    this.body.appendChild(h);
  }

  private row(label: string, id?: string): HTMLElement {
    const r = document.createElement('div');
    r.className = 'set-row';
    const l = document.createElement('label');
    l.textContent = label;
    if (id) l.htmlFor = id;
    r.appendChild(l);
    this.body.appendChild(r);
    return r;
  }

  private pills(key: 'lang' | 'quality' | 'shadows' | 'touch', label: string, choices: Choice[]): void {
    const box = document.createElement('div');
    box.className = 'set-pills';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', label);
    for (const [value, sk, en] of choices) {
      const b = document.createElement('button');
      b.id = `set-${key}-${value}`;
      const on = String(settings[key]) === value;
      b.className = on ? 'on' : '';
      b.setAttribute('aria-pressed', String(on));
      b.textContent = tr(sk, en);
      b.addEventListener('click', () => {
        if (key === 'shadows') setSettings({ shadows: +value as 0 | 1 | 2 });
        else if (key === 'quality') setSettings({ quality: value as Quality });
        else setSettings({ [key]: value } as Partial<Settings>);
      });
      box.appendChild(b);
    }
    this.row(label).appendChild(box);
  }

  private slider(key: 'view' | 'detail' | 'carDetail' | 'pixels' | 'people' | 'lights' | 'sensitivity', label: string, min: number, max: number, step: number, show: (v: number) => string): void {
    const id = `set-${key}`;
    const r = this.row(label, id);
    const i = document.createElement('input');
    Object.assign(i, { type: 'range', id, min: String(min), max: String(max), step: String(step) });
    i.value = String(settings[key]);
    const o = document.createElement('output');
    o.textContent = show(settings[key]);
    i.addEventListener('input', () => (o.textContent = show(+i.value)));
    i.addEventListener('change', () => setSettings({ [key]: +i.value } as Partial<Settings>));
    r.append(i, o);
  }

  private check(key: 'fineGround' | 'adaptive' | 'fps', label: string): void {
    const id = `set-${key}`;
    const r = this.row(label, id);
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.id = id;
    i.checked = settings[key];
    i.addEventListener('change', () => setSettings({ [key]: i.checked } as Partial<Settings>));
    r.appendChild(i);
  }
}
