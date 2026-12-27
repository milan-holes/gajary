import { gendered } from '../../entities/Characters';
import { tr } from '../../i18n';
import { button, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { QUESTIONS, sweetheart } from './Sweethearts';

/** Sunday lunch with the parents: five questions, three answers each. Getting up from the table counts as an answer too. */
export class ParentsTable implements Table {
  private at = 0;
  private points = 0;
  private reply = '';
  private over = true;

  constructor(private readonly window: TableWindow, private readonly done: (points: number) => void, private readonly drink: () => void) {}

  public get title(): string {
    return `🍲 ${tr(`Obed u rodičov — ${sweetheart()?.name ?? ''}`, `Lunch with the parents — ${sweetheart()?.name ?? ''}`)}`;
  }

  public open(): void {
    Object.assign(this, { at: 0, points: 0, reply: '', over: false });
    this.window.open(this);
  }

  public left(): void {
    this.finish(this.at >= QUESTIONS.length ? this.points : 0);
  }

  private finish(points: number): void {
    if (this.over) return;
    this.over = true;
    this.done(points);
  }

  public draw(body: HTMLElement): void {
    if (!this.at) body.append(el('p', 'table-rules', tr(`Stôl prikrytý, polievka sa parí a štyri páry očí. ${gendered('Dopadni dobre, chlapče.', 'Dopadni dobre, dievča.')}`, 'The table is laid, the soup is steaming, and four pairs of eyes are on you. Good luck.')));
    if (this.reply) body.append(el('p', 'table-said', this.reply));
    const q = QUESTIONS[this.at];
    if (!q) {
      body.append(button('btn-parents-end', 'mini-btn go wide', tr('Poďakovať a vstať', 'Say thank you and get up'), () => this.window.close()));
      return;
    }
    body.append(el('h3', 'table-ask', `${this.at + 1}/${QUESTIONS.length} · ${tr(q.sk, q.en)}`));
    q.answers.forEach((a, i) => body.append(button(`parents-${i}`, 'mini-btn wide', tr(a.sk, a.en), () => {
      this.points += a.points;
      this.reply = tr(...a.reply);
      if (this.at === 2 && i === 0) this.drink();
      this.at++;
      this.window.draw();
    })));
  }
}
