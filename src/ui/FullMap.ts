import type { Icon } from './Icons';
import { picture, rich, stamp } from './Rich';
import type { Estate } from '../gameplay/Home';
import { LENGTH, PLOTS, WIDTH, fromPlot } from '../gameplay/FieldRules';
import { tr } from '../i18n';
import { TOWNS, townOf } from '../towns';
import { touchOn } from '../settings';
import type { GajaryMapData, MapBounds } from '../types';
import type { Addresses } from '../world/Addresses';
import { LAP, TRACK_WIDTH } from '../world/Autocross';
import type { Goal, Navigator } from '../gameplay/Navigator';
import { around, partAt, partsOf, within } from '../world/Bounds';
import { MapView } from './MapView';

interface Spot { x: number; z: number }
export interface MapHost {
  me: () => Spot;
  others: () => (Spot & { name: string; colour: string })[];
  feast: () => (Spot & { icon: Icon; name: string }) | null;
  /** The way to an address, and how to ask for one or give it up. */
  nav: Navigator;
  navigate: (goal: Goal | null) => void;
  /** Places the player has noted down as wrong. */
  findings: () => Spot[];
  /** Where tall weeds pay. */
  weeds: () => Spot[];
  /** Places for sale, and those the player has bought. */
  estates: () => Estate[];
  travel: (x: number, z: number, label: string, yaw?: number) => void;
}

const CLAY = '#a2622f', TRAM = '#d8574c', PAPER = '#1d2122';
/** Kinds of places named from the start; the others appear closer up. */
const KEY = new Set(['barber', 'harbour', 'autocross', 'church', 'restaurant', 'pub', 'car_repair', 'stadium', 'bunker', 'post_office', 'fire_station']);
/** Pixels per metre from which on house numbers can be read, and all places are named. */
const NUMBERS = 2.4, ALL = 1.5;

/** The big map: drag it, zoom with the wheel, two fingers or the buttons, tap for the way there, look for a street and house number. */
export class FullMap {
  private readonly modal = document.getElementById('fullmap-modal')!;
  private readonly canvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly search = document.getElementById('map-search') as HTMLInputElement;
  private readonly view: MapView;
  private readonly labels: { name: string; x: number; z: number; angle: number; length: number }[] = [];
  private part: MapBounds;
  private readonly world: MapBounds;
  private readonly fingers = new Map<number, { x: number; y: number }>();
  /** Pixels the finger has gone since it came down: a tap or a drag. */
  private gone = 0;
  private pinched = false;
  private drawing = 0;

  constructor(private readonly map: GajaryMapData, private readonly addresses: Addresses, private readonly host: MapHost) {
    this.part = map.meta.bounds;
    this.world = around(partsOf(map.meta));
    this.view = new MapView(this.part);
    this.nameStreets();
    this.legend();
    this.bind();
  }

  public isOpen(): boolean {
    return !this.modal.classList.contains('hidden');
  }

  public toggle(): void {
    if (this.isOpen()) return this.close();
    this.modal.classList.remove('hidden');
    const me = this.host.me(), part = partAt(this.map.meta, me.x, me.z);
    this.size();
    // The part one looked at last time stays, unless the player is in another part of the world by now
    if (this.host.nav.goal) this.route();
    else if (part !== this.part) this.view.fit((this.part = part));
    this.legend();
    this.redraw();
  }

  public close(): void {
    this.modal.classList.add('hidden');
    this.fingers.clear();
    this.search.blur();
  }

  /** The language has changed. */
  public translate(): void {
    this.legend();
    if (this.isOpen()) this.redraw();
  }

  private size(): void {
    const box = this.canvas.getBoundingClientRect(), sharp = Math.min(2, window.devicePixelRatio || 1);
    if (box.width < 10) return;
    [this.view.w, this.view.h] = [box.width, box.height];
    const [w, h] = [Math.round(box.width * sharp), Math.round(box.height * sharp)];
    if (this.canvas.width !== w || this.canvas.height !== h) [this.canvas.width, this.canvas.height] = [w, h];
  }

  private bind(): void {
    const { canvas, view } = this, at = (e: MouseEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const zoom = (k: number, x?: number, y?: number) => {
      // Further out than one part: everything from the river to the shooting range
      if (k < 1 && view.zoom <= 1.001 && this.part !== this.world) view.fit((this.part = this.world));
      else view.zoomBy(k, x, y);
      this.redraw();
    };
    document.getElementById('btn-close-map')!.addEventListener('click', () => this.close());
    document.getElementById('map-in')!.addEventListener('click', () => zoom(1.6));
    document.getElementById('map-out')!.addEventListener('click', () => zoom(1 / 1.6));
    document.getElementById('map-me')!.addEventListener('click', () => {
      const me = this.host.me();
      if (!within(this.part, me.x, me.z)) view.fit((this.part = partAt(this.map.meta, me.x, me.z)));
      view.show(me.x, me.z, 3);
      this.redraw();
    });
    window.addEventListener('resize', () => {
      if (!this.isOpen()) return;
      this.size();
      this.redraw();
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = at(e);
      zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0028), p.x, p.y);
    }, { passive: false });
    canvas.addEventListener('pointerdown', (e) => {
      if (this.fingers.size === 0) [this.gone, this.pinched] = [0, false];
      this.fingers.set(e.pointerId, at(e));
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const from = this.fingers.get(e.pointerId);
      if (!from) return;
      const to = at(e), other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      this.fingers.set(e.pointerId, to);
      if (other) {
        this.pinched = true;
        const before = Math.hypot(from.x - other.x, from.y - other.y), now = Math.hypot(to.x - other.x, to.y - other.y);
        view.pan((to.x - from.x) / 2, (to.y - from.y) / 2);
        if (before > 5) view.zoomBy(now / before, (to.x + other.x) / 2, (to.y + other.y) / 2);
      } else {
        this.gone += Math.hypot(to.x - from.x, to.y - from.y);
        // A tap is never perfectly still
        if (this.gone > 6) view.pan(to.x - from.x, to.y - from.y);
      }
      this.redraw();
    });
    const up = (e: PointerEvent) => void this.fingers.delete(e.pointerId);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', (e) => {
      if (this.gone > 6 || this.pinched) return;
      const p = at(e), w = view.world(p.x, p.y);
      // A tap on the sign of a house for sale leads to its door, not to the street behind the sign
      const sale = this.host.estates().find((q) => Math.abs(view.px(q.x) - p.x) < 60 && p.y - view.py(q.z) > -34 && p.y - view.py(q.z) < 9 && within(this.part, q.x, q.z));
      this.host.navigate(sale ? { x: sale.x, z: sale.z, label: tr(sale.sk, sale.en) } : this.host.nav.describe(w.x, w.z));
      this.legend();
      this.redraw();
    });
    canvas.addEventListener('dblclick', (e) => {
      if (this.gone > 6 || this.pinched) return;
      const p = at(e), w = view.world(p.x, p.y);
      this.go(w.x, w.z, tr('Vybraný bod na mape', 'Point chosen on the map'));
    });
    this.search.addEventListener('input', () => this.legend());
    this.search.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') this.close();
      const first = this.addresses.find(this.search.value, 1)[0];
      if (e.key === 'Enter' && first) this.aim(this.house(first));
    });
  }

  private go(x: number, z: number, label: string, yaw?: number): void {
    this.close();
    this.host.travel(x, z, label, yaw);
  }

  /** Show the way to a house or a place. */
  private aim(goal: Goal): void {
    this.host.navigate(goal);
    this.route();
    this.legend();
    this.redraw();
  }

  /** The whole way in the picture, even when it leads out of the village. */
  private route(): void {
    const pts = this.host.nav.ahead, parts = [...new Set(pts.map(([x, z]) => partAt(this.map.meta, x, z)))];
    if (!pts.length) return;
    this.view.fit((this.part = parts.length > 1 ? around(parts) : parts[0]));
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    this.view.frame(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }

  private house(a: { x: number; z: number; street: string; num: string }): Goal {
    return { x: a.x, z: a.z, street: a.street, label: a.street ? `${a.street} ${a.num}` : `${townOf(this.map.meta).name} ${a.num}` };
  }

  private redraw(): void {
    if (this.drawing) return;
    this.drawing = requestAnimationFrame(() => {
      this.drawing = 0;
      if (this.isOpen()) this.draw();
    });
  }

  /** Names along the streets: one for every 160 m, so that some are always in the picture. */
  private nameStreets(): void {
    const named = new Map<string, { length: number; x: number; z: number; angle: number }[]>();
    for (const r of this.map.roads) {
      if (!r.name || !r.drivable) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [[x0, z0], [x1, z1]] = [r.pts[i - 1], r.pts[i]];
        let angle = Math.atan2(z1 - z0, x1 - x0);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle < -Math.PI / 2) angle += Math.PI;
        const list = named.get(r.name) ?? [];
        list.push({ length: Math.hypot(x1 - x0, z1 - z0), x: (x0 + x1) / 2, z: (z0 + z1) / 2, angle });
        named.set(r.name, list);
      }
    }
    for (const [name, list] of named) {
      const taken: Spot[] = [];
      for (const l of list.sort((p, q) => q.length - p.length)) {
        if (taken.some((t) => Math.hypot(t.x - l.x, t.z - l.z) < 160)) continue;
        // The longest stretch comes first and is the only one that is named from far away
        this.labels.push({ name, ...l, length: taken.length ? l.length : 1e4 });
        taken.push(l);
      }
    }
  }

  private draw(): void {
    const { ctx, view, map, part } = this, sharp = this.canvas.width / view.w, s = view.scale;
    const mx = (x: number) => view.px(x), mz = (z: number) => view.py(z);
    const seen = (x: number, z: number, edge = 40) => mx(x) > -edge && mx(x) < view.w + edge && mz(z) > -edge && mz(z) < view.h + edge;
    const path = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, z], i) => (i ? ctx.lineTo(mx(x), mz(z)) : ctx.moveTo(mx(x), mz(z))));
    };
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.lineCap = ctx.lineJoin = 'round';

    for (const a of map.areas) {
      ctx.fillStyle = a.kind === 'pitch_soccer' ? '#3b5a34' : a.kind === 'cemetery' ? '#44474a' : a.kind === 'water' ? '#31586e' : a.kind === 'farmland' ? '#2f3029' : a.kind === 'vineyard' ? '#4a4a2c' : '#2f3a2b';
      path(a.pts);
      ctx.fill();
      for (const h of a.holes ?? []) {
        ctx.fillStyle = PAPER;
        path(h);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#7a5a38';
    for (const p of PLOTS) {
      path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = fromPlot(p, (a * LENGTH) / 2, (b * WIDTH) / 2); return [q.x, q.z]; }));
      ctx.fill();
    }
    ctx.strokeStyle = '#31586e';
    for (const w of map.waterways) {
      ctx.lineWidth = Math.max(1, 3 * s);
      path(w.pts);
      ctx.stroke();
    }
    for (const b of map.buildings) {
      if (!seen(b.cx, b.cz)) continue;
      ctx.fillStyle = b.kind === 'church' ? '#e8e4da' : b.num || b.name ? '#55595b' : '#3a3e40';
      path(b.pts);
      ctx.fill();
    }
    for (const r of map.roads) {
      ctx.strokeStyle = /primary|secondary|tertiary/.test(r.type) ? '#e4e2da' : r.drivable ? '#9b9c98' : '#5a5d5b';
      ctx.lineWidth = Math.max(r.drivable ? 1.1 : 0.6, r.width * s);
      path(r.pts);
      ctx.stroke();
    }
    ctx.strokeStyle = TRAM;
    ctx.lineWidth = 1;
    for (const t of map.trams?.tracks ?? []) {
      path(t);
      ctx.stroke();
    }
    ctx.strokeStyle = CLAY;
    ctx.lineWidth = Math.max(2, TRACK_WIDTH * s);
    path(LAP.map((p) => [p.x, p.z]));
    ctx.stroke();

    const { goal: mark, ahead } = this.host.nav;
    if (mark && ahead.length > 1) for (const [colour, width] of [['#000000', 9], ['#e8559f', 5]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      path(ahead);
      ctx.stroke();
    }

    const text = (t: string, x: number, y: number, colour: string, edge = PAPER, width = 3) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = edge;
      ctx.strokeText(t, x, y);
      ctx.fillStyle = colour;
      ctx.fillText(t, x, y);
    };
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (s >= NUMBERS) {
      ctx.font = `700 ${Math.min(17, 7 + s * 1.5)}px 'Barlow Semi Condensed', sans-serif`;
      for (const a of this.addresses.list) if (seen(a.x, a.z)) text(a.num, mx(a.x), mz(a.z), '#ffffff', '#1c4fa0');
    }
    const size = Math.min(15, 9.5 + s * 1.6);
    ctx.font = `600 ${size}px 'Barlow Semi Condensed', sans-serif`;
    for (const l of this.labels) {
      if (!seen(l.x, l.z) || (l.length < 1e4 && ctx.measureText(l.name).width > l.length * s * 1.4)) continue;
      ctx.save();
      ctx.translate(mx(l.x), mz(l.z));
      ctx.rotate(l.angle);
      if (s > 2) text(l.name, 0, 0, '#111111', '#e4e2da', 4);
      else text(l.name, 0, -4 - size / 2, '#ffffff');
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.font = "bold 11px 'Barlow Semi Condensed', sans-serif";
    const placed: { x: number; y: number; w: number }[] = [];
    for (const p of map.pois) {
      if ((s < ALL && !KEY.has(p.kind)) || !within(part, p.x, p.z) || !seen(p.x, p.z)) continue;
      const x = mx(p.x), y = mz(p.z), w = ctx.measureText(p.name).width + 8;
      ctx.fillStyle = p.kind === 'car_repair' ? '#5aa7e0' : p.kind === 'bunker' ? '#a5a7a6' : '#f0c23c';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      let ly = y;
      for (const q of placed) if (x + 7 < q.x + q.w && x + 7 + w > q.x && Math.abs(ly - q.y) < 14) ly = q.y + 14;
      placed.push({ x: x + 7, y: ly, w });
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(x + 6, ly - 7, w, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(p.name, x + 10, ly + 0.5);
    }

    const dot = (p: Spot, r: number, colour: string, edge = '#ffffff') => {
      ctx.beginPath();
      ctx.arc(mx(p.x), mz(p.z), r, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = edge;
      ctx.stroke();
    };
    const feast = this.host.feast();
    if (feast && within(part, feast.x, feast.z)) {
      dot(feast, 11, '#f0c23c', '#000000');
      ctx.textAlign = 'center';
      ctx.font = '14px sans-serif';
      stamp(ctx, feast.icon, mx(feast.x), mz(feast.z), 17, '#000000');

      ctx.textAlign = 'left';
      ctx.font = "bold 12px 'Barlow Semi Condensed', sans-serif";
      text(feast.name, mx(feast.x) + 15, mz(feast.z), '#f0c23c');
    }
    ctx.textAlign = 'center';
    ctx.font = '12px sans-serif';
    for (const w of this.host.weeds()) {
      if (!within(part, w.x, w.z)) continue;
      dot(w, 9, '#5f8f2f');
      stamp(ctx, 'weeds', mx(w.x), mz(w.z), 13, '#ffffff');
    }
    ctx.textAlign = 'left';
    for (const f of this.host.findings()) dot(f, 5, '#ef4444');
    for (const e of this.host.estates()) {
      if (!within(part, e.x, e.z)) continue;
      // A sign like the board in front of the house, readable from any distance
      const words = `${e.own ? tr('TVOJ', 'YOURS') : `${tr('NA PREDAJ', 'FOR SALE')} €${e.price}`}`, x = mx(e.x), y = mz(e.z);
      ctx.font = "bold 12px 'Barlow Semi Condensed', sans-serif";
      const w = ctx.measureText(words).width + 14, left = Math.max(4, Math.min(view.w - w - 4, x - w / 2));
      dot(e, 5, e.own ? '#16a34a' : '#b3202c');
      ctx.fillStyle = e.own ? '#16a34a' : '#b3202c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(left, y - 31, w, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(words, left + 7, y - 20.5);
    }
    if (mark) {
      dot(mark, 8, '#e8559f');
      ctx.font = "bold 13px 'Barlow Semi Condensed', sans-serif";
      const right = mx(mark.x) + 20 + ctx.measureText(mark.label).width > view.w;
      if (right) ctx.textAlign = 'right';
      text(mark.label, mx(mark.x) + (right ? -13 : 13), mz(mark.z), '#ffffff');
      ctx.textAlign = 'left';
    }
    ctx.font = "bold 11px 'Barlow Semi Condensed', sans-serif";
    for (const o of this.host.others()) {
      if (!within(part, o.x, o.z)) continue;
      dot(o, 7, o.colour);
      text(o.name, mx(o.x) + 11, mz(o.z), o.colour);
    }
    dot(this.host.me(), 6.5, '#ffffff');
  }

  /** The real address of a place, if there is a house next to it. */
  private address(p: Spot): string {
    const a = this.addresses.near(p.x, p.z, undefined, 32);
    return a?.street ? ` • ${a.street} ${a.num}` : '';
  }

  /** What the list beside the map offers: houses and places that fit the search, or every place. */
  private legend(): void {
    const box = document.getElementById('fullmap-pois')!, asked = this.search.value.trim();
    this.search.placeholder = tr('Ulica a číslo alebo miesto', 'Street and number, or a place');
    box.replaceChildren();
    const title = (t: string) => {
      const d = document.createElement('div');
      d.className = 'legend-title';
      d.textContent = t;
      box.appendChild(d);
    };
    const button = (t: string, what: () => void, extra = '') => {
      const b = document.createElement('button');
      b.className = `poi-jump-btn ${extra}`;
      rich(b, t);
      b.addEventListener('click', what);
      box.appendChild(b);
    };
    const mark = this.host.nav.goal;
    if (mark) {
      title(`${tr('NAVIGUJEM', 'ON THE WAY TO')}: ${mark.label}${this.host.nav.left ? ` • ${(this.host.nav.left / 1000).toFixed(1)} km` : ''}`);
      button(tr('Presunúť sa tam hneď', 'Travel there at once'), () => this.go(mark.x, mark.z, mark.label), 'go');
      button(tr('Zrušiť navigáciu', 'Stop navigating'), () => {
        this.host.navigate(null);
        this.legend();
        this.redraw();
      });
    }
    const houses = asked ? this.addresses.find(asked) : [];
    if (houses.length) title(tr('DOMY', 'HOUSES'));
    for (const a of houses) button(`${a.street || tr('súpisné číslo', 'register number')} ${a.num}${a.reg && a.reg !== a.num ? ` (${a.reg})` : ''}`, () => this.aim(this.house(a)));
    const estates = asked ? [] : this.host.estates();
    for (const own of [false, true]) {
      const list = estates.filter((e) => e.own === own);
      if (list.length) title(own ? tr('TVOJE', 'YOURS') : tr('NA PREDAJ', 'FOR SALE'));
      for (const e of list) button(`${tr(e.sk, e.en)}${this.address(e)}${own ? '' : ` — €${e.price}`}`, () => this.aim({ x: e.x, z: e.z, label: tr(e.sk, e.en) }), 'estate');
    }
    const bare = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const places = townOf(this.map.meta).travel.filter((f) => bare(`${f.sk} ${f.en}`).includes(bare(asked)));
    // Shops, pubs and offices of the map; those one can travel to have a line of their own
    const pois = asked ? this.map.pois.filter((p) => bare(p.name).includes(bare(asked)) && !places.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 25)).slice(0, 8) : [];
    if (pois.length) title(tr('MIESTA', 'PLACES'));
    for (const p of pois) button(`${p.name}${this.address(p)}`, () => this.aim({ x: p.x, z: p.z, label: p.name }));
    if (places.length) title(tr('MIESTA — NAVIGÁCIA ALEBO RÝCHLY PRESUN', 'PLACES — DIRECTIONS OR FAST TRAVEL'));
    for (const f of places) {
      const row = document.createElement('div'), way = document.createElement('button');
      row.className = 'poi-row';
      Object.assign(way, { className: 'poi-jump-btn', title: tr('Navigovať', 'Directions') });
      way.append(picture('route'));
      way.setAttribute('aria-label', `${tr('Navigovať', 'Directions')}: ${tr(f.sk, f.en)}`);
      way.addEventListener('click', () => this.aim({ x: f.x, z: f.z, label: tr(f.sk, f.en).split(' — ')[0] }));
      button(`${tr(f.sk, f.en)}${this.address(f)}`, () => this.go(f.x, f.z, tr(f.sk, f.en), f.yaw));
      row.append(box.lastElementChild!, way);
      box.append(row);
    }
    // The other places have maps of their own; choosing one loads it
    const here = townOf(this.map.meta), others = Object.values(TOWNS).filter((t) => t !== here).flatMap((t) => (asked ? t.travel.filter((f) => bare(`${f.sk} ${f.en}`).includes(bare(asked))) : [t.spawns[0]]).map((f) => ({ t, f }))).slice(0, 8);
    if (others.length) title(tr('INÉ OBCE — PRESUN', 'OTHER PLACES — TRAVEL'));
    for (const { t, f } of others) button(`${t.name} — ${tr(f.sk, f.en)}`, () => this.go(f.x, f.z, `${t.name} — ${tr(f.sk, f.en)}`, f.yaw), 'elsewhere');
    if (!houses.length && !places.length && !pois.length && !others.length) title(tr('Nič také tu nie je', 'There is no such thing here'));
    // Typing needs the keyboard of the phone; the list must not jump there by itself
    this.search.tabIndex = touchOn() ? -1 : 0;
  }
}
