import { tr } from '../../i18n';
import { settings } from '../../settings';
import { button, choice, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import type { Career } from './Career';
import { CLUBS } from './Clubs';
import { standings } from './Live';
import { WEEKDAYS, weekday, type Duty } from './LeagueRules';

interface Ports {
  now(): { day: number; hour: number };
  /** The player stands beside the trainer. */
  here(): boolean;
  sign(): void;
  quit(): void;
  begin(d: Duty): void;
  wait(d: Duty): void;
}

const clock = (h: number): string => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
interface Line { name: string; us: boolean; cells: (string | number)[] }

/** The window of the club: contract, what comes next, our season and the real table. */
export class ClubTable implements Table {
  private show: 'ours' | 'real' = 'ours';
  private sure = false;

  constructor(private readonly window: TableWindow, private readonly career: Career, private readonly ports: Ports) {}

  public get title(): string {
    return '⚽ ŠK Gajary';
  }

  public open(): void {
    this.sure = false;
    this.show = this.career.signed ? 'ours' : 'real';
    this.window.open(this);
    // The real table may have changed since the last visit
    void standings.refresh().then((news) => { if (news && this.window.shows(this)) this.window.draw(); });
  }

  public left(): void { /* Nothing goes on here */ }

  public draw(body: HTMLElement): void {
    const { career } = this;
    if (career.signed) this.contract(body);
    else body.append(
      el('p', 'table-rules', tr('Tréner: „Potrebujem niekoho, kto trafí bránu. Zápas každú nedeľu, tréning v utorok a štvrtok o šiestej. Plat za každý zápas. A žiadne pivo deň predtým!“', 'Trainer: “I need somebody who can hit the goal. A match every Sunday, training on Tuesday and Thursday at six. Paid for every match. And no beer the day before!”')),
      button('btn-pro', 'mini-btn wide go', this.ports.here() ? `✍️ ${tr('Podpísať zmluvu profesionála', 'Sign a professional contract')}` : tr('Zmluvu podpíšeš u trénera pri lavičke na ihrisku', 'You sign the contract with the trainer by the bench at the ground'), () => { this.ports.sign(); this.show = 'ours'; this.window.draw(); }, !this.ports.here()));
    body.append(choice('league', tr('Tabuľka', 'Table'), [{ value: 'ours', text: tr('Tvoja sezóna', 'Your season') }, { value: 'real', text: tr('Skutočná liga', 'The real league') }], this.show, (v) => { this.show = v; this.window.draw(); }));
    if (this.show === 'ours') this.ours(body);
    else this.real(body);
  }

  private contract(body: HTMLElement): void {
    const { career, ports } = this, { day, hour } = ports.now(), d = career.next(day, hour), open = career.open(day, hour), bar = el('div', 'trust-bar'), fill = el('i');
    fill.style.width = `${settings.trust}%`;
    bar.append(fill);
    body.append(el('p', 'league-trust', `${tr('Dôvera trénera', 'Trust of the trainer')}: ${settings.trust} % · ⚽ ${settings.proGoals}`), bar);
    if (d) {
      const rival = d.kind === 'match' ? career.opponent(d.round) : null, days = d.day - day;
      body.append(el('p', 'table-rules', `${rival ? `${d.round + 1}. ${tr('kolo', 'round')}: ŠK Gajary – ${rival.name}` : tr('Tréning', 'Training')} · ${tr(...WEEKDAYS[weekday(d.day)])} ${clock(d.at)}${days ? ` (${days === 1 ? tr('zajtra', 'tomorrow') : tr(`o ${days} ${days < 5 ? 'dni' : 'dní'}`, `in ${days} days`)})` : ` (${tr('dnes', 'today')})`}`));
      if (open) body.append(button('btn-duty', 'mini-btn wide go', !ports.here() ? tr('Tréner čaká na ihrisku!', 'The trainer is waiting at the ground!') : d.kind === 'match' ? `⚽ ${tr('Nastúpiť na zápas', 'Play the match')}` : `🏃 ${tr('Začať tréning', 'Start training')}`, () => { this.window.close(); ports.begin(d); }, !ports.here()));
      else body.append(button('btn-wait', 'mini-btn wide', `⏩ ${d.kind === 'match' ? tr('Počkať do zápasu', 'Wait for the match') : tr('Počkať do tréningu', 'Wait for the training')}`, () => { this.window.close(); ports.wait(d); }, !ports.here()));
    }
    body.append(button('btn-quit-club', `mini-btn wide${this.sure ? ' danger' : ''}`, this.sure ? tr('Naozaj odísť z klubu?', 'Really leave the club?') : tr('Rozviazať zmluvu', 'End the contract'), () => {
      if (this.sure) ports.quit();
      this.sure = !this.sure;
      this.window.draw();
    }));
  }

  private grid(lines: Line[]): HTMLElement {
    const t = el('table', 'league'), head = el('tr');
    for (const [h, long] of [['', ''], [tr('Klub', 'Club'), ''], [tr('Z', 'P'), tr('zápasy', 'played')], [tr('V', 'W'), tr('výhry', 'won')], [tr('R', 'D'), tr('remízy', 'drawn')], [tr('P', 'L'), tr('prehry', 'lost')], [tr('Skóre', 'Goals'), ''], [tr('B', 'Pts'), tr('body', 'points')]]) {
      const c = el('th', '', h);
      if (long) c.title = long;
      head.append(c);
    }
    t.append(head);
    lines.forEach((l, i) => {
      const row = el('tr', l.us ? 'us' : '');
      row.append(el('td', '', `${i + 1}.`), el('td', 'club', l.name), ...l.cells.map((c) => el('td', '', String(c))));
      t.append(row);
    });
    return t;
  }

  private ours(body: HTMLElement): void {
    const { career } = this;
    body.append(this.grid(career.rows.map((r) => ({ name: CLUBS[r.club].short, us: r.club === 0, cells: [r.played, r.won, r.drawn, r.lost, `${r.scored}:${r.against}`, r.points] }))));
    const fixture = ([a, b]: [number, number], s?: [number, number]) => el('li', a * b === 0 ? 'us' : '', `${CLUBS[a].short} – ${CLUBS[b].short}${s ? ` ${s[0]} : ${s[1]}` : ''}`);
    const last = career.last(), next = career.signed ? career.coming() : [];
    if (last.length) {
      const l = el('ul', 'life-list');
      l.append(...last.map((m) => fixture(m.pair, m.score)));
      body.append(el('h4', '', tr(`${career.round}. kolo`, `Round ${career.round}`)), l);
    }
    if (next.length) {
      const l = el('ul', 'life-list');
      l.append(...next.map((p) => fixture(p)));
      body.append(el('h4', '', tr(`Najbližšie, ${career.round + 1}. kolo z ${career.rounds}`, `Next, round ${career.round + 1} of ${career.rounds}`)), l);
    }
    body.append(el('p', 'hint', tr('Kluby sú skutočné, výsledky tejto sezóny sú hra.', 'The clubs are real, the results of this season are a game.')));
  }

  private real(body: HTMLElement): void {
    const { table, at, live } = standings;
    body.append(this.grid(table.rows.map((r) => ({ name: r.name, us: r.name.includes('Gajary'), cells: [r.played, r.won, r.drawn, r.lost, `${r.scored}:${r.against}`, r.points] }))),
      el('p', 'hint', `${table.league} ${table.season} · Futbalnet / Sportnet · ${live ? tr('práve načítané', 'just loaded') : tr('stav k', 'as of')} ${at}`));
  }
}
