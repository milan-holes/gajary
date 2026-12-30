import { sweetheart } from '../gameplay/dating/Sweethearts';
import { priced, rank, rankName, startAgain } from '../gameplay/Standing';
import { tr } from '../i18n';
import { settings } from '../settings';
import { button, el } from './Dom';
import type { Table, TableWindow } from './TableWindow';

/** "You and the village": what is kept between two visits, and the way back to the first morning. */
export class LifeTable implements Table {
  private sure = false;

  constructor(private readonly window: TableWindow, private readonly now: () => { day: number; crowns: number; all: number; mayor: boolean; busy: boolean; club: string }, private readonly restart: () => void, private readonly league: () => void) {}

  public get title(): string {
    return `${tr('Ty a dedina', 'You and the village')}`;
  }

  public open(): void {
    this.sure = false;
    this.window.open(this);
  }

  public left(): void { /* Nothing goes on here */ }

  public draw(body: HTMLElement): void {
    const { day, crowns, all, mayor, busy, club } = this.now(), r = rankName(rank(settings.respect)), who = sweetheart(), bar = el('div', 'respect-bar'), mark = el('i');
    mark.style.left = `${50 + settings.respect / 2}%`;
    bar.append(mark);
    const off = priced(100) - 100, list = el('ul', 'life-list');
    for (const [icon, text] of [
      ['{house}', `€${settings.cash}${settings.house ? ` · ${tr('vlastný dom', 'a house of your own')}` : ''}${settings.flat ? ` · ${tr('vlastný byt', 'a flat of your own')}` : ''}`],
      ['{beer}', off ? `${tr('Ceny v krčme, obchode a na trhu', 'Prices in the pub, the shop and the market')}: ${off > 0 ? '+' : ''}${off} %` : tr('Platíš ako každý iný', 'You pay what everybody pays')],
      ['{heart}', who ? `${who.name} — ${settings.pair ? tr('chodíte spolu', 'you are together') : `${Math.round(settings.love)} / 100`}` : tr('Srdce voľné — v sále je večer zábava', 'Free heart — there is a dance in the hall tonight')],
      ['{vote}', mayor ? tr(`V úrade ešte ${settings.mayor - day} dní`, `${settings.mayor - day} more days in office`) : settings.run >= 0 ? `${tr('Kampaň', 'Campaign')}: ${Math.round(settings.support)} %` : tr('Kandidovať sa dá na obecnom úrade', 'You can run for mayor at the municipal office')],
      ['{ball}', club],
      ['{trophy}', `${tr('Koruny', 'Crowns')}: ${crowns} / ${all}`], ['{hose}', settings.bestFire ? `${tr('Požiarny útok', 'Fire attack')}: ${settings.bestFire.toFixed(1)} s` : tr('Požiarny útok ešte nemáš', 'No fire attack yet')],
    ]) list.append(el('li', '', `${icon} ${text}`));
    body.append(el('h3', 'life-rank', r), bar, el('p', 'table-rules', tr('Pomoc, zvyky a pes na pohladenie dvíhajú povesť. Krádeže, bitky a obtrhané záhrady ju kazia. Na zlé sa pomaly zabúda.', 'Helping, keeping the customs and petting a dog raise your reputation. Thefts, blows and plundered gardens spoil it. Bad things are slowly forgotten.')), list,
      el('p', 'hint', tr('Všetko sa ukladá samo v tomto prehliadači.', 'Everything is saved by itself in this browser.')));
    body.append(button('btn-league', 'mini-btn wide', `${tr('Futbalová liga', 'Football league')}`, () => this.league()));
    body.append(button('btn-start-again', `mini-btn wide${this.sure ? ' danger' : ''}`, this.sure ? tr('Naozaj? Peniaze, dom aj láska budú preč', 'Really? Money, house and love will be gone') : tr('Začať odznova', 'Start again from the beginning'), () => {
      if (!this.sure) {
        this.sure = true;
        return this.window.draw();
      }
      startAgain();
      this.window.close();
      this.restart();
    }, busy));
  }
}
