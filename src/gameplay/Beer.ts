import * as THREE from 'three';
import { tr } from '../i18n';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import type { PlayerAndPeds, Speech } from '../entities/PlayerAndPeds';
import type { PanelState } from '../ui/GamePanel';
import type { PubPlan } from '../world/Interiors';
import { settings } from '../settings';
import { BeerContest, GULPS, LIVES, type BeerEvent, type Glass } from './BeerRules';

const FLOOR = 0.13;
const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Guests of the pub, invented. */
const GUESTS = [6, 14, 22].map((i) => ({ ...villagerLook(i), build: 'm' as const, girth: 1.18, beard: i !== 14, hairStyle: (['cap', 'bald', 'short'] as const)[(i / 8) | 0], lower: 'trousers' as const }));

function glass(kind: Glass): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, color: number, y: number, opacity = 1) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity }));
    m.position.y = y;
    g.add(m);
  };
  if (kind === 'beer') {
    add(new THREE.CylinderGeometry(0.042, 0.038, 0.13, 10), 0xe2a32e, 0.065);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), 0xfdfaf0, 0.145);
    add(new THREE.TorusGeometry(0.035, 0.009, 5, 10), 0xdfe6ea, 0.08, 0.7);
    g.children[2].position.x = 0.05;
  } else {
    add(new THREE.CylinderGeometry(0.034, 0.02, 0.07, 10), 0x7a1730, 0.12);
    add(new THREE.CylinderGeometry(0.005, 0.005, 0.08, 6), 0xdfe6ea, 0.045, 0.8);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 10), 0xdfe6ea, 0.004, 0.8);
  }
  return g;
}

/** "Last beer standing" at the corner table of the Matelko pub: the picture and the talk. The rules are in BeerRules.ts. */
export class Beer {
  public readonly group = new THREE.Group();
  public contest: BeerContest | null = null;
  private guests: { body: Humanoid; seat: PubPlan['seats'][number]; slump: number; says: string; saying: number }[] = [];
  private glasses: THREE.Object3D[] = [];
  private served: Glass | null = null;
  private sip = 0;
  private time = 0;

  constructor(private readonly pub: PubPlan | null, private readonly peds: PlayerAndPeds) {}

  /** Beside the table. */
  public near(x: number, z: number): boolean {
    return this.pub !== null && Math.hypot(this.pub.table.x - x, this.pub.table.z - z) < 1.75;
  }

  public get place(): { x: number; z: number } | null {
    return this.pub && { x: this.pub.table.x, z: this.pub.table.z };
  }

  public start(): void {
    if (!this.pub || this.contest) return;
    this.contest = new BeerContest(3);
    const [mine, ...theirs] = this.pub.seats;
    this.peds.chair = { x: mine.x, z: mine.z, y: FLOOR, yaw: mine.yaw, sip: 0 };
    this.guests = theirs.map((seat, i) => {
      const body = new Humanoid(GUESTS[i]);
      body.setDetail(true, true);
      body.root.position.set(seat.x, FLOOR, seat.z);
      body.root.rotation.y = seat.yaw;
      this.group.add(body.root);
      return { body, seat, slump: 0, says: '', saying: 0 };
    });
    this.serve();
  }

  /** A fresh glass for everybody who still sits upright. */
  private serve(): void {
    const { table } = this.pub!, kind = this.contest!.glass;
    for (const g of this.glasses) g.removeFromParent();
    this.served = kind;
    this.glasses = this.pub!.seats.filter((_, i) => i === 0 || !this.contest!.others[i - 1].out).map((s) => {
      const g = glass(kind);
      g.position.set(s.x + (table.x - s.x) * 0.62, table.top, s.z + (table.z - s.z) * 0.62);
      this.group.add(g);
      return g;
    });
  }

  public gulp(): BeerEvent {
    const e = this.contest?.gulp() ?? null;
    if (e && e !== 'spill') this.sip = 1;
    this.react(e);
    return e;
  }

  public update(dt: number): BeerEvent {
    const c = this.contest;
    if (!c) return null;
    this.time += dt;
    const before = c.pause;
    const e = c.update(dt);
    if (before > 0 && c.pause <= 0 && !c.over) this.serve();
    this.react(e);
    this.sip = Math.max(0, this.sip - dt * 1.5);
    this.peds.chair!.sip = Math.sin(this.sip * Math.PI);
    this.glasses[0]?.scale.setScalar(1);
    this.guests.forEach((g, i) => {
      const o = c.others[i], t = this.time + i * 1.9;
      g.slump += ((o.out ? 1 : 0) - g.slump) * Math.min(1, dt * 2.4);
      g.saying = Math.max(0, g.saying - dt);
      // Closer to the end of what they can take they sway more
      const full = Math.min(1, c.round / o.holds);
      g.body.sit(t, 0.47, g.saying > 0 ? 0.8 : 0.1, Math.sin(t * 0.7) * 0.6);
      g.body.root.rotation.z = Math.sin(t * 1.4) * 0.07 * full * (1 - g.slump);
      if (g.slump > 0.02) g.body.slump(g.slump);
      else if (c.pause <= 0) g.body.drink(Math.max(0, Math.sin(t * 1.1)) ** 3);
    });
    return e;
  }

  private react(e: BeerEvent): void {
    const c = this.contest;
    if (!e || !c) return;
    const awake = this.guests.filter((_, i) => !c.others[i].out);
    const say = (who: (typeof this.guests)[number] | undefined, text: string) => who && Object.assign(who, { says: text, saying: 2.6 });
    if (e === 'dropout') {
      this.guests.forEach((g, i) => c.others[i].round === c.round - 1 && say(g, one([tr('Ja už… hik… nemôžem', 'I… hic… cannot any more'), tr('Len si oddýchnem…', 'Just resting my eyes…'), tr('Povedzte žene…', 'Tell my wife…')])));
      say(awake[0], tr('Jeden dole!', 'One down!'));
    } else if (e === 'spill') say(one(awake), one([tr('Rozlievaš!', 'You are spilling it!'), tr('Škoda každej kvapky!', 'A waste of every drop!')]));
    else if (e === 'glass') say(one(awake), one([tr('Na zdravie!', 'Cheers!'), tr('Ešte jedno!', 'One more!'), tr('Ten má výdrž!', 'That one can hold it!')]));
  }

  /** Get up from the table. Returns where to stand. */
  public stop(): { x: number; z: number } {
    const at = this.pub!.table, s = this.pub!.seats[0];
    this.contest = null;
    for (const g of this.guests) {
      g.body.root.removeFromParent();
      g.body.dispose();
    }
    for (const g of this.glasses) g.removeFromParent();
    this.guests = [];
    this.glasses = [];
    this.served = null;
    this.peds.chair = null;
    return { x: s.x + (s.x - at.x) * 0.9, z: s.z + (s.z - at.z) * 0.9 };
  }

  public speeches(): Speech[] {
    return this.guests.filter((g) => g.saying > 0).map((g) => ({ x: g.seat.x, y: 1.75, z: g.seat.z, text: g.says }));
  }

  public panel(touch: boolean): PanelState | null {
    const c = this.contest;
    if (!c) return null;
    const left = c.others.filter((o) => !o.out).length;
    const drink = this.served === 'wine' ? '{wine}' : '{beer}';
    return {
      title: tr('Posledný pri pive', 'Last beer standing'),
      line: `${drink} ${tr('pohár', 'glass')} ${c.round} · ${'●'.repeat(c.gulps)}${'○'.repeat(GULPS - c.gulps)} · ${'{heart}'.repeat(c.lives)}${'·'.repeat(LIVES - c.lives)} · ${tr('súperi', 'rivals')}: ${left}`,
      note: c.pause > 0 ? (this.served === 'wine' || c.glass === 'wine' ? tr('Nalievajú víno zo Záhoria…', 'Wine from Záhorie is being poured…') : tr('Čapujú ďalšie…', 'The next one is being drawn…'))
        : `${touch ? '{jump}' : '[Space]'} ${tr('Pi, keď je ručička v zelenom', 'Drink while the marker is in the green')}${settings.bestBeer ? ` · ${tr('rekord', 'best')} ${settings.bestBeer}` : ''}`,
      gauge: { mark: c.mark, zone: c.zone, ready: c.pause <= 0 },
    };
  }
}
