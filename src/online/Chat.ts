import { tr } from '../i18n';
import { setSettings, settings } from '../settings';
import { button, el } from '../ui/Dom';
import type { OnlineClient, Said } from './Client';
import { GROUPS, TEXT_MAX, type Channel, type Refusal } from './protocol';

interface Line { from: number; name: string; text: string; mine: boolean }
/** Lines kept of one conversation. They live in this window only; neither browser nor server stores them. */
const KEEP = 80;

export const muted = (): Set<number> => new Set(settings.muted.split(',').filter(Boolean).map(Number));
export function mute(id: number, on: boolean): void {
  const all = muted();
  if (on) all.add(id);
  else all.delete(id);
  setSettings({ muted: [...all].join(',') });
}

const WHY: Record<Refusal, () => string> = {
  slow: () => tr('Pomaly! Najviac päť správ za desať sekúnd.', 'Slow down! Five messages in ten seconds at most.'),
  gone: () => tr('Neodoslané: ten hráč alebo skupina tu už nie je.', 'Not sent: that player or group is no longer here.'),
  crowded: () => tr('Skupina je plná.', 'The group is full.'),
  enough: () => tr(`Viac ako ${GROUPS.each} skupín naraz sa nedá.`, `No more than ${GROUPS.each} groups at once.`),
};
export const refusal = (why: Refusal): string => WHY[why]();

/** Conversations of the player with the village, with single players and with groups. */
export class Chat {
  public to: Channel = 'all';
  private readonly lines = new Map<Channel, Line[]>();
  private readonly names = new Map<Channel, string>();
  private readonly unread = new Set<Channel>();
  private readonly log = el('div', 'chat-log');
  private readonly list = el('div', 'chat-list');
  private readonly input = el('input', 'chat-input');
  private readonly box = el('div', 'chat');
  private readonly note = el('p', 'chat-note');

  constructor(private readonly client: OnlineClient, private readonly host: { open(): boolean; close(): void }) {
    this.log.setAttribute('role', 'log');
    Object.assign(this.input, { id: 'chat-text', maxLength: TEXT_MAX, autocomplete: 'off', enterKeyHint: 'send' });
    const form = el('form', 'chat-form');
    form.append(this.input, button('chat-send', 'mini-btn go', '', () => undefined));
    (form.lastChild as HTMLButtonElement).type = 'submit';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.send();
    });
    const side = el('div', 'chat-side');
    side.append(this.log, this.note, form);
    this.box.append(this.list, side);
  }

  public get waiting(): number {
    return this.unread.size;
  }

  private send(): void {
    const text = this.input.value.trim();
    this.note.textContent = '';
    // Nothing to say after all: back to the game
    if (!text) return this.host.close();
    if (this.client.status !== 'on') return this.tell(tr('Práve nie si online.', 'You are not online right now.'));
    this.client.send({ t: 'chat', to: this.to, text });
    this.input.value = '';
  }

  /** Something the player should know about their last message. */
  public tell(text: string): void {
    this.note.textContent = text;
  }

  /** The other end of a message, seen from here: what somebody has written to me belongs to the conversation with them. */
  private channel(m: Said): Channel {
    return m.to[0] === 'p' && m.from !== this.client.id ? `p${m.from}` : m.to;
  }

  /** `null` if it is not to be shown, else whether the player is looking at that conversation, and its name. */
  public hear(m: Said): { seen: boolean; where: string } | null {
    if (muted().has(m.from)) return null;
    const c = this.channel(m), lines = this.lines.get(c) ?? [];
    this.lines.set(c, lines);
    if (c[0] === 'p' && m.from !== this.client.id) this.names.set(c, m.name);
    lines.push({ from: m.from, name: m.name, text: m.text, mine: m.from === this.client.id });
    if (lines.length > KEEP) lines.shift();
    const seen = this.host.open() && this.to === c;
    if (!seen && m.from !== this.client.id) this.unread.add(c);
    if (this.host.open()) this.refresh();
    return { seen, where: this.name(c) };
  }

  private name(c: Channel): string {
    const id = Number(c.slice(1));
    if (c === 'all') return tr('Celá dedina', 'The whole village');
    return (c[0] === 'g' ? this.client.groups.find((g) => g.id === id)?.name : this.client.people.get(id)?.name) ?? this.names.get(c) ?? '?';
  }

  public choose(c: Channel): void {
    this.to = c;
    const id = Number(c.slice(1)), who = c[0] === 'p' ? this.client.people.get(id) : null;
    if (who) this.names.set(c, who.name);
    this.tell('');
  }

  /** Put the window together; the text being written stays. */
  public draw(body: HTMLElement): void {
    const typing = document.activeElement === this.input;
    if (this.box.parentElement !== body) body.replaceChildren(this.box);
    this.refresh();
    if (typing) this.input.focus();
  }

  public focus(): void {
    this.input.focus();
  }

  /** The other conversations beside it, and the lines of this one. Leaves the text box alone. */
  public refresh(): void {
    const { groups } = this.client, open: Channel[] = ['all', ...groups.map((g): Channel => `g${g.id}`), ...[...new Set([...this.names.keys(), ...this.lines.keys()])].filter((c) => c[0] === 'p')];
    // The group has been left or dissolved
    if (!open.includes(this.to)) this.to = 'all';
    this.unread.delete(this.to);
    this.list.replaceChildren(...open.map((c) => {
      const on = c === this.to, b = button(`chat-${c}`, `chat-tab ${c[0]}${on ? ' on' : ''}${this.unread.has(c) ? ' new' : ''}`, '', () => {
        this.choose(c);
        this.refresh();
        this.focus();
      });
      b.textContent = this.name(c);
      b.setAttribute('aria-pressed', String(on));
      return b;
    }));
    const lines = this.lines.get(this.to) ?? [], end = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 40;
    this.log.replaceChildren(...(lines.length ? lines.map((l) => {
      const p = el('p', l.mine ? 'mine' : ''), who = el('b');
      who.textContent = `${l.name}: `;
      p.append(who, l.text);
      return p;
    }) : [el('p', 'chat-empty', this.to === 'all' ? tr('Zatiaľ ticho ako na cintoríne. Píš slušne: čítajú to všetci online, možno aj deti.', 'As quiet as the graveyard so far. Mind your manners: everybody online can read this, perhaps children too.') : tr('Zatiaľ tu nič nie je. Správy sa nikde neukladajú, kto nie je online, nedostane ich.', 'Nothing here yet. Messages are not stored anywhere; whoever is not online does not get them.'))]));
    if (end) this.log.scrollTop = this.log.scrollHeight;
    this.input.placeholder = `${tr('Napíš', 'Write to')}: ${this.name(this.to)}`;
    this.input.setAttribute('aria-label', this.input.placeholder);
    document.getElementById('chat-send')?.replaceChildren(tr('Poslať', 'Send'));
  }
}
