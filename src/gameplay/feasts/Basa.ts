import * as THREE from 'three';
import { bass, inKroj } from '../../entities/Kroj';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { ENTERABLE } from '../../world/Interiors';
import { FEASTS } from '../Calendar';
import { Scene, type Actor, type FeastHost } from './Scene';

/** Shrove Tuesday in the community hall: a mock funeral of the double bass, because nobody plays until Easter. */
export class Basa extends Scene {
  private readonly bier: { x: number; z: number };
  private readonly at: (x: number, z: number) => { x: number; z: number };
  private readonly yaw: number;
  private buns = 0;

  constructor(host: FeastHost) {
    const hall = host.world.mapData.buildings.find((b) => b.id === ENTERABLE.hall)!.pts;
    // Seen from the north-west corner: metres along the hall towards the stage, and across it
    const [, NE, NW] = hall, l = Math.hypot(NE[0] - NW[0], NE[1] - NW[1]), ux = (NE[0] - NW[0]) / l, uz = (NE[1] - NW[1]) / l;
    const at = (x: number, z: number) => ({ x: NW[0] + ux * x - uz * z, z: NW[1] + uz * x + ux * z });
    super(host, FEASTS.find((f) => f.id === 'basa')!, at(18, 10), 70);
    this.at = at;
    this.bier = at(18, 10);
    this.yaw = Math.atan2(ux, uz);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
    const parts = [box(2.4, 0.06, 0.9, 0, 0.62, 0, 0x5b4632), box(2.5, 0.5, 0.96, 0, 0.16, 0, 0x1a1a1d), box(2.52, 0.05, 0.98, 0, 0.64, 0, 0xe9e6dc)];
    for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.8]) parts.push(stick([x, 0, z], [x, 0.95, z], 0.03, 0.02, 0xc8a85a), stick([x, 0.95, z], [x, 1.25, z], 0.028, 0.026, 0xf6f1df), blob(0.018, 0.045, 0.018, [x, 1.3, z], 0xffc04a, 6));
    // Wreath of paper flowers
    for (let i = 0; i < 16; i++) parts.push(blob(0.07, 0.07, 0.07, [-1.35 + Math.cos(i * 0.393) * 0.3, 0.98 + Math.sin(i * 0.393) * 0.3, 0.52], [0x3f7a39, 0xc9302c, 0x3f7a39, 0xf5f3ec][i % 4], 6));
    const table = new THREE.Mesh(join(parts), mat), fiddle = bass();
    table.position.set(this.bier.x, 0.12, this.bier.z);
    table.rotation.y = this.yaw - Math.PI / 2;
    fiddle.rotation.set(-Math.PI / 2, 0, 0);
    const lying = new THREE.Group();
    lying.add(fiddle);
    lying.position.set(this.bier.x - Math.sin(this.yaw) * 0.95, 0.94, this.bier.z - Math.cos(this.yaw) * 0.95);
    lying.rotation.y = this.yaw + Math.PI;
    this.group.add(table, lying);
    const a = at(16.8, 10), b = at(19.2, 10);
    this.wall(a.x, a.z, b.x, b.z, 0.9, 1);
  }

  protected people(): void {
    const put = (body: Humanoid, x: number, z: number, act: Actor['act']) => {
      const p = this.at(x, z);
      return this.actor(body, p.x, p.z, Math.atan2(this.bier.x - p.x, this.bier.z - p.z), act, 0.12);
    };
    // The mock priest in a sheet and a paper hat, the sexton with a bucket and brush: everybody is dressed up
    const priest = new Humanoid({ ...villagerLook(502), height: 1.86, girth: 1.25, top: 0xf4f1e6, accent: 0x7a3fa0, bottoms: 0xf4f1e6, lower: 'skirt', hairStyle: 'short', sleeves: 'long', beard: true, glasses: true });
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    priest.attach('head', new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.05, 0.13, 0.34, 4).translate(0, 0.35, 0), 0x7a3fa0)]), mat));
    put(priest, 20.3, 10, 'chat');
    const sexton = new Humanoid({ ...villagerLook(504), height: 1.66, top: 0x1c1c20, accent: 0xf4f1e6, bottoms: 0x1c1c20, hairStyle: 'cap', sleeves: 'long' });
    sexton.attach('foreL', new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 10, 1, true).translate(0, -0.42, 0.04), 0x9aa1a7), stick([0, -0.36, 0.04], [0.08, -0.16, 0.1], 0.012, 0.03, 0xe8e2d0)]), mat));
    put(sexton, 20.1, 8.6, 'stand');
    this.mourners = [[15.4, 8.8], [15, 10], [15.4, 11.2], [17, 12], [18.6, 12.1]].map(([x, z], i) => put(new Humanoid({ ...villagerLook(511 + i * 2), hairStyle: 'scarf', accent: 0x18181b, top: 0x1d1d21, bottoms: 0x18181b, lower: 'skirt', sleeves: 'long' }), x, z, 'weep'));
    [[13, 7], [12.6, 9], [12.8, 11.4], [13.4, 13.2], [22.6, 7.4], [23, 12.4]].forEach(([x, z], i) => put(i % 3 === 0 ? inKroj(90 + i, i % 2 === 1) : new Humanoid(villagerLook(530 + i)), x, z, i % 2 ? 'chat' : 'clap'));
  }

  private mourners: Actor[] = [];

  protected step(): void {
    if (!this.cast.length) this.mourners = [];
  }

  private near(x: number, z: number): boolean {
    return Math.hypot(this.bier.x - x, this.bier.z - z) < 3.6 && this.host.world.roomAt(x, z)?.id === 'hall';
  }

  public prompt(x: number, z: number): Hint | null {
    return this.near(x, z) ? { use: 'tear', text: tr('Zaplakať za basou', 'Weep for the double bass') } : null;
  }

  public use(x: number, z: number): boolean {
    if (!this.near(x, z)) return false;
    this.host.peds.act = { pose: (b, t) => b.weep(t), left: 4 };
    if (this.buns++ === 0) {
      this.host.heal(30);
      this.host.earn(15);
      this.host.sound('done');
      this.host.banner(tr('ZBOHOM, BASA! 🎻', 'FAREWELL, DOUBLE BASS! 🎻'), tr('Za úprimné slzy máš šišku • + €15', 'A doughnut for your honest tears • + €15'), 3000);
    }
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.mourners.length) return [];
    return [
      { who: this.cast[0], text: tr('Drahí smútiaci, dohrala nám basa!', 'Dear mourners, our double bass has played its last!') }, { who: this.mourners[0], text: tr('Ó, basa naša, kto nám bude hrať!', 'Oh, our bass, who will play for us now!') },
      { who: this.cast[1], text: tr('Amen. A komu vyschlo v hrdle?', 'Amen. And whose throat is dry?') }, { who: this.mourners[3], text: tr('Štyridsať dní bez muziky!', 'Forty days without music!') }, { who: this.cast[0], text: tr('Spievala pekne, len na vyššie tóny bola lenivá…', 'She sang nicely, only too lazy for the high notes…') },
    ];
  }

  public close(): void {
    super.close();
    this.mourners = [];
    this.buns = 0;
  }
}
