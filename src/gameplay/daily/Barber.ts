import { hero, photograph } from '../../entities/Characters';
import { COLOURS, STYLES, priceOf, readCuts, withHair, writeCuts, type Hair } from '../../entities/Haircuts';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import { button, el } from '../../ui/Dom';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { Table, TableWindow } from '../../ui/TableWindow';
import type { BarberPlan } from '../../world/Venues';
import type { Actor } from '../feasts/Scene';
import { isSunday } from '../league/LeagueRules';
import { DailyScene, type DailyHost } from './DailyScene';

/** Opening hours, invented, and seconds under the scissors. */
export const BARBER = { from: 9, to: 18, work: 5 } as const;

/** What one asks for, with a picture of how it will look. */
class HairTable implements Table {
  private want: Hair = { style: 'crop', hair: 0, beard: false };
  private readonly had = () => readCuts(settings.cuts)[hero().id] ?? null;

  constructor(private readonly window: TableWindow, private readonly pay: (euros: number, hair: Hair) => boolean, private readonly closed: () => void) {}

  public get title(): string {
    return 'FUČO Barber Studio';
  }

  public open(): void {
    const { look } = hero();
    this.want = this.had() ?? { style: STYLES.find((s) => s.look.hairStyle === look.hairStyle && (look.cut ? s.look.cut === look.cut : true))?.id ?? 'crop', hair: look.hair, beard: Boolean(look.beard) };
    this.window.open(this);
  }

  public left(): void {
    this.closed();
  }

  private pick(what: Partial<Hair>): void {
    Object.assign(this.want, what);
    this.window.draw();
  }

  public draw(body: HTMLElement): void {
    const { want } = this, { look } = hero(), price = priceOf(this.had(), want, look), box = el('div', 'barber'), side = el('div', 'barber-side'), picks = el('div', 'barber-picks');
    for (const turn of [0.35, Math.PI - 0.5]) {
      const img = el('img', 'barber-face');
      img.src = photograph(withHair(look, { ...want }), turn);
      img.alt = tr('Ako to bude vyzerať', 'How it will look');
      side.append(img);
    }
    picks.append(el('h3', 'table-ask', tr('Tak ako to bude?', 'So what will it be?')));
    const row = el('div', 'barber-row');
    for (const s of STYLES) {
      const b = button(`cut-${s.id}`, `mini-btn${want.style === s.id ? ' go' : ''}`, `${tr(s.sk, s.en)} €${s.price}`, () => this.pick({ style: s.id }));
      b.setAttribute('aria-pressed', String(want.style === s.id));
      row.append(b);
    }
    const dyes = el('div', 'barber-row');
    for (const c of [...(COLOURS.some((q) => q.hex === look.hair) ? [] : [{ hex: hero().look.hair, sk: 'Vlastná', en: 'Your own' }]), ...COLOURS]) {
      const b = button(`dye-${c.hex.toString(16)}`, `barber-dye${want.hair === c.hex ? ' on' : ''}`, '', () => this.pick({ hair: c.hex }));
      b.style.background = `#${c.hex.toString(16).padStart(6, '0')}`;
      b.setAttribute('aria-pressed', String(want.hair === c.hex));
      b.setAttribute('aria-label', tr(c.sk, c.en));
      b.title = tr(c.sk, c.en);
      dyes.append(b);
    }
    picks.append(row, el('p', 'table-rules', tr('Farba (€15)', 'Colour (€15)')), dyes);
    if (look.build === 'm') picks.append(button('barber-beard', `mini-btn${want.beard ? ' go' : ''}`, want.beard ? tr('S bradou (€6)', 'With a beard (€6)') : tr('Bez brady (€6)', 'Without a beard (€6)'), () => this.pick({ beard: !want.beard })));
    const go = button('barber-go', 'mini-btn go wide', price ? tr(`Strihaj! (€${price})`, `Cut away! (€${price})`) : tr('Zatiaľ nič nové', 'Nothing new yet'), () => { if (this.pay(price, { ...want })) this.window.close(); });
    go.disabled = !price;
    picks.append(go);
    box.append(side, picks);
    body.append(box);
  }
}

/** The barber shop in the house where the grocery Krtek used to be. The user says that it is there; the barber, the chairs, the hours and the prices are invented. */
export class Barber extends DailyScene {
  private barber: Actor | null = null;
  private client: Actor | null = null;
  private waiting: Actor | null = null;
  private readonly table: HairTable;
  /** Paid for and under way. */
  private job: { hair: Hair; left: number } | null = null;

  constructor(host: DailyHost, private readonly plan: BarberPlan, tables: TableWindow) {
    super(host, plan.chairs[0], 30);
    this.table = new HairTable(tables, (euros, hair) => {
      if (!host.pay(euros)) {
        host.banner(tr('NEMÁŠ DOSŤ PEŇAZÍ', 'NOT ENOUGH MONEY'), tr(`Stojí to €${euros}.`, `It costs €${euros}.`), 1800);
        return false;
      }
      this.job = { hair, left: BARBER.work };
      return true;
    }, () => { if (!this.job) this.free(); });
  }

  public due(hour: number): boolean {
    return hour >= BARBER.from && hour < BARBER.to && !isSunday(this.host.day);
  }

  public override away(me: { x: number; z: number }): number {
    return super.away(me) * 2.5;
  }

  protected people(): void {
    const { plan } = this, [mine, other] = plan.chairs, at = (c: { x: number; z: number }, back: number, side: number) => ({ x: c.x - Math.sin(plan.yaw) * back + Math.cos(plan.yaw) * side, z: c.z - Math.cos(plan.yaw) * back - Math.sin(plan.yaw) * side });
    const by = at(mine, 0.62, 0.28);
    this.barber = this.actor(new Humanoid({ ...villagerLook(1701), build: 'm', height: 1.82, girth: 1.06, hair: 0x1f1712, hairStyle: 'short', cut: 'back', beard: true, glasses: false, top: 0x1d1e21, accent: 0xb8925a, sleeves: 'short', bottoms: 0x2b2e34, lower: 'trousers', shoes: 0xe8e6e0 }), by.x, by.z, plan.yaw, 'chat');
    this.barber.pose = (b, t) => (this.held ? b.snip(t) : undefined);
    this.client = this.actor(new Humanoid({ ...villagerLook(1702), build: 'm', height: 1.75, hairStyle: 'short', cut: 'mullet', beard: false, top: 0x24262b, accent: 0x24262b, sleeves: 'long' }), other.x, other.z, plan.yaw, 'sit');
    this.waiting = this.actor(new Humanoid({ ...villagerLook(1703), build: 'm', height: 1.72, girth: 1.2, hairStyle: 'bald', beard: false }), plan.bench.x, plan.bench.z, plan.bench.yaw, 'sit');
  }

  protected step(dt: number): void {
    const { job, host } = this;
    if (job && !this.held) this.job = null;
    if (!job || !this.held) return;
    const before = Math.ceil(job.left * 2);
    job.left -= dt;
    if (Math.ceil(job.left * 2) !== before) host.snip();
    if (job.left > 0) return;
    this.job = null;
    setSettings({ cuts: writeCuts({ ...readCuts(settings.cuts), [hero().id]: job.hair }) });
    host.sound('done');
    host.banner(tr('NOVÝ ÚČES', 'NEW HAIRCUT'), tr('Mama ťa nespozná. Suseda áno.', 'Your mum will not recognise you. The neighbour will.'), 3200);
    if (this.barber) this.say(this.barber, tr('Hotovo. Na zábave budeš hviezda!', 'Done. You will be the star of the dance!'), 4);
  }

  public override get busy(): boolean {
    return this.held;
  }

  public override leave(): void {
    if (this.job) return;
    this.free();
  }

  public override panel(): PanelState | null {
    if (!this.job || !this.held) return null;
    return { title: 'FUČO Barber Studio', line: tr('Nehýb sa…', 'Hold still…'), note: tr('Uši zatiaľ zostávajú.', 'The ears stay on so far.') };
  }

  private near(x: number, z: number): boolean {
    const c = this.plan.chairs[0];
    return Math.hypot(c.x - x, c.z - z) < 1.5;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.near(x, z) && this.barber && !this.barber.away ? { use: 'scissors', text: tr('Sadnúť si a dať sa ostrihať', 'Sit down for a haircut') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.held) {
      this.leave();
      return true;
    }
    if (!this.prompt(x, z)) return false;
    const c = this.plan.chairs[0];
    this.hold(c.x, c.z, this.plan.yaw, (body, time) => body.sit(time, 0.5));
    this.table.open();
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const { barber: b, client: c, waiting: w } = this;
    if (!b || !c || !w) return [];
    if (this.held) return [{ who: b, text: tr('Tak čo, ako sa máš? Aj ty máš názor na futbal?', 'So, how are you? Got an opinion on the football too?') }, { who: w, text: tr('Ja len po boky. Veď vidíš.', 'Just the sides for me. As you can see.') }];
    return [
      { who: b, text: tr('Kľud, vlasy dorastú. Uši nie.', 'Relax, hair grows back. Ears do not.') }, { who: c, text: tr('Vzadu nechaj dlhé, to sa vracia!', 'Leave it long at the back, it is coming back!') },
      { who: w, text: tr('Ja si len prišiel posedieť, doma upratujú.', 'I only came to sit down, they are cleaning at home.') }, { who: b, text: tr('Kedysi tu boli potraviny. Rožky už nemám.', 'This used to be a grocery. No more rolls here.') },
    ];
  }
}
