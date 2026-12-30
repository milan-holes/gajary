import * as THREE from 'three';
import type { Pedestrian, PlayerAndPeds } from '../../entities/PlayerAndPeds';
import { blob, join, paint } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import { button, el } from '../../ui/Dom';
import type { Table, TableWindow } from '../../ui/TableWindow';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { deed } from '../Standing';
import { COLOURS, DIALS, HIGH, LONGEST, MOST, PICTURES, SIZE, SPRAYING, WORDS, readTags, sees, tidyWords, wallAt, wordsOf, writeTags, type Tag } from './TagRules';

export interface SprayHost {
  readonly wantedLevel: number;
  /** 0 day … 1 night. */
  readonly night: number;
  /** Where the player looks, radians. */
  readonly yaw: number;
  addWanted(stars: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'shake' | 'spray' | 'beep'): void;
  track(event: string, data?: Record<string, string | number>): void;
}

const SEEN = 130, WIDE = 384, TALL = 192, PLANE = new THREE.PlaneGeometry(SIZE.w, SIZE.h);
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** One tag on a sheet of its own, with clear film round it. */
export function drawTag(c: HTMLCanvasElement, what: string, colour: number): void {
  const g = c.getContext('2d')!, main = COLOURS[colour], dark = main === 0x15181b, edge = dark ? '#f1f3f5' : '#14171a', words = wordsOf(what);
  [c.width, c.height] = [WIDE, TALL];
  g.lineJoin = g.lineCap = 'round';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let seed = [...what].reduce((n, s) => n * 31 + s.charCodeAt(0), 7) % 9973;
  const rnd = () => (seed = (seed * 137 + 71) % 9973) / 9973;
  // Mist round the letters
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.05 + rnd() * 0.16;
    g.fillStyle = hex(main);
    g.beginPath();
    g.arc(WIDE * (0.05 + rnd() * 0.9), TALL * (0.12 + rnd() * 0.76), 0.6 + rnd() * 1.8, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  const both = (path: () => void, w = 13) => {
    path();
    g.strokeStyle = edge;
    g.lineWidth = w;
    g.stroke();
    g.fillStyle = hex(main);
    g.fill();
  };
  if (words !== null) {
    const letters = [...words];
    let size = 116;
    const set = () => { g.font = `900 ${size}px 'Arial Black', 'Barlow Semi Condensed', Impact, sans-serif`; };
    for (set(); size > 22 && g.measureText(words).width > WIDE - 44; size -= 3) set();
    let x = (WIDE - g.measureText(words).width) / 2;
    const at = letters.map((l) => { const w = g.measureText(l).width, p = { l, x: x + w / 2, y: TALL * 0.48 + (rnd() - 0.5) * size * 0.16, turn: (rnd() - 0.5) * 0.2 }; x += w; return p; });
    for (const pass of [0, 1, 2]) for (const p of at) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.turn);
      if (pass === 0) {
        g.strokeStyle = edge;
        g.lineWidth = size * 0.2;
        g.strokeText(p.l, 0, 0);
      } else if (pass === 1) {
        g.fillStyle = hex(main);
        g.fillText(p.l, 0, 0);
      } else {
        // Light on the upper left of each letter
        g.beginPath();
        g.rect(-size, -size, size * 2, size * 0.86);
        g.clip();
        g.globalAlpha = 0.3;
        g.fillStyle = '#ffffff';
        g.fillText(p.l, 0, 0);
      }
      g.restore();
    }
  } else {
    const X = WIDE / 2, Y = TALL / 2;
    const poly = (pts: number[][]) => () => { g.beginPath(); pts.forEach(([a, b]) => g.lineTo(X + a, Y + b)); g.closePath(); };
    const dot = (x: number, y: number, r: number, style: string) => { g.fillStyle = style; g.beginPath(); g.arc(X + x, Y + y, r, 0, 7); g.fill(); };
    if (what === 'crown') {
      both(poly([[-82, 52], [-96, -44], [-46, 2], [0, -68], [46, 2], [96, -44], [82, 52]]));
      for (const [a, b] of [[-96, -44], [0, -68], [96, -44]]) dot(a, b, 11, edge);
    } else if (what === 'heart') both(() => {
      g.beginPath();
      g.moveTo(X, Y + 74);
      g.bezierCurveTo(X - 130, Y - 10, X - 78, Y - 96, X, Y - 34);
      g.bezierCurveTo(X + 78, Y - 96, X + 130, Y - 10, X, Y + 74);
      g.closePath();
    });
    else if (what === 'beer') {
      g.strokeStyle = edge;
      g.lineWidth = 14;
      g.strokeRect(X + 40, Y - 26, 40, 58);
      both(poly([[-46, 74], [-46, -34], [46, -34], [46, 74]]));
      for (const [a, b, r] of [[-36, -42, 21], [-4, -52, 25], [32, -42, 21]]) { dot(a, b, r + 6, edge); }
      for (const [a, b, r] of [[-36, -42, 21], [-4, -52, 25], [32, -42, 21]]) dot(a, b, r, '#ffffff');
    } else {
      both(() => { g.beginPath(); g.ellipse(X, Y + 6, 78, 66, 0, 0, 7); });
      for (const s of [-1, 1]) both(poly([[s * 40, -48], [s * 74, -78], [s * 70, -30]]), 10);
      dot(-28, -14, 8, edge);
      dot(28, -14, 8, edge);
      g.strokeStyle = edge;
      g.lineWidth = 8;
      g.beginPath();
      g.ellipse(X, Y + 24, 30, 21, 0, 0, 7);
      g.stroke();
      dot(-11, 24, 6, edge);
      dot(11, 24, 6, edge);
    }
  }
  // It always runs a little
  for (let i = 0; i < 4; i++) {
    const x = WIDE * (0.18 + rnd() * 0.64), l = 14 + rnd() * 40;
    g.strokeStyle = hex(main);
    g.lineWidth = 2.5 + rnd() * 2;
    g.beginPath();
    g.moveTo(x, TALL * 0.66);
    g.lineTo(x, TALL * 0.66 + l);
    g.stroke();
  }
}

/** The spray can from the backpack: what one paints stays on the wall, and whoever sees it calls the police. */
export class Tags implements Table {
  public readonly group = new THREE.Group();
  private readonly tags: Tag[];
  private readonly shown = new Map<Tag, THREE.Mesh>();
  private readonly sheets = new Map<string, THREE.MeshLambertMaterial>();
  private readonly can: THREE.Mesh;
  private what: string = `=${WORDS[0]}`;
  private colour = 0;
  private own = '';
  private work: { tag: Tag; t: number; mesh: THREE.Mesh; hiss: number } | null = null;
  private caller: { p: Pedestrian; left: number; beeps: number } | null = null;
  private wait = 0;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly window: TableWindow, private readonly host: SprayHost) {
    this.tags = readTags(settings.tags);
    this.can = new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.03, 0.03, 0.15, 12), 0xd6dade), paint(new THREE.CylinderGeometry(0.0305, 0.0305, 0.07, 12).translate(0, -0.01, 0), 0xffffff), paint(new THREE.CylinderGeometry(0.014, 0.026, 0.02, 10).translate(0, 0.085, 0), 0x9aa1a7), blob(0.011, 0.014, 0.011, [0, 0.105, 0], 0xf8f9fa)]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.can.position.set(0, -0.3, 0.02);
    this.can.rotation.x = Math.PI / 2;
    this.can.visible = false;
  }

  public get title(): string {
    return tr('Spreje', 'Spray cans');
  }

  public get count(): number {
    return this.tags.length;
  }

  public draw(body: HTMLElement): void {
    const pick = (what: string) => { this.what = what; this.window.draw(); }, grid = el('div', 'spray-grid');
    const sheet = (what: string, id: string, label: string) => {
      const b = button(`spray-${id}`, `spray-tag${what === this.what ? ' on' : ''}`, '', () => pick(what)), c = document.createElement('canvas');
      drawTag(c, what, this.colour);
      b.append(c);
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', String(what === this.what));
      return b;
    };
    const names: Record<string, string> = { crown: tr('koruna', 'crown'), heart: tr('srdce', 'heart'), beer: tr('pivo', 'beer'), pig: tr('prasa', 'pig') };
    WORDS.forEach((w, i) => grid.append(sheet(`=${w}`, `word-${i}`, w)));
    PICTURES.forEach((p) => grid.append(sheet(p, p, names[p])));
    const words = el('input', 'spray-own');
    Object.assign(words, { id: 'spray-own', type: 'text', maxLength: LONGEST, value: this.own, autocomplete: 'off', spellcheck: false, placeholder: tr('Vlastný nápis', 'Your own words') });
    words.setAttribute('aria-label', tr('Vlastný nápis', 'Your own words'));
    words.addEventListener('change', () => {
      this.own = tidyWords(words.value);
      if (this.own) pick(`=${this.own}`);
    });
    if (this.own) grid.append(sheet(`=${this.own}`, 'mine', this.own));
    const paints = el('div', 'spray-paints');
    COLOURS.forEach((c, i) => {
      const b = button(`spray-paint-${i}`, `spray-paint${i === this.colour ? ' on' : ''}`, '', () => { this.colour = i; this.window.draw(); });
      b.style.background = hex(c);
      b.setAttribute('aria-label', `${tr('farba', 'paint')} ${i + 1}`);
      b.setAttribute('aria-pressed', String(i === this.colour));
      paints.append(b);
    });
    body.append(el('p', 'hint', tr('Postav sa k stene domu. Čo nastriekaš, to na nej ostane. Kto ťa uvidí, volá políciu.', 'Stand at the wall of a house. What you spray stays there. Whoever sees you calls the police.')), paints, grid, words,
      button('spray-go', 'mini-btn go wide', tr('Striekať', 'Spray'), () => {
        this.own = tidyWords(words.value);
        this.window.close();
        this.spray();
      }));
  }

  public left(): void {
    // The choice stays for the next wall
  }

  /** The wall in front of the player, or why there is none. */
  private wall(): Tag | string {
    const s = this.peds.state, me = { x: s.x, z: s.z }, b = this.world.index.nearestBuilding(s.x, s.z, 3.2);
    const none = tr('Tu nie je stena. Postav sa čelom k domu.', 'There is no wall here. Stand facing a house.');
    if (!b || this.world.roomAt(s.x, s.z)) return none;
    const w = wallAt(me, this.host.yaw, b.pts) ?? wallAt(me, s.yaw, b.pts);
    if (!w) return none;
    if (b.kind === 'church' || b.kind === 'chapel') return tr('Na kostol nie. Toto ani v Gajaroch nikto neurobí.', 'Not on the church. Nobody would do that, not even in Gajary.');
    const nx = Math.sin(w.yaw), nz = Math.cos(w.yaw), y = this.world.floorHeight(s.x, s.z) + HIGH;
    // Is something solid really there, at the middle and at both ends? A model of its own may stand behind the outline of the map
    for (const u of [0, -0.75, 0.75]) if (!this.world.resolveCircleCollision(w.x + nx * 0.25 + nz * u, w.z + nz * 0.25 - nx * u, 0.35).hit) return none;
    // The plaster lies on the outline; the plinth, which stands out, ends below the paint
    const out = 0.05;
    return { x: w.x + nx * out, y, z: w.z + nz * out, yaw: w.yaw, what: this.what, colour: this.colour };
  }

  public spray(): void {
    if (this.work || this.peds.act || this.peds.carrying) return;
    const tag = this.wall(), s = this.peds.state;
    if (typeof tag === 'string') return this.host.banner(tr('KAM CHCEŠ STRIEKAŤ?', 'SPRAY WHERE?'), tag, 2400);
    s.yaw = tag.yaw + Math.PI;
    this.peds.act = { left: SPRAYING, pose: (body, time) => body.chalk(time * 1.3) };
    (this.can.material as THREE.MeshLambertMaterial).color.setHex(COLOURS[this.colour]);
    this.peds.figure.attach('foreR', this.can);
    this.can.visible = true;
    const mesh = this.sheet(tag);
    mesh.material = (mesh.material as THREE.MeshLambertMaterial).clone();
    (mesh.material as THREE.MeshLambertMaterial).opacity = 0;
    this.group.add(mesh);
    this.work = { tag, t: 0, mesh, hiss: 0.5 };
    this.host.sound('shake');
  }

  private sheet(t: Tag): THREE.Mesh {
    const key = `${t.what}|${t.colour}`;
    let m = this.sheets.get(key);
    if (!m) {
      const c = document.createElement('canvas');
      drawTag(c, t.what, t.colour);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      m = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      this.sheets.set(key, m);
    }
    const mesh = new THREE.Mesh(PLANE, m);
    mesh.position.set(t.x, t.y, t.z);
    mesh.rotation.y = t.yaw;
    mesh.receiveShadow = true;
    return mesh;
  }

  private stopped(): void {
    const { work } = this;
    this.work = null;
    this.can.visible = false;
    this.can.removeFromParent();
    if (!work) return;
    work.mesh.removeFromParent();
    (work.mesh.material as THREE.Material).dispose();
  }

  private finish(tag: Tag): void {
    const { host } = this;
    this.stopped();
    // Over what is there already
    const under = this.tags.filter((t) => Math.hypot(t.x - tag.x, t.z - tag.z) < 0.9 && Math.cos(t.yaw - tag.yaw) > 0.9);
    for (const t of under) this.tags.splice(this.tags.indexOf(t), 1);
    this.tags.push(tag);
    while (this.tags.length > MOST) this.tags.shift();
    setSettings({ tags: writeTags(this.tags) });
    this.wait = 0;
    host.track('tag');
    const seen = this.witness();
    if (!seen) return host.banner(tr('HOTOVO', 'DONE'), tr('Nikto ťa nevidel. Umenie prežije všetkých.', 'Nobody saw you. Art outlives us all.'), 2600);
    if (seen.role === 'officer') {
      deed('spray');
      host.addWanted(Math.max(2, host.wantedLevel));
      this.peds.speak(seen, tr('To myslíte vážne? Priamo pred nami?', 'Are you serious? Right in front of us?'));
      return host.banner(tr('PRIAMO PRED HLIADKOU!', 'RIGHT IN FRONT OF THE PATROL!'), tr('Odvaha alebo dioptrie?', 'Courage, or time for glasses?'), 2600);
    }
    this.caller = { p: seen, left: DIALS, beeps: 3 };
    this.peds.speak(seen, SHOUTS()[Math.floor(Math.random() * 5)]);
    this.peds.manners.do(seen, 'call');
    host.banner(tr('NIEKTO ŤA VIDEL!', 'SOMEBODY HAS SEEN YOU!'), tr('Už vyťahuje telefón…', 'They are getting out their phone…'), 2200);
  }

  /** Who has seen it: officers first, then whoever stands nearest. */
  private witness(): Pedestrian | null {
    const me = this.peds.state, { index } = this.world;
    const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
      for (let i = 1; i < n; i++) if (index.buildingAt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
      return true;
    };
    const all = [...this.peds.everybody()].filter((p) => p.knockedDown <= 0 && p.mood !== 'asleep' && p.role !== 'drunk' && sees(p, me, this.host.night, clear));
    const far = (p: Pedestrian) => Math.hypot(p.x - me.x, p.z - me.z) - (p.role === 'officer' ? 100 : 0);
    return all.sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  public update(dt: number, me: { x: number; z: number }): void {
    const { work, caller, host } = this;
    if (work) {
      work.t += dt;
      // Whoever walks off has painted nothing
      if (!this.peds.act && work.t < SPRAYING - 0.1) this.stopped();
      else {
        (work.mesh.material as THREE.MeshLambertMaterial).opacity = Math.max(0, Math.min(1, (work.t - 0.5) / (SPRAYING - 0.8)));
        if ((work.hiss -= dt) <= 0) {
          work.hiss = 0.42;
          host.sound('spray');
        }
        if (work.t >= SPRAYING) this.finish(work.tag);
      }
    }
    if (caller) {
      caller.left -= dt;
      if (caller.p.knockedDown > 0 || caller.p.gone) {
        this.caller = null;
        host.banner(tr('NEDOVOLAL SA', 'THE CALL IS OFF'), tr('Telefón leží v tráve. Teraz máš na krku dve veci.', 'The phone is lying in the grass. Now you have two things on your conscience.'), 2400);
      } else if (caller.left <= 0) {
        this.caller = null;
        deed('spray');
        host.addWanted(Math.max(1, host.wantedLevel));
        host.track('tag_reported');
        host.banner(tr('NIEKTO VOLÁ POLÍCIU!', 'SOMEBODY IS CALLING THE POLICE!'), tr('„Nejaký umelec nám maľuje po dome!“', '"Some artist is painting on our house!"'), 2600);
      } else if (caller.left < caller.beeps) {
        caller.beeps--;
        host.sound('beep');
      }
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.6;
    for (const t of this.tags) {
      const near = Math.hypot(t.x - me.x, t.z - me.z) < SEEN, mesh = this.shown.get(t);
      if (near && !mesh) {
        const m = this.sheet(t);
        this.shown.set(t, m);
        this.group.add(m);
      } else if (!near && mesh) this.drop(t);
    }
    for (const t of this.shown.keys()) if (!this.tags.includes(t)) this.drop(t);
  }

  private drop(t: Tag): void {
    this.shown.get(t)?.removeFromParent();
    this.shown.delete(t);
    const key = `${t.what}|${t.colour}`;
    if ([...this.shown.keys()].some((o) => `${o.what}|${o.colour}` === key)) return;
    const m = this.sheets.get(key);
    m?.map?.dispose();
    m?.dispose();
    this.sheets.delete(key);
  }
}

const SHOUTS = (): string[] => [
  tr('Hej! To je čerstvá fasáda!', 'Hey! That is fresh plaster!'), tr('Ja ťa vidím! A mám kredit!', 'I can see you! And I have credit on my phone!'), tr('Ježišmária, vandal!', 'Jesus Mary, a vandal!'),
  tr('Aspoň keby to bolo rovno!', 'If only it were straight at least!'), tr('Volám Policajný zbor! Aj tvojej mame!', 'I am calling the police! And your mum!'),
];
