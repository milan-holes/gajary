import * as THREE from 'three';
import type { Vehicle } from '../entities/VehicleSystem';
import { tr } from '../i18n';
import type { PanelState } from '../ui/GamePanel';
import { Kit } from '../world/Kit';
import { lettering } from '../world/Lettering';
import { ACROSS, ALONG, CELL, LENGTH, PAY, PLOTS, PlotState, RIPE, WIDTH, fromPlot, toPlot, type Work } from './FieldRules';

interface Farm {
  cash: number;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'strip' | 'done'): void;
  track(event: string): void;
}

const NAMES: Record<Work, () => string> = { plough: () => tr('Orba', 'Ploughing'), sow: () => tr('Sejba', 'Sowing'), grow: () => tr('Rastie', 'Growing'), reap: () => tr('Žatva', 'Harvest') };
/** Soil after each kind of work, for the picture of the plot. */
const SOIL: Record<'stubble' | 'ploughed' | 'sown' | 'cut', [string, string]> = { stubble: ['#a8925a', '#93804c'], ploughed: ['#6b4a30', '#4f3421'], sown: ['#7f5d3f', '#6d4e34'], cut: ['#c0a764', '#a58d50'] };
const PX = 32;

/** What is seen of one plot: the soil as a painted sheet, and the corn on it. */
class Ground {
  public readonly group = new THREE.Group();
  private readonly canvas = document.createElement('canvas');
  private readonly picture: THREE.CanvasTexture;
  private readonly corn: THREE.InstancedMesh;
  private readonly colour = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private tall = -1;
  /** Strips already cut in this harvest. */
  private readonly cut = new Set<number>();

  constructor(private readonly state: PlotState, height: number) {
    const { plot } = state;
    [this.canvas.width, this.canvas.height] = [ALONG * PX, ACROSS * PX];
    for (let i = 0; i < ALONG * ACROSS; i++) this.paint(i, 'stubble');
    this.picture = new THREE.CanvasTexture(this.canvas);
    this.picture.colorSpace = THREE.SRGBColorSpace;
    this.picture.anisotropy = 8;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, WIDTH).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: this.picture, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    sheet.position.y = height + 0.05;
    sheet.receiveShadow = true;
    // Tufts of corn: thin stalks that lean apart, each with an ear at the top
    const pos: number[] = [], col: number[] = [];
    for (let k = 0; k < 14; k++) {
      const t = k * 2.4, r = 0.1 + ((k * 5) % 7) * 0.075, [c, s] = [Math.cos(t), Math.sin(t)], h = 0.8 + ((k * 3) % 5) * 0.05;
      const blade = (y0: number, y1: number, w0: number, w1: number, shade: number) => {
        const at = (y: number, w: number) => [c * (r + y * 0.12) - s * w, y, s * (r + y * 0.12) + c * w], [p, q, u, v] = [at(y0, -w0), at(y0, w0), at(y1, w1), at(y1, -w1)];
        pos.push(...p, ...q, ...u, ...p, ...u, ...v);
        for (let n = 0; n < 6; n++) col.push(shade, shade, shade * 0.9);
      };
      blade(0, h - 0.16, 0.022, 0.012, 0.72);
      blade(h - 0.2, h, 0.03, 0.012, 1.05);
    }
    const tuft = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tuft.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.corn = new THREE.InstancedMesh(tuft, this.colour, ALONG * ACROSS * 16);
    this.corn.position.y = height + 0.05;
    this.group.add(sheet, this.corn);
    this.group.position.set(plot.x, 0, plot.z);
    this.group.rotation.y = plot.yaw;
    this.grow(0);
  }

  public paint(strip: number, soil: keyof typeof SOIL): void {
    const c = this.canvas.getContext('2d')!, x = (strip % ALONG) * PX, y = Math.floor(strip / ALONG) * PX, [a, b] = SOIL[soil];
    c.fillStyle = a;
    c.fillRect(x, y, PX, PX);
    c.fillStyle = b;
    const step = soil === 'ploughed' ? 5 : 4;
    for (let k = 1; k < PX; k += step) c.fillRect(x, y + k, PX, soil === 'ploughed' ? 2.4 : 1.2);
    for (let k = 0; k < 14; k++) c.fillRect(x + ((strip * 13 + k * 23) % PX), y + ((strip * 7 + k * 11) % PX), 2, 1);
  }

  public paintAll(soil: keyof typeof SOIL): void {
    for (let i = 0; i < ALONG * ACROSS; i++) this.paint(i, soil);
    this.show();
  }

  public show(): void {
    this.picture.needsUpdate = true;
  }

  /** Corn as high as it has grown, `k` 0 … 1; what has been cut is gone. */
  public grow(k: number): void {
    if (Math.abs(k - this.tall) < 0.02 && k !== 0 && k !== 1) return;
    this.tall = k;
    if (k === 0) this.cut.clear();
    this.corn.visible = k > 0.03;
    this.colour.color.setRGB(0.42 + k * 0.62, 0.62 + k * 0.14, 0.22 + k * 0.12);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.corn.count; i++) {
      const strip = Math.floor(i / 16), n = i % 16, r = ((i * 7919) % 97) / 97;
      const x = ((strip % ALONG) + 0.5 - ALONG / 2) * CELL + ((n % 4) - 1.5) * (CELL / 4) + (r - 0.5) * 0.4, z = (Math.floor(strip / ALONG) + 0.5 - ACROSS / 2) * CELL + (Math.floor(n / 4) - 1.5) * (CELL / 4);
      const s = this.cut.has(strip) ? 0.0001 : 0.9 + r * 0.35;
      this.corn.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, r * 3), new THREE.Vector3(s, Math.max(0.0001, s * (0.08 + k * 0.92)), s)));
    }
    this.corn.instanceMatrix.needsUpdate = true;
    this.corn.computeBoundingSphere();
  }

  public mow(strip: number): void {
    this.cut.add(strip);
    const zero = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    for (let n = 0; n < 16; n++) this.corn.setMatrixAt(strip * 16 + n, zero);
    this.corn.instanceMatrix.needsUpdate = true;
  }

  public follow(work: Work, strip: number): void {
    this.paint(strip, work === 'plough' ? 'ploughed' : work === 'sow' ? 'sown' : 'cut');
    if (work === 'reap') this.mow(strip);
    this.show();
  }

  public finish(work: Work): void {
    this.paintAll(work === 'plough' ? 'ploughed' : work === 'sow' ? 'sown' : 'cut');
    if (work === 'reap') this.grow(0);
  }

  public get plotState(): PlotState {
    return this.state;
  }
}

/** Plough, seed drill and mower, pulled by the tractor; `z` runs backwards from the hitch. */
function implement(work: 'plough' | 'sow' | 'reap'): THREE.Group {
  const kit = new Kit(), g = kit.at(0, 0, 0), red = 0xb3202c, steel = 0x9aa0a4;
  g.bar([0, 0.55, 0.3], [0, 0.6, -0.7], 0.06, 0x2b2d31);
  if (work === 'plough') {
    g.box(3.4, 0.14, 0.14, 0, 0.62, -0.8, red);
    for (let i = 0; i < 5; i++) g.bar([-1.4 + i * 0.7, 0.62, -0.8], [-1.4 + i * 0.7, 0.05, -1.15 - i * 0.04], 0.05, red).box(0.36, 0.34, 0.05, -1.3 + i * 0.7, 0, -1.25, steel, 0.4, 0.6);
  } else if (work === 'sow') {
    g.box(3.5, 0.5, 0.6, 0, 0.75, -1.1, 0x2f7a3a).box(3.6, 0.05, 0.7, 0, 1.25, -1.1, 0x265f2f);
    for (let i = 0; i < 9; i++) g.bar([-1.5 + i * 0.375, 0.75, -1.1], [-1.5 + i * 0.375, 0.04, -1.45], 0.02, 0x2b2d31);
    for (const s of [-1.85, 1.85]) g.box(0.14, 0.7, 0.7, s, 0, -1.1, 0x1c1d20);
  } else {
    g.box(3.6, 0.75, 1.2, 0, 0.3, -1.4, 0xd9a01c).box(3.7, 0.1, 0.3, 0, 0.12, -0.7, steel);
    for (let i = 0; i < 6; i++) g.box(3.4, 0.04, 0.05, 0, 0.35 + Math.sin(i * 1.05) * 0.3, -0.6 + Math.cos(i * 1.05) * 0.3, red);
    for (const s of [-1.7, 1.7]) g.box(0.2, 0.6, 0.6, s, 0, -1.6, 0x1c1d20);
  }
  const group = new THREE.Group();
  group.add(kit.build(0, true));
  return group;
}

/** Work with the tractor on the fields behind Na Riadku. */
export class Fields {
  public readonly group = new THREE.Group();
  public readonly plots = PLOTS.map((p) => new PlotState(p));
  private grounds: Ground[] | null = null;
  private readonly tools: Record<'plough' | 'sow' | 'reap', THREE.Group>;
  /** The plot the player is on with a tractor. */
  private on: PlotState | null = null;
  private now = 0;
  private told = false;

  constructor(private readonly farm: Farm, private readonly height: (x: number, z: number) => number) {
    this.tools = { plough: implement('plough'), sow: implement('sow'), reap: implement('reap') };
    for (const t of Object.values(this.tools)) {
      t.visible = false;
      this.group.add(t);
    }
  }

  private build(): void {
    this.grounds = this.plots.map((s) => new Ground(s, this.height(s.plot.x, s.plot.z)));
    for (const g of this.grounds) this.group.add(g.group);
    for (const { plot } of this.plots) {
      const at = fromPlot(plot, LENGTH / 2 + 1.5, WIDTH / 2 + 1.2), kit = new Kit(), p = kit.at(at.x, at.z, plot.yaw);
      p.box(0.09, 1.9, 0.09, 0, 0, -0.06, 0x7a5636);
      lettering(this.group, p, [`POLE ${plot.id}`], 1.2, 0.4, 0, 1.45, 0, '#f4f1e8', '#3f5a2a');
      this.group.add(kit.build(1, true));
    }
  }

  public panel(): PanelState | null {
    const s = this.on;
    if (!s) return null;
    const share = Math.round(s.work === 'grow' ? s.growth(this.now) * 100 : s.share * 100), hours = Math.ceil((1 - s.growth(this.now)) * RIPE);
    return { title: `${tr('POLE', 'FIELD')} ${s.plot.id} — ${NAMES[s.work]()}`, line: `${share} %`, note: s.work === 'grow' ? tr(`Zrelé bude o ${hours} h — zatiaľ skús druhé pole`, `Ripe in ${hours} h — try the other field meanwhile`) : tr(`Prejdi traktorom celé pole • €${PAY[s.work]}`, `Drive the tractor over the whole field • €${PAY[s.work]}`) };
  }

  /** `now`: hours since the first game day. */
  public update(now: number, me: { x: number; z: number }, vehicle: Vehicle | null): void {
    this.now = now;
    const near = this.plots.some((s) => Math.hypot(s.plot.x - me.x, s.plot.z - me.z) < 420);
    this.group.visible = near;
    for (const s of this.plots) if (s.tick(now)) this.farm.banner(tr(`POLE ${s.plot.id} JE ZRELÉ!`, `FIELD ${s.plot.id} IS RIPE!`), tr('Sadni na traktor a poď na žatvu', 'Take the tractor and bring in the harvest'), 3200);
    for (const t of Object.values(this.tools)) t.visible = false;
    this.on = null;
    if (!near) return;
    if (!this.grounds) this.build();
    this.grounds!.forEach((g) => g.grow(g.plotState.growth(now)));
    if (!vehicle || vehicle.spec.kind !== 'tractor') return;
    const s = Math.sin(vehicle.yaw), c = Math.cos(vehicle.yaw);
    // The next plot decides what hangs on the tractor
    const state = this.plots.map((p) => { const { a, b } = toPlot(p.plot, vehicle.x, vehicle.z); return { p, d: Math.max(Math.abs(a) - LENGTH / 2, Math.abs(b) - WIDTH / 2) }; }).sort((p, q) => p.d - q.d)[0];
    if (state.d > 30) return;
    if (!this.told) {
      this.told = true;
      this.farm.banner(tr('PRÁCA NA POLI', 'FIELD WORK'), tr('Najprv orba, potom sejba, a keď obilie dozreje, žatva', 'Plough first, then sow, and harvest when the corn is ripe'), 4200);
    }
    if (state.d < 6) this.on = state.p;
    const { work } = state.p;
    if (work === 'grow') return;
    const tool = this.tools[work];
    tool.visible = true;
    tool.position.set(vehicle.x - s * 2, vehicle.y, vehicle.z - c * 2);
    tool.rotation.y = vehicle.yaw;
    if (vehicle.speed < 0.6) return;
    // The tool is as wide as a strip: whatever part of it is on a strip works there
    for (const side of [-1.3, 0, 1.3]) {
      const hit = state.p.drive(vehicle.x - s * 3.2 + c * side, vehicle.z - c * 3.2 - s * side, now);
      if (!hit) continue;
      const g = this.grounds![this.plots.indexOf(state.p)];
      if (!hit.finished) {
        g.follow(work, hit.strip);
        continue;
      }
      g.finish(work);
      this.farm.cash += PAY[work];
      this.farm.sound('done');
      this.farm.track(`field_${work}`);
      this.farm.banner(`${NAMES[work]().toUpperCase()} — ${tr('HOTOVO!', 'DONE!')}`, `+ €${PAY[work]} • ${work === 'plough' ? tr('teraz treba siať', 'now it needs sowing') : work === 'sow' ? tr('obilie dozreje asi o pol dňa', 'the corn will be ripe in about half a day') : tr('úroda je doma, môžeš orať znova', 'the harvest is in, you can plough again')}`, 3800);
      return;
    }
  }
}
