import type { Pedestrian } from '../../entities/PlayerAndPeds';
import { gendered } from '../../entities/Characters';
import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { TableWindow } from '../../ui/TableWindow';
import { decree } from '../Calendar';
import { deed, rank } from '../Standing';
import { CAMPAIGN, count, counted, gain, mayorOn, running } from './ElectionRules';
import { ElectionTable } from './ElectionTable';

export interface ElectionHost {
  cash: number;
  readonly day: number;
  readonly hour: number;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'done' | 'lost' | 'chime' | 'bells' | 'clink'): void;
  speak(p: Pedestrian, text: string): void;
  track(event: string): void;
}

/** Door of the municipal office. */
const OFFICE = { x: 81, z: 117.6 };

export class Election {
  public readonly table: ElectionTable;
  private shakes = { day: -1, count: 0, hands: new WeakSet<Pedestrian>() };
  /** The support the rumours and deeds of the player have been counted into. */
  private respect = settings.respect;
  private mud = -1;
  /** Support as last seen, and seconds for which the polls stay on the screen. */
  private polls = { support: settings.support, left: 0 };

  constructor(tables: TableWindow, private readonly host: ElectionHost) {
    this.table = new ElectionTable(tables, host);
    decree(settings.decree);
  }

  private at(x: number, z: number): boolean {
    return Math.hypot(OFFICE.x - x, OFFICE.z - z) < 3.2;
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.at(x, z)) return null;
    return { use: 'vote', text: mayorOn(this.host.day) ? tr(gendered('Tvoja kancelária, pán starosta', 'Tvoja kancelária, pani starostka'), gendered('Your office, Mr Mayor', 'Your office, Madam Mayor')) : running() ? tr('Volebný štáb', 'Campaign office') : tr('Kandidovať za starostu', 'Run for mayor') };
  }

  public use(x: number, z: number): boolean {
    if (!this.at(x, z)) return false;
    this.table.open();
    return true;
  }

  /** A hand to shake: every voter once a day. */
  public canShake(p: Pedestrian): boolean {
    return running() && !(this.shakes.day === this.host.day && this.shakes.hands.has(p));
  }

  public shake(p: Pedestrian): void {
    const s = this.shakes.day === this.host.day ? this.shakes : (this.shakes = { day: this.host.day, count: 0, hands: new WeakSet() });
    s.hands.add(p);
    const r = rank(settings.respect);
    if ((r === 'terror' || r === 'lout') && Math.random() < 0.6) {
      this.host.sound('lost');
      return this.host.speak(p, tr('Tebe? Radšej volím kohúta.', 'You? I would rather vote for the rooster.'));
    }
    this.host.sound('clink');
    deed('shake');
    if (s.count++ < CAMPAIGN.shakes) gain(1);
    this.host.speak(p, s.count > CAMPAIGN.shakes ? tr('Už nám tu podal ruku celej ulici…', 'The whole street has had that hand by now…') : [
      tr('A oprav mi cestu pred domom!', 'And mend the road in front of my house!'), tr('Volím každého, kto dá guláš.', 'I vote for whoever gives me goulash.'), tr('Sľubuješ? Všetci sľubujú.', 'You promise? They all promise.'), tr('Tvoju mamu poznám, máš môj hlas.', 'I know your mum, you have my vote.'),
    ][Math.floor(Math.random() * 4)]);
  }

  /** Each frame. Votes at eight, the salary in the morning, and dirt in between. */
  public update(dt: number, free: boolean): void {
    const { day, hour } = this.host;
    // Half of what the village thinks of a deed shows in the polls
    if (settings.respect !== this.respect) {
      gain((settings.respect - this.respect) / 2);
      this.respect = settings.respect;
    }
    this.polls.left -= dt;
    if (settings.support !== this.polls.support) this.polls = { support: settings.support, left: 7 };
    if (!free) return;
    if (running() && day === settings.run + 1 && this.mud !== day && hour >= 8 && hour < CAMPAIGN.voteHour) {
      this.mud = day;
      gain(-CAMPAIGN.mud);
      this.host.sound('lost');
      this.host.banner(tr('ŠPINAVÁ KAMPAŇ!', 'A DIRTY CAMPAIGN!'), tr('Súper rozhlásil, že nevieš kosiť. Voľby sú dnes o 20:00!', 'Your rival tells everybody that you cannot mow. The vote is today at 20:00!'), 5000);
    }
    if (counted(day, hour)) this.result(day);
    if (mayorOn(day) && settings.paid < day) {
      const days = Math.min(3, day - settings.paid);
      setSettings({ paid: day });
      this.host.cash += CAMPAIGN.salary * days;
      this.host.sound('chime');
      this.host.banner(tr('PLAT STAROSTU 🏛️', 'THE MAYOR’S SALARY 🏛️'), `+ €${CAMPAIGN.salary * days} • ${tr(`úrad do konca: ${settings.mayor - day} dní`, `days left in office: ${settings.mayor - day}`)}`, 3000);
    }
  }

  private result(day: number): void {
    const { won, support, others } = count(day), pct = (n: number) => `${Math.round(n)} %`;
    this.host.sound('bells');
    this.host.sound(won ? 'done' : 'lost');
    this.host.track(won ? 'election_won' : 'election_lost');
    this.host.banner(won ? tr(gendered('NOVÝ STAROSTA! 🏛️', 'NOVÁ STAROSTKA! 🏛️'), 'THE NEW MAYOR! 🏛️') : tr('VOĽBY PREHRATÉ 🗳️', 'ELECTION LOST 🗳️'),
      `${tr('Hlási sa obecný rozhlas', 'This is the village loudspeaker')}: ${tr('ty', 'you')} ${pct(support)}, ${tr('súperi', 'rivals')} ${others.map(pct).join(' a ')} • ${won ? tr('na úrade vyber zajtrajší sviatok', 'choose tomorrow’s feast at the office') : tr('súper sľúbil viac', 'your rival promised more')}`, 7000);
  }

  public panel(): PanelState | null {
    if (!running() || this.polls.left <= 0) return null;
    const left = (settings.run + 1 - this.host.day) * 24 + CAMPAIGN.voteHour - this.host.hour;
    return { title: `🗳️ ${tr('Kampaň', 'Campaign')}`, line: `${Math.round(settings.support)} %`, note: tr(`Voľby o ${Math.ceil(left)} h — podávaj ruky, var guláš`, `Vote in ${Math.ceil(left)} h — shake hands, cook goulash`) };
  }
}
