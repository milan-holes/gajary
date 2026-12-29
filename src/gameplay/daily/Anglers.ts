import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import type { AreaData } from '../../types';
import type { Hint } from '../../ui/Icons';
import { ICE, onRink, type Rink } from '../../world/Ice';
import { Kit } from '../../world/Kit';
import { WATER_LEVEL } from '../../world/Lakes';
import type { GajaryWorld } from '../../world/GajaryWorld';
import type { Actor } from '../feasts/Scene';
import { DailyScene, type DailyHost } from './DailyScene';

export interface Pitch { x: number; z: number; yaw: number }
/** How many sit at each pond. The user wanted just a few. */
const MOST = 3;

/** Dry, free places along the bank from which one can cast, spread around the pond. */
export function pitches(world: GajaryWorld, w: AreaData): Pitch[] {
  const free: Pitch[] = [];
  w.pts.forEach((a, i) => {
    const b = w.pts[(i + 1) % w.pts.length], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, p = world.lakes.bank(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      if (!p || p.d > 0.6) continue;
      const x = p.x - p.nx * 1.3, z = p.z - p.nz * 1.3, out = world.lakes.under(p.x + p.nx * 5, p.z + p.nz * 5);
      if (out !== w || world.lakes.under(x, z) || world.resolveCircleCollision(x, z, 0.6, 0, 'enter').hit || world.onDeck(x, z) || world.index.nearestRoad(x, z, 1.2, () => true, 0.6)) continue;
      free.push({ x, z, yaw: Math.atan2(p.nx, p.nz) });
    }
  });
  return spread(free);
}

/** Places on the ice, away from the bank and from the hockey players. */
export function holes(world: GajaryWorld, w: AreaData, rinks: readonly Rink[]): Pitch[] {
  const free: Pitch[] = [], xs = w.pts.map((p) => p[0]), zs = w.pts.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 2.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 2.5) {
    if (world.lakes.under(x, z) !== w || world.lakes.toShore(x, z) < 4 || world.onDeck(x, z)) continue;
    if (rinks.some((r) => { const p = onRink(r, x, z); return Math.abs(p.along) < r.halfLength + 3 && Math.abs(p.across) < r.halfWidth + 3; })) continue;
    free.push({ x, z, yaw: (x * 1.7 + z) % 6.28 });
  }
  return spread(free);
}

/** The few that lie farthest from one another. */
function spread(all: Pitch[]): Pitch[] {
  const out = all.slice(0, 1);
  while (out.length && out.length < MOST) {
    const gap = (p: Pitch): number => Math.min(...out.map((q) => Math.hypot(p.x - q.x, p.z - q.z))), next = all.reduce((p, q) => (gap(q) > gap(p) ? q : p));
    if (gap(next) < 8) break;
    out.push(next);
  }
  return out;
}

/** Men and women with rods who sit at a pond by day; once it is frozen they sit on the ice at holes. The places, the gear and the talk are invented. */
export class Anglers extends DailyScene {
  protected override readonly outdoor = true;
  public readonly pitches: Pitch[];

  constructor(host: DailyHost, private readonly water: AreaData, private readonly ice: boolean, rinks: readonly Rink[]) {
    super(host, { x: water.cx, z: water.cz }, 130);
    this.pitches = ice ? holes(host.world, water, rinks) : pitches(host.world, water);
    const kit = new Kit(), small = new Kit();
    for (const [i, p] of this.pitches.entries()) {
      const g = kit.at(p.x, p.z, p.yaw, ice ? ICE : 0), s = small.at(p.x, p.z, p.yaw, ice ? ICE : 0), cloth = [0x3f5a45, 0x2f4a6b, 0x6a5a3a][i % 3];
      // Folding chair, box of tackle, bucket
      g.box(0.46, 0.03, 0.4, 0, 0.4, -0.02, cloth).box(0.46, 0.42, 0.03, 0, 0.48, -0.24, cloth, -0.18);
      for (const e of [-0.22, 0.22]) g.bar([e, 0, 0.18], [e, 0.42, -0.2], 0.014, 0x8a8f94, 5).bar([e, 0, -0.24], [e, 0.42, 0.17], 0.014, 0x8a8f94, 5);
      g.box(0.4, 0.2, 0.24, 0.62, 0, 0.1, 0x3a5f3f).box(0.41, 0.05, 0.25, 0.62, 0.2, 0.1, 0x2b2d30);
      g.cyl(0.13, 0.11, 0.24, -0.6, 0, 0.15, [0xd9dcde, 0x2f62ad, 0xd98c2c][i % 3], 12);
      if (ice) {
        // The hole with its rim of chips, and a short rod
        g.cyl(0.17, 0.17, 0.006, 0.1, 0, 0.85, 0x16262e, 16);
        for (let k = 0; k < 12; k++) g.cyl(0.06, 0.02, 0.05, 0.1 + Math.cos(k * 0.524) * 0.24, 0, 0.85 + Math.sin(k * 0.524) * 0.24, 0xe6eef2, 6);
        s.bar([-0.12, 0.62, 0.3], [0.08, 0.8, 0.84], 0.009, 0x2a2c30, 5).bar([0.08, 0.8, 0.84], [0.1, 0, 0.85], 0.0025, 0xdfe6ea, 3);
      } else {
        // Two rods on rests, their floats out on the water
        for (const [k, x] of [-0.34, 0.36].entries()) {
          s.bar([x, 0, 0.75], [x, 0.55, 0.75], 0.012, 0x8a8f94, 5).bar([x, 0.4, 0.1], [x * 1.25, 1.5, 3.3], 0.009, 0x24262a, 5).cyl(0.045, 0.045, 0.07, x * 1.02, 0.36, 0.42, 0x9aa0a5, 8);
          const far = 5.4 + k * 1.1 + i * 0.4;
          s.bar([x * 1.25, 1.5, 3.3], [x * 2, WATER_LEVEL + 0.1, far], 0.003, 0xdfe6ea, 3).cyl(0.03, 0.02, 0.05, x * 2, WATER_LEVEL, far, 0xe8432c, 8).cyl(0.018, 0.03, 0.05, x * 2, WATER_LEVEL + 0.05, far, 0xf4f1e8, 8);
        }
      }
      this.wall(p.x - 0.1, p.z, p.x + 0.1, p.z, 0.3, 0.9);
    }
    this.group.add(kit.build(1, true), small.build(1));
  }

  public due(hour: number): boolean {
    return this.host.world.lakes.frozen === this.ice && hour >= 5.5 && hour < 20;
  }

  protected people(): void {
    const seed = Math.abs(Math.round(this.water.cx)) + (this.ice ? 7 : 0);
    this.pitches.forEach((p, i) => {
      const look = villagerLook(1700 + seed + i * 3);
      this.actor(new Humanoid({ ...look, build: i === 2 ? 'f' : 'm', hairStyle: 'cap', sleeves: 'long', lower: 'trousers', top: [0x4c5a3a, 0x5b4a38, 0x3d5160][i % 3], bottoms: 0x3b3f36, accent: 0x4c5a3a }), p.x, p.z, p.yaw, 'rod', this.ice ? ICE : 0);
    });
  }

  protected step(): void {}

  private beside(x: number, z: number): Actor | null {
    return this.cast.find((a) => !a.away && Math.hypot(a.x - x, a.z - z) < 1.9) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.beside(x, z) ? { use: 'talk', text: tr('Opýtať sa, či berú', 'Ask if they are biting') } : null;
  }

  public use(x: number, z: number): boolean {
    const who = this.beside(x, z);
    if (!who) return false;
    const words = [
      tr('Berú, berú… ale len ráno a večer.', 'They bite, they bite… but only mornings and evenings.'), tr('Pst! Plašíš mi ryby.', 'Shh! You are scaring my fish.'),
      tr('Včera som mal takého kapra! Verím, že ešte pláva.', 'Yesterday I had a carp this big! I believe it still swims.'), this.ice ? tr('Ľad drží. Skúšal som ho pivom.', 'The ice holds. I tested it with a beer.') : tr('Skús to na kukuricu.', 'Try it with corn.'),
      tr('Doma je hluk, tu je pokoj.', 'At home there is noise, here is peace.'),
    ];
    this.say(who, words[Math.floor(Math.random() * words.length)]);
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.cast.length) return [];
    const [a, b = a, c = a] = this.cast;
    return [{ who: a, text: tr('Ticho… už sa mi to hýbe.', 'Quiet… it is moving.') }, { who: b, text: tr('Od rána ani ťuk.', 'Not a single bite since morning.') }, { who: c, text: tr('Ešte pol hodinky a balím.', 'Half an hour more and I pack up.') }];
  }
}
