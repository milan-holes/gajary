import { tr } from '../i18n';
import { app, check, install, isApple, isInstalled, onApp, restart, version } from '../offline';
import { analyticsOffered } from '../analytics';
import { released } from '../changelog';
import { heroPicker } from './HeroPicker';
import { openReport } from './Report';
import { autoPreset, onSettings, setSettings, settings, type Quality } from '../settings';

/** Who made the game. */
const AUTHOR = { name: 'Milan Holes', url: 'https://www.linkedin.com/in/milanholes/' };

type Choice = [value: string, sk: string, en: string];

/** Window with everything that can be configured; opens from the start screen and from the game. */
export class SettingsPanel {
  private readonly root = document.getElementById('settings-modal')!;
  private readonly body = document.getElementById('settings-body')!;

  private appBox: HTMLElement | null = null;

  constructor(private readonly onClose: () => void, private readonly forgetOnline: () => void) {
    document.getElementById('btn-close-settings')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    for (const b of document.querySelectorAll('.open-settings')) b.addEventListener('click', () => this.open());
    onSettings(() => this.isOpen() && this.draw());
    onApp(() => this.isOpen() && this.drawApp());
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

    this.head(tr('Tvoja postava', 'Your character'));
    this.body.appendChild(heroPicker('set-hero'));

    this.head(tr('Hra', 'Game'));
    this.pills('camera', tr('Pohľad (kláves C)', 'View (key C)'), [['classic', 'Spoza postavy', 'From behind'], ['first', 'Z vlastných očí', 'First person'], ['close', 'Zblízka', 'Close'], ['high', 'Zhora', 'From above']]);
    this.check('missionBox', tr('Ukázať okno s misiou', 'Show the mission card'));
    this.check('nightDrunks', tr('Po polnoci chodia po obci opití', 'Drunks roam the village after midnight'));

    this.check('satellite', tr('Letecká snímka na zemi (kláves G)', 'Aerial photo on the ground (key G)'));

    this.head('Online');
    this.check('online', tr('Hrať s ostatnými', 'Play with others'));
    this.check('pvp', tr('Bitky s hráčmi (vypnuté: nikoho neudrieš a nikto neudrie teba)', 'Fights with players (off: you cannot hit anybody, nobody can hit you)'));
    this.line(tr('Server si o online hráčoch pamätá meno, postavu, časy prihlásenia a odohraný čas. Kto rok nehrá, je zabudnutý.', 'About online players the server remembers name, character, login times and time played. Whoever does not play for a year is forgotten.'));
    this.button('forget-online', tr('🗑️ Vymazať môj online profil', '🗑️ Delete my online profile'), this.forgetOnline, !settings.online);
    if (analyticsOffered) {
      const id = 'set-analytics', r = this.row(tr('Google Analytics smie počítať moje návštevy', 'Google Analytics may count my visits'), id), i = document.createElement('input');
      Object.assign(i, { type: 'checkbox', id, checked: settings.analytics === 'yes' });
      i.addEventListener('change', () => setSettings({ analytics: i.checked ? 'yes' : 'no' }));
      r.appendChild(i);
    }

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
        void done.catch(() => undefined).then(() => this.isOpen() && this.draw());
      });
      this.body.appendChild(b);
    }
    this.head(tr('Chyby a nápady', 'Bugs and ideas'));
    const tip = document.createElement('p');
    tip.className = 'app-line';
    tip.textContent = tr('Otvorí sa predvyplnený formulár na GitHube (treba účet). Nič sa neodošle, kým ho sám neodošleš.', 'Opens a form on GitHub, already filled in (an account is needed). Nothing is sent until you submit it.');
    this.body.appendChild(tip);
    for (const [kind, text] of [['bug', tr('🐞 Nahlásiť chybu', '🐞 Report a bug')], ['idea', tr('💡 Navrhnúť vylepšenie', '💡 Suggest a feature')]] as const) {
      const b = document.createElement('button');
      b.id = `report-${kind}`;
      b.className = 'mini-btn wide';
      b.textContent = text;
      b.addEventListener('click', () => openReport(kind));
      this.body.appendChild(b);
    }

    this.head(tr('Aplikácia', 'App'));
    this.button('settings-news', tr('📰 Čo je nové v hre', '📰 What is new in the game'), () => document.querySelector<HTMLElement>('.open-news')!.click());
    this.appBox = document.createElement('div');
    this.body.appendChild(this.appBox);
    this.drawApp();

    this.head(tr('O hre', 'About the game'));
    const about = document.createElement('p'), author = document.createElement('a');
    about.className = 'app-line';
    Object.assign(author, { id: 'author-link', href: AUTHOR.url, target: '_blank', rel: 'noopener', textContent: AUTHOR.name });
    about.append(tr('Hru vytvoril ', 'Developed by '), author, ' (LinkedIn).');
    this.body.appendChild(about);
    this.body.scrollTop = scroll;
    if (focus) document.getElementById(focus)?.focus();
  }

  /** Offline play, updates and installation. */
  private drawApp(): void {
    const percent = Math.round(app.progress * 100);
    const state = {
      none: version === 'dev'
        ? tr('Vývojová verzia — hra bez internetu a aktualizácie fungujú až po zostavení (npm run build).', 'Development version — offline play and updates work only in a build (npm run build).')
        : tr('Tento prehliadač nevie hru uložiť (treba https a novší prehliadač).', 'This browser cannot store the game (it takes https and a newer browser).'),
      starting: tr('Pripravujem ukladanie…', 'Getting ready to store the game…'),
      checking: tr('Hľadám novú verziu…', 'Looking for a new version…'),
      downloading: `${tr('Sťahujem na hranie bez internetu…', 'Downloading for offline play…')} ${percent} %`,
      stored: tr('✔ Hra je uložená a funguje aj bez internetu. Letecká snímka zeme sa vždy načítava z internetu.', '✔ The game is stored and works without the internet. The aerial photo of the ground always comes from the internet.'),
      update: tr('Nová verzia je stiahnutá. Spustí sa po reštarte hry.', 'A new version has been downloaded. It starts when the game restarts.'),
      failed: tr('Hru sa nepodarilo uložiť. Skontroluj internet a skús to znova.', 'The game could not be stored. Check the connection and try again.'),
    }[app.status];
    const line = document.createElement('p');
    line.className = 'app-line';
    line.setAttribute('role', 'status');
    line.textContent = `${state} ${tr('Verzia', 'Version')} ${released} (${version}).`;
    const out: HTMLElement[] = [line];
    const button = (text: string, act: () => void, go = false) => {
      const b = document.createElement('button');
      b.className = go ? 'mini-btn wide go' : 'mini-btn wide';
      b.textContent = text;
      b.addEventListener('click', act);
      out.push(b);
    };
    if (app.status === 'update') button(tr('🔄 Reštartovať do novej verzie', '🔄 Restart into the new version'), restart, true);
    if (app.status === 'stored' || app.status === 'failed') button(tr('Skontrolovať aktualizácie', 'Check for updates'), () => void check());
    if (app.installable) button(tr('📲 Nainštalovať hru', '📲 Install the game'), () => void install(), true);
    else if (app.status !== 'none' && isApple() && !isInstalled()) {
      const tip = document.createElement('p');
      tip.className = 'app-line';
      tip.textContent = tr('Inštalácia na iPhone a iPad: v Safari ťukni na Zdieľať a potom na Pridať na plochu.', 'To install on an iPhone or iPad: in Safari tap Share, then Add to Home Screen.');
      out.push(tip);
    }
    this.appBox!.replaceChildren(...out);
  }

  private line(text: string): void {
    const p = document.createElement('p');
    p.className = 'app-line';
    p.textContent = text;
    this.body.appendChild(p);
  }

  private button(id: string, text: string, act: () => void, disabled = false): void {
    const b = document.createElement('button');
    Object.assign(b, { id, className: 'mini-btn wide', textContent: text, disabled });
    b.addEventListener('click', act);
    this.body.appendChild(b);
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

  private pills(key: 'lang' | 'quality' | 'shadows' | 'touch' | 'camera', label: string, choices: Choice[]): void {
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
        else setSettings({ [key]: value });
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
    i.addEventListener('change', () => setSettings({ [key]: +i.value }));
    r.append(i, o);
  }

  private check(key: 'fineGround' | 'adaptive' | 'fps' | 'missionBox' | 'nightDrunks' | 'satellite' | 'online' | 'pvp', label: string): void {
    const id = `set-${key}`;
    const r = this.row(label, id);
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.id = id;
    i.checked = settings[key];
    i.addEventListener('change', () => setSettings({ [key]: i.checked }));
    r.appendChild(i);
  }
}
