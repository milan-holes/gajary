import { inviteBox, type Friends } from '../../friends/Friends';
import { tr } from '../../i18n';
import { button, choice, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { cardName, cardPicture, suitName, suitSign } from './Cards';
import { act, alive, deal, HORNIK, leave, mayLay, mayPlay, newGame, rankOf, think, viewOf, type Card, type Event, type Faraon, type Turn, type View } from './FaraonRules';

export interface PubHost {
  cash: number;
  /** 0 sober, about 0.4 for every beer (`Drinking.level`). */
  readonly drunk: number;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'draw' | 'play' | 'shuffle' | 'won' | 'lost' | 'piece' | 'taken' | 'clink' | 'dart'): void;
  track(event: string, data?: Record<string, string | number>): void;
}

/** Everybody puts in this much; the last one takes it all. Friends play for the honour. */
export const STAKE = 5;
/** Regulars of the pub. Invented. */
export const REGULARS = ['Jožo', 'Laco', 'Vinco'];
/** Seconds a friend may think before their turn is taken for them, and between two rounds. */
const THINK = 60, PAUSE = 4;

/** What a guest's browser is told. */
interface Said { view: View; names: string[] }

const isTurn = (d: unknown): d is Turn => {
  if (typeof d !== 'object' || d === null) return false;
  const t = d as Record<string, unknown>;
  return t.do === 'draw' || (t.do === 'play' && Array.isArray(t.cards) && t.cards.length > 0 && t.cards.length < 5 && t.cards.every((c) => Number.isInteger(c)) && (t.suit === undefined || Number.isInteger(t.suit)));
};

/** Faraón at the table in the corner, against regulars or with friends. */
export class FaraonTable implements Table {
  private bots = 2;
  private game: Faraon | null = null;
  /** Who sits where; `bot` is played by this browser. */
  private seats: { name: string; bot: boolean }[] = [];
  private view: View | null = null;
  private names: string[] = [];
  private money = false;
  /** Cards of one rank taken out of the hand, in the order they will go down; and whether a suit is being picked for them. */
  private picked: Card[] = [];
  private naming = false;
  private timer = 0;
  private heard = 0;

  constructor(private readonly window: TableWindow, private readonly friends: Friends, private readonly host: PubHost) {}

  public get title(): string {
    return `${tr('Faraón U Čermáka', 'Faraón at U Čermáka')}`;
  }

  /** As the guest of a friend: everything comes from there. */
  public visit(): void {
    this.reset();
    const room = this.friends.joining!;
    room.onGame = (_, d) => {
      const s = d as Said;
      if (!s?.view || !Array.isArray(s.view.hand) || !Array.isArray(s.names)) return;
      this.names = s.names.map((n) => String(n).slice(0, 24));
      this.show(s.view);
    };
    this.window.open(this);
  }

  public left(): void {
    clearTimeout(this.timer);
    if (this.game && this.game.phase !== 'over' && this.money) this.host.banner(tr('KARTY NA STÔL', 'CARDS ON THE TABLE'), `${tr('Vklad ostal na stole', 'Your stake stays on the table')} • -€${STAKE}`, 2400);
    this.friends.leave();
    this.reset();
  }

  private reset(): void {
    clearTimeout(this.timer);
    this.game = this.view = null;
    this.unpick();
    this.heard = 0;
  }

  private begin(): void {
    const room = this.friends.hosting, me = tr('Ty', 'You');
    this.money = !room;
    if (this.money) {
      if (this.host.cash < STAKE) return this.host.banner(tr('VKLAD €5', 'THE STAKE IS €5'), tr('Bez peňazí si neprisadneš', 'No money, no seat'), 1800);
      this.host.cash -= STAKE;
    }
    this.seats = room ? room.people.map((p) => ({ name: p.name, bot: false })) : [{ name: me, bot: false }];
    for (let i = 0; i < this.bots && this.seats.length < 4; i++) this.seats.push({ name: REGULARS[i], bot: true });
    if (this.seats.length < 2) this.seats.push({ name: REGULARS[0], bot: true });
    if (room) {
      room.locked = true;
      room.onLeave = (seat) => this.gone(seat);
      room.onGame = (from, d) => isTurn(d) && this.play(from, d);
    }
    this.heard = 0;
    this.game = newGame(this.seats.length, Math.random);
    this.host.sound('shuffle');
    this.host.track('faraon', { players: this.seats.length, friends: (room?.people.length ?? 1) - 1 });
    this.spread();
  }

  /** A friend has gone home. */
  private gone(seat: number): void {
    if (!this.game || this.game.phase === 'over') return;
    leave(this.game, seat);
    this.spread();
  }

  private play(who: number, turn: Turn): void {
    if (this.game && act(this.game, who, turn, Math.random)) this.spread();
  }

  /** Something has happened: tell everybody, and see who is next. Only the host's browser gets here. */
  private spread(): void {
    const g = this.game!, room = this.friends.hosting;
    clearTimeout(this.timer);
    this.names = this.seats.map((s) => s.name);
    if (room) this.seats.forEach((s, i) => i && !s.bot && room.send(i, { view: viewOf(g, i), names: this.names } satisfies Said));
    this.show(viewOf(g, 0));
    if (g.phase === 'over') return this.settle();
    if (g.phase === 'dealt') {
      this.timer = window.setTimeout(() => {
        deal(g, g.turn, Math.random);
        this.host.sound('shuffle');
        this.spread();
      }, PAUSE * 1000);
      return;
    }
    const s = this.seats[g.turn], who = g.turn;
    // With only regulars left nobody wants to watch them for long
    const out = !g.seats.some((q, i) => q.hand.length && !this.seats[i].bot);
    if (s.bot) this.timer = window.setTimeout(() => this.play(who, think(viewOf(g, who), Math.random)), out ? 350 : 900 + Math.random() * 700);
    else if (room) this.timer = window.setTimeout(() => this.play(who, think(viewOf(g, who), Math.random)), THINK * 1000);
  }

  private settle(): void {
    const won = alive(this.game!)[0] === 0, pot = STAKE * this.seats.length;
    if (this.money && won) this.host.cash += pot;
        this.host.track('faraon_end', { won: won ? 1 : 0 });
  }

  private show(view: View): void {
    // Another game has begun
    if (view.count < this.heard) this.heard = 0;
    const news = view.events.slice(-Math.min(view.events.length, view.count - this.heard));
    this.heard = view.count;
    for (const e of news) {
      if (e.what === 'play') this.host.sound('play');
      else if (e.what === 'draw') this.host.sound('draw');
      else if (e.what === 'won') this.host.sound(e.who === view.me ? 'won' : 'lost');
    }
    this.view = view;
    this.unpick();
    if (this.window.shows(this)) this.window.draw();
  }

  private unpick(): void {
    this.picked = [];
    this.naming = false;
  }

  /** A card is touched: alone it goes down at once, with others of its rank in the hand one may add those first. */
  private touch(c: Card, v: View): void {
    this.naming = false;
    const same = v.hand.filter((o) => rankOf(o) === rankOf(c));
    if (this.picked.includes(c)) this.picked = this.picked.filter((o) => o !== c);
    else if (this.picked.length && rankOf(this.picked[0]) === rankOf(c)) this.picked = [...this.picked, c];
    else this.picked = [c];
    // Without the one that fits the others cannot stay either
    if (this.picked.length && !mayLay(v, this.picked)) this.picked = [];
    if (same.length === 1) this.lay();
    else this.window.draw();
  }

  private lay(): void {
    if (!this.picked.length) return this.window.draw();
    if (rankOf(this.picked[0]) !== HORNIK || this.picked.length === 4) return this.mine({ do: 'play', cards: this.picked });
    this.naming = true;
    this.window.draw();
  }

  private mine(turn: Turn): void {
    this.unpick();
    if (this.friends.joining) this.friends.joining.send(turn);
    else this.play(0, turn);
  }

  public draw(body: HTMLElement): void {
    if (this.view) return this.drawGame(body, this.view);
    if (this.friends.joining) {
      body.append(el('p', 'table-wait', `${tr('Sedíš pri stole. Čaká sa, kým kamarát rozdá…', 'You are at the table. Waiting for your friend to deal…')}`), el('p', 'hint', this.friends.joining.people.map((p) => p.name).join(' · ')));
      return;
    }
    const room = this.friends.hosting, friends = (room?.people.length ?? 1) - 1, most = 3 - friends;
    if (friends) this.bots = Math.min(this.bots, most);
    const least = friends ? 0 : 1;
    this.bots = Math.max(this.bots, least);
    body.append(
      el('p', 'table-rules', tr('Začínaš s 5 kartami. Prilož rovnakú farbu alebo hodnotu, inak ťaháš. Viac kariet rovnakej hodnoty môžeš vyložiť naraz. Kto ostane posledný s kartami, dostane v ďalšom kole o jednu menej. Bez kariet si von.', 'You start with 5 cards. Match the suit or the rank, or draw. Several cards of one rank may go down together. Whoever is last to hold cards gets one card fewer in the next round. With none left you are out.')),
      rules(),
      choice('faraon-bots', tr('Štamgasti', 'Regulars'), Array.from({ length: most - least + 1 }, (_, i) => ({ value: i + least, text: String(i + least) })), this.bots, (n) => { this.bots = n; this.window.draw(); }),
      button('btn-deal', 'mini-btn wide go', friends ? `${tr('Rozdať', 'Deal')}` : `${tr('Rozdať', 'Deal')} (${tr('vklad', 'stake')} €${STAKE})`, () => this.begin(), room !== null && !friends && !this.bots),
      inviteBox(this.friends, 'faraon'),
    );
  }

  private who(i: number): string {
    return i === this.view!.me ? tr('Ty', 'You') : this.names[i] ?? '?';
  }

  private tell(e: Event): string {
    const me = e.who === this.view!.me, n = this.who(e.who);
    switch (e.what) {
      case 'burn': return me ? tr('Spálená! Ideš ešte raz, s čímkoľvek', 'Four of a kind! Go again, with anything') : tr(`Spálená! ${n} ide ešte raz`, `Four of a kind! ${n} goes again`);
      case 'back': return me ? tr(`Červená sedma ťa vracia do hry. Ťaháš ${e.n}`, `The red seven brings you back. You draw ${e.n}`) : tr(`Červená sedma: ${n} sa vracia a ťahá ${e.n}`, `The red seven: ${n} is back and draws ${e.n}`);
      case 'play': return `${n}: ${e.cards.map(cardName).join(' + ')}${e.suit === undefined ? '' : ` → ${suitName(e.suit)}`}`;
      case 'draw': return `${n}: ${tr(`ťahá ${e.n}`, `draws ${e.n}`)}`;
      case 'wait': return me ? tr('Stojíš jedno kolo', 'You wait one turn') : tr(`${n} stojí`, `${n} waits`);
      case 'safe': return me ? tr('Si bez kariet, toto kolo máš za sebou!', 'No cards left, you are through this round!') : tr(`${n} je bez kariet`, `${n} has no cards left`);
      case 'lost': return e.limit
        ? me ? tr(`Prehrávaš kolo. Odteraz dostávaš kariet: ${e.limit}`, `You lose the round. From now on you get ${e.limit}`) : tr(`${n} prehráva kolo. Odteraz dostáva kariet: ${e.limit}`, `${n} loses the round and gets ${e.limit} from now on`)
        : me ? tr('Si von z hry', 'You are out') : tr(`${n} je von z hry`, `${n} is out`);
      case 'won': return me ? tr('VYHRÁVAŠ!', 'YOU WIN!') : tr(`Vyhráva ${n}`, `${n} wins`);
    }
  }

  private drawGame(body: HTMLElement, v: View): void {
    const turn = v.phase === 'play' && v.turn === v.me, table = el('div', 'faraon');
    const others = el('div', 'faraon-others');
    for (let k = 1; k < v.counts.length; k++) {
      const i = (v.me + k) % v.counts.length, p = el('div', `faraon-seat${v.phase === 'play' && v.turn === i ? ' on' : ''}${v.limits[i] ? '' : ' out'}`);
      p.append(el('b', '', this.who(i)));
      const backs = el('span', 'backs');
      for (let c = 0; c < Math.min(v.counts[i], 9); c++) backs.append(el('i'));
      p.append(backs, el('small', '', v.limits[i] ? `${v.counts[i]} · ${tr('rozdáva sa', 'dealt')} ${v.limits[i]}` : tr('von z hry', 'out')));
      others.append(p);
    }
    const middle = el('div', 'faraon-middle'), pile = el('div', 'card');
    pile.innerHTML = cardPicture(v.top);
    pile.setAttribute('role', 'img');
    pile.setAttribute('aria-label', cardName(v.top));
    const what = v.wait ? tr('Stojíš', 'Wait') : v.draw ? `${tr('Ťahaj', 'Draw')} ${v.draw}` : tr('Ťahaj', 'Draw');
    const deck = button('faraon-deck', 'card back', '', () => this.mine({ do: 'draw' }), !turn);
    deck.append(el('span', '', turn ? what : String(v.deck)));
    deck.setAttribute('aria-label', what);
    const suit = el('div', 'faraon-suit');
    suit.innerHTML = v.suit === null ? '?' : suitSign(v.suit);
    suit.append(el('small', '', v.suit === null ? tr('čokoľvek', 'anything') : suitName(v.suit)));
    middle.append(deck, pile, suit);
    const log = el('div', 'faraon-log');
    log.setAttribute('aria-live', 'polite');
    for (const e of v.events.slice(-3)) log.append(el('div', '', this.tell(e)));
    const hand = el('div', 'faraon-hand'), { picked } = this;
    const can = (c: Card) => turn && (mayPlay(v, c) || (picked.length > 0 && rankOf(picked[0]) === rankOf(c)));
    for (const c of v.hand) {
      const b = button(`card-${c}`, `card${turn && !can(c) ? ' dim' : ''}${picked.includes(c) ? ' up' : ''}`, '', () => this.touch(c, v), !can(c));
      b.setAttribute('aria-pressed', String(picked.includes(c)));
      b.innerHTML = cardPicture(c);
      b.setAttribute('aria-label', cardName(c));
      hand.append(b);
    }
    table.append(others, middle, log);
    if (picked.length && !this.naming) {
      const lay = el('div', 'faraon-pick');
      lay.append(el('span', '', tr('Pridaj rovnaké, posledná bude navrchu', 'Add the same ones, the last goes on top')),
        button('btn-lay', 'mini-btn go', picked.length === 4 ? tr('Spáliť 4', 'Burn all 4') : `${tr('Vyložiť', 'Lay')} ${picked.length}`, () => this.lay()));
      table.append(lay);
    }
    if (this.naming) {
      const pick = el('div', 'faraon-pick');
      pick.append(el('span', '', tr('Akú farbu chceš?', 'Which suit do you want?')));
      for (let s = 0; s < 4; s++) {
        const b = button(`suit-${s}`, 'mini-btn', '', () => this.mine({ do: 'play', cards: this.picked, suit: s }));
        b.innerHTML = suitSign(s);
        b.append(suitName(s));
        pick.append(b);
      }
      table.append(pick);
    }
    const state = v.phase === 'over' ? this.tell(v.events[v.events.length - 1])
      : v.phase === 'dealt' ? tr('O chvíľu sa rozdáva znova…', 'Dealing again in a moment…')
        : !v.limits[v.me] ? tr('Si von, ostatní dohrávajú', 'You are out, the others play on')
          : turn && v.counts.every((n, i) => i === v.me || !n) ? tr('Posledná šanca: červenou sedmou vrátiš súpera do hry', 'Last chance: the red seven brings your opponent back')
          : turn ? (v.wait ? tr('Eso! Prihoď eso, alebo stojíš', 'An ace! Add an ace, or wait') : v.draw ? tr(`Sedma! Prihoď sedmu alebo zeleného dolníka, inak ťaháš ${v.draw}`, `A seven! Add a seven or the green dolník, or draw ${v.draw}`) : tr('Si na rade', 'Your turn'))
            : v.hand.length ? tr(`Na rade: ${this.who(v.turn)}`, `${this.who(v.turn)} to play`) : tr('Toto kolo máš za sebou', 'You are through this round');
    table.append(el('p', `faraon-state${turn ? ' on' : ''}`, state), hand);
    if (v.phase === 'over') {
      if (this.friends.joining) table.append(el('p', 'hint', tr('Ďalšiu hru rozdá kamarát', 'Your friend deals the next game')));
      else {
        if (this.money && v.limits[v.me]) table.append(el('p', 'table-prize', `+ €${STAKE * v.counts.length}`));
        table.append(button('btn-again', 'mini-btn wide go', tr('Ešte jednu hru', 'Another game'), () => { this.reset(); this.friends.hosting?.unlock(); this.window.draw(); }));
      }
    }
    body.append(table, rules());
  }
}

function rules(): HTMLElement {
  const d = el('details', 'table-help'), ul = el('ul');
  d.append(el('summary', '', tr('Pravidlá', 'Rules')));
  for (const [sk, en] of [
    ['Karty rovnakej hodnoty môžeš vyložiť naraz, aj keď majú rôzne farby. Prvá musí sedieť, posledná ostane navrchu.', 'Cards of the same rank may go down together, whatever their suits. The first has to fit, the last ends on top.'],
    ['Štyri rovnaké naraz sú spálená: ideš ešte raz a môžeš dať čokoľvek.', 'Four of a kind at once are burnt: you go again, with anything.'],
    ['Sedma: ďalší ťahá 3 karty, dve sedmy naraz 6. Kto má sedmu, prihodí ju a ťahá sa o 3 viac.', 'Seven: the next one draws 3, two sevens at once 6. Whoever has a seven adds it and it is 3 more.'],
    ['Červená sedma vráti do hry toho, kto práve pred tebou dohral: ťahá namiesto ďalšieho.', 'The red seven brings back whoever has just finished before you: they draw instead of the next one.'],
    ['Eso: ďalší stojí, alebo prihodí eso.', 'Ace: the next one waits, or adds an ace.'],
    ['Horník ide na všetko a určíš ním farbu. Sedmu ani eso však nezastaví.', 'The horník goes on anything and you name a suit. It does not stop a seven or an ace.'],
    ['Zelený dolník ide na všetko a ruší sedmy. Naň ide čokoľvek.', 'The green dolník goes on anything and cancels sevens. Anything goes on it.'],
    ['V každej krčme sa hrá trochu inak; toto sú pravidlá tohto stola.', 'Every pub plays it a little differently; these are the rules of this table.'],
  ]) ul.append(el('li', '', tr(sk, en)));
  d.append(ul);
  return d;
}
