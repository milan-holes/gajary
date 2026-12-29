import { rich } from '../ui/Rich';
import { tr } from '../i18n';
import { onSettings, setSettings, settings } from '../settings';
import type { Rival, Speech } from '../entities/PlayerAndPeds';
import type { VehicleSystem } from '../entities/VehicleSystem';
import type { Move } from '../gameplay/Fight';
import type { GajaryWorld } from '../world/GajaryWorld';
import { OnlineClient, fetchStats } from './Client';
import { Others } from './Others';
import { PHRASES, type Goodbye, type Place } from './protocol';

/** The player, as far as playing together needs them. */
export interface Me {
  place(): Place;
  /** Someone else's fist has arrived. */
  struck(from: { x: number; z: number }, move: Move, by: number): void;
  travel(x: number, z: number, label: string): void;
  closed(): void;
}

const WHY: Record<Goodbye, [string, string]> = {
  version: ['Server má inú verziu hry — obnov stránku', 'The server has another version of the game — reload the page'], full: ['Server je plný, skús to neskôr', 'The server is full, try later'], banned: ['Tento hráč má zákaz', 'This player is banned'],
  elsewhere: ['Hráš už v inom okne', 'You are already playing in another window'], kicked: ['Správca ťa odpojil', 'The administrator has disconnected you'], idle: ['Dlho si nič neurobil(a)', 'You have been away for long'], flood: ['Priveľa správ naraz', 'Too many messages at once'],
  forgotten: ['Tvoj online profil je vymazaný', 'Your online profile has been deleted'], closing: ['Server sa reštartuje', 'The server is restarting'],
};

/** Playing together: the choice on the start screen, the connection, the other players, the list of them and the small messages. Without a server the game does not notice. */
export class OnlinePlay {
  private readonly client: OnlineClient;
  private others: Others | null = null;
  private me: Me | null = null;
  private playing = false;
  private offered = false;
  private mine = { text: '', left: 0 };
  private readonly modal = document.getElementById('online-modal')!;
  private readonly body = document.getElementById('online-body')!;
  private readonly feed = document.getElementById('feed')!;
  private redraw = 0;

  constructor() {
    this.client = new OnlineClient({
      status: () => this.show(),
      join: (p) => {
        this.others?.join(p);
        // Those who were here before are not news
        if (this.client.status === 'on') this.note(tr(`${p.name} je v Gajaroch`, `${p.name} is in Gajary`));
      },
      change: (p) => this.others?.change(p),
      leave: (p) => {
        this.others?.leave(p.id);
        if (this.client.status === 'on') this.note(tr(`${p.name} odchádza`, `${p.name} has left`));
      },
      at: (id, place) => this.others?.at(id, place),
      act: (id, move) => this.others?.act(id, move),
      struck: (id, by, move) => {
        if (id !== this.client.id) return this.others?.struck(id, move);
        const from = this.others?.place(by);
        if (from) this.me?.struck(from, move, by);
      },
      out: (id, by) => this.note(`${this.nameOf(by)} → ${this.nameOf(id)}`),
      say: (id, n) => this.others?.say(id, this.phrase(n)),
    });
    document.querySelectorAll<HTMLElement>('[data-online]').forEach((b) => b.addEventListener('click', () => setSettings({ online: b.dataset.online === 'on' })));
    document.getElementById('btn-online')!.addEventListener('click', () => this.open());
    document.getElementById('btn-close-online')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => e.target === this.modal && this.close());
    onSettings((changed) => {
      if (changed.includes('online')) {
        if (settings.online && this.playing) this.client.connect();
        else if (!settings.online) this.client.disconnect();
      }
      if (changed.includes('hero') || changed.includes('name')) this.client.renew();
      if (changed.includes('pvp')) this.client.send({ t: 'pvp', on: settings.pvp });
      this.show();
    });
    void this.count();
    window.setInterval(() => void this.count(), 20_000);
    this.show();
  }

  /** How many are online, while the start screen is open. Without an answer the choice is not offered at all. */
  private async count(): Promise<void> {
    if (this.playing || document.hidden) return;
    const s = await fetchStats();
    this.offered = s !== null;
    if (s) document.getElementById('online-count')!.textContent = String(s.online);
    this.show();
  }

  /** The village is ready: from now on others can be shown in it. */
  public enter(world: GajaryWorld, vehicles: VehicleSystem, me: Me): Others['group'] {
    this.others = new Others(world, vehicles);
    this.me = me;
    return this.others.group;
  }

  /** The player has started: this is the login. */
  public start(): void {
    this.playing = true;
    if (settings.online && this.offered) this.client.connect();
    this.show();
  }

  public get on(): boolean {
    return this.client.status === 'on';
  }

  private nameOf(id: number): string {
    return id === this.client.id ? this.client.name : this.client.people.get(id)?.name ?? '?';
  }

  private phrase(n: number): string {
    const p = PHRASES[n];
    return p ? tr(...p) : '';
  }

  private note(text: string): void {
    const e = document.createElement('div');
    rich(e, text);
    this.feed.appendChild(e);
    while (this.feed.children.length > 4) this.feed.firstChild!.remove();
    window.setTimeout(() => e.remove(), 6000);
  }

  private show(): void {
    document.getElementById('online-choice')!.classList.toggle('hidden', !this.offered);
    document.getElementById('online-note')!.classList.toggle('hidden', !settings.online);
    document.querySelectorAll<HTMLElement>('[data-online]').forEach((b) => {
      const on = (b.dataset.online === 'on') === settings.online;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.getElementById('btn-online')!.classList.toggle('hidden', this.client.status === 'off');
    document.getElementById('hud-online')!.textContent = this.on ? String(this.client.online) : '…';
    if (this.isOpen()) this.draw();
  }

  public isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  public open(): void {
    if (this.client.status === 'off') return;
    document.exitPointerLock?.();
    this.modal.classList.remove('hidden');
    this.draw();
  }

  public close(): void {
    this.modal.classList.add('hidden');
    this.me?.closed();
  }

  private draw(): void {
    const { client } = this, out: HTMLElement[] = [];
    const line = (text: string) => {
      const p = document.createElement('p');
      p.className = 'app-line';
      p.textContent = text;
      out.push(p);
    };
    const button = (box: HTMLElement, text: string, act: () => void) => {
      const b = document.createElement('button');
      b.className = 'mini-btn';
      b.textContent = text;
      b.addEventListener('click', act);
      box.appendChild(b);
    };
    if (client.status !== 'on') line(client.why ? tr(...WHY[client.why]) : tr('Pripájam sa…', 'Connecting…'));
    else line(`${tr('Hráš ako', 'You play as')} ${client.name}. ${tr('Autá, chodcov, peniaze a misie má každý svoje — spolu vidíte jeden druhého.', 'Everybody has their own traffic, villagers, money and missions — what you share is each other.')}`);
    const at = this.me?.place();
    for (const o of this.others?.everybody() ?? []) {
      const row = document.createElement('div'), name = document.createElement('span');
      row.className = 'set-row player-row';
      name.textContent = `${o.name}${at ? ` · ${Math.round(Math.hypot(o.x - at.x, o.z - at.z))} m` : ''}`;
      row.appendChild(name);
      button(row, tr('Ísť tam', 'Go there'), () => {
        this.close();
        this.me?.travel(o.x, o.z, o.name);
      });
      out.push(row);
    }
    if (client.status === 'on') {
      const box = document.createElement('div');
      box.className = 'phrases';
      PHRASES.forEach((_, n) => button(box, `${n + 1} ${this.phrase(n)}`, () => {
        this.say(n);
        this.close();
      }));
      out.push(box);
    } else if (client.status === 'refused') {
      const box = document.createElement('div');
      button(box, tr('Skúsiť znova', 'Try again'), () => client.connect());
      out.push(box);
    }
    this.body.replaceChildren(...out);
  }

  public say(n: number): void {
    if (!this.on || !PHRASES[n]) return;
    this.client.send({ t: 'say', n });
    this.mine = { text: this.phrase(n), left: 3.5 };
  }

  public blow(move: Move): void {
    if (this.on) this.client.send({ t: 'act', move });
  }

  /** The player has hit somebody; what it does to them is decided on their side. */
  public hit(to: number, move: Move): void {
    this.client.send({ t: 'hit', to, move });
  }

  public knockedOut(by: number): void {
    this.client.send({ t: 'out', by });
  }

  public forget(): void {
    this.client.forget();
    setSettings({ online: false });
  }

  public update(dt: number): void {
    if (!this.me || !this.others) return;
    this.mine.left = Math.max(0, this.mine.left - dt);
    if (this.client.status === 'off') return;
    this.client.report(() => this.me!.place());
    this.others.update(dt, this.me.place());
    this.redraw += dt;
    if (this.redraw > 1 && this.isOpen()) {
      this.redraw = 0;
      // Not under somebody's finger
      if (!this.body.contains(document.activeElement)) this.draw();
    }
  }

  public rivals(x: number, z: number): Rival[] {
    return this.on ? this.others!.rivals(x, z) : [];
  }

  public everybody(): { x: number; z: number; name: string }[] {
    return this.on ? this.others!.everybody() : [];
  }

  public speeches(me: { x: number; y: number; z: number }): Speech[] {
    if (!this.on) return [];
    return [...this.others!.speeches(me), ...(this.mine.left > 0 ? [{ x: me.x, y: me.y + 2.2, z: me.z, text: this.mine.text }] : [])];
  }
}
