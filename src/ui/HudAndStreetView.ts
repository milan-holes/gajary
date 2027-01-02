import { rich, stamp } from './Rich';
import { rank, rankName } from '../gameplay/Standing';
import type { Estate } from '../gameplay/Home';
import type { GajaryMapData, MissionDef, MissionStep, MapBounds } from '../types';
import type { Addresses } from '../world/Addresses';
import { LAP, TRACK_WIDTH } from '../world/Autocross';
import { partAt } from '../world/Bounds';
import { vehicleName, type Vehicle } from '../entities/VehicleSystem';
import { heroName } from '../entities/Characters';
import { tr } from '../i18n';
import { ICONS, type Icon } from './Icons';
import { FullMap } from './FullMap';
import type { Goal, Navigator } from '../gameplay/Navigator';
import { setSettings, settings } from '../settings';
import { getEnvGoogleMapsApiKey, getGoogleMapsApiKey, setStoredGoogleMapsApiKey } from '../config/mapsKey';

/** Map pixels per metre on the radar, before the sharpness of the screen. */
const RADAR = 0.56;
const CLAY = '#a2622f', TRAM = '#d8574c';

export interface HudCallbacks {
  onStartMission: () => void;
  onSkipMission: () => void;
  onStopMission: () => void;
  onToggleSatellite: () => boolean;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onFastTravel: (x: number, z: number, label: string, yaw?: number) => void;
  /** Ask for the way to an address; `null` gives it up. */
  onNavigate: (goal: Goal | null) => void;
  /** Places for sale or already bought. */
  estates: () => Estate[];
  findings: () => { x: number; z: number }[];
  weeds: () => { x: number; z: number }[];
}

/** The needle of the speedometer: 0 km/h at the lower left, 160 at the lower right. */
const dialAngle = (kmh: number): number => -130 + (Math.min(168, kmh) / 160) * 260;

/** Face of the speedometer, after the round instruments of old Škodas (drawn by hand, not measured). Gives back the needle. */
function drawDial(face: Element): SVGGElement {
  const out: string[] = ['<circle cx="80" cy="80" r="78" fill="#0c0d0e" stroke="#8f9294" stroke-width="3"/>'];
  for (let v = 0; v <= 160; v += 10) {
    const big = v % 20 === 0, a = dialAngle(v);
    out.push(`<path d="M80 9V${big ? 21 : 16}" stroke="#fff" stroke-width="${big ? 3 : 1.5}" transform="rotate(${a} 80 80)"/>`);
    if (v % 40 === 0) {
      const r = (a * Math.PI) / 180;
      out.push(`<text x="${(80 + Math.sin(r) * 47).toFixed(1)}" y="${(85 - Math.cos(r) * 47).toFixed(1)}" fill="#fff" font-size="16" font-weight="600" text-anchor="middle">${v}</text>`);
    }
  }
  face.innerHTML = `${out.join('')}<g id="speed-needle"><path d="M80 92V18" stroke="#e2401f" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="80" r="8" fill="#1c1e20" stroke="#5b5e60"/></g>`;
  return face.querySelector('g')!;
}

export class HudAndStreetView {
  private respect = settings.respect;
  private mapData: GajaryMapData;
  private cb: HudCallbacks;

  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private readonly bigMap: FullMap;

  private svPanel: HTMLElement;
  private svIframe: HTMLIFrameElement;
  private svIframeWrap: HTMLElement;
  private svSettingsWrap: HTMLElement;
  private svMeta: HTMLElement;
  private svExternalLink: HTMLAnchorElement;

  /** The whole village drawn once; the radar only copies the part around the player. */
  private radarMap: HTMLCanvasElement | null = null;
  /** Which part of the world it shows. */
  private radarOf: MapBounds | null = null;
  private radarScale = RADAR;
  private radarAt = 0;
  private readonly els = new Map<string, HTMLElement>();
  private readonly shown = new Map<string, string>();

  private svActiveTab: 'map' | 'streetview' | 'settings' = 'map';
  private googleApiKey = '';
  private bannerTimeout: number | null = null;

  private lastPlayerState = {
    x: 0,
    z: 0,
    lat: 48.46667,
    lon: 16.92399,
    headingDeg: 0,
    street: 'Hlavná ulica',
  };

  private readonly dial = drawDial(document.getElementById('speed-dial')!);

  constructor(mapData: GajaryMapData, addresses: Addresses, private readonly nav: Navigator, cb: HudCallbacks) {
    this.mapData = mapData;
    this.cb = cb;

    this.minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;

    this.svPanel = document.getElementById('streetview-panel')!;
    this.svIframe = document.getElementById('sv-iframe') as HTMLIFrameElement;
    this.svIframeWrap = document.getElementById('sv-iframe-wrap')!;
    this.svSettingsWrap = document.getElementById('sv-settings-wrap')!;
    this.svMeta = document.getElementById('sv-location-meta')!;
    this.svExternalLink = document.getElementById('sv-external-link') as HTMLAnchorElement;

    this.googleApiKey = getGoogleMapsApiKey();
    if (this.googleApiKey) {
      this.svActiveTab = 'streetview';
    }

    this.bigMap = new FullMap(mapData, addresses, {
      me: () => this.lastPlayerState,
      others: () => this.others,
      feast: () => this.feast,
      nav,
      navigate: (goal) => this.cb.onNavigate(goal),
      findings: () => this.cb.findings(),
      weeds: () => this.cb.weeds(),
      estates: () => this.cb.estates(),
      travel: (x, z, label, yaw) => this.cb.onFastTravel(x, z, label, yaw),
    });
    this.bindUI();
  }

  private el(id: string): HTMLElement {
    let e = this.els.get(id);
    if (!e) this.els.set(id, (e = document.getElementById(id)!));
    return e;
  }

  /** Touch the page only when something changed. */
  private text(id: string, value: string): void {
    if (this.shown.get(id) === value) return;
    this.shown.set(id, value);
    rich(this.el(id), value);
  }

  private toggle(id: string, hidden: boolean): void {
    const k = `${id}?`;
    if (this.shown.get(k) === String(hidden)) return;
    this.shown.set(k, String(hidden));
    this.el(id).classList.toggle('hidden', hidden);
  }

  /** After a change of language or controls: write everything afresh. */
  public refreshTexts(): void {
    this.shown.clear();
    this.clockText = '';
    this.updateSatButton(this.el('btn-satellite').classList.contains('active'));
    this.bigMap.translate();
  }

  /** Red edges for a moment after a blow. */
  public flashHurt(): void {
    const e = this.el('hurt');
    e.classList.remove('on');
    void e.offsetWidth;
    e.classList.add('on');
  }

  /** Scoreboard of the football match. */
  private others: { x: number; z: number; name: string; colour: string }[] = [];
  private feast: { x: number; z: number; icon: Icon; name: string; on: boolean } | null = null;

  public updateMatch(m: { score: readonly [number, number]; left: number; guests: string } | null): void {
    this.toggle('match-panel', m === null);
    if (!m) return;
    const s = Math.max(0, Math.ceil(m.left));
    this.text('match-guests', m.guests);
    this.text('match-score', `${m.score[0]} : ${m.score[1]}`);
    this.text('match-time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  }

  private bindUI(): void {
    // Let go of the button afterwards, or the next press of Space would press it again
    const press = (id: string, act: () => void) => this.el(id).addEventListener('click', () => {
      this.el(id).blur();
      act();
    });
    press('btn-start-mission', () => this.cb.onStartMission());
    press('btn-skip-mission', () => this.cb.onSkipMission());
    press('btn-stop-mission', () => this.cb.onStopMission());
    press('btn-hide-mission', () => setSettings({ missionBox: false }));
    press('btn-show-mission', () => setSettings({ missionBox: true }));

    const btnSat = document.getElementById('btn-satellite')!;
    btnSat.addEventListener('click', () => {
      this.updateSatButton(this.cb.onToggleSatellite());
    });

    const btnTime = document.getElementById('btn-time')!;
    btnTime.addEventListener('click', () => {
      this.cb.onCycleTime();
    });

    document.getElementById('btn-weather')!.addEventListener('click', () => this.cb.onCycleWeather());
    document.getElementById('btn-streetview')!.addEventListener('click', () => {
      this.toggleStreetView();
    });
    document.getElementById('btn-close-sv')!.addEventListener('click', () => {
      this.svPanel.classList.add('hidden');
    });
    document.getElementById('sv-refresh')!.addEventListener('click', () => {
      this.refreshStreetView();
    });

    document.querySelectorAll('.sv-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = (btn as HTMLElement).dataset.svtab as 'map' | 'streetview' | 'settings';
        this.svActiveTab = tab;
        document.querySelectorAll('.sv-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.refreshStreetView();
      });
    });

    const keyInput = document.getElementById('gmaps-api-key') as HTMLInputElement;
    if (getEnvGoogleMapsApiKey()) {
      keyInput.value = '';
      keyInput.placeholder = 'Načítané z VITE_GOOGLE_MAPS_API_KEY (.env.local)';
      document.querySelectorAll('.sv-tab').forEach((b) => {
        b.classList.toggle('active', (b as HTMLElement).dataset.svtab === 'streetview');
      });
    } else {
      keyInput.value = this.googleApiKey;
    }
    document.getElementById('btn-save-key')!.addEventListener('click', () => {
      const entered = keyInput.value.trim();
      setStoredGoogleMapsApiKey(entered);
      this.googleApiKey = getGoogleMapsApiKey();
      this.svActiveTab = 'streetview';
      document.querySelectorAll('.sv-tab').forEach((b) => {
        b.classList.toggle('active', (b as HTMLElement).dataset.svtab === 'streetview');
      });
      this.refreshStreetView();
    });

    // Full Map Modal
    document.getElementById('btn-map')!.addEventListener('click', () => this.toggleFullMap());
    document.getElementById('minimap-wrap')!.addEventListener('click', () => this.toggleFullMap());
    document.getElementById('nav-stop')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cb.onNavigate(null);
    });
  }

  private clockText = '';

  public updateClock(text: string): void {
    if (text === this.clockText) return;
    this.clockText = text;
    document.getElementById('btn-time')!.textContent = text;
  }

  private weatherText = '';

  public updateWeather(icon: Icon, auto: boolean): void {
    const text = `{${icon}}${auto ? '' : '*'}`;
    if (text === this.weatherText) return;
    this.weatherText = text;
    rich(document.getElementById('btn-weather')!, text);
  }

  /** Shown while the browser has not handed the mouse to the game. */
  public setMouseHint(show: boolean): void {
    document.getElementById('mouse-hint')!.classList.toggle('hidden', !show);
    document.body.classList.toggle('mouse-free', show);
  }

  public updateSatButton(on: boolean): void {
    this.el('btn-satellite').classList.toggle('active', on);
  }

  public isOverlayOpen(): boolean {
    return this.bigMap.isOpen();
  }

  public toggleStreetView(): void {
    const opening = this.svPanel.classList.contains('hidden');
    this.svPanel.classList.toggle('hidden');
    if (opening) this.refreshStreetView();
  }

  public toggleFullMap(): void {
    this.bigMap.toggle();
  }

  public refreshStreetView(): void {
    const { lat, lon, headingDeg, street } = this.lastPlayerState;
    const latStr = lat.toFixed(6);
    const lonStr = lon.toFixed(6);
    const hdg = Math.round(((headingDeg % 360) + 360) % 360);

    this.svMeta.textContent = `${street} • ${latStr}°N, ${lonStr}°E • ${tr('Smer', 'Heading')} ${hdg}°`;
    if (!navigator.onLine) this.svMeta.textContent = tr('Street View a mapy Google potrebujú internet.', 'Street View and Google Maps need the internet.');
    // Direct Google Street View deep-link to exact coordinates & camera heading!
    this.svExternalLink.href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${latStr},${lonStr}&heading=${hdg}&pitch=0&fov=85`;

    if (this.svActiveTab === 'settings') {
      this.svIframeWrap.classList.add('hidden');
      this.svSettingsWrap.classList.remove('hidden');
      return;
    }

    this.svSettingsWrap.classList.add('hidden');
    this.svIframeWrap.classList.remove('hidden');

    if (this.svActiveTab === 'streetview' && this.googleApiKey) {
      this.svIframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(
        this.googleApiKey
      )}&location=${latStr},${lonStr}&heading=${hdg}&pitch=0&fov=85`;
    } else if (this.svActiveTab === 'streetview') {
      // Standard Maps embed focused tightly on the street + blue button opens 360° Street View directly
      this.svIframe.src = `https://maps.google.com/maps?q=${latStr},${lonStr}&layer=c&cbll=${latStr},${lonStr}&cbp=12,${hdg},0,0,0&z=18&output=embed`;
    } else {
      // Live Google Satellite Map synced to player's exact Gajary spot!
      this.svIframe.src = `https://maps.google.com/maps?q=${latStr},${lonStr}&t=k&z=19&ie=UTF8&iwloc=&output=embed`;
    }
  }

  public showBanner(title: string, sub: string, durationMs = 3400): void {
    const el = document.getElementById('center-banner')!;
    rich(document.getElementById('banner-title')!, title);
    rich(document.getElementById('banner-sub')!, sub);
    el.classList.remove('hidden');
    if (this.bannerTimeout) window.clearTimeout(this.bannerTimeout);
    this.bannerTimeout = window.setTimeout(() => {
      el.classList.add('hidden');
    }, durationMs);
  }

  public updateHud(opts: {
    x: number;
    z: number;
    yaw: number;
    lat: number;
    lon: number;
    street: string;
    /** Number of the nearest house on that street. */
    house: string;
    zone: string;
    cash: number;
    hp: number;
    wantedLevel: number;
    packagesFound: number;
    packagesTotal: number;
    radioName: string;
    vehicle: Vehicle | null;
    allVehicles: Vehicle[];
    mission: MissionDef | null;
    /** The mission that can be started now. */
    /** The mission one could start; `null` in places without any. */
    offer: { mission: MissionDef; no: number; of: number } | null;
    missionStep: MissionStep | null;
    missionTimeLeft: number;
    interactionPrompt: string | null;
    /** Picture of the button that does it, on the screen gamepad. */
    interactionIcon: Icon | null;
    /** Breath for fighting, 0 … 100. */
    breath: number;
    /** Goal of a running minigame. */
    goal: { x: number; z: number } | null;
    /** Other players. */
    others: { x: number; z: number; name: string; colour: string }[];
    /** What the village celebrates today; `on` while it lasts. */
    feast: { x: number; z: number; icon: Icon; name: string; on: boolean } | null;
  }): void {
    this.others = opts.others;
    this.feast = opts.feast;
    this.toggle('breath-row', opts.breath > 99.5);
    this.width('breath-fill', opts.breath);
    // Convert Three.js yaw (0 = +Z South, PI = -Z North, PI/2 = +X East) to compass degrees (0 = North, 90 = East)
    const headingDeg = (180 - (opts.yaw * 180) / Math.PI + 360) % 360;
    this.lastPlayerState = {
      x: opts.x,
      z: opts.z,
      lat: opts.lat,
      lon: opts.lon,
      headingDeg,
      street: opts.street,
    };

    this.text('player-name', heroName());
    this.text('cash-display', `€${String(Math.floor(opts.cash)).padStart(8, '0')}`);
    const r = rankName(rank(settings.respect)), shift = settings.respect - this.respect;
    this.text('btn-life', r);
    if (shift) {
      // The village has changed its mind: show it for a moment
      this.respect = settings.respect;
      const b = document.getElementById('btn-life')!;
      b.dataset.shift = `${shift > 0 ? '▲' : '▼'} ${Math.abs(Math.round(shift * 10) / 10)}`;
      b.classList.remove('up', 'down');
      void b.offsetWidth;
      b.classList.add(shift > 0 ? 'up' : 'down');
    }
    this.width('hp-fill', opts.hp);
    this.toggle('car-hp-row', !opts.vehicle);
    this.toggle('speedo-box', !opts.vehicle);
    this.toggle('vehicle-name', !opts.vehicle);
    if (opts.vehicle) {
      this.width('car-hp-fill', (opts.vehicle.hp / opts.vehicle.spec.maxHp) * 100);
      const kmh = Math.abs(opts.vehicle.speed) * 3.6;
      this.text('speed-val', String(Math.round(kmh)));
      this.dial.style.transform = `rotate(${dialAngle(kmh).toFixed(1)}deg)`;
      this.text('vehicle-name', vehicleName(opts.vehicle));
    }
    if (this.shown.get('stars') !== String(opts.wantedLevel)) {
      this.shown.set('stars', String(opts.wantedLevel));
      document.querySelectorAll('#wanted-stars .star').forEach((s, idx) => s.classList.toggle('active', idx < opts.wantedLevel));
    }
    this.text('packages-display', `{trophy} ${opts.packagesFound}/${opts.packagesTotal}`);
    this.text('radio-display', `{radio} ${opts.radioName}`);
    this.text('street-name', opts.house ? `${opts.street} ${opts.house}` : opts.street);
    this.text('zone-name', opts.zone);

    // Mission panel, or only a button in its place
    const none = !opts.mission && !opts.offer;
    this.toggle('mission-box', !settings.missionBox || none);
    this.toggle('btn-show-mission', settings.missionBox || none);
    this.toggle('btn-start-mission', Boolean(opts.mission));
    this.toggle('btn-stop-mission', !opts.mission);
    if (opts.mission && opts.missionStep) {
      const dist = Math.round(Math.hypot(opts.missionStep.x - opts.x, opts.missionStep.z - opts.z));
      this.text('mission-tag', `${tr('Misia', 'Mission')} • ${dist} m`);
      const seconds = Math.max(0, Math.floor(opts.missionTimeLeft));
      this.text('btn-show-mission', `{target} ${dist} m${opts.mission.timeLimit ? ` · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : ''}`);
      this.text('mission-title', opts.mission.title);
      this.text('mission-desc', opts.missionStep.hint);
      this.toggle('mission-timer', !opts.mission.timeLimit);
      if (opts.mission.timeLimit) {
        const left = Math.max(0, Math.floor(opts.missionTimeLeft));
        this.text('mission-timer', `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`);
      }
    } else if (opts.offer) {
      const { mission, no, of } = opts.offer;
      this.text('btn-show-mission', '{target}');
      this.text('mission-tag', tr('Voľná jazda', 'Free roam'));
      this.text('mission-title', `${tr('Misia', 'Mission')} ${no}/${of}: ${mission.title}`);
      this.text('mission-desc', `${mission.subtitle} ${tr('Alebo sa len tak prejdi po obci.', 'Or just wander about the village.')}`);
      this.toggle('mission-timer', true);
    }

    this.toggle('interaction-prompt', !opts.interactionPrompt);
    if (opts.interactionPrompt) {
      this.text('interaction-text', opts.interactionPrompt);
      this.toggle('interaction-icon', !opts.interactionIcon);
      const icon = document.getElementById('interaction-icon')!;
      if (opts.interactionIcon && icon.dataset.icon !== opts.interactionIcon) {
        icon.dataset.icon = opts.interactionIcon;
        icon.innerHTML = ICONS[opts.interactionIcon];
      }
    }

    // The radar does not need sixty pictures a second
    const now = performance.now();
    if (now - this.radarAt < 45) return;
    this.radarAt = now;
    this.showWay();
    this.drawMinimap(opts.x, opts.z, opts.yaw, opts.allVehicles, opts.goal ?? opts.missionStep, opts.wantedLevel);
  }

  /** Where to turn next, above the radar. */
  private showWay(): void {
    const a = this.nav.advice;
    this.el('nav-box').classList.toggle('hidden', a === null);
    if (a) for (const [id, t] of [['nav-arrow', `{${a.arrow}}`], ['nav-text', a.text], ['nav-place', a.place]]) {
      if (this.shown.get(id) === t) continue;
      this.shown.set(id, t);
      rich(this.el(id), t);
    }
  }

  private width(id: string, percent: number): void {
    const v = `${Math.round(Math.max(0, Math.min(100, percent)))}%`;
    if (this.shown.get(id) === v) return;
    this.shown.set(id, v);
    this.el(id).style.width = v;
  }

  private drawRadarMap(b: MapBounds): HTMLCanvasElement {
    const sharp = Math.min(2, Math.max(1, window.devicePixelRatio || 1), Math.max(1, settings.pixels));
    this.minimapCanvas.width = this.minimapCanvas.height = Math.round(210 * sharp);
    const s = (this.radarScale = Math.min(RADAR * sharp, 2048 / Math.max(b.maxX - b.minX, b.maxZ - b.minZ)));
    const c = document.createElement('canvas');
    c.width = Math.ceil((b.maxX - b.minX) * s);
    c.height = Math.ceil((b.maxZ - b.minZ) * s);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1d2122';
    ctx.fillRect(0, 0, c.width, c.height);
    const line = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, z], i) => (i ? ctx.lineTo((x - b.minX) * s, (z - b.minZ) * s) : ctx.moveTo((x - b.minX) * s, (z - b.minZ) * s)));
    };
    const areas: Record<string, string> = { pitch_soccer: '#3b5a34', park: '#34462f', playground: '#34462f', cemetery: '#44474a', water: '#31586e' };
    for (const a of this.mapData.areas) {
      ctx.fillStyle = areas[a.kind] ?? 'rgba(90, 94, 88, 0.3)';
      line(a.pts);
      ctx.fill();
    }
    for (const h of this.mapData.buildings) {
      ctx.fillStyle = h.kind === 'church' ? '#e8e4da' : '#45494b';
      line(h.pts);
      ctx.fill();
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const r of this.mapData.roads) {
      if (r.pts.length < 2) continue;
      ctx.strokeStyle = /primary|secondary|tertiary/.test(r.type) ? '#e4e2da' : r.drivable ? '#9b9c98' : '#5f6261';
      ctx.lineWidth = Math.max(r.drivable ? 1.4 : 0.8, r.width * s);
      line(r.pts);
      ctx.stroke();
    }
    ctx.strokeStyle = TRAM;
    ctx.lineWidth = 1;
    for (const t of this.mapData.trams?.tracks ?? []) {
      line(t);
      ctx.stroke();
    }
    ctx.strokeStyle = CLAY;
    ctx.lineWidth = Math.max(2, TRACK_WIDTH * s);
    line(LAP.map((p) => [p.x, p.z]));
    ctx.stroke();
    for (const p of this.mapData.busStops) {
      ctx.fillStyle = '#0b57a4';
      ctx.fillRect((p.x - b.minX) * s - 2.5 * sharp, (p.z - b.minZ) * s - 2.5 * sharp, 5 * sharp, 5 * sharp);
    }
    return c;
  }

  private drawMinimap(
    px: number,
    pz: number,
    yaw: number,
    vehicles: Vehicle[],
    step: { x: number; z: number } | null,
    wantedLevel: number
  ): void {
    const b = partAt(this.mapData.meta, px, pz);
    if (!this.radarMap || this.radarOf !== b) {
      this.radarMap = this.drawRadarMap(b);
      this.radarOf = b;
    }
    const ctx = this.minimapCtx;
    const scale = this.radarScale;
    const k = this.minimapCanvas.width / 210;
    const w = 210, h = 210;
    const cx = w / 2;
    const cy = h / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d2122';
    ctx.fillRect(0, 0, w * k, h * k);
    // North-up radar (easy for Gajary locals to recognize their village layout!)
    ctx.drawImage(this.radarMap, Math.round((w * k) / 2 - (px - b.minX) * scale), Math.round((h * k) / 2 - (pz - b.minZ) * scale));
    ctx.setTransform(k, 0, 0, k, 0, 0);

    ctx.save();
    ctx.translate(cx, cy);
    const toMX = (wx: number) => ((wx - px) * scale) / k;
    const toMY = (wz: number) => ((wz - pz) * scale) / k;

    // The way to the chosen address
    if (this.nav.ahead.length > 1) for (const [colour, width] of [['#000000', 6], ['#e8559f', 3.5]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      this.nav.ahead.forEach(([x, z], i) => (i ? ctx.lineTo(toMX(x), toMY(z)) : ctx.moveTo(toMX(x), toMY(z))));
      ctx.stroke();
    }

    // Vehicles (Police flash blue/red!)
    for (const v of vehicles) {
      if (v.isPlayer) continue;
      const vx = toMX(v.x);
      const vy = toMY(v.z);
      if (Math.abs(vx) > cx + 6 || Math.abs(vy) > cy + 6) continue;
      if (v.parked && (v.spec.bike === 'bicycle' || v.spec.bike === 'scooter')) continue;
      if (v.spec.kind === 'bus') {
        ctx.fillStyle = '#e0243a';
        ctx.fillRect(vx - 3.5, vy - 3.5, 7, 7);
        continue;
      }
      ctx.fillStyle = v.isPolice
        ? wantedLevel > 0 && Math.floor(performance.now() / 220) % 2 === 0
          ? '#ef4444'
          : '#38bdf8'
        : v.parked
          ? '#5f6b7a'
          : '#94a3b8';
      ctx.beginPath();
      ctx.arc(vx, vy, v.isPolice ? 3.8 : v.parked ? 1.7 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Other players, those further away at the edge
    for (const o of this.others) {
      let [ox, oy] = [toMX(o.x), toMY(o.z)];
      const far = Math.hypot(ox, oy) / (cx - 9);
      if (far > 1) [ox, oy] = [ox / far, oy / far];
      ctx.fillStyle = o.colour;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox, oy, far > 1 ? 4.5 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // What is for sale, once it is near enough to be on the radar
    for (const e of this.cb.estates()) {
      const [ex, ey] = [toMX(e.x), toMY(e.z)];
      if (Math.hypot(ex, ey) > cx - 8) continue;
      ctx.fillStyle = e.own ? '#16a34a' : '#b3202c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(e.own ? '⌂' : '€', ex, ey + 0.5);
    }

    // Today's feast: its sign, at the edge when it is further away
    if (this.feast) {
      let [fx, fy] = [toMX(this.feast.x), toMY(this.feast.z)];
      const far = Math.hypot(fx, fy) / (cx - 13);
      if (far > 1) [fx, fy] = [fx / far, fy / far];
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = this.feast.on ? '#f0c23c' : '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      stamp(ctx, this.feast.icon, 0, 0, 14, this.feast.on ? '#000000' : '#ffffff');
      ctx.restore();
    }

    // Mission step and the address one is on the way to, at the edge of the radar if they are further away
    for (const target of [...(this.nav.goal ? [{ ...this.nav.goal, color: '#e8559f' }] : []), ...(step ? [{ x: step.x, z: step.z, color: '#f0c23c' }] : [])]) {
      let tx = toMX(target.x);
      let ty = toMY(target.z);
      const dist = Math.hypot(tx, ty);
      const maxR = cx - 12;
      if (dist > maxR) {
        tx = (tx / dist) * maxR;
        ty = (ty / dist) * maxR;
      }
      ctx.fillStyle = target.color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player directional triangle at center
    ctx.rotate(Math.PI - yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}
