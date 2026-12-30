import { button, el } from '../ui/Dom';
import { tr } from '../i18n';
import { onSettings, setSettings, settings } from '../settings';
import type { Rival, Speech } from '../entities/PlayerAndPeds';
import type { VehicleSystem } from '../entities/VehicleSystem';
import type { Move } from '../gameplay/Fight';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Chat, mute, muted, refusal } from './Chat';
import { OnlineClient, fetchStats, type Said } from './Client';
import { Others } from './Others';
import { GROUPS, PHRASES, type Channel, type Goodbye, type Place } from './protocol';

type Tab = 'people' | 'chat' | 'groups';

/** The player, as far as playing together needs them. */
export interface Me {
  place(): Place;
  /** Someone else's fist has arrived. */
  struck(from: { x: number; z: number }, move: Move, by: number): void;
  travel(x: number, z: number, label: string): void;
  closed(): void;
  /** Somebody has written to the player. */
  rung(): void;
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
  private tab: Tab = 'people';
  private readonly chat: Chat;
  /** Groups that have asked the player in, and invitations sent from here. */
  private readonly invitations = new Map<number, { name: string; by: string }>();
  private readonly asked = new Set<string>();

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
      say: (id, n) => !muted().has(id) && this.others?.say(id, this.phrase(n)),
      dance: (id, n) => this.others?.dance(id, n),
      chat: (m) => this.hear(m),
      groups: () => this.regroup(),
      invited: (m) => {
        if (muted().has(m.who)) return this.client.send({ t: 'group', do: 'refuse', id: m.id });
        this.invitations.set(m.id, { name: m.name, by: m.by });
        this.note(tr(`${m.by} ťa volá do skupiny „${m.name}“ [P]`, `${m.by} asks you into the group “${m.name}” [P]`), 'said to-me');
        this.me?.rung();
        this.ring();
      },
      no: (why) => {
        this.chat.tell(refusal(why));
        if (!this.isOpen() || this.tab !== 'chat') this.note(refusal(why));
      },
    });
    this.chat = new Chat(this.client, { open: () => this.isOpen() && this.tab === 'chat', close: () => this.close() });
    document.querySelectorAll<HTMLElement>('[data-online]').forEach((b) => b.addEventListener('click', () => setSettings({ online: b.dataset.online === 'on' })));
    document.getElementById('btn-online')!.addEventListener('click', () => this.open());
    document.getElementById('btn-close-online')!.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => e.target === this.modal && this.close());
    onSettings((changed) => {
      if (changed.includes('online')) {
        if (settings.online && this.playing) this.client.connect();
        else if (!settings.online) this.client.disconnect();
      }
      if (['hero', 'name', 'looks', 'cuts'].some((k) => (changed as string[]).includes(k))) this.client.renew();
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

  private regroup(): void {
    const { groups, id } = this.client;
    if (this.others) this.others.mates = new Set(groups.flatMap((g) => g.members.map((m) => m.id)).filter((m) => m !== id));
    for (const g of groups) {
      this.invitations.delete(g.id);
      for (const m of g.members) this.asked.delete(`${g.id}-${m.id}`);
    }
    this.show();
    this.ring();
  }

  private note(text: string, kind = ''): void {
    const e = document.createElement('div');
    e.className = kind;
    // What others have written is only ever text
    e.textContent = text;
    this.feed.appendChild(e);
    while (this.feed.children.length > 4) this.feed.firstChild!.remove();
    window.setTimeout(() => e.remove(), kind ? 9000 : 6000);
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
    // Not while somebody is typing the name of a group
    if (this.isOpen() && (document.activeElement?.id !== 'group-name' || this.client.status !== 'on')) this.draw();
  }

  public isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  /** At the list of players, or where an invitation waits. */
  public open(tab: Tab = this.invitations.size ? 'groups' : 'people'): void {
    this.tab = tab;
    if (this.client.status === 'off') return;
    document.exitPointerLock?.();
    this.modal.classList.remove('hidden');
    this.draw();
  }

  public close(): void {
    this.modal.classList.add('hidden');
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.me?.closed();
  }

  private draw(): void {
    const { client } = this;
    if (client.status !== 'on') this.tab = 'people';
    const tabs = document.getElementById('online-tabs')!;
    tabs.classList.toggle('hidden', client.status !== 'on');
    this.body.classList.toggle('chatting', this.tab === 'chat');
    if (this.tab === 'chat') this.chat.draw(this.body);
    else this.body.replaceChildren(...(this.tab === 'groups' ? this.drawGroups() : this.drawPeople()));
    const names: Record<Tab, string> = { people: tr('Hráči', 'Players'), chat: tr('Správy', 'Messages'), groups: tr('Skupiny', 'Groups') };
    tabs.replaceChildren(...(Object.keys(names) as Tab[]).map((t) => {
      const e = button(`online-tab-${t}`, `${t === this.tab ? 'on' : ''}${(t === 'chat' && this.chat.waiting) || (t === 'groups' && this.invitations.size) ? ' unseen' : ''}`, names[t], () => this.turn(t));
      e.setAttribute('aria-pressed', String(t === this.tab));
      return e;
    }));
    document.getElementById('btn-online')!.classList.toggle('unseen', this.chat.waiting + this.invitations.size > 0);
  }

  private turn(tab: Tab): void {
    this.tab = tab;
    this.draw();
    if (tab === 'chat') this.chat.focus();
  }

  /** Write to somebody: opens the messages at that conversation. */
  private write(to: Channel): void {
    this.chat.choose(to);
    this.turn('chat');
  }

  private drawPeople(): HTMLElement[] {
    const { client } = this, out: HTMLElement[] = [], line = (text: string) => out.push(el('p', 'app-line', text));
    if (client.status !== 'on') line(client.why ? tr(...WHY[client.why]) : tr('Pripájam sa…', 'Connecting…'));
    else line(`${tr('Hráš ako', 'You play as')} ${client.name}. ${tr('Autá, chodcov, peniaze a misie má každý svoje — spolu vidíte jeden druhého.', 'Everybody has their own traffic, villagers, money and missions — what you share is each other.')}`);
    const at = this.me?.place(), quiet = muted();
    for (const o of this.others?.everybody() ?? []) {
      const row = el('div', 'set-row player-row'), name = el('span'), dot = el('i', 'player-dot');
      dot.style.background = o.colour;
      name.append(dot, `${o.name}${at ? ` · ${Math.round(Math.hypot(o.x - at.x, o.z - at.z))} m` : ''}`);
      row.append(name, button(`write-${o.id}`, 'mini-btn go', tr('Napísať', 'Write'), () => this.write(`p${o.id}`)), button(`go-${o.id}`, 'mini-btn', tr('Ísť tam', 'Go there'), () => {
        this.close();
        this.me?.travel(o.x, o.z, o.name);
      }), button(`mute-${o.id}`, 'mini-btn', quiet.has(o.id) ? tr('Zrušiť stlmenie', 'Unmute') : tr('Stlmiť', 'Mute'), () => {
        mute(o.id, !quiet.has(o.id));
        this.draw();
      }));
      out.push(row);
    }
    if (client.status === 'on') {
      const box = el('div', 'phrases');
      PHRASES.forEach((_, n) => box.append(button(`phrase-${n + 1}`, 'mini-btn', `${n + 1} ${this.phrase(n)}`, () => {
        this.say(n);
        this.close();
      })));
      out.push(box);
    } else if (client.status === 'refused') {
      const box = el('div');
      box.append(button('online-again', 'mini-btn', tr('Skúsiť znova', 'Try again'), () => client.connect()));
      out.push(box);
    }
    return out;
  }

  private drawGroups(): HTMLElement[] {
    const { client } = this, out: HTMLElement[] = [], me = client.id;
    for (const [id, i] of this.invitations) {
      const row = el('div', 'set-row player-row'), text = el('span'), answer = (yes: boolean) => () => {
        this.invitations.delete(id);
        client.send({ t: 'group', do: yes ? 'join' : 'refuse', id });
        this.show();
      };
      text.textContent = `${i.by}: ${tr('poď do skupiny', 'join the group')} „${i.name}“`;
      row.append(text, button(`join-${id}`, 'mini-btn go', tr('Pridať sa', 'Join'), answer(true)), button(`refuse-${id}`, 'mini-btn', tr('Nie', 'No'), answer(false)));
      out.push(row);
    }
    if (!client.groups.length) out.push(el('p', 'app-line', tr('Založ si skupinu a pozvi do nej hráčov, ktorí sú online. Môžeš byť vo viacerých naraz.', 'Start a group and invite players who are online. You can be in several at once.')));
    for (const g of client.groups) {
      const box = el('div', 'group-box'), head = el('div', 'set-row player-row'), title = el('span', 'group-name'), members = el('div', 'group-people');
      title.textContent = `${g.name} (${g.members.length})`;
      head.append(title, button(`group-write-${g.id}`, 'mini-btn go', tr('Napísať', 'Write'), () => this.write(`g${g.id}`)), button(`group-leave-${g.id}`, 'mini-btn', tr('Odísť', 'Leave'), () => client.send({ t: 'group', do: 'leave', id: g.id })));
      for (const m of g.members) {
        const e = el('span', m.id === me || client.people.has(m.id) ? 'member here' : 'member');
        e.append(m.name);
        if (g.owner === me && m.id !== me) {
          const b = button(`drop-${g.id}-${m.id}`, 'member-drop', '×', () => client.send({ t: 'group', do: 'drop', id: g.id, who: m.id }));
          b.setAttribute('aria-label', `${tr('Vyhodiť zo skupiny', 'Remove from the group')}: ${m.name}`);
          e.append(b);
        }
        members.append(e);
      }
      box.append(head, members);
      const absent = [...client.people.values()].filter((p) => !g.members.some((m) => m.id === p.id));
      if (absent.length) {
        const ask = el('div', 'group-people');
        ask.append(el('span', 'group-ask', tr('Pozvať:', 'Invite:')));
        for (const p of absent) {
          const key = `${g.id}-${p.id}`, b = button(`invite-${key}`, 'mini-btn', '', () => {
            this.asked.add(key);
            client.send({ t: 'group', do: 'invite', id: g.id, who: p.id });
            this.draw();
          }, this.asked.has(key));
          b.textContent = p.name;
          ask.append(b);
        }
        box.append(ask);
      }
      out.push(box);
    }
    const form = el('form', 'chat-form'), input = el('input', 'chat-input');
    Object.assign(input, { id: 'group-name', maxLength: GROUPS.name, autocomplete: 'off', placeholder: tr('Názov novej skupiny', 'Name of a new group') });
    input.setAttribute('aria-label', input.placeholder);
    const make = button('group-make', 'mini-btn go', tr('Založiť', 'Start'), () => undefined);
    make.type = 'submit';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.trim()) client.send({ t: 'group', do: 'make', name: input.value });
      input.blur();
    });
    form.append(input, make);
    out.push(form);
    return out;
  }

  /** Straight to the messages, from the key or the button. */
  public openChat(): void {
    if (!this.on) return;
    this.open('chat');
    this.chat.focus();
  }

  private hear(m: Said): void {
    const mine = m.from === this.client.id, heard = this.chat.hear(m);
    if (!heard) return;
    if (m.to === 'all') {
      if (mine) this.mine = { text: m.text, left: 3.5 + m.text.length * 0.05 };
      else this.others?.say(m.from, m.text);
    }
    if (!mine && !heard.seen) {
      this.note(`${m.name}${m.to[0] === 'g' ? ` (${heard.where})` : ''}: ${m.text}`, m.to === 'all' ? 'said' : 'said to-me');
      if (m.to !== 'all') this.me?.rung();
    }
    this.ring();
  }

  /** Whatever waits for the player, as a dot on the button. */
  private ring(): void {
    document.getElementById('btn-online')!.classList.toggle('unseen', this.chat.waiting + this.invitations.size > 0);
    if (this.isOpen() && this.tab !== 'chat' && !this.body.contains(document.activeElement)) this.draw();
  }

  /** Shown to everybody near by. */
  public dance(n: number): void {
    if (this.on) this.client.send({ t: 'dance', n });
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
      if (this.tab !== 'chat' && !this.body.contains(document.activeElement)) this.draw();
    }
  }

  public rivals(x: number, z: number): Rival[] {
    return this.on ? this.others!.rivals(x, z) : [];
  }

  public everybody(): { x: number; z: number; name: string; colour: string }[] {
    return this.on ? this.others!.everybody() : [];
  }

  public speeches(me: { x: number; y: number; z: number }): Speech[] {
    if (!this.on) return [];
    return [...this.others!.speeches(me), ...(this.mine.left > 0 ? [{ x: me.x, y: me.y + 2.2, z: me.z, text: this.mine.text }] : [])];
  }
}
