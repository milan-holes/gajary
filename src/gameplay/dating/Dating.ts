import * as THREE from 'three';
import { blob, join, stick } from '../../entities/Shapes';
import type { Speech } from '../../entities/PlayerAndPeds';
import { gendered } from '../../entities/Characters';
import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import type { Hint } from '../../ui/Icons';
import type { TableWindow } from '../../ui/TableWindow';
import type { GajaryWorld } from '../../world/GajaryWorld';
import type { Bell } from '../Doorbells';
import { deed, rank } from '../Standing';
import { ParentsTable } from './ParentsTable';
import { accepted, expected, sweetheart } from './Sweethearts';

export interface DatingHost {
  readonly day: number;
  readonly hour: number;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'done' | 'lost' | 'chime' | 'bark' | 'pick'): void;
  drink(strong: number): void;
}

interface Bed { x: number; z: number; y: number; grown: number; mesh: THREE.Mesh }
/** Hours until picked flowers have grown again, and how likely it is that somebody has seen it, by day and by night. */
const GROW = 24, SEEN = { day: 0.6, night: 0.2 };

/** What belongs to courting outside the dance hall: flowers from other people's front gardens, and the parents' door. */
export class Dating {
  public readonly group = new THREE.Group();
  public readonly beds: Bed[] = [];
  /** A bouquet in the hand. */
  public bouquet = false;
  /** Invented: the door behind which every pair of parents lives. */
  public readonly door: Bell | null;
  public readonly table: ParentsTable;
  private said: { at: Speech; left: number } | null = null;
  private seen = -1;

  constructor(world: GajaryWorld, tables: TableWindow, private readonly host: DatingHost) {
    const flowers = join(Array.from({ length: 13 }, (_, i) => {
      const x = Math.cos(i * 2.4) * 0.1 * Math.sqrt(i), z = Math.sin(i * 2.4) * 0.06 * Math.sqrt(i), h = 0.3 + (i % 4) * 0.05;
      return [stick([x, 0, z], [x * 1.2, h, z * 1.2], 0.008, 0.006, 0x4c7a3a, 4), blob(0.055, 0.045, 0.055, [x * 1.2, h, z * 1.2], [0xd8344a, 0xf0c23c, 0xe88ab0, 0xf4f1e8][i % 4], 6)];
    }).flat());
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    world.houseBenches.forEach((b, i) => {
      if (i % 2) return;
      const x = b.x + Math.cos(b.yaw) * 1.45, z = b.z - Math.sin(b.yaw) * 1.45;
      if (world.resolveCircleCollision(x, z, 0.3).hit) return;
      const mesh = new THREE.Mesh(flowers, mat), y = world.floorHeight(x, z);
      mesh.position.set(x, y, z);
      mesh.rotation.y = b.yaw;
      mesh.visible = false;
      this.group.add(mesh);
      this.beds.push({ x, z, y, grown: 0, mesh });
    });
    // The front door nearest to a point in the old middle of the village
    this.door = world.bells.filter((b) => !b.gate).sort((a, b) => Math.hypot(a.x - 20, a.z - 95) - Math.hypot(b.x - 20, b.z - 95))[0] ?? null;
    this.table = new ParentsTable(tables, (points) => this.judged(points), () => host.drink(0.7));
  }

  private get now(): number {
    return this.host.day * 24 + this.host.hour;
  }

  public get clock(): { day: number; hour: number } {
    return this.host;
  }

  private bed(x: number, z: number): Bed | null {
    return this.bouquet ? null : this.beds.find((b) => b.grown <= this.now && Math.hypot(b.x - x, b.z - z) < 1.3) ?? null;
  }

  private atDoor(x: number, z: number): boolean {
    return this.door !== null && expected(this.host.day, this.host.hour) && Math.hypot(this.door.x - x, this.door.z - z) < 1.7;
  }

  public prompt(x: number, z: number): Hint | null {
    const s = sweetheart();
    if (s && this.atDoor(x, z)) return { use: 'enter', text: tr(`Na obed k rodičom (${s.name})`, `Lunch with ${s.name}’s parents`) };
    return this.bed(x, z) ? { use: 'flower', text: tr('Odtrhnúť kyticu — nikto sa nepozerá?', 'Pick a bouquet — is anybody watching?') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.atDoor(x, z)) {
      this.table.open();
      return true;
    }
    const b = this.bed(x, z);
    if (!b) return false;
    const { hour } = this.host;
    b.grown = this.now + GROW;
    this.bouquet = true;
    this.host.sound('pick');
    if (Math.random() >= (hour >= 21 || hour < 6 ? SEEN.night : SEEN.day)) {
      this.host.banner(tr('KYTICA JE TVOJA 💐', 'THE BOUQUET IS YOURS 💐'), tr('Nikto nič nevidel. Na zábave v sále sa zíde', 'Nobody has seen a thing. It will come in handy at the dance in the hall'), 2600);
      return true;
    }
    deed('flowers');
    this.host.sound('bark');
    this.said = { at: { x: b.x, y: b.y + 2.6, z: b.z, text: [tr('Moje muškáty! Ja ťa vidím!', 'My geraniums! I can see you!'), tr('To bolo na hrob! Hanbi sa!', 'Those were for the grave, shame on you!'), tr('Dežo, pusti psa!', 'Dežo, let the dog out!')][Math.floor(Math.random() * 3)] }, left: 4 };
    this.host.banner(tr('PRICHYTENIE PRI ČINE 💐', 'CAUGHT IN THE ACT 💐'), tr('Kyticu máš, ale večer to vie celá ulica', 'You have the bouquet, but by the evening the whole street will know'), 3000);
    return true;
  }

  /** The verdict after lunch. */
  private judged(points: number): void {
    const s = sweetheart();
    if (!s) return;
    if (accepted(points)) {
      setSettings({ pair: true, love: 100, wooed: -1 });
      deed('parents');
      this.host.sound('done');
      this.host.banner(tr('RODIČIA SÚHLASIA! ❤️', 'THE PARENTS APPROVE! ❤️'), tr(`Chodíš ${s.withSk}. Domov si nesieš koláče`, `You and ${s.name} are together. You go home with cake`), 5000);
    } else {
      setSettings({ love: Math.max(0, settings.love - 15), wooed: this.host.day + 1 });
      this.host.sound('lost');
      this.host.banner(tr(gendered('„DOBRE, ŽE SI PRIŠIEL…“', '„DOBRE, ŽE SI PRIŠLA…“'), '“WELL, NICE OF YOU TO COME…”'), tr('Otec pozeral na hodiny. Mama dá zajtra ešte jednu šancu', 'Father kept looking at the clock. Mother gives you one more chance tomorrow'), 5000);
    }
  }

  /** Where one is expected today. */
  public get goal(): { x: number; z: number } | null {
    return this.door && expected(this.host.day, this.host.hour) ? this.door : null;
  }

  public update(dt: number, me: { x: number; z: number }): void {
    for (const b of this.beds) b.mesh.visible = b.grown <= this.now && Math.hypot(b.x - me.x, b.z - me.z) < 90;
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    if (this.seen === this.host.day) return;
    this.seen = this.host.day;
    const s = sweetheart();
    // Nobody stays with the terror of the village
    if (s && settings.pair && rank(settings.respect) === 'terror') {
      setSettings({ pair: false, love: 20 });
      this.host.sound('lost');
      this.host.banner(tr('KONIEC LÁSKY 💔', 'THE END OF LOVE 💔'), tr(`${s.name}: „Mama mala pravdu.“ Najprv si naprav povesť`, `${s.name}: “Mum was right.” Mend your reputation first`), 5000);
    }
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return this.said && Math.hypot(this.said.at.x - me.x, this.said.at.z - me.z) < 30 ? [this.said.at] : [];
  }
}
