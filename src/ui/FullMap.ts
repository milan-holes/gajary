import { LENGTH, PLOTS, WIDTH, fromPlot } from '../gameplay/FieldRules';
import { tr } from '../i18n';
import { TRAVEL } from '../places';
import { touchOn } from '../settings';
import type { GajaryMapData, MapBounds } from '../types';
import type { Addresses } from '../world/Addresses';
import { LAP, TRACK_WIDTH } from '../world/Autocross';
import { within } from '../world/Bounds';
import { MapView } from './MapView';

interface Spot { x: number; z: number }
export interface MapHost {
  me: () => Spot;
  others: () => (Spot & { name: string })[];
  feast: () => (Spot & { icon: string; name: string }) | null;
  /** GPS point of the player, and how to set it. */
  mark: () => Spot | null;
  waypoint: (x: number, z: number) => void;
  travel: (x: number, z: number, label: string, yaw?: number) => void;
}

const CLAY = '#a2622f', PAPER = '#111a26';
/** Kinds of places named from the start; the others appear closer up. */
const KEY = new Set(['harbour', 'autocross', 'church', 'restaurant', 'pub', 'car_repair', 'stadium', 'bunker', 'post_office', 'fire_station']);
/** Pixels per metre from which on house numbers can be read, and all places are named. */
const NUMBERS = 2.4, ALL = 1.5;

/** The big map: drag it, zoom with the wheel, two fingers or the buttons, tap for a GPS point, look for a street and house number. */
export class FullMap {
  private readonly modal = document.getElementById('fullmap-modal')!;
  private readonly canvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly search = document.getElementById('map-search') as HTMLInputElement;
  private readonly view: MapView;
  private readonly labels: { name: string; x: number; z: number; angle: number; length: number }[] = [];
  private part: MapBounds;
  private readonly fingers = new Map<number, { x: number; y: number }>();
  /** Pixels the finger has gone since it came down: a tap or a drag. */
  private gone = 0;
  private pinched = false;
  private drawing = 0;

  constructor(private readonly map: GajaryMapData, private readonly addresses: Addresses, private readonly host: MapHost) {
    this.part = map.meta.bounds;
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
    const me = this.host.me(), { bounds, river } = this.map.meta, part = river && me.x < bounds.minX ? river : bounds;
    this.size();
    // The part one looked at last time stays, unless the player is in another part of the world by now
    if (part !== this.part) this.view.fit((this.part = part));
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
      view.zoomBy(k, x, y);
      this.redraw();
    };
    document.getElementById('btn-close-map')!.addEventListener('click', () => this.close());
    document.getElementById('map-in')!.addEventListener('click', () => zoom(1.6));
    document.getElementById('map-out')!.addEventListener('click', () => zoom(1 / 1.6));
    document.getElementById('map-me')!.addEventListener('click', () => {
      const me = this.host.me();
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
      this.host.waypoint(w.x, w.z);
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
      if (e.key === 'Enter' && first) this.aim(first);
    });
  }

  private go(x: number, z: number, label: string, yaw?: number): void {
    this.close();
    this.host.travel(x, z, label, yaw);
  }

  /** Show a house on the map and set the GPS to it. */
  private aim(a: Spot): void {
    if (this.part !== this.map.meta.bounds) this.view.fit((this.part = this.map.meta.bounds));
    this.view.show(a.x, a.z, 4);
    this.host.waypoint(a.x, a.z);
    this.legend();
    this.redraw();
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
      ctx.fillStyle = a.kind === 'pitch_soccer' ? '#166534' : a.kind === 'cemetery' ? '#334155' : a.kind === 'water' ? '#1f5f8b' : a.kind === 'farmland' ? '#2f3520' : '#1e3a2f';
      path(a.pts);
      ctx.fill();
    }
    ctx.fillStyle = '#7a5a38';
    for (const p of PLOTS) {
      path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = fromPlot(p, (a * LENGTH) / 2, (b * WIDTH) / 2); return [q.x, q.z]; }));
      ctx.fill();
    }
    ctx.strokeStyle = '#1f5f8b';
    for (const w of map.waterways) {
      ctx.lineWidth = Math.max(1, 3 * s);
      path(w.pts);
      ctx.stroke();
    }
    for (const b of map.buildings) {
      if (!seen(b.cx, b.cz)) continue;
      ctx.fillStyle = b.kind === 'church' ? '#facc15' : b.num || b.name ? '#41536b' : '#2b3749';
      path(b.pts);
      ctx.fill();
    }
    for (const r of map.roads) {
      ctx.strokeStyle = /primary|secondary|tertiary/.test(r.type) ? '#f8fafc' : r.drivable ? '#7587a0' : '#3f4d61';
      ctx.lineWidth = Math.max(r.drivable ? 1.1 : 0.6, r.width * s);
      path(r.pts);
      ctx.stroke();
    }
    ctx.strokeStyle = CLAY;
    ctx.lineWidth = Math.max(2, TRACK_WIDTH * s);
    path(LAP.map((p) => [p.x, p.z]));
    ctx.stroke();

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
      ctx.font = `700 ${Math.min(17, 7 + s * 1.5)}px Inter, sans-serif`;
      for (const a of this.addresses.list) if (seen(a.x, a.z)) text(a.num, mx(a.x), mz(a.z), '#ffe7a8', '#1c2636');
    }
    const size = Math.min(15, 9.5 + s * 1.6);
    ctx.font = `600 ${size}px Inter, sans-serif`;
    for (const l of this.labels) {
      if (!seen(l.x, l.z) || (l.length < 1e4 && ctx.measureText(l.name).width > l.length * s * 1.4)) continue;
      ctx.save();
      ctx.translate(mx(l.x), mz(l.z));
      ctx.rotate(l.angle);
      if (s > 2) text(l.name, 0, 0, '#0f1826', '#dbe4ee', 4);
      else text(l.name, 0, -4 - size / 2, '#d1dce9');
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.font = 'bold 11px Inter, sans-serif';
    const placed: { x: number; y: number; w: number }[] = [];
    for (const p of map.pois) {
      if ((s < ALL && !KEY.has(p.kind)) || !within(part, p.x, p.z) || !seen(p.x, p.z)) continue;
      const x = mx(p.x), y = mz(p.z), w = ctx.measureText(p.name).width + 8;
      ctx.fillStyle = p.kind === 'car_repair' ? '#38bdf8' : p.kind === 'bunker' ? '#a1a1aa' : '#fbbf24';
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
      dot(feast, 11, '#f59e0b', '#7c4a03');
      ctx.textAlign = 'center';
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(feast.icon, mx(feast.x), mz(feast.z) + 1);
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px Inter, sans-serif';
      text(feast.name, mx(feast.x) + 15, mz(feast.z), '#fde68a');
    }
    const mark = this.host.mark();
    if (mark) dot(mark, 6, '#ec4899');
    ctx.font = 'bold 11px Inter, sans-serif';
    for (const o of this.host.others()) {
      if (!within(part, o.x, o.z)) continue;
      dot(o, 5, '#e879f9');
      text(o.name, mx(o.x) + 8, mz(o.z), '#e879f9');
    }
    dot(this.host.me(), 6.5, '#22c55e');
  }

  /** What the list beside the map offers: houses and places that fit the search, or every place. */
  private legend(): void {
    const box = document.getElementById('fullmap-pois')!, asked = this.search.value.trim();
    this.search.placeholder = tr('🔍 Ulica a číslo alebo miesto', '🔍 Street and number, or a place');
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
      b.textContent = t;
      b.addEventListener('click', what);
      box.appendChild(b);
    };
    const mark = this.host.mark();
    if (mark) button(tr('📍 Presun na vybraný bod', '📍 Travel to the chosen point'), () => this.go(mark.x, mark.z, tr('Vybraný bod na mape', 'Point chosen on the map')), 'go');
    const houses = asked ? this.addresses.find(asked) : [];
    if (houses.length) title(tr('DOMY', 'HOUSES'));
    for (const a of houses) button(`🏠 ${a.street || tr('súpisné číslo', 'register number')} ${a.num}${a.reg && a.reg !== a.num ? ` (${a.reg})` : ''}`, () => this.aim(a));
    const bare = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const places = TRAVEL.filter((f) => bare(`${f.sk} ${f.en}`).includes(bare(asked)));
    if (places.length) title(tr('RÝCHLY PRESUN', 'FAST TRAVEL'));
    for (const f of places) button(`${f.icon} ${tr(f.sk, f.en)}`, () => this.go(f.x, f.z, tr(f.sk, f.en), f.yaw));
    if (!houses.length && !places.length) title(tr('Nič také v Gajaroch nie je', 'There is no such thing in Gajary'));
    // Typing needs the keyboard of the phone; the list must not jump there by itself
    this.search.tabIndex = touchOn() ? -1 : 0;
  }
}
