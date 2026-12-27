import { tr } from '../i18n';
import { button, el } from '../ui/Dom';
import type { Table, TableWindow } from '../ui/TableWindow';
import { excuse, TITLES, type Friends } from './Friends';
import type { Together, Trouble } from './Room';

/** The window of somebody who follows a friend's link: connecting, waiting for the start, or what went wrong. */
export class Invitation implements Table {
  /** The game itself has taken over the room. */
  private handed = false;
  private game: Together | null = null;
  private trouble: Trouble | null = null;

  constructor(private readonly window: TableWindow, private readonly friends: Friends, private readonly begin: (game: Together) => void) {}

  public get title(): string {
    return `✉️ ${this.game ? tr(...TITLES[this.game]) : tr('Hra s kamarátom', 'Game with a friend')}`;
  }

  public async follow(game: Together, code: string): Promise<void> {
    Object.assign(this, { game, handed: false, trouble: null });
    this.window.open(this);
    const room = await this.friends.join(code);
    if (!room) return;
    const seated = () => {
      if (!room.game || this.handed) return;
      this.game = room.game;
      this.handed = true;
      this.begin(room.game);
    };
    const { onChange } = room;
    room.onChange = () => {
      seated();
      onChange();
    };
    seated();
  }

  /** Football is waited for here, cards and chess have a table of their own. */
  public show(why: Trouble | null): void {
    this.trouble = why;
    this.window.open(this);
  }

  public left(): void {
    if ((!this.handed || this.game === 'futbal') && !this.friends.busy) this.friends.leave();
  }

  public draw(body: HTMLElement): void {
    const why = this.trouble ?? this.friends.trouble, room = this.friends.joining;
    if (why) body.append(el('p', 'table-wait', `🔌 ${excuse(why)}`), button('btn-back', 'mini-btn wide', `▶ ${tr('Späť do Gajár', 'Back to Gajary')}`, () => this.window.close()));
    else if (!room?.game) body.append(el('p', 'table-wait', `⏳ ${tr('Pripájam sa ku kamarátovi…', 'Connecting to your friend…')}`));
    else {
      const list = el('ul', 'invite-people');
      room.people.forEach((p, i) => list.append(el('li', '', `${i ? '🟢' : '⭐'} ${p.name}${i === room.me ? ` (${tr('ty', 'you')})` : ''}`)));
      body.append(el('p', 'table-wait', `⏳ ${tr('Si pri čiare. Čaká sa na výkop…', 'You are at the touchline. Waiting for the kick-off…')}`), list);
    }
  }
}
