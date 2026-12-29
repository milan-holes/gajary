import { Fireworks } from '../../entities/Fireworks';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import { settings } from '../../settings';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { FEASTS } from '../Calendar';
import { bunting, grill, tent } from './Props';
import { Scene, type Actor, type FeastHost } from './Scene';

const WINE = 2, ROCKETS = 5;
/** Real seconds in an hour of the game. */
const HOUR = 60;

/** Rockets a second over the village at this hour, counted past 24: a few all evening, a sky full of them at midnight, the last ones towards the end. */
export function rate(hour: number): number {
  if (hour < 24) return 0.1 + 0.25 * Math.max(0, hour - 22) ** 2 * 0.5;
  if (hour < 24.8) return 4.2;
  return 0.25 + 2.4 * Math.max(0, 1 - (hour - 24.8) / 0.5);
}

/** The number to call out, or `null`: the last ten seconds before midnight. */
export const countdown = (hour: number): number | null => {
  const left = Math.ceil((24 - hour) * HOUR);
  return hour < 24 && left <= 10 && left > 0 ? left : null;
};

/** Gardens and corners from which people send up theirs, as metres from the middle. Invented. */
const YARDS: [number, number][] = [[-95, -60], [70, -110], [140, 30], [-60, 120], [-190, -150], [30, 190], [230, 110], [-280, 40], [-20, -230]];

/** 31 December in front of the community hall: mulled wine, music, a countdown and fireworks over the whole village. */
export class Silvester extends Scene {
  public readonly works: Fireworks;
  private readonly wine: { x: number; z: number };
  private readonly battery: { x: number; z: number };
  private owed = 0;
  private called = 0;
  private rung = false;
  /** Rockets the player has paid for. */
  private mine = 0;
  private wait = 0;
  private seller: Actor | null = null;

  constructor(host: FeastHost) {
    const f = FEASTS.find((q) => q.id === 'silvester')!;
    super(host, f, { x: f.x, z: f.z }, 140);
    this.works = new Fireworks((what, x, z, size) => host.bang(what, x, z, size));
    this.wine = this.ring(7, 0.5);
    this.battery = this.ring(9, -2.1);
    const kit = new Kit(), pot = this.ring(8.5, 1.45), y = (p: { x: number; z: number }) => Math.atan2(f.x - p.x, f.z - p.z);
    tent(kit, this.wine.x, this.wine.z, y(this.wine), 0x24406e, [0x8a1c2c, 0x8a1c2c, 0xd9a33a, 0x8a1c2c]);
    grill(kit, pot.x, pot.z, y(pot));
    // A battery of rockets, in a box and in bottles
    const b = kit.at(this.battery.x, this.battery.z, y(this.battery));
    b.box(0.9, 0.42, 0.6, 0, 0, 0, 0xb3202c).box(0.92, 0.1, 0.62, 0, 0.2, 0, 0xf0b92c);
    for (let i = 0; i < 12; i++) b.cyl(0.05, 0.05, 0.12, -0.36 + (i % 4) * 0.24, 0.42, -0.18 + ((i / 4) | 0) * 0.18, 0x2b2d30, 7);
    for (let i = 0; i < 4; i++) b.cyl(0.035, 0.045, 0.26, 0.75 + i * 0.22, 0, 0.1 * (i % 2), 0x2f5a34, 7).cyl(0.028, 0.028, 0.22, 0.75 + i * 0.22, 0.42, 0.1 * (i % 2), [0xc9302c, 0x2f62ad, 0xf0b92c, 0x3c9a55][i], 6).cyl(0.006, 0.006, 0.4, 0.75 + i * 0.22, 0.1, 0.1 * (i % 2), 0xb08a55, 4);
    const a = [this.wine, pot].map((p) => [p.x, 3.05, p.z] as [number, number, number]);
    bunting(kit, a[0], a[1]);
    this.group.add(kit.build(1, true), this.works.group);
    this.raisePodium();
    for (const p of [this.wine, pot]) {
      const s = Math.sin(y(p)), c = Math.cos(y(p));
      this.wall(p.x - c * 1.3 + s * 0.9, p.z + s * 1.3 + c * 0.9, p.x + c * 1.3 + s * 0.9, p.z - s * 1.3 + c * 0.9, 0.8, 1);
    }
    this.wall(this.battery.x - 0.3, this.battery.z, this.battery.x + 0.3, this.battery.z, 0.5, 0.45);
  }

  /** Free ground about `r` metres from the middle, as near to this direction as there is any. */
  private ring(r: number, dir: number): { x: number; z: number } {
    const { world } = this.host, { x, z } = this.feast;
    for (let i = 0; i < 40; i++) {
      const a = dir + Math.ceil(i / 2) * 0.16 * (i % 2 ? 1 : -1), p = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
      if (!world.resolveCircleCollision(p.x, p.z, 1.9).hit && !world.index.nearestRoad(p.x, p.z, 4.5, (q) => q.drivable)) return p;
    }
    return { x: x + Math.sin(dir) * r, z: z + Math.cos(dir) * r };
  }

  public get flash(): number {
    return this.works.flash;
  }

  protected people(): void {
    const { x, z } = this.feast, { world } = this.host;
    const warm = (i: number, child = false) => {
      const v = villagerLook(800 + i);
      return new Humanoid({ ...v, sleeves: 'long', lower: 'trousers', girth: Math.min(1.25, v.girth + 0.08), hairStyle: i % 3 ? 'cap' : v.hairStyle, accent: [0xb3202c, 0x2f62ad, 0x3c7a4a, 0xe0b040][i % 4], height: child ? 1.2 + (i % 3) * 0.1 : v.height });
    };
    // In a loose half-ring that leaves the middle free for the player
    for (let i = 0, put = 0; i < 40 && put < 16; i++) {
      const a = i * 0.9, r = 3.4 + (i % 4) * 0.95, p = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
      if (world.resolveCircleCollision(p.x, p.z, 0.5).hit || this.cast.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 0.9)) continue;
      this.actor(warm(put, put % 5 === 4), p.x, p.z, Math.atan2(x - p.x, z - p.z), put % 3 ? 'chat' : 'stand');
      put++;
    }
    const s = Math.atan2(x - this.wine.x, z - this.wine.z);
    this.seller = this.actor(warm(21), this.wine.x - Math.sin(s) * 0.2, this.wine.z - Math.cos(s) * 0.2, s, 'chat');
  }

  protected step(dt: number, hour: number, me: { x: number; z: number }): void {
    const { host, works } = this;
    this.wait = Math.max(0, this.wait - dt);
    if (this.mine > 0 && this.wait <= 0) {
      this.mine--;
      this.wait = 0.45;
      works.launch(this.battery.x, 0.5, this.battery.z, 1.5);
    }
    this.owed += rate(hour) * dt;
    while (this.owed >= 1) {
      this.owed--;
      const show = hour >= 24 && hour < 24.8 && Math.random() < 0.45, [dx, dz] = YARDS[Math.floor(Math.random() * YARDS.length)];
      // At midnight half of them go up right here
      if (show) works.launch(this.battery.x + (Math.random() - 0.5) * 16, 0.4, this.battery.z + (Math.random() - 0.5) * 16, 1.5 + Math.random() * 0.7);
      else works.launch(this.middle.x + dx + (Math.random() - 0.5) * 60, 1, this.middle.z + dz + (Math.random() - 0.5) * 60, 0.9 + Math.random() * 0.8);
    }
    works.update(dt, innerHeight * Math.min(settings.pixels, devicePixelRatio));

    const n = countdown(hour), here = Math.hypot(this.middle.x - me.x, this.middle.z - me.z) < 220;
    if (n !== null && n !== this.called) {
      this.called = n;
      if (here) {
        host.sound('beep');
        host.banner(String(n), tr('Všetci odpočítavajú!', 'Everybody is counting!'), 1100);
      }
    }
    if (hour >= 24 && !this.rung) {
      this.rung = true;
      // Whoever comes later has missed it
      if (hour < 24.1) {
        host.sound('bells');
        host.heal(100);
        host.banner(tr('ŠŤASTNÝ NOVÝ ROK! 🎆', 'HAPPY NEW YEAR! 🎆'), tr('Veľa zdravia, šťastia a dobrého vína!', 'Health, happiness and good wine to all!'), 5200);
      }
    }
    if (!this.cast.length) this.seller = null;
    this.cast.forEach((a, i) => {
      if (a === this.seller) return;
      const party = hour >= 24 && hour < 25;
      a.act = n !== null ? 'clap' : party ? (i % 3 ? 'groove' : 'clap') : i % 4 === 0 ? 'groove' : i % 3 ? 'chat' : 'clap';
    });
  }

  private near(p: { x: number; z: number }, x: number, z: number, r: number): boolean {
    return Math.hypot(p.x - x, p.z - z) < r;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.near(this.battery, x, z, 2.3)) return { use: 'rocket', text: this.mine ? tr('Horí knôt, ustúp!', 'The fuse is lit, step back!') : tr(`Odpáliť vlastné rakety (€${ROCKETS})`, `Light rockets of your own (€${ROCKETS})`) };
    return !this.seller?.away && this.near(this.wine, x, z, 2.9) ? { use: 'beer', text: tr(`Varené víno (€${WINE})`, `Mulled wine (€${WINE})`) } : null;
  }

  public use(x: number, z: number): boolean {
    const hint = this.prompt(x, z);
    if (!hint) return false;
    if (hint.use === 'rocket') {
      if (this.mine) return true;
      this.host.earn(-ROCKETS);
      this.mine = 6;
      this.wait = 1.2;
      return true;
    }
    this.host.earn(-WINE);
    this.host.heal(15);
    this.host.sound('drink');
    this.host.banner(tr('NA ZDRAVIE! 🍷', 'CHEERS! 🍷'), tr('Varené víno zahreje', 'Mulled wine keeps you warm'), 1800);
    return true;
  }

  protected lines(hour: number): { who: Actor; text: string }[] {
    if (this.cast.length < 6) return [];
    const [a, b, c, d] = [this.cast[1], this.cast[2], this.cast[3], this.cast[5]];
    if (hour >= 24) return [{ who: a, text: tr('Šťastný nový rok!', 'Happy new year!') }, { who: b, text: tr('Všetko najlepšie, sused!', 'All the best, neighbour!') }, { who: c, text: tr('Pozri, aká krása!', 'Look, how beautiful!') }];
    return [
      ...(this.seller ? [{ who: this.seller, text: tr('Varené víno, kapustnica! Zohrejte sa!', 'Mulled wine, cabbage soup! Warm yourselves!') }] : []),
      { who: a, text: tr('Kedy už bude polnoc?', 'When will it be midnight?') }, { who: b, text: tr('Psa sme radšej nechali doma.', 'We left the dog at home, he fears the bangs.') },
      { who: c, text: tr('Pozor na prsty, chlapi!', 'Mind your fingers, lads!') }, { who: d, text: tr('Tento rok ubehol ako voda.', 'Where did this year go?') },
    ];
  }

  public close(): void {
    super.close();
    this.works.clear();
    Object.assign(this, { owed: 0, called: 0, rung: false, mine: 0, seller: null });
  }
}
