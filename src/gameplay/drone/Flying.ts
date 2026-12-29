import * as THREE from 'three';
import type { PlayerAndPeds } from '../../entities/PlayerAndPeds';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { setSettings, settings, touchOn } from '../../settings';
import { el } from '../../ui/Dom';
import { rich } from '../../ui/Rich';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { Drone, DRONE, PHOTO, type Sticks, viewed, VIEWS } from './DroneRules';

export interface DroneHost {
  cash: number;
  readonly windy: number;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'crash' | 'shutter' | 'done' | 'beep'): void;
  /** The hum of the four rotors: volume and effort 0 … 1. */
  hum(volume: number, effort: number): void;
  track(event: string, data?: Record<string, string | number>): void;
}

const REPAIR = 40;
/** Seconds a picture just taken stays on the screen. */
const SHOWN = 2.5;
const HECKLES = (): string => {
  const all = [
    tr('Zas ten dron! Mám prádlo na šnúre!', 'That drone again! My washing is on the line!'),
    tr('Jano, dones vzduchovku!', 'Jano, fetch the airgun!'),
    tr('Čo mi pozeráš do dvora?!', 'What are you looking at in my yard?!'),
    tr('To je z úradu. Rátajú čierne stavby.', 'That is from the office. They are counting the illegal sheds.'),
    tr('Usmej sa, stará, sme na internete!', 'Smile, old girl, we are on the internet!'),
    tr('Sliepky mi nenesú pre teba!', 'My hens have stopped laying because of you!'),
  ];
  return all[Math.floor(Math.random() * all.length)];
};

function model(): { mesh: THREE.Group; rotors: THREE.Mesh[] } {
  const mesh = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), arms: THREE.BufferGeometry[] = [];
  const at = [[-0.13, 0.1], [0.13, 0.1], [-0.13, -0.11], [0.13, -0.11]];
  for (const [x, z] of at) arms.push(stick([x * 0.2, 0, z * 0.3], [x, 0.015, z], 0.012, 0.008, 0x54595e), stick([x, 0.005, z], [x, 0.04, z], 0.014, 0.012, 0x24272b));
  const body = new THREE.Mesh(join([blob(0.045, 0.03, 0.095, [0, 0, 0], 0xb9bec2, 10), blob(0.02, 0.02, 0.02, [0, -0.02, 0.095], 0x111214, 8), ...arms]), mat);
  body.castShadow = true;
  const rotors = at.map(([x, z]) => {
    const r = new THREE.Mesh(join([paint(new THREE.BoxGeometry(0.17, 0.002, 0.014), 0x1b1d20)]), mat);
    r.position.set(x, 0.045, z);
    return r;
  });
  mesh.add(body, ...rotors);
  mesh.visible = false;
  return { mesh, rotors };
}

/** The player's drone: taking off, the picture from its camera, photos for the municipality, and what people below think of it. */
export class Flying {
  public readonly drone: Drone;
  private phase: 'off' | 'start' | 'air' = 'off';
  private t = 0;
  private readonly shape = model();
  private readonly osd = document.getElementById('drone-osd')!;
  private readonly texts = new Map<string, HTMLElement>();
  private flash = 0;
  private shutter = false;
  /** Seconds the last picture is still shown. */
  private seen = 0;
  /** The sticks were let go since the drone was called back: only then does touching them stop it. */
  private loose = false;
  private quiet = 3;
  private hp = 100;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly host: DroneHost, group: THREE.Group) {
    this.drone = new Drone({ top: (x, z) => this.top(x, z) });
    group.add(this.shape.mesh);
    for (const id of ['left', 'right', 'goal', 'keys', 'note']) {
      const e = el('div', `osd-${id}`);
      this.texts.set(id, e);
      this.osd.append(e);
    }
  }

  public get on(): boolean {
    return this.phase !== 'off';
  }

  /** The picture comes from the drone now. */
  public get filming(): boolean {
    return this.phase === 'air';
  }

  private top(x: number, z: number): number {
    const w = this.world, b = w.index.buildingAt(x, z, 0.3), ground = Math.max(0, w.hill(x, z));
    // The tower of the church stands at its western end and is far higher than the nave (lidar survey)
    if (b?.kind === 'church') return Math.max(b.h + 5, w.towerAt(x, z));
    return b ? b.h + (b.roof === 'flat' ? 0.4 : 2) : ground;
  }

  public launch(): boolean {
    if (this.on) {
      this.land();
      return true;
    }
    const { state } = this.peds;
    if (this.world.roomAt(state.x, state.z) || this.peds.depth > 0.1) {
      this.host.banner('DRON', tr('Pod strechou sa nelieta.', 'No flying under a roof.'), 1800);
      return false;
    }
    this.phase = 'start';
    this.t = 0;
    this.hp = state.hp;
    this.drone.launch(state.x + Math.sin(state.yaw) * 1.4, state.y, state.z + Math.cos(state.yaw) * 1.4);
    this.shape.mesh.visible = true;
    this.host.track('drone');
    return true;
  }

  /** F or X, or its button: back by itself. Once more, and it stays where it is, as long as the battery lets it. */
  public land(): void {
    if (this.phase === 'start') this.end();
    else if (this.on) {
      const { drone: d } = this;
      d.homing = !d.homing || d.battery <= d.needs;
      this.loose = false;
    }
  }

  private end(): void {
    this.phase = 'off';
    this.shape.mesh.visible = false;
    this.osd.classList.add('hidden');
    this.forget();
    this.peds.watch = null;
    this.host.hum(0, 0);
  }

  /** Puts the small copy of the last picture away. */
  private forget(): void {
    this.shutter = false;
    this.seen = 0;
    this.osd.querySelector('.osd-photo')?.remove();
  }

  public photo(): void {
    if (!this.filming) return;
    this.shutter = true;
    this.flash = 1;
    this.host.sound('shutter');
  }

  /** Called right after a frame has been drawn: the picture is what the canvas shows at this moment. */
  public drawn(canvas: HTMLCanvasElement, camera: THREE.Camera): void {
    if (!this.shutter) return;
    this.shutter = false;
    const c = el('canvas', 'osd-photo'), k = 220 / canvas.width;
    c.width = 220;
    c.height = Math.round(canvas.height * k);
    c.getContext('2d')?.drawImage(canvas, 0, 0, c.width, c.height);
    this.osd.querySelector('.osd-photo')?.remove();
    this.osd.append(c);
    this.seen = SHOWN;
    const id = viewed(this.drone, camera.getWorldDirection(new THREE.Vector3())), had = settings.aerials.split(',').filter(Boolean);
    if (!id || had.includes(id)) return;
    const v = VIEWS.find((q) => q.id === id)!, all = had.length + 1 === VIEWS.length, euros = PHOTO.euros + (all ? PHOTO.all : 0);
    setSettings({ aerials: [...had, id].join(',') });
    this.host.cash += euros;
    this.host.sound('done');
    this.host.track('drone_photo', { view: id });
    this.host.banner(tr('PEKNÁ FOTKA!', 'A GOOD PICTURE!'), all ? `${tr('Obec má celý kalendár', 'The municipality has its whole calendar')} • + €${euros}` : `${tr(v.sk, v.en)} — ${tr('do obecného kalendára', 'for the municipal calendar')} ${had.length + 1}/${VIEWS.length} • + €${euros}`, 3200);
  }

  /** `sticks` come from the player's keys, `yaw` from the look. `free`: on foot, on the feet, nothing else to do. */
  public update(dt: number, sticks: Sticks, yaw: number, free: boolean): void {
    if (this.phase === 'off') return;
    const { drone: d, shape } = this, { state } = this.peds;
    this.t += dt;
    if (!free || state.hp < this.hp - 1) {
      if (this.filming) this.host.banner(tr('DRON SA VRÁTIL', 'THE DRONE HAS RETURNED'), tr('Teraz máš iné starosti', 'You have other worries now'), 2000);
      return this.end();
    }
    this.hp = state.hp;
    for (const r of shape.rotors) r.rotation.y += dt * 55;
    if (this.phase === 'start') {
      // Up from the ground in front of the pilot, seen with one's own eyes
      const k = Math.min(1, Math.max(0, this.t - 0.4) / 1.3);
      shape.mesh.position.set(d.x, state.y + 0.05 + k * k * (3 - 2 * k) * 2.2, d.z);
      shape.mesh.rotation.y = state.yaw;
      this.host.hum(Math.min(1, this.t * 2) * 0.8, 0.6);
      if (this.t < 1.9) return;
      this.phase = 'air';
      shape.mesh.visible = false;
      this.osd.classList.remove('hidden');
      this.host.banner('DRON', touchOn()
        ? tr('Páčka letí, prst otáča kameru. Vpravo sú šípky hore a dole, fotka a návrat ku tebe.', 'The stick flies, a finger turns the camera. On the right: up, down, photo and back to you.')
        : tr('[W] [A] [S] [D] let, myš otáča kameru, [Shift] rýchlo. Ostatné klávesy sú dole.', '[W] [A] [S] [D] fly, the mouse turns the camera, [Shift] fast. The other keys are shown below.'), 6500);
      return;
    }
    d.wind = this.host.windy;
    const moving = Math.hypot(sticks.ahead, sticks.side, sticks.up) > 0.2;
    if (!moving) this.loose = true;
    if (d.homing && moving && this.loose && d.battery > d.needs) d.homing = false;
    for (const e of d.update(dt, sticks, yaw)) {
      if (e === 'crash') {
        const cost = Math.min(this.host.cash, REPAIR);
        this.host.cash -= cost;
        this.host.sound('crash');
        this.host.track('drone_crash');
        this.host.banner(tr('DRON V TROSKÁCH!', 'DRONE WRECKED!'), `${tr('Nové vrtule a ospravedlnenie susedovi', 'New propellers and an apology to the neighbour')} • − €${cost}`, 3000);
        return this.end();
      }
      if (e === 'landed') {
        this.host.sound('beep');
        return this.end();
      }
      this.host.sound('beep');
    }
    this.peds.watch = { x: d.x, z: d.z };
    this.host.hum(0.35, Math.min(1, 0.4 + d.speed / 25 + Math.max(0, d.vy) / 14));
    this.show(dt);
    // Low over somebody's head it does not go unnoticed
    if ((this.quiet -= dt) > 0 || d.y > 16) return;
    this.quiet = this.peds.call(d.x, d.z, 17, HECKLES(), 3.4) ? 5 + Math.random() * 5 : 0.7;
  }

  private show(dt: number): void {
    const { drone: d } = this, had = settings.aerials.split(',');
    const put = (id: string, text: string) => { const e = this.texts.get(id)!; if (e.dataset.now !== text) rich(e, (e.dataset.now = text)); };
    const mins = Math.floor(d.battery / 60), secs = String(Math.floor(d.battery % 60)).padStart(2, '0');
    put('left', `${tr('výška', 'height')} ${Math.round(d.y)} m   ${tr('od teba', 'from you')} ${Math.round(d.away)} m   ${Math.round(d.speed * 3.6)} km/h`);
    put('right', `${tr('batéria', 'battery')} ${mins}:${secs}   ${tr('signál', 'signal')} ${d.away > DRONE.range ? 0 : d.away > DRONE.weak ? 1 : d.away > DRONE.weak * 0.6 ? 2 : 3}/3`);
    const next = VIEWS.filter((v) => !had.includes(v.id));
    put('goal', next.length ? `${tr('Obec chce fotku', 'The municipality wants a picture')}: ${next.slice(0, 3).map((v) => tr(v.sk, v.en)).join(', ')}` : '');
    put('keys', touchOn() ? '' : `[Space] ${tr('hore', 'up')}   [Q] ${tr('dole', 'down')}   [L] ${tr('fotka', 'photo')}   [F] ${d.homing ? tr('ostať tu', 'stay here') : tr('späť ku mne', 'back to me')}`);
    put('note', d.homing ? tr('Dron sa vracia ku tebe', 'The drone is coming back to you') : d.away > DRONE.weak ? tr('Slabý signál — vráť sa bližšie', 'Weak signal — come back closer') : d.battery < DRONE.low ? tr('Slabá batéria', 'Low battery') : '');
    this.osd.classList.toggle('alarm', d.homing || d.away > DRONE.weak || d.battery < DRONE.low);
    if (this.seen > 0 && (this.seen -= dt) <= 0) this.forget();
    this.flash = Math.max(0, this.flash - dt * 3);
    this.osd.style.setProperty('--flash', String(this.flash * 0.7));
  }

  /** The picture: `pitch` is the same as that of the camera behind the player, down positive. */
  public film(camera: THREE.PerspectiveCamera, yaw: number, pitch: number): void {
    const { drone: d } = this, down = THREE.MathUtils.clamp(pitch, -0.35, 1.52), c = Math.cos(down);
    if (camera.fov !== 62 || camera.near !== 0.3) {
      camera.fov = 62;
      camera.near = 0.3;
      camera.updateProjectionMatrix();
    }
    camera.position.set(d.x, d.y, d.z);
    camera.lookAt(d.x + Math.sin(yaw) * c, d.y - Math.sin(down), d.z + Math.cos(yaw) * c);
    // Leaning into the way it goes; the gimbal takes out most of it
    const side = d.vx * Math.cos(yaw) - d.vz * Math.sin(yaw);
    camera.rotateZ(side * 0.0035);
  }
}
