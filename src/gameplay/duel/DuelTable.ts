import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import { button, choice, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { LADDER, type Champion } from './Fighters';

/** Whom one can challenge: each one opens once the one before has been beaten. */
export class DuelTable implements Table {
  constructor(private readonly window: TableWindow, private readonly fight: (c: Champion) => void) {}

  public get title(): string {
    return `${tr('Na férovku', 'One against one')}`;
  }

  public left(): void { /* Nothing goes on here */ }

  public draw(body: HTMLElement): void {
    body.append(el('p', 'table-rules', tr('Jeden na jedného, na dve víťazné kolá, bez zbraní a bez polície.', 'One against one, first to win two rounds, no weapons and no police.')));
    body.append(choice('duel-view', tr('Pohľad', 'View'), [{ value: 0, text: tr('Zboku', 'From the side') }, { value: 1, text: tr('Vlastnými očami', 'Through your own eyes') }], settings.duelEyes ? 1 : 0, (v) => {
      setSettings({ duelEyes: v === 1 });
      this.window.draw();
    }));
    LADDER.forEach((c, i) => {
      const beaten = i < settings.duel, open = i <= settings.duel, row = el('div', `duel-row${open ? '' : ' closed'}`), text = el('div');
      text.append(el('b', '', `${beaten ? '{trophy}' : open ? '{duel}' : '{lock}'} ${c.name}`), el('small', '', `${tr(c.sk, c.en)} · €${c.prize}`));
      row.append(text, button(`duel-${c.id}`, `mini-btn${open && !beaten ? ' go' : ''}`, beaten ? tr('Odveta', 'Rematch') : tr('Bojovať', 'Fight'), () => {
        this.window.close();
        this.fight(c);
      }, !open));
      body.append(row);
    });
    body.append(el('p', 'hint', tr('Na férovku môžeš vyzvať aj hocikoho dospelého na ulici: pristúp k nemu a stlač F.', 'You can also challenge any grown-up in the street: walk up to them and press F.')));
  }
}
