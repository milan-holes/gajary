import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import { button, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import { decree, FEASTS, feastOn } from '../Calendar';
import { CAMPAIGN, gain, mayorOn, PLEDGES, pledge, promised, register, RIVALS, rivals, running, startSupport } from './ElectionRules';

interface Office { cash: number; readonly day: number; readonly hour: number; sound(what: 'done' | 'chime' | 'lost'): void; track(event: string): void }

/** The office: signing up, promises and goulash; for the mayor, the feast of the next day. */
export class ElectionTable implements Table {
  /** Day of the last goulash. */
  private stewed = -1;

  constructor(private readonly window: TableWindow, private readonly office: Office) {}

  public get title(): string {
    return `🏛️ ${mayorOn(this.office.day) ? tr('Kancelária starostu', 'The mayor’s office') : tr('Voľby starostu', 'Election of the mayor')}`;
  }

  public open(): void {
    this.window.open(this);
  }

  public left(): void { /* Nothing goes on here */ }

  private act(what: () => void, sound: 'done' | 'chime' = 'chime'): () => void {
    return () => {
      what();
      this.office.sound(sound);
      this.window.draw();
    };
  }

  public draw(body: HTMLElement): void {
    if (mayorOn(this.office.day)) this.rule(body);
    else if (running()) this.campaign(body);
    else {
      body.append(el('p', 'table-rules', tr(`Voľby sú zajtra o ${CAMPAIGN.voteHour}:00. Dovtedy sľubuj, var guláš a podávaj ruky. Vymyslené je tu všetko — súperi, sľuby aj percentá.`, `The vote is tomorrow at ${CAMPAIGN.voteHour}:00. Until then promise, cook goulash and shake hands. Everything here is invented — rivals, promises and percentages.`)),
        el('p', '', `${tr('Tvoja povesť ti dáva na začiatok', 'Your reputation gives you to begin with')} ${Math.round(startSupport(settings.respect))} %.`),
        button('btn-run', 'mini-btn go wide', `🗳️ ${tr('Kandidovať', 'Run for mayor')}`, this.act(() => {
          register(this.office.day, settings.respect);
          this.office.track('election_start');
        }, 'done')));
    }
  }

  private campaign(body: HTMLElement): void {
    const mine = settings.support, bars = el('div', 'poll'), had = promised();
    for (const [name, share, me] of [[tr('Ty', 'You'), mine, true], ...rivals(mine).map((s, i) => [tr(RIVALS[i].sk, RIVALS[i].en), s, false])] as [string, number, boolean][]) {
      const row = el('div', me ? 'me' : ''), bar = el('i');
      bar.style.width = `${share}%`;
      row.append(el('span', '', name), bar, el('b', '', `${Math.round(share)} %`));
      bars.append(row);
    }
    body.append(bars, el('p', 'table-rules', tr(`Sľuby: ${had.length} z ${CAMPAIGN.pledges}. Čo ľudia chcú počuť, to sa ukáže až v percentách.`, `Promises: ${had.length} of ${CAMPAIGN.pledges}. What people want to hear only shows in the polls.`)));
    for (const p of PLEDGES) body.append(button(`pledge-${p.id}`, `mini-btn wide${had.includes(p.id) ? ' on' : ''}`, `${p.icon} ${tr(p.sk, p.en)}`, this.act(() => pledge(p.id)), had.length >= CAMPAIGN.pledges || had.includes(p.id)));
    const again = this.stewed === this.office.day, poor = this.office.cash < CAMPAIGN.stew;
    body.append(button('btn-stew', 'mini-btn go wide', `🍲 ${again ? tr('Guláš na dnes je zjedený', 'Today’s goulash has been eaten') : tr(`Guláš pre celú dedinu (€${CAMPAIGN.stew})`, `Goulash for the whole village (€${CAMPAIGN.stew})`)}`, this.act(() => {
      this.office.cash -= CAMPAIGN.stew;
      this.stewed = this.office.day;
      gain(CAMPAIGN.stewVotes);
    }), again || poor), el('p', 'hint', tr(`Na ulici: pristúp k ľuďom a podaj im ruku (najviac ${CAMPAIGN.shakes} hlasov denne). Dobré skutky pomáhajú, zlé škodia.`, `In the street: walk up to people and shake hands (at most ${CAMPAIGN.shakes} votes a day). Good deeds help, bad ones hurt.`)));
  }

  private rule(body: HTMLElement): void {
    const { day } = this.office, next = feastOn(day + 1), set = settings.decree.startsWith(`${day + 1}:`);
    body.append(el('p', 'table-rules', tr(`V úrade ešte ${settings.mayor - day} dní. Plat €${CAMPAIGN.salary} denne. Tvoje slovo platí v jednom: čo sa bude zajtra sláviť.`, `${settings.mayor - day} more days in office. Salary €${CAMPAIGN.salary} a day. Your word counts in one thing: what is celebrated tomorrow.`)),
      el('p', '', `${tr('Zajtra', 'Tomorrow')}: ${next.icon} ${tr(next.sk, next.en)}${set ? ` — ${tr('tak si nariadil úrad', 'by order of the office')}` : ''}`));
    for (const f of FEASTS) body.append(button(`decree-${f.id}`, `mini-btn wide${f === next ? ' on' : ''}`, `${f.icon} ${tr(f.sk, f.en)}`, this.act(() => {
      setSettings({ decree: `${day + 1}:${f.id}` });
      decree(settings.decree);
    })));
  }
}
