import { accordion, bass, inKroj } from '../../entities/Kroj';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { TEMPL } from '../../world/Fair';
import { Kit } from '../../world/Kit';
import { FEASTS } from '../Calendar';
import { beerTable, bunting, tent } from './Props';
import { Scene, type Actor, type FeastHost } from './Scene';

const STALL = { x: -36, z: -190.6 };
const HEART = 3;

/** The parish feast on Templ: the rides are there all year, on this day the whole village comes and rides for nothing. */
export class Hody extends Scene {
  private hearts = 0;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'hody')!, TEMPL);
    const kit = new Kit();
    // Gingerbread hearts and Turkish honey
    tent(kit, STALL.x, STALL.z, 0.5, 0xc83a78, [0xc9302c, 0xc9302c, 0xf0b92c, 0xc9302c, 0x8a4a26, 0xc9302c]);
    beerTable(kit, -37.6, -166.6, 0.5);
    beerTable(kit, -40.6, -168.2, 0.5);
    const pole = (x: number, z: number) => kit.at(x, z, 0).cyl(0.05, 0.05, 4.2, 0, 0, 0, 0xb4bac0, 6);
    const line: [number, number][] = [[-49.5, -170.5], [-39.5, -177.2], [-29.8, -186.5], [-28.4, -196]];
    line.forEach(([x, z], i) => {
      pole(x, z);
      if (i) bunting(kit, [line[i - 1][0], 4.1, line[i - 1][1]], [x, 4.1, z]);
    });
    this.group.add(kit.build(1, true));
    this.wall(STALL.x - 1.2, STALL.z - 0.3, STALL.x + 1.2, STALL.z + 0.9, 1.6, 2);
    for (const [x, z] of [[-37.6, -166.6], [-40.6, -168.2]]) this.wall(x - 0.8, z, x + 0.8, z, 0.8, 0.8);
  }

  protected people(): void {
    const v = (i: number, x: number, z: number, yaw: number, act: Parameters<Scene['actor']>[4]) => this.actor(new Humanoid({ ...villagerLook(400 + i), lap: act === 'sit' }), x, z, yaw, act);
    v(0, STALL.x - Math.sin(0.5) * 0.2, STALL.z - 0.2, 0.5, 'chat');
    v(1, -34.2, -187.9, 3.4, 'chat');
    v(2, -33, -188.6, 3.7, 'stand');
    v(3, -26.6, -189.8, 2.4, 'clap');
    v(4, -25.6, -190.6, 2.5, 'chat');
    v(5, -23.4, -190.9, 2.8, 'clap');
    v(6, -23.6, -183.6, 1.4, 'chat');
    v(7, -22.9, -182.4, 1.5, 'clap');
    v(8, -38.4, -165.9, -2.7, 'sit');
    v(9, -36.8, -167.4, 0.45, 'sit');
    v(10, -41.2, -167.3, 3.5, 'sit');
    v(11, -31.3, -169.4, 2, 'chat');
    v(12, -30.1, -168.8, -1.6, 'chat');
    const box = inKroj(81, false), low = inKroj(82, false), b = bass();
    box.attach('spine', accordion());
    this.actor(box, -34.6, -174.2, -1, 'play');
    this.instrument(this.actor(low, -33.4, -172.9, -1, 'bass'), b);
    this.pair = [0, 1, 2, 3].map((i) => this.actor(inKroj(84 + i, i % 2 === 1), -39, -174, 0, 'dance'));
  }

  private pair: Actor[] = [];

  protected step(dt: number): void {
    if (!this.cast.length) this.pair = [];
    this.pair.forEach((a, i) => {
      const t = this.time * 1.1 + i * Math.PI, c = i < 2 ? [-39.2, -174.4] : [-41.6, -172.2];
      Object.assign(a, { x: c[0] + Math.cos(t) * 0.55, z: c[1] + Math.sin(t) * 0.55 });
      this.face(a, c[0], c[1], dt * 4);
    });
  }

  private at(x: number, z: number): boolean {
    // Nobody sells anything while the seller is running for dear life
    return !this.cast[0]?.away && Math.hypot(STALL.x + Math.sin(0.5) * 2 - x, STALL.z + Math.cos(0.5) * 2 - z) < 2.4;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.at(x, z) ? { use: 'heart', text: tr(`Kúpiť medovníkové srdce (€${HEART})`, `Buy a gingerbread heart (€${HEART})`) } : null;
  }

  public use(x: number, z: number): boolean {
    if (!this.at(x, z)) return false;
    this.host.earn(-HEART);
    this.host.heal(25);
    this.host.sound('chime');
    const words = [['Z lásky', 'With love'], ['Gajary moje', 'My Gajary'], ['Pre moju milú', 'For my sweetheart'], ['Na pamiatku z hodov', 'A souvenir of the feast']][this.hearts++ % 4];
    this.host.banner(`❤️ ${tr(words[0], words[1]).toUpperCase()}`, tr('Medovníkové srdce z hodov', 'A gingerbread heart from the feast'), 2200);
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.cast.length) return [];
    return [
      { who: this.cast[0], text: tr('Srdiečka, turecký med! Kupujte!', 'Gingerbread hearts, Turkish honey! Come and buy!') }, { who: this.cast[3], text: tr('Na reťazáku sme sa vždy odrážali!', 'We always pushed each other off on the chain carousel!') },
      { who: this.cast[11], text: tr('Zajtra sú ešte hodky.', 'And tomorrow the feast goes on.') }, { who: this.cast[6], text: tr('Poďme na autíčka!', 'Let us go on the dodgems!') },
    ];
  }
}
