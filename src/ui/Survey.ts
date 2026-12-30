import { picture, rich } from './Rich';
import { tr } from '../i18n';
import { getGoogleMapsApiKey } from '../config/mapsKey';
import { setSettings, settings } from '../settings';
import { COLOURS, FACTS, FINDING_KINDS, findingUrl, pictureNames, type Facts, type FindingKind, type FindingPlace } from './Report';
import { canSend, sendFinding } from './ReportSender';
import { frameUrl, mapsUrl, refine } from './StreetView';
import { shrink, store, type Saved } from './SurveyStore';

export interface SurveyHost {
  /** The place in the picture at this share of its width and height, and the place the player stands at. */
  spot: (u: number, v: number) => FindingPlace;
  stand: () => FindingPlace;
  /** What the game shows right now. */
  shot: () => HTMLCanvasElement;
  navigate: (f: FindingPlace) => void;
  closed: () => void;
  said: (title: string, text: string) => void;
}

const PHOTOS = 6;

/** The mode for whoever knows the real village: note down what is wrong, exactly where, with words and pictures, and make a GitHub issue of it. */
export class Survey {
  /** Places noted down so far, for the map. */
  public marks: { x: number; z: number }[] = [];
  private readonly root = document.getElementById('survey-modal')!;
  private readonly body = document.getElementById('survey-body')!;
  /** The window in three parts: the frame with the real street stays in the page while the rest is drawn anew, or it would load again each time. */
  private readonly game = document.createElement('div');
  private readonly street = document.createElement('div');
  private readonly rest = document.createElement('div');
  private picture: HTMLCanvasElement | null = null;
  private place: FindingPlace | null = null;
  private pin: { u: number; v: number } | null = null;
  private kind: FindingKind = 'shape';
  private text = '';
  private facts: Facts = {};
  private photos: Blob[] = [];
  private links: string[] = [];
  /** The server makes the issue, pictures included; otherwise GitHub's form opens. */
  private direct = false;
  private sending = false;
  /** How the last report ended, shown in the window: the game behind it is covered. */
  private news: { text: string; url?: string } | null = null;

  constructor(private readonly host: SurveyHost) {
    document.getElementById('btn-close-survey')!.addEventListener('click', () => this.close());
    const pair = document.createElement('div');
    [pair.className, this.street.id] = ['survey-pair', 'survey-street'];
    pair.append(this.game, this.street);
    this.body.replaceChildren(pair, this.rest);
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    void this.remember();
  }

  private async remember(): Promise<Saved[]> {
    const all = await store.all().catch((): Saved[] => []);
    this.marks = all.map(({ x, z }) => ({ x, z }));
    return all;
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  /** What was typed for the last place waits there until it is saved. */
  public open(): void {
    document.exitPointerLock?.();
    this.picture = this.host.shot();
    this.root.classList.remove('hidden');
    this.aim(0.5, 0.5);
    this.news = null;
    this.draw();
    void canSend().then((yes) => {
      if (yes === this.direct) return;
      this.direct = yes;
      if (this.isOpen()) this.draw();
    });
  }

  public close(): void {
    this.root.classList.add('hidden');
    this.forget();
    this.street.replaceChildren();
    this.host.closed();
  }

  private forget(): void {
    for (const l of this.links) URL.revokeObjectURL(l);
    this.links = [];
  }

  private aim(u: number, v: number): void {
    this.pin = { u, v };
    this.go(this.host.spot(u, v));
  }

  private go(place: FindingPlace): void {
    this.place = place;
    if (this.isOpen()) this.show();
  }

  /** The real place beside the one of the game: Google's own frame, aimed from the street at the spot. */
  private show(): void {
    const { place, street } = this, key = getGoogleMapsApiKey(), live = settings.surveyStreet && key !== '', look = place?.look;
    if (!place || !look) return street.replaceChildren();
    const link = this.node('a', { id: 'survey-maps', href: mapsUrl(look), target: '_blank', rel: 'noopener', textContent: tr('Otvoriť v Google Maps', 'Open in Google Maps') });
    const line = this.node('p', { className: 'app-line' }, link);
    if (key) {
      const flip = this.node('button', { id: 'survey-live', type: 'button', className: 'mini-btn', textContent: live ? tr('Skryť Street View', 'Hide Street View') : tr('Ukázať skutočnosť (Street View)', 'Show reality (Street View)') });
      flip.setAttribute('aria-pressed', String(live));
      flip.addEventListener('click', () => {
        setSettings({ surveyStreet: !live });
        this.show();
      });
      line.prepend(flip, ' ');
    } else line.append(this.node('span', { className: 'hint', textContent: ` ${tr('Priamo tu sa ukáže po vložení kľúča Google Maps: okno Street View [V], záložka s kľúčom.', 'It shows right here once there is a Google Maps key: Street View window [V], tab with the key.')}` }));
    if (!live) return street.replaceChildren(line);
    const frame = this.node('iframe', { id: 'survey-frame', title: 'Google Street View', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' });
    street.replaceChildren(frame, line);
    void refine(key, look, place).then((better) => {
      // Aimed at something else meanwhile
      if (this.place !== place || !frame.isConnected) return;
      place.look = better;
      link.href = mapsUrl(better);
      if (better.date) line.append(` • ${tr('snímka', 'picture of')} ${better.date}`);
      frame.src = frameUrl(key, better);
    });
  }

  private node<K extends keyof HTMLElementTagNameMap>(tag: K, set: Partial<HTMLElementTagNameMap[K]>, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
    const e = Object.assign(document.createElement(tag), set);
    e.append(...inside);
    return e;
  }

  private image(b: Blob): HTMLImageElement {
    const src = URL.createObjectURL(b);
    this.links.push(src);
    return this.node('img', { src, alt: '' });
  }

  private draw(): void {
    this.forget();
    const { place, picture } = this;
    if (!place || !picture) return;
    const button = (id: string, text: string, what: () => void, more = '') => {
      const b = this.node('button', { id, type: 'button', className: `mini-btn ${more}` });
      rich(b, text);
      b.addEventListener('click', what);
      return b;
    };

    const view = document.createElement('canvas');
    [view.id, view.width, view.height] = ['survey-shot', picture.width, picture.height];
    this.marked(view);
    view.addEventListener('click', (e) => {
      const b = view.getBoundingClientRect();
      this.aim((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
      this.draw();
    });

    const where = this.node('p', { className: 'app-line', id: 'survey-place' },
      this.node('strong', { textContent: place.address || place.street }), ` • ${place.lat.toFixed(6)}, ${place.lon.toFixed(6)}`, place.building ? ` • ${tr('budova', 'building')} ${place.building}` : '');

    const kinds = this.node('div', { className: 'set-pills' });
    for (const [id, sk, en] of FINDING_KINDS) {
      const b = this.node('button', { type: 'button', className: id === this.kind ? 'on' : '', textContent: tr(sk, en) });
      b.dataset.kind = id;
      b.setAttribute('aria-pressed', String(id === this.kind));
      b.addEventListener('click', () => {
        this.kind = id;
        this.draw();
      });
      kinds.append(b);
    }

    const text = this.node('textarea', { id: 'survey-text', maxLength: 2000, rows: 4, value: this.text, placeholder: tr('Ako je to v skutočnosti? Napríklad: dom má dve poschodia a červenú strechu.', 'How is it in reality? For example: the house has two floors and a red roof.') });
    text.setAttribute('aria-label', tr('Podrobnosti', 'Details'));
    text.addEventListener('input', () => (this.text = text.value));

    const facts = this.node('div', { id: 'survey-facts' });
    if (this.kind === 'shape' || this.kind === 'look') facts.append(...this.factRows());

    const files = this.node('input', { type: 'file', id: 'survey-files', accept: 'image/*', multiple: true, className: 'hidden' });
    files.addEventListener('change', () => void this.add([...(files.files ?? [])]));
    const photos = this.node('div', { className: 'survey-photos' });
    this.photos.forEach((p, i) => {
      const drop = button('', '{close}', () => {
        this.photos.splice(i, 1);
        this.draw();
      });
      drop.setAttribute('aria-label', tr('Odobrať obrázok', 'Remove the picture'));
      photos.append(this.node('span', {}, this.image(p), drop));
    });
    if (this.photos.length < PHOTOS) photos.append(button('survey-add', tr('Pridať obrázky', 'Add pictures'), () => files.click()));

    const list = this.node('div', { id: 'survey-list' });
    const send = button('survey-send', this.sending ? tr('Odosielam aj s obrázkami…', 'Sending, pictures included…') : this.direct ? tr('Uložiť a odoslať aj s obrázkami', 'Save and send with the pictures') : tr('Uložiť a vytvoriť GitHub issue', 'Save and create a GitHub issue'), () => void this.save(true), 'wide go');
    send.disabled = this.sending;
    const news = this.node('p', { id: 'survey-news', className: 'app-line' }, this.news?.text ?? '');
    news.setAttribute('role', 'status');
    if (this.news?.url) news.append(' ', this.node('a', { href: this.news.url, target: '_blank', rel: 'noopener', textContent: this.news.url.replace('https://github.com/', '') }));
    this.game.replaceChildren(view, this.node('p', { className: 'app-line', textContent: tr('Ťukni do obrázka presne na to, čo nesedí.', 'Tap in the picture exactly on what is wrong.') }));
    this.rest.replaceChildren(
      where,
      button('survey-here', tr('Radšej miesto, kde stojím', 'Use the place where I stand instead'), () => {
        this.pin = null;
        this.go(this.host.stand());
        this.draw();
      }),
      this.node('h4', { textContent: tr('Čo nesedí', 'What is wrong') }), kinds, facts, text, photos, files,
      this.node('p', { className: 'hint', textContent: tr('Na obrázkoch nech nie sú ľudia ani značky áut.', 'Please no people or number plates in the pictures.') }),
      button('survey-save', tr('Uložiť miesto', 'Save the place'), () => void this.save(false), 'wide'),
      send, ...(this.direct ? [this.node('p', { className: 'hint', textContent: tr('Hlásenie aj s obrázkami bude na GitHube verejné.', 'The report and its pictures will be public on GitHub.') })] : []), news, list,
    );
    void this.saved(list, button);
  }

  /** What needs no words: number of floors, roof, door, garage, colours. */
  private factRows(): HTMLElement[] {
    const pick = (id: keyof Facts, v: string) => {
      if (this.facts[id] === v) delete this.facts[id];
      else this.facts[id] = v;
      this.draw();
    };
    const rows = FACTS.map(([id, sk, en, options]) => {
      const pills = this.node('span', { className: 'set-pills' });
      for (const [v, a, b] of options) {
        const on = this.facts[id] === v, one = this.node('button', { type: 'button', className: on ? 'on' : '', textContent: tr(a, b) });
        one.dataset.fact = `${id}-${v}`;
        one.setAttribute('aria-pressed', String(on));
        one.addEventListener('click', () => pick(id, v));
        pills.append(one);
      }
      return this.node('div', { className: 'survey-fact' }, this.node('span', { textContent: tr(sk, en) }), pills);
    });
    for (const [id, sk, en] of COLOURS) {
      const now = this.facts[id], c = this.node('input', { type: 'color', id: `survey-${id}`, value: now ?? '#d8cdb4' });
      c.addEventListener('change', () => {
        this.facts[id] = c.value;
        this.draw();
      });
      const row = this.node('label', { className: 'survey-fact' }, this.node('span', { textContent: tr(sk, en) }), c, this.node('small', { textContent: now ?? tr('nevybraná', 'not chosen') }));
      rows.push(row as HTMLElement as HTMLDivElement);
    }
    return rows;
  }

  /** The picture with a ring round the place. */
  private marked(c: HTMLCanvasElement): void {
    const g = c.getContext('2d')!;
    g.drawImage(this.picture!, 0, 0);
    if (!this.pin) return;
    const [x, y, r] = [this.pin.u * c.width, this.pin.v * c.height, c.width * 0.022];
    for (const [colour, width] of [['#111827', 8], ['#ff3b6b', 4]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g.moveTo(x + a * r * 0.5, y + b * r * 0.5);
        g.lineTo(x + a * r * 1.7, y + b * r * 1.7);
      }
      g.stroke();
    }
  }

  private async add(files: File[]): Promise<void> {
    for (const f of files.slice(0, PHOTOS - this.photos.length)) {
      const small = await shrink(f);
      if (small) this.photos.push(small);
      else this.host.said(tr('OBRÁZOK SA NEDÁ OTVORIŤ', 'THE PICTURE CANNOT BE OPENED'), f.name);
    }
    if (this.isOpen()) this.draw();
  }

  private async save(send: boolean): Promise<void> {
    const { place, picture } = this;
    if (!place || !picture || (send && this.sending)) return;
    const direct = send && this.direct;
    const c = document.createElement('canvas');
    [c.width, c.height] = [picture.width, picture.height];
    this.marked(c);
    const id = Date.now(), finding: Saved = { ...place, id, made: new Date(id).toISOString(), kind: this.kind, text: this.text.trim(), facts: { ...(this.kind === 'shape' || this.kind === 'look' ? this.facts : {}) }, sent: false, pictures: this.photos.length + 1, photos: this.photos, shot: null };
    // Before anything is waited for, or the browser takes the new window for an advertisement
    if (send && !direct) this.issue(finding);
    finding.shot = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
    try {
      await store.put(finding);
    } catch {
      return this.host.said(tr('NEULOŽENÉ', 'NOT SAVED'), tr('Prehliadač nedovolí ukladať.', 'The browser does not allow storing.'));
    }
    if (send && !direct) this.hand(finding);
    [this.photos, this.text, this.facts] = [[], '', {}];
    this.news = { text: `${tr('Uložené', 'Saved')}: ${finding.address || finding.street}` };
    if (direct) return this.post(finding);
    if (this.isOpen()) this.draw();
  }

  /** Lets the server make the issue. The place is saved already, so nothing is lost if that fails. */
  private async post(f: Saved): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    if (this.isOpen()) this.draw();
    const made = await sendFinding(f);
    this.sending = false;
    if (made) {
      [f.sent, f.issue] = [true, made.url];
      await store.put(f).catch(() => undefined);
      this.news = { text: `${tr('Odoslané aj s obrázkami:', 'Sent with the pictures:')}`, url: made.url };
    } else {
      // From now on by the form, which works without the server
      this.direct = false;
      this.news = { text: `${tr('Odoslať sa nepodarilo. Miesto je uložené: tlačidlom GitHub pri ňom otvoríš formulár.', 'Sending failed. The place is saved: the GitHub button beside it opens the form.')}` };
    }
    if (this.isOpen()) this.draw();
    else this.host.said(made ? tr('HLÁSENIE ODOSLANÉ', 'REPORT SENT') : tr('HLÁSENIE NEODOSLANÉ', 'REPORT NOT SENT'), f.address || f.street);
  }

  private issue(f: Saved): void {
    window.open(findingUrl(f), '_blank', 'noopener');
    f.sent = true;
  }

  /** GitHub takes no pictures by address: they are saved to the device, from where the player adds them to the form. */
  private hand(f: Saved): void {
    pictureNames(f).forEach((name, i) => {
      const b = i ? f.photos[i - 1] : f.shot;
      if (!b) return;
      const a = this.node('a', { href: URL.createObjectURL(b), download: name });
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 20_000);
    });
  }

  private async saved(box: HTMLElement, button: (id: string, text: string, what: () => void, more?: string) => HTMLButtonElement): Promise<void> {
    const all = await this.remember();
    if (!all.length || !box.isConnected) return;
    box.append(this.node('h4', { textContent: `${tr('Uložené miesta', 'Saved places')} (${all.length})` }),
      this.node('p', { className: 'hint', textContent: this.direct ? tr('Neodoslané sú len v tomto prehliadači.', 'Those not sent are only in this browser.') : tr('Sú len v tomto prehliadači. GitHub otvorí vyplnený formulár a obrázky sa stiahnu; pridaj ich do formulára a odošli ho.', 'They are only in this browser. GitHub opens a filled-in form and the pictures are downloaded; add them to the form and submit it.') }));
    for (const f of all) {
      const kind = FINDING_KINDS.find(([id]) => id === f.kind)!;
      box.append(this.node('div', { className: 'survey-row' }, ...(f.shot ? [this.image(f.shot)] : []),
        this.node('div', {}, this.node('strong', {}, ...(f.sent ? [picture('done'), ' '] : []), f.address || f.street), this.node('span', { textContent: `${tr(kind[1], kind[2])}${f.text ? ` — ${f.text.slice(0, 90)}` : ''}` })),
        button('', f.issue ? `#${f.issue.split('/').pop()}` : 'GitHub', () => {
          if (f.issue) return void window.open(f.issue, '_blank', 'noopener');
          if (this.direct) return void this.post(f);
          this.issue(f);
          this.hand(f);
          void store.put(f).then(() => this.isOpen() && this.draw());
        }),
        button('', '{route}', () => {
          this.close();
          this.host.navigate(f);
        }),
        button('', '{trash}', () => void store.remove(f.id).then(() => this.isOpen() && this.draw()))));
    }
  }
}
