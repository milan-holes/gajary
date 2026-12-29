import { gendered } from '../../entities/Characters';
import { tr } from '../../i18n';
import { button, choice, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { cardName, cardPicture } from './Cards';
import type { PubHost } from './FaraonTable';
import { draw, fojer, newRound, nextBank, OKO, stand, total, wantsMore, type Round } from './OkoRules';

const STAKES = [5, 10, 20, 50];
/** Regulars, invented: what they put on a round and when they stop. */
const RIVALS = [{ name: 'Ferko', stake: 10, courage: 15 }, { name: 'Strýco Matúš', stake: 20, courage: 16 }];
/** Whoever holds the bank has to be able to pay two times oko. */
export const BANK = 2 * RIVALS.reduce((s, r) => s + r.stake, 0);

/** Oko for money: two regulars, the player, and a bank that goes to whoever gets 21. */
export class OkoTable implements Table {
  private round: Round | null = null;
  /** 0 is the player. */
  private bank = 2;
  private stake = STAKES[0];
  private timer = 0;
  /** Won and lost since one has sat down. */
  private sum = 0;
  private rounds = 0;

  constructor(private readonly window: TableWindow, private readonly host: PubHost, private readonly rnd: () => number = Math.random) {}

  public get title(): string {
    return tr('Oko U Čermáka', 'Oko at U Čermáka');
  }

  private name(i: number): string {
    return i ? RIVALS[i - 1].name : tr('Ty', 'You');
  }

  /** What leaves the player's pocket when the round begins: the stake, or what the bank may have to pay. */
  private get needs(): number {
    return this.bank === 0 ? BANK : this.stake;
  }

  public left(): void {
    clearTimeout(this.timer);
    const r = this.round;
    if (r && r.phase !== 'over') {
      const lost = this.bank === 0 ? r.stakes[1] + r.stakes[2] : this.stake;
      if (this.bank === 0) this.host.cash += BANK - lost;
      this.host.banner(tr('KARTY NA STÔL', 'CARDS ON THE TABLE'), `${tr('Kto vstane, prehral', 'Whoever gets up has lost')} • -€${lost}`, 2400);
    } else if (this.rounds) this.host.banner('OKO', `${this.sum >= 0 ? tr('Odchádzaš so ziskom', 'You leave with a gain of') : tr('Odchádzaš so stratou', 'You leave with a loss of')} €${Math.abs(this.sum)}`, 2200);
    this.round = null;
    this.bank = 2;
    this.sum = this.rounds = 0;
  }

  private deal(): void {
    if (this.host.cash < this.needs) return this.host.banner(tr(`TREBA €${this.needs}`, `YOU NEED €${this.needs}`), tr('Na dlh sa tu nehrá', 'Nobody plays on tick here'), 1800);
    this.host.cash -= this.needs;
    this.rounds++;
    this.round = newRound([this.stake, ...RIVALS.map((r) => r.stake)], this.bank, this.rnd);
    this.host.sound('shuffle');
    this.host.track('oko', { stake: this.stake, bank: this.bank });
    this.go();
  }

  /** Something has changed: show it, and let a regular think. */
  private go(): void {
    const r = this.round!;
    clearTimeout(this.timer);
    if (r.phase === 'over') this.settle(r);
    else if (r.turn) this.timer = window.setTimeout(() => {
      this.play(wantsMore(r.hands[r.turn], RIVALS[r.turn - 1].courage));
    }, 850);
    this.window.draw();
  }

  private play(more: boolean): void {
    if (!this.round || this.round.phase === 'over') return;
    if (more) draw(this.round);
    else stand(this.round);
    this.host.sound(more ? 'draw' : 'play');
    this.go();
  }

  private settle(r: Round): void {
    const net = r.net[0];
    this.host.cash += this.needs + net;
    this.sum += net;
    if (net) this.host.sound(net > 0 ? 'won' : 'lost');
  }

  private saying(r: Round): string {
    const n = total(r.hands[0]), bank = total(r.hands[r.bank]);
    if (r.phase === 'draw') return r.turn ? tr(`${this.name(r.turn)} rozmýšľa…`, `${this.name(r.turn)} is thinking…`) : n >= 15 ? tr('Ešte kartu? Odvážnemu šťastie praje, hlúpemu nie.', 'Another card? Fortune favours the brave, not the foolish.') : tr('Ešte kartu, alebo stačí?', 'Another card, or enough?');
    if (bank === OKO && r.bank) return tr(`${this.name(r.bank)}: „Oko bere!“ Bankár berie všetko.`, `${this.name(r.bank)}: “Oko takes it!” The bank takes everything.`);
    if (n === OKO) return fojer(r.hands[0]) ? tr('FOJER! Dve esá, to je oko.', 'FOJER! Two aces, that is oko.') : tr('OKO BERE! Dvadsaťjeden.', 'OKO TAKES IT! Twenty-one.');
    if (n > OKO) return tr(`${n}. ${gendered('Prebral', 'Prebrala')} si.`, `${n}. Too many.`);
    if (r.net[0] > 0) return r.bank ? tr('Máš viac ako bank. Vyhrávaš!', 'More than the bank. You win!') : tr('Bank zarobil.', 'The bank has made money.');
    if (r.net[0] === 0) return tr('Bank ostal na svojom.', 'The bank has broken even.');
    return r.bank ? n === bank ? tr('Rovnako, a to berie bank.', 'The same, and that goes to the bank.') : tr('Bank má viac.', 'The bank has more.') : tr('Bank platí. Tvrdý chlebík.', 'The bank pays. A hard way to earn a living.');
  }

  public draw(body: HTMLElement): void {
    const r = this.round;
    if (!r) return this.lobby(body);
    const over = r.phase === 'over', table = el('div', 'oko');
    for (const i of [1, 2]) table.append(this.seat(r, i, over));
    table.append(el('p', 'oko-said', this.saying(r)));
    table.append(this.seat(r, 0, true));
    const row = el('div', 'oko-row');
    if (over) {
      const next = nextBank(r);
      if (next !== r.bank) row.append(el('p', 'oko-bank', next ? tr(`Bank preberá ${this.name(next)}.`, `${this.name(next)} takes over the bank.`) : tr(`Mal${gendered('', 'a')} si oko: bank môže byť tvoj (treba €${BANK}).`, `You had oko: the bank can be yours (takes €${BANK}).`)));
      if (next === 0 && r.bank) row.append(button('oko-take', 'mini-btn go', tr('Beriem bank', 'I take the bank'), () => this.again(0), this.host.cash < BANK), button('btn-deal', 'mini-btn', tr('Radšej nie', 'Rather not'), () => this.again(r.bank)));
      else {
        row.append(button('btn-deal', 'mini-btn go', this.stakeText(next), () => this.again(next)));
        if (!next) row.append(button('oko-drop', 'mini-btn', tr('Pustiť bank', 'Give up the bank'), () => this.again(2)));
      }
      row.append(button('btn-lobby', 'mini-btn', tr('Zmeniť vklad', 'Change the stake'), () => {
        if (next) this.bank = next;
        this.round = null;
        this.window.draw();
      }));
    } else {
      const off = r.turn !== 0;
      row.append(button('oko-more', 'mini-btn go', tr('Ešte kartu', 'Another card'), () => this.play(true), off), button('oko-stop', 'mini-btn', tr('Stačí', 'Enough'), () => this.play(false), off));
    }
    table.append(row);
    body.append(table, rules());
  }

  private stakeText(bank: number): string {
    return bank ? `${tr('Ešte raz', 'Again')} — €${this.stake}` : tr('Rozdať ako bankár', 'Deal as the bank');
  }

  private again(bank: number): void {
    this.bank = bank;
    this.round = null;
    this.deal();
    if (!this.round) this.window.draw();
  }

  private seat(r: Round, i: number, open: boolean): HTMLElement {
    const p = el('div', `oko-seat${i ? '' : ' me'}${r.phase === 'draw' && r.turn === i ? ' on' : ''}`), head = el('div', 'oko-head'), n = total(r.hands[i]), cards = el('div', 'oko-cards');
    head.append(el('b', '', this.name(i)), el('small', '', i === r.bank ? tr('bank', 'bank') : `€${r.stakes[i]}`));
    // Whoever has too many puts the cards on the table at once
    const show = open || n > OKO;
    if (show) head.append(el('strong', n > OKO ? 'bust' : n === OKO ? 'oko21' : '', String(n)));
    if (r.phase === 'over' && r.net[i]) head.append(el('em', r.net[i] > 0 ? 'plus' : 'minus', `${r.net[i] > 0 ? '+' : '−'} €${Math.abs(r.net[i])}`));
    for (const c of r.hands[i]) {
      const card = el('div', show ? 'card' : 'card back');
      if (show) {
        card.innerHTML = cardPicture(c);
        card.setAttribute('role', 'img');
        card.setAttribute('aria-label', cardName(c));
      }
      cards.append(card);
    }
    p.append(head, cards);
    return p;
  }

  private lobby(body: HTMLElement): void {
    body.append(
      el('p', 'table-rules', tr('Kto je bližšie k 21, berie. Kto má viac, prebral. Presne 21 je oko a vracia trojnásobok vkladu.', 'Whoever is closer to 21 takes it. More than that is too many. Exactly 21 is oko and gives back three times the stake.')),
      choice('oko-stake', tr('Vklad', 'Stake'), STAKES.map((v) => ({ value: v, text: `€${v}` })), this.stake, (v) => {
        this.stake = v;
        this.window.draw();
      }),
      button('btn-deal', 'mini-btn wide go', this.bank ? `${tr('Rozdať', 'Deal')} — €${this.stake}` : this.stakeText(0), () => this.deal()), rules());
  }
}

function rules(): HTMLElement {
  const d = el('details', 'table-help'), ul = el('ul');
  d.append(el('summary', '', tr('Pravidlá', 'Rules')));
  for (const t of [
    tr('Sedma až desiatka platia toľko, koľko ukazujú. Dolník a horník 1, kráľ 2, eso 11.', 'Seven to ten count what they show. Dolník and horník 1, king 2, ace 11.'),
    tr('Dve esá hneď na začiatku sú fojer, teda oko.', 'Two aces right at the start are fojer, which is oko.'),
    tr('Červená sedma platí 7, 10 alebo 11, ako sa ti hodí.', 'The red seven counts 7, 10 or 11, whatever suits you.'),
    tr('Bankár ťahá posledný. Pri rovnakom počte berie bank a jeho oko porazí všetkých.', 'The bank draws last. A draw goes to the bank, and its oko beats everybody.'),
    tr('Kto mal oko, môže prevziať bank.', 'Whoever has had oko may take over the bank.'),
    tr('V každej krčme sa hrá trochu inak; toto sú pravidlá tohto stola.', 'Every pub plays it a little differently; these are the rules of this table.'),
  ]) ul.append(el('li', '', t));
  d.append(ul);
  return d;
}
