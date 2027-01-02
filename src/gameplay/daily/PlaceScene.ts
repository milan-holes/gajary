import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { Errand, Person, Pose, VenuePlan } from '../../world/places/Venue';
import type { Actor } from '../feasts/Scene';
import { isWeekend } from '../league/LeagueRules';
import { DailyScene, type DailyHost } from './DailyScene';
import { child } from './SchoolKids';

/** Marker to and fro; a press counts within `ZONE` of the middle. Seconds for one way, a little less after every good press. */
export const ZONE = 0.3, SWING = 0.95;
export const marker = (t: number, done: number): number => Math.sin((t / Math.max(0.5, SWING - done * 0.035)) * (Math.PI / 2));

const POSES: Record<Pose, (b: Humanoid, t: number, k: number) => void> = {
  stand: (b, t) => { b.walk(t, 0, 0.016); b.chat(t, 0.3); },
  sit: (b, t) => b.sit(t, 0.47, 0, Math.sin(t * 0.5) * 0.4),
  lie: (b, t) => b.sleep(t),
  kneel: (b, t) => { b.walk(t, 0, 0.016); b.pray(true); },
  swim: (b, t) => b.swim(t * 3.4, 1),
  climb: (b, _t, k) => b.climb(0.13 + ((k * 7) % 1) * 0.2, false),
  press: (b, t, k) => { b.walk(t, 0, 0.016); b.lift(0.35 + 0.65 * Math.abs(Math.sin(k * 9)), t); },
  milk: (b, t) => { b.sit(t, 0.3); b.write(t * 1.6); },
  write: (b, t) => { b.sit(t, 0.47); b.write(t); },
  spoon: (b, t) => { b.sit(t, 0.47); b.spoon((t * 0.45) % 1); },
  photo: (b, t) => { b.walk(t, 0, 0.016); b.phone(true); },
  throw: (b, t) => { b.walk(t, 0, 0.016); b.handUp(t * 2); },
  skid: (b, t) => { b.walk(t, 0, 0.016); b.spread(t, 0.1, 0.6); },
};

/** What goes on in a place of world/places: the people who are there, and the errands of its plan. All of the people are invented. */
export class PlaceScene extends DailyScene {
  protected override readonly outdoor: boolean;
  private readonly movers: { a: Actor; p: Person }[] = [];
  /** What the player is at: seconds since it began and since the last press, good presses. */
  private doing: { e: Errand; t: number; swing: number; done: number; from: { x: number; y: number; z: number; yaw: number }; note: string } | null = null;
  private turn = 0;

  constructor(host: DailyHost, private readonly plan: VenuePlan) {
    super(host, plan.middle, plan.reach ?? 70);
    this.outdoor = plan.outdoor ?? false;
  }

  public due(hour: number): boolean {
    const { hours, weekdays } = this.plan;
    if (weekdays && isWeekend(this.host.day)) return false;
    return !hours || (hour >= hours[0] && hour < hours[1]) || hour + 24 < hours[1];
  }

  /** Behind walls nobody sees them come and go. */
  public override away(me: { x: number; z: number }): number {
    return super.away(me) * (this.plan.outdoor ? 1 : 2.5);
  }

  protected people(): void {
    this.movers.length = 0;
    for (const p of this.plan.people) {
      const body = p.child ? child(p.seed, false, p.child) : new Humanoid({ ...villagerLook(p.seed), ...p.look });
      const a = this.actor(body, p.x, p.z, p.yaw, p.act ?? 'stand', p.y);
      a.pose = p.pose;
      if (p.move) this.movers.push({ a, p });
    }
  }

  protected step(dt: number): void {
    for (const { a, p } of this.movers) {
      if (a.away) continue;
      const m = p.move!(this.time + p.seed);
      Object.assign(a, { x: m.x, z: m.z, yaw: m.yaw, pace: m.pace ?? 1.4 });
      a.y = m.y ?? this.host.world.floorHeight(m.x, m.z);
    }
    const d = this.doing;
    if (!d) return;
    if (!this.held) return void (this.doing = null);
    d.t += dt;
    d.swing += dt;
    const { e } = d, k = this.progress;
    const at = e.at ?? { ...d.from, y: this.host.world.floorHeight(d.from.x, d.from.z, d.from.y) }, to = e.to ?? at, y = at.y ?? 0;
    // One gets on in the same time as the bar fills, softly
    this.spot.position.set(at.x + (to.x - at.x) * k, y + ((to.y ?? y) - y) * k, at.z + (to.z - at.z) * k);
    if (k >= 1) this.finish();
  }

  /** 0 … 1 of what the player is at. */
  private get progress(): number {
    const d = this.doing;
    if (!d) return 0;
    if (!d.e.strokes) return Math.min(1, d.t / (d.e.seconds ?? 1));
    return d.done ? Math.min(1, (d.done - 1 + Math.min(1, d.swing / 0.4)) / d.e.strokes) : 0;
  }

  private near(x: number, z: number): Errand | null {
    let best: Errand | null = null, d = Infinity;
    for (const e of this.plan.errands) {
      const l = Math.hypot(e.x - x, e.z - z);
      if (l < (e.r ?? 1.3) && l < d && (e.y === undefined || Math.abs(e.y - this.host.peds.state.y) < 2)) [best, d] = [e, l];
    }
    return best;
  }

  public prompt(x: number, z: number): Hint | null {
    const e = this.doing ? null : this.near(x, z);
    return e && { use: e.icon, text: `${tr(e.sk, e.en)}${e.price ? ` (€${e.price})` : ''}` };
  }

  public use(x: number, z: number): boolean {
    if (this.doing) {
      this.leave();
      return true;
    }
    const e = this.near(x, z), { host } = this;
    if (!e) return false;
    if (e.price && !host.pay(e.price)) {
      host.banner(tr('MÁLO PEŇAZÍ', 'NOT ENOUGH MONEY'), `${tr(e.sk, e.en)}: €${e.price}`, 2000);
      return true;
    }
    if (e.says?.length) {
      const who = this.cast.find((a) => !a.away && Math.hypot(a.x - x, a.z - z) < 4) ?? this.cast[0];
      if (who) this.say(who, tr(...e.says[this.turn++ % e.says.length]), 4.5);
    }
    const s = host.peds.state;
    this.doing = { e, t: 0, swing: 0, done: 0, from: { x: s.x, y: s.y, z: s.z, yaw: s.yaw }, note: '' };
    if (!e.seconds && !e.strokes) {
      this.finish();
      return true;
    }
    const at = e.at ?? { x: s.x, z: s.z, yaw: s.yaw, y: undefined }, pose = POSES[e.pose ?? 'stand'];
    this.hold(at.x, at.z, at.yaw, (b, t) => pose(b, t, this.progress));
    this.spot.position.y = at.y ?? host.world.floorHeight(at.x, at.z, s.y);
    this.spot.rotation.set(e.pose === 'lie' ? -Math.PI / 2 : e.pose === 'swim' ? 1.35 : 0, at.yaw, 0, 'YXZ');
    host.sound(e.pose === 'swim' ? 'splash' : 'beep');
    return true;
  }

  private finish(): void {
    const { host } = this, d = this.doing!, { e } = d;
    this.doing = null;
    this.putBack(d.from, e.away);
    host.track(`place_${this.plan.id}`);
    if (e.does === 'morning') host.setHour(host.hour < 5 ? 7 : 31);
    else if (e.does === 'dress') host.dress();
    else if (e.does === 'ticket') host.ticket();
    const police = e.does === 'forgive' && host.forgive();
    if (e.hp) host.heal(e.hp);
    if (e.earn) host.earn(e.earn);
    if (!e.title) return void host.sound('chime');
    host.sound(e.strokes || e.does === 'morning' || police ? 'done' : 'chime');
    host.banner(tr(...e.title), `${e.text ? tr(...e.text) : ''}${e.hp ? ` • {heart} + ${e.hp}` : ''}${e.earn ? ` • + €${e.earn}` : ''}`, 3400);
  }

  private putBack(from: { x: number; y: number; z: number; yaw: number }, away?: Errand['away']): void {
    if (this.held) {
      this.spot.rotation.set(0, from.yaw, 0);
      this.spot.position.set(from.x, this.host.world.floorHeight(from.x, from.z, from.y), from.z);
      this.host.peds.figure.phone(false);
      this.free();
      this.host.peds.state.y = this.spot.position.y;
    }
    if (away) this.host.place(away.x, away.z, away.yaw);
  }

  public override get busy(): boolean {
    return this.doing !== null;
  }

  public override leave(): void {
    const d = this.doing;
    this.doing = null;
    if (d) this.putBack(d.from);
  }

  public override heave(): void {
    const d = this.doing;
    if (!d?.e.strokes || (d.done > 0 && d.swing < 0.25)) return;
    const good = Math.abs(marker(d.t, d.done)) < ZONE;
    if (good) {
      d.done++;
      d.swing = 0;
    } else d.done = Math.max(0, d.done - 1);
    d.note = good ? tr('Dobre!', 'Good!') : tr('Vedľa!', 'Missed!');
    this.host.sound(good ? (d.e.pose === 'swim' ? 'splash' : 'heave') : 'lost');
  }

  public override get pressing(): Hint | null {
    const e = this.doing?.e;
    return e?.strokes ? { use: e.icon, text: tr('Teraz!', 'Now!') } : null;
  }

  public override panel(): PanelState | null {
    const d = this.doing;
    if (!d) return null;
    const { e } = d, n = Math.round(this.progress * 12), bar = '▰'.repeat(n) + '▱'.repeat(12 - n);
    if (!e.strokes) return { title: tr(e.sk, e.en), line: bar, note: '' };
    const m = marker(d.t, d.done);
    return {
      title: tr(e.sk, e.en), line: `${d.done} / ${e.strokes}`, note: d.note || `${touchOn() ? tr('Skok', 'Jump') : '[Space]'} ${tr('keď je značka v strede', 'when the marker is in the middle')}`,
      gauge: { mark: m, zone: ZONE, ready: Math.abs(m) < ZONE },
    };
  }

  protected lines(): { who: Actor; text: string }[] {
    return this.plan.people.flatMap((p, i) => (this.cast[i] ? (p.lines ?? []).map((l) => ({ who: this.cast[i], text: tr(...l) })) : []));
  }
}
