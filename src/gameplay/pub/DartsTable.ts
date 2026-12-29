import { gendered } from '../../entities/Characters';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import { button, choice, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { aimFor, type Hit, type Leg, newLeg, nextUp, ORDER, RINGS, RIVALS, scoreAt, sway, throwDart, wobble } from './DartsRules';
import type { PubHost } from './FaraonTable';

const STAKES = [5, 10, 20];

/** The board, drawn to scale: one unit is one millimetre. */
function boardPicture(): string {
  const at = (r: number, a: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`, step = Math.PI / 10;
  const field = (i: number, r0: number, r1: number, colour: string) => {
    const a = (i - 0.5) * step, b = (i + 0.5) * step;
    return `<path d="M${at(r0, a)}A${r0} ${r0} 0 0 1 ${at(r0, b)}L${at(r1, b)}A${r1} ${r1} 0 0 0 ${at(r1, a)}Z" fill="${colour}"/>`;
  };
  const { bull, outer, treble: [t0, t1], double: [d0, d1], board } = RINGS;
  let s = `<circle r="${board}" fill="#141414"/>`;
  for (let i = 0; i < 20; i++) {
    const dark = i % 2 === 0, big = dark ? '#1b1a18' : '#e6d3a3', small = dark ? '#b3262b' : '#1f7a45';
    s += field(i, outer, t0, big) + field(i, t0, t1, small) + field(i, t1, d0, big) + field(i, d0, d1, small);
    const [x, y] = at(197, i * step).split(' ');
    s += `<text x="${x}" y="${y}" fill="#e9e6dc" font-size="27" font-weight="700" text-anchor="middle" dominant-baseline="central">${ORDER[i]}</text>`;
  }
  s += `<circle r="${outer}" fill="#1f7a45"/><circle r="${bull}" fill="#b3262b"/>`;
  const wire = 'fill="none" stroke="#c3c7c9" stroke-width="1"';
  for (const r of [bull, outer, t0, t1, d0, d1]) s += `<circle r="${r}" ${wire}/>`;
  for (let i = 0; i < 20; i++) s += `<path d="M${at(outer, (i + 0.5) * step)}L${at(d1, (i + 0.5) * step)}" ${wire}/>`;
  return s;
}
const dart = (x: number, y: number, colour: string): string => `<g transform="translate(${x.toFixed(1)} ${(-y).toFixed(1)})"><path d="M0 0 7 9" stroke="#d9dcde" stroke-width="2.2"/><path d="M7 9 17 22" stroke="#8a6a2a" stroke-width="5" stroke-linecap="round"/><path d="M17 22 24 31" stroke="#222" stroke-width="2.2"/><path d="m22 28 3 13 9 5-1-9-9-12z" fill="${colour}" stroke="#111" stroke-width=".8"/></g>`;

/** Darts against a regular, 301 with a double to finish. The dart flies where the ring is the moment one lets go. */
export class DartsTable implements Table {
  private rival = 1;
  private stake = STAKES[0];
  private leg: Leg | null = null;
  private stuck: { x: number; y: number; mine: boolean }[] = [];
  private said = '';
  private timer = 0;
  private frame = 0;
  private aim = { x: 0, y: 60 };
  private since = 0;
  private mark: SVGGElement | null = null;

  constructor(private readonly window: TableWindow, private readonly host: PubHost, private readonly rnd: () => number = Math.random) {}

  public get title(): string {
    return tr('Šípky U Čermáka', 'Darts at U Čermáka');
  }

  private get mine(): boolean {
    return this.leg !== null && this.leg.turn === 0 && this.leg.winner === null && this.leg.darts.length < 3 && !this.timer;
  }

  public left(): void {
    this.pause();
    if (this.leg && this.leg.winner === null) this.host.banner(tr('ŠÍPKY NA ZEMI', 'DARTS ON THE FLOOR'), `${tr('Vklad ostal na stole', 'Your stake stays on the table')} • -€${this.stake}`, 2400);
    this.leg = null;
  }

  private pause(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.timer = 0;
    this.mark = null;
  }

  private after(seconds: number, what: () => void): void {
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      what();
    }, seconds * 1000);
  }

  private begin(): void {
    if (this.host.cash < this.stake) return this.host.banner(tr(`VKLAD €${this.stake}`, `THE STAKE IS €${this.stake}`), tr('Najprv zarob, potom hádž', 'Earn first, throw later'), 1800);
    this.host.cash -= this.stake;
    this.leg = newLeg(2);
    this.stuck = [];
    this.said = tr('Začínaš ty.', 'You begin.');
    this.since = performance.now();
    this.host.track('darts', { rival: this.rival, stake: this.stake });
    this.window.draw();
  }

  /** Where the hand points now: around the aim, on a path that never quite repeats. */
  private hand(): { x: number; y: number } {
    const t = performance.now() / 1000, k = sway(this.host.drunk, (performance.now() - this.since) / 1000);
    return { x: this.aim.x + k * (Math.sin(t * 2.1) * 0.7 + Math.sin(t * 3.7 + 1) * 0.4), y: this.aim.y + k * (Math.cos(t * 1.7) * 0.7 + Math.sin(t * 4.3) * 0.35) };
  }

  private fling(): void {
    if (!this.mine) return;
    const h = this.hand(), w = wobble(this.rnd), off = 3.5 + Math.max(0, this.host.drunk - 0.7) * 9;
    this.lands(h.x + w.x * off, h.y + w.y * off, true);
  }

  private lands(x: number, y: number, mine: boolean): void {
    const g = this.leg!, hit = scoreAt(x, y), what = throwDart(g, hit), name = RIVALS[this.rival].name;
    if (Math.hypot(x, y) < RINGS.board) this.stuck.push({ x, y, mine });
    this.host.sound(hit.points ? 'dart' : 'piece');
    this.since = performance.now();
    this.said = this.remark(hit, what, mine, name);
    this.window.draw();
    if (what === 'won') return this.settle(mine);
    if (what !== 'on') this.after(1.5, () => this.change());
    else if (!mine) this.after(0.9, () => this.botThrows());
  }

  private remark(hit: Hit, what: ReturnType<typeof throwDart>, mine: boolean, name: string): string {
    const sum = this.leg!.darts.reduce((s, d) => s + d.points, 0);
    if (what === 'won') return mine ? tr('Double a koniec! Toto kolo je tvoje.', 'A double and out! This leg is yours.') : tr(`${name} zavrel. „Tak, kto platí?“`, `${name} has finished. “So, who is paying?”`);
    if (what === 'bust') return mine ? tr(`${gendered('Prehodil', 'Prehodila')} si — toto kolo sa neráta.`, 'Bust — this visit does not count.') : tr(`${name} prehodil. „To bol prievan!“`, `${name} is bust. “That was the draught!”`);
    if (sum === 180) return tr('STO OSEMDESIAT! Krčma stojí.', 'ONE HUNDRED AND EIGHTY! The whole pub is on its feet.');
    if (hit.points === 0) return mine ? tr('Do steny. Krčmár si to píše.', 'Into the wall. The landlord is taking notes.') : tr(`${name} trafil obloženie.`, `${name} has hit the panelling.`);
    if (hit.label === 'Bull') return tr('Priamo do stredu!', 'Right in the middle!');
    return `${mine ? tr('Ty', 'You') : name}: ${hit.label} (${hit.points})`;
  }

  private change(): void {
    nextUp(this.leg!);
    this.stuck = [];
    this.since = performance.now();
    if (this.leg!.turn) this.after(0.8, () => this.botThrows());
    this.window.draw();
  }

  private botThrows(): void {
    const g = this.leg!, { spread } = RIVALS[this.rival], a = aimFor(g.left[g.turn], 3 - g.darts.length, spread), w = wobble(this.rnd);
    this.lands(a.x + w.x * spread, a.y + w.y * spread, false);
  }

  private settle(won: boolean): void {
    if (won) this.host.cash += this.stake * 2;
    this.host.sound(won ? 'won' : 'lost');
    this.host.track('darts_end', { won: won ? 1 : 0 });
  }

  public draw(body: HTMLElement): void {
    cancelAnimationFrame(this.frame);
    this.mark = null;
    const g = this.leg;
    if (!g) return this.lobby(body);
    const row = el('div', 'darts'), side = el('div', 'darts-side'), field = el('div', 'darts-board');
    const last = this.stuck.map((d) => dart(d.x, d.y, d.mine ? '#2a63c4' : '#d0242b')).join('');
    field.innerHTML = `<svg viewBox="-228 -228 456 456" role="img" aria-label="${tr('Terč', 'Dartboard')}">${boardPicture()}${last}<g class="darts-mark"><circle r="11" fill="none" stroke="#ffd44d" stroke-width="3"/><circle r="2" fill="#ffd44d"/></g></svg>`;
    const slate = el('table', 'darts-slate'), names = [tr('Ty', 'You'), RIVALS[this.rival].name];
    const head = el('tr'), left = el('tr');
    names.forEach((n, i) => {
      head.append(el('th', g.turn === i && g.winner === null ? 'on' : '', n));
      left.append(el('td', '', String(g.left[i])));
    });
    slate.append(head, left);
    side.append(slate, el('p', 'darts-visit', [0, 1, 2].map((i) => g.darts[i]?.label ?? '·').join('   ')), el('p', 'table-said', this.said));
    if (g.winner !== null) {
      side.append(el('p', 'table-prize', g.winner === 0 ? `+ €${this.stake * 2}` : `− €${this.stake}`));
      side.append(button('btn-throw', 'mini-btn go', tr('Odveta', 'Rematch'), () => this.begin()), button('btn-lobby', 'mini-btn', tr('Iný súper', 'Another opponent'), () => {
        this.leg = null;
        this.window.draw();
      }));
    } else {
      side.append(button('btn-throw', 'mini-btn go', tr('Hodiť', 'Throw'), () => this.fling(), !this.mine));
      side.append(el('p', 'darts-help', touchOn() ? tr('Potiahni prstom po terči, pusti = hod. Chvíľu počkaj, ruka sa upokojí.', 'Drag a finger over the board, let go = throw. Wait a moment for the hand to steady.')
        : tr('Mier myšou alebo šípkami, klik alebo [Enter] = hod. Chvíľu počkaj, ruka sa upokojí.', 'Aim with the mouse or the arrows, click or Enter = throw. Wait a moment for the hand to steady.').replace(/[[\]]/g, '')));
    }
    row.append(field, side);
    body.append(row);
    this.listen(field);
  }

  private listen(field: HTMLElement): void {
    const svg = field.querySelector('svg')!, mark = svg.querySelector<SVGGElement>('.darts-mark')!;
    mark.style.display = this.mine ? '' : 'none';
    if (!this.mine) return;
    this.mark = mark;
    // A finger covers what it points at: the ring stays above it
    const point = (e: PointerEvent) => {
      const b = svg.getBoundingClientRect(), k = 456 / b.width;
      this.aim = { x: (e.clientX - b.left) * k - 228, y: 228 - (e.clientY - b.top) * k + (e.pointerType === 'touch' ? 70 : 0) };
    };
    svg.addEventListener('pointermove', point);
    svg.addEventListener('pointerdown', (e) => {
      point(e);
      if (e.pointerType === 'touch') svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointerup', () => this.fling());
    const show = () => {
      if (this.mark !== mark) return;
      const h = this.hand();
      mark.setAttribute('transform', `translate(${h.x.toFixed(1)} ${(-h.y).toFixed(1)})`);
      this.frame = requestAnimationFrame(show);
    };
    show();
  }

  /** Arrows move the hand, Enter throws. */
  public key(code: string): boolean {
    if (code === 'Enter' && document.activeElement?.tagName !== 'BUTTON' && this.mine) {
      this.fling();
      return true;
    }
    const by = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[code];
    if (!by || !this.mine) return false;
    this.aim = { x: this.aim.x + by[0], y: this.aim.y + by[1] };
    return true;
  }

  private lobby(body: HTMLElement): void {
    const list = el('div', 'darts-rivals');
    RIVALS.forEach((r, i) => {
      const b = button(`rival-${i}`, `darts-rival${i === this.rival ? ' on' : ''}`, '', () => {
        this.rival = i;
        this.window.draw();
      });
      b.append(el('b', '', r.name), el('span', '', tr(r.sk, r.en)));
      list.append(b);
    });
    const help = el('details', 'table-help'), rules = el('ul');
    help.append(el('summary', '', tr('Pravidlá', 'Rules')), rules);
    for (const t of [
      tr('Každý má 301 bodov a hádže tri šípky. Čo trafí, to sa odpočíta.', 'Everybody has 301 points and throws three darts. What is hit is taken off.'),
      tr('Úzky vonkajší kruh je dvojnásobok, úzky vnútorný trojnásobok. Stred je 50, zelený okolo neho 25.', 'The narrow outer ring counts double, the narrow inner one treble. The middle is 50, the green around it 25.'),
      tr('Na nulu sa ide presne a posledná šípka musí byť dvojnásobok alebo stred. Inak sa celé kolo neráta.', 'You must reach zero exactly, and the last dart must be a double or the middle. Otherwise the whole visit does not count.'),
      tr('Jedno pivo ruku upokojí. Viac pív už nie.', 'One beer steadies the hand. More beers do not.'),
    ]) rules.append(el('li', '', t));
    body.append(el('p', 'table-ask', tr('Proti komu?', 'Against whom?')), list,
      choice('darts-stake', tr('Vklad', 'Stake'), STAKES.map((v) => ({ value: v, text: `€${v}` })), this.stake, (v) => {
        this.stake = v;
        this.window.draw();
      }), button('btn-throw', 'mini-btn go', `${tr('Hrať', 'Play')} — €${this.stake}`, () => this.begin()), help);
  }
}
