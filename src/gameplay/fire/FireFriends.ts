import { heroName } from '../../entities/Characters';
import { inviteBox, type Friends } from '../../friends/Friends';
import { tr } from '../../i18n';
import { button, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { ranking } from './FireRules';

type Result = { name: string; time: number | null; running: boolean };

/** Everybody runs the same attack in their own village at the same time; what travels between the browsers is the signal and the times. */
export class FireFriends implements Table {
  private results: Result[] = [];
  private running = false;

  constructor(private readonly window: TableWindow, private readonly friends: Friends, private readonly start: () => void, private readonly take: () => void) {}

  public get title(): string {
    return `🚒 ${tr('Požiarny útok s kamarátmi', 'Fire attack with friends')}`;
  }

  public open(): void {
    this.results = [];
    this.window.open(this);
  }

  /** As the guest of a friend. */
  public visit(): void {
    const room = this.friends.joining!;
    this.results = [];
    this.take();
    room.onGame = (_, d) => {
      const m = (typeof d === 'object' && d !== null ? d : {}) as Record<string, unknown>;
      if (m.t === 'go') this.go();
      else if (m.t === 'table' && Array.isArray(m.list)) {
        this.results = m.list.slice(0, 4).map((r: Record<string, unknown>) => ({ name: typeof r?.name === 'string' ? r.name.slice(0, 24) : '', time: typeof r?.time === 'number' && Number.isFinite(r.time) ? r.time : null, running: r?.running === true }));
        this.show();
      }
    };
    this.window.open(this);
  }

  public left(): void {
    if (!this.running && !this.friends.busy) this.friends.leave();
  }

  /** Off everybody goes. */
  private go(): void {
    this.running = this.friends.busy = true;
    this.window.close();
    this.take();
    this.start();
  }

  private begin(): void {
    const room = this.friends.hosting;
    if (!room) return;
    room.locked = true;
    this.results = room.people.map((p, i) => ({ name: i ? p.name : heroName(), time: null, running: true }));
    room.onGame = (from, d) => {
      const m = (typeof d === 'object' && d !== null ? d : {}) as Record<string, unknown>;
      if (m.t === 'time') this.enter(from, typeof m.time === 'number' && m.time > 5 && m.time < 600 ? m.time : null);
    };
    room.onLeave = (seat) => this.enter(seat, null);
    room.all({ t: 'go' });
    this.go();
  }

  /** Only the host keeps the table. */
  private enter(seat: number, time: number | null): void {
    const r = this.results[seat];
    if (!r?.running) return;
    Object.assign(r, { time, running: false });
    const room = this.friends.hosting;
    room?.all({ t: 'table', list: this.results });
    // New friends may come before the next signal
    if (!this.results.some((q) => q.running)) room?.unlock();
    this.show();
  }

  /** The player's own run is over. True if friends are waiting for the time. */
  public finished(time: number | null): boolean {
    if (!this.running) return false;
    this.running = this.friends.busy = false;
    if (this.friends.hosting) this.enter(0, time);
    else if (this.friends.joining) this.friends.joining.send({ t: 'time', time });
    else return false;
    this.window.open(this);
    return true;
  }

  private show(): void {
    if (this.window.shows(this)) this.window.draw();
  }

  public draw(body: HTMLElement): void {
    const { hosting, joining, trouble } = this.friends, waits = this.results.some((r) => r.running);
    body.append(el('p', 'table-rules', tr('Každý beží útok vo svojich Gajaroch, naraz na jeden povel. Vyhráva najrýchlejší čas.', 'Everybody runs the attack in their own Gajary, all at one signal. The fastest time wins.')));
    if (this.results.length) {
      const list = el('ul', 'invite-people');
      ranking(this.results).forEach((r, i) => {
        const running = this.results.find((q) => q === r)?.running;
        list.append(el('li', running ? 'waiting' : '', `${running ? '🏃' : ['🏆', '🥈', '🥉', '🚒'][i]} ${r.name} · ${running ? tr('ešte beží', 'still running') : r.time === null ? tr('vzdal to', 'gave up') : `${r.time.toFixed(1)} s`}`));
      });
      body.append(list);
    }
    if (joining) {
      body.append(el('p', 'table-wait', waits ? `⏳ ${tr('Čaká sa na ostatných…', 'Waiting for the others…')}` : `⏳ ${tr('Čaká sa na povel kamaráta…', 'Waiting for your friend to give the signal…')}`));
      return;
    }
    if (hosting && hosting.size > 1 && !waits) body.append(button('btn-fire-start', 'mini-btn go wide', `▶ ${tr('Vpred!', 'Go!')}`, () => this.begin()));
    if (!waits || trouble) body.append(inviteBox(this.friends, 'hasici'));
  }
}
