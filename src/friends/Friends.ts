import { heroName } from '../entities/Characters';
import { tr } from '../i18n';
import { settings } from '../settings';
import { el } from '../ui/Dom';
import { Hosting, Joining, SEATS, type Person, type Room, type Together, type Trouble } from './Room';

export const TITLES: Record<Together, [sk: string, en: string]> = { hasici: ['Požiarny útok v Gajaroch', 'Fire attack in Gajary'], faraon: ['Faraón U Čermáka', 'Faraón at U Čermáka'], sach: ['Šach U Čermáka', 'Chess at U Čermáka'], futbal: ['Zápas ŠK Gajary', 'Match of ŠK Gajary'] };

/** Game and code of an invitation in the address, `?hra=sach-abc…`. */
export function invitation(search: string): { game: Together; code: string } | null {
  const m = /^(faraon|sach|futbal|hasici)-([a-z0-9]{10})$/.exec(new URLSearchParams(search).get('hra') ?? '');
  return m && { game: m[1] as Together, code: m[2] };
}

const me = (): Person => ({ name: heroName(), hero: settings.hero });

/** The room the player is in, as host or as guest. At most one. */
export class Friends {
  public room: Room | null = null;
  public code = '';
  public state: 'idle' | 'opening' | 'ready' = 'idle';
  public trouble: Trouble | null = null;
  /** Somebody came or left, or something went wrong. */
  public onChange: () => void = () => undefined;
  /** The player has come to somebody else's game. */
  public guest = false;
  /** A match on the pitch has taken over the room; closing a window does not end it. */
  public busy = false;
  private stop: (() => void) | null = null;
  private turn = 0;

  public get hosting(): Hosting | null {
    return this.room instanceof Hosting ? this.room : null;
  }

  public get joining(): Joining | null {
    return this.room instanceof Joining ? this.room : null;
  }

  public get link(): string {
    return `${location.origin}${location.pathname}?hra=${this.hosting?.game}-${this.code}`;
  }

  /** Open a room others can come to. */
  public async invite(game: Together): Promise<void> {
    if (this.state === 'opening') return;
    this.leave();
    const turn = this.begin();
    try {
      const { listen, newCode } = await import('./Peer'), code = newCode(), room = new Hosting(game, me());
      const stop = await listen(code, (w) => room.admit(w));
      if (turn !== this.turn) {
        room.close();
        return stop();
      }
      Object.assign(this, { room, code, stop, state: 'ready' });
      room.onChange = () => this.onChange();
    } catch (e) {
      this.fail(turn, e);
    }
    this.onChange();
  }

  /** Follow an invitation. */
  public async join(code: string): Promise<Joining | null> {
    this.leave();
    this.guest = true;
    const turn = this.begin();
    try {
      const { call } = await import('./Peer'), { wire, end } = await call(code);
      if (turn !== this.turn) {
        wire.close();
        end();
        return null;
      }
      const room = new Joining(wire, me());
      room.onChange = () => this.onChange();
      room.onEnd = (why) => {
        this.leave();
        this.guest = true;
        this.trouble = why;
        this.onChange();
      };
      Object.assign(this, { room, code, stop: end, state: 'ready' });
      return room;
    } catch (e) {
      this.fail(turn, e);
      return null;
    }
  }

  private begin(): number {
    this.state = 'opening';
    this.trouble = null;
    this.onChange();
    return ++this.turn;
  }

  private fail(turn: number, e: unknown): void {
    if (turn !== this.turn) return;
    this.state = 'idle';
    this.trouble = e instanceof Error && ['missing', 'network'].includes(e.message) ? (e.message as Trouble) : 'network';
    this.onChange();
  }

  public leave(): void {
    this.turn++;
    this.room?.close();
    this.stop?.();
    this.room = this.stop = null;
    this.state = 'idle';
    this.trouble = null;
    this.guest = this.busy = false;
  }
}

export const excuse = (why: Trouble): string => ({
  full: tr('Tam už je plno alebo sa už hrá.', 'It is full there, or they are already playing.'),
  version: tr('Každý máte inú verziu hry. Obnovte si obaja stránku.', 'You have different versions of the game. Reload the page, both of you.'),
  lost: tr('Spojenie s kamarátom sa prerušilo.', 'The connection to your friend was lost.'),
  missing: tr('Pozvánka už neplatí. Popros o novú.', 'The invitation is no longer valid. Ask for a new one.'),
  network: tr('Nepodarilo sa spojiť. Skontroluj internet a skús to znova.', 'Could not connect. Check your internet and try again.'),
})[why];

/** The part of a game's window where friends are invited and seen. */
export function inviteBox(friends: Friends, game: Together): HTMLElement {
  const box = el('section', 'invite'), host = friends.hosting?.game === game ? friends.hosting : null;
  box.append(el('h4', '', `👥 ${tr('S kamarátmi', 'With friends')}`));
  if (friends.trouble) box.append(el('p', 'warn', excuse(friends.trouble)));
  if (!host) {
    const b = el('button', 'mini-btn wide', friends.state === 'opening' ? tr('Pripájam sa…', 'Connecting…') : `✉️ ${tr('Pozvať kamaráta', 'Invite a friend')}`);
    b.id = 'btn-invite';
    b.disabled = friends.state === 'opening';
    b.addEventListener('click', () => void friends.invite(game));
    box.append(b, el('p', 'hint', tr('Dostaneš odkaz, ktorý pošleš. Hrá sa priamo medzi vašimi prehliadačmi; spojí ich služba PeerJS, takže tá aj spoluhráči môžu vidieť tvoju IP adresu.', 'You get a link to send. You play straight between your browsers; the service PeerJS connects them, so it and the other players can see your IP address.')));
    return box;
  }
  const row = el('div', 'invite-link'), link = el('input');
  link.id = 'invite-link';
  link.readOnly = true;
  link.value = friends.link;
  link.setAttribute('aria-label', tr('Odkaz pre kamaráta', 'Link for your friend'));
  link.addEventListener('focus', () => link.select());
  const send = el('button', 'mini-btn', typeof navigator.share === 'function' ? tr('Poslať', 'Send') : tr('Kopírovať', 'Copy'));
  send.addEventListener('click', () => {
    if (typeof navigator.share === 'function') return void navigator.share({ title: 'GTA: Gajary', text: tr(`Poď si zahrať: ${TITLES[game][0]}`, `Come and play: ${TITLES[game][1]}`), url: friends.link }).catch(() => undefined);
    navigator.clipboard.writeText(friends.link).then(() => (send.textContent = tr('Skopírované ✓', 'Copied ✓')), () => link.select());
  });
  row.append(link, send);
  const list = el('ul', 'invite-people');
  host.people.forEach((p, i) => list.append(el('li', '', `${i ? '🟢' : '⭐'} ${p.name}`)));
  if (host.people.length < SEATS[game]) list.append(el('li', 'waiting', tr('Čaká sa… nechaj toto okno otvorené', 'Waiting… keep this window open')));
  box.append(row, list);
  return box;
}
