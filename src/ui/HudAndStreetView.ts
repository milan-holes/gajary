import type { GajaryMapData, MissionDef, MissionStep, MapBounds } from '../types';
import { LAP, TRACK_WIDTH } from '../world/Autocross';
import { within } from '../world/Bounds';
import { vehicleName, type Vehicle } from '../entities/VehicleSystem';
import { heroName } from '../entities/Characters';
import { tr } from '../i18n';
import { ICONS, type Icon } from './Icons';
import { TRAVEL } from '../places';
import { setSettings, settings, touchOn } from '../settings';
import { getEnvGoogleMapsApiKey, getGoogleMapsApiKey, setStoredGoogleMapsApiKey } from '../config/mapsKey';

/** Map pixels per metre on the radar, before the sharpness of the screen. */
const RADAR = 0.56;
const CLAY = '#a2622f';

/** ` [F]` behind a label, unless the player has no keyboard at hand. */
const key = (k: string): string => (touchOn() ? '' : ` [${k}]`);

export interface HudCallbacks {
  onStartMission: () => void;
  onSkipMission: () => void;
  onStopMission: () => void;
  onToggleSatellite: () => boolean;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onFastTravel: (x: number, z: number, label: string, yaw?: number) => void;
  onSetWaypoint: (x: number, z: number) => void;
}

export class HudAndStreetView {
  private mapData: GajaryMapData;
  private cb: HudCallbacks;

  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private fullmapCanvas: HTMLCanvasElement;
  private fullmapCtx: CanvasRenderingContext2D;

  private svPanel: HTMLElement;
  private svIframe: HTMLIFrameElement;
  private svIframeWrap: HTMLElement;
  private svSettingsWrap: HTMLElement;
  private svMeta: HTMLElement;
  private svExternalLink: HTMLAnchorElement;
  private fullmapModal: HTMLElement;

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
  public customWaypoint: { x: number; z: number } | null = null;

  private lastPlayerState = {
    x: 0,
    z: 0,
    lat: 48.46667,
    lon: 16.92399,
    headingDeg: 0,
    street: 'Hlavná ulica',
  };

  constructor(mapData: GajaryMapData, cb: HudCallbacks) {
    this.mapData = mapData;
    this.cb = cb;

    this.minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.fullmapCanvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
    this.fullmapCtx = this.fullmapCanvas.getContext('2d')!;

    this.svPanel = document.getElementById('streetview-panel')!;
    this.svIframe = document.getElementById('sv-iframe') as HTMLIFrameElement;
    this.svIframeWrap = document.getElementById('sv-iframe-wrap')!;
    this.svSettingsWrap = document.getElementById('sv-settings-wrap')!;
    this.svMeta = document.getElementById('sv-location-meta')!;
    this.svExternalLink = document.getElementById('sv-external-link') as HTMLAnchorElement;
    this.fullmapModal = document.getElementById('fullmap-modal')!;

    this.googleApiKey = getGoogleMapsApiKey();
    if (this.googleApiKey) {
      this.svActiveTab = 'streetview';
    }

    this.bindUI();
    this.populateFullMapLegend();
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
    this.el(id).textContent = value;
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
    this.populateFullMapLegend();
    this.updateSatButton(this.el('btn-satellite').classList.contains('active'));
    if (this.isOverlayOpen()) this.drawFullMap();
  }

  /** Red edges for a moment after a blow. */
  public flashHurt(): void {
    const e = this.el('hurt');
    e.classList.remove('on');
    void e.offsetWidth;
    e.classList.add('on');
  }

  /** Scoreboard of the football match. */
  private others: { x: number; z: number; name: string }[] = [];
  private feast: { x: number; z: number; icon: string; name: string; on: boolean } | null = null;

  public updateMatch(m: { score: readonly [number, number]; left: number } | null): void {
    this.toggle('match-panel', m === null);
    if (!m) return;
    const s = Math.max(0, Math.ceil(m.left));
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
    document.getElementById('btn-close-map')!.addEventListener('click', () => {
      this.fullmapModal.classList.add('hidden');
    });

    this.fullmapCanvas.addEventListener('click', (ev) => {
      const { x, z } = this.canvasToWorld(ev);
      this.customWaypoint = { x, z };
      this.cb.onSetWaypoint(x, z);
      this.populateFullMapLegend();
      this.drawFullMap();
    });

    this.fullmapCanvas.addEventListener('dblclick', (ev) => {
      const { x, z } = this.canvasToWorld(ev);
      this.fullmapModal.classList.add('hidden');
      this.cb.onFastTravel(x, z, tr('Vybraný bod na mape', 'Point chosen on the map'));
    });
  }

  private clockText = '';

  public updateClock(time: string, icon: string): void {
    const text = `${icon} ${time}${key('T')}`;
    if (text === this.clockText) return;
    this.clockText = text;
    document.getElementById('btn-time')!.textContent = text;
  }

  private weatherText = '';

  public updateWeather(icon: string, auto: boolean): void {
    const text = `${icon}${auto ? '' : '📌'}${key('M')}`;
    if (text === this.weatherText) return;
    this.weatherText = text;
    document.getElementById('btn-weather')!.textContent = text;
  }

  /** Shown while the browser has not handed the mouse to the game. */
  public setMouseHint(show: boolean): void {
    document.getElementById('mouse-hint')!.classList.toggle('hidden', !show);
  }

  public updateSatButton(on: boolean): void {
    const btnSat = this.el('btn-satellite');
    btnSat.classList.toggle('active', on);
    btnSat.textContent = (on ? tr('🛰️ Satelit', '🛰️ Satellite') : tr('🌿 Štýl', '🌿 Drawn')) + key('G');
  }

  public isOverlayOpen(): boolean {
    return !this.fullmapModal.classList.contains('hidden');
  }

  public toggleStreetView(): void {
    const opening = this.svPanel.classList.contains('hidden');
    this.svPanel.classList.toggle('hidden');
    if (opening) this.refreshStreetView();
  }

  public toggleFullMap(): void {
    const opening = this.fullmapModal.classList.contains('hidden');
    this.fullmapModal.classList.toggle('hidden');
    if (opening) this.drawFullMap();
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
    document.getElementById('banner-title')!.textContent = title;
    document.getElementById('banner-sub')!.textContent = sub;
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
    offer: { mission: MissionDef; no: number; of: number };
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
    others: { x: number; z: number; name: string }[];
    /** What the village celebrates today; `on` while it lasts. */
    feast: { x: number; z: number; icon: string; name: string; on: boolean } | null;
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
    this.text('cash-display', `€ ${String(Math.floor(opts.cash)).padStart(8, '0')}`);
    this.width('hp-fill', opts.hp);
    this.toggle('car-hp-row', !opts.vehicle);
    this.toggle('speedo-box', !opts.vehicle);
    if (opts.vehicle) {
      this.width('car-hp-fill', (opts.vehicle.hp / opts.vehicle.spec.maxHp) * 100);
      this.text('speed-val', String(Math.round(Math.abs(opts.vehicle.speed) * 3.6)));
      this.text('vehicle-name', vehicleName(opts.vehicle));
    }
    if (this.shown.get('stars') !== String(opts.wantedLevel)) {
      this.shown.set('stars', String(opts.wantedLevel));
      document.querySelectorAll('#wanted-stars .star').forEach((s, idx) => s.classList.toggle('active', idx < opts.wantedLevel));
    }
    this.text('packages-display', `🏆 ${opts.packagesFound}/${opts.packagesTotal}`);
    this.text('radio-display', `📻 ${opts.radioName}${key('R')}`);
    this.text('street-name', opts.street);
    this.text('zone-name', opts.zone);
    this.text('gps-coords', `${opts.lat.toFixed(4)}° N, ${opts.lon.toFixed(4)}° E`);

    // Mission panel, or only a button in its place
    this.toggle('mission-box', !settings.missionBox);
    this.toggle('btn-show-mission', settings.missionBox);
    this.toggle('btn-start-mission', Boolean(opts.mission));
    this.toggle('btn-stop-mission', !opts.mission);
    if (opts.mission && opts.missionStep) {
      const dist = Math.round(Math.hypot(opts.missionStep.x - opts.x, opts.missionStep.z - opts.z));
      this.text('mission-tag', `${tr('AKTÍVNA MISIA', 'ACTIVE MISSION')} • ${dist} m`);
      const seconds = Math.max(0, Math.floor(opts.missionTimeLeft));
      this.text('btn-show-mission', `🎯 ${dist} m${opts.mission.timeLimit ? ` · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : ''}`);
      this.text('mission-title', opts.mission.title);
      this.text('mission-desc', opts.missionStep.hint);
      this.toggle('mission-timer', !opts.mission.timeLimit);
      if (opts.mission.timeLimit) {
        const left = Math.max(0, Math.floor(opts.missionTimeLeft));
        this.text('mission-timer', `⏱ ${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`);
      }
    } else {
      const { mission, no, of } = opts.offer;
      this.text('btn-show-mission', '🎯');
      this.text('mission-tag', tr('VOĽNÁ JAZDA • GAJARY', 'FREE ROAM • GAJARY'));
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
        icon.innerHTML = ICONS[opts.interactionIcon].draw;
      }
    }

    // The radar does not need sixty pictures a second
    const now = performance.now();
    if (now - this.radarAt < 45) return;
    this.radarAt = now;
    this.drawMinimap(opts.x, opts.z, opts.yaw, opts.allVehicles, opts.goal ?? opts.missionStep, opts.wantedLevel);
  }

  private width(id: string, percent: number): void {
    const v = `${Math.round(Math.max(0, Math.min(100, percent)))}%`;
    if (this.shown.get(id) === v) return;
    this.shown.set(id, v);
    this.el(id).style.width = v;
  }

  /** The part of the world a place lies in: the village, or the land down to the river. */
  private part(x: number): MapBounds {
    const { bounds, river } = this.mapData.meta;
    return river && x < bounds.minX ? river : bounds;
  }

  private drawRadarMap(b: MapBounds): HTMLCanvasElement {
    const sharp = Math.min(2, Math.max(1, window.devicePixelRatio || 1), Math.max(1, settings.pixels));
    this.minimapCanvas.width = this.minimapCanvas.height = Math.round(210 * sharp);
    const s = (this.radarScale = Math.min(RADAR * sharp, 4000 / Math.max(b.maxX - b.minX, b.maxZ - b.minZ)));
    const c = document.createElement('canvas');
    c.width = Math.ceil((b.maxX - b.minX) * s);
    c.height = Math.ceil((b.maxZ - b.minZ) * s);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#131d29';
    ctx.fillRect(0, 0, c.width, c.height);
    const line = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, z], i) => (i ? ctx.lineTo((x - b.minX) * s, (z - b.minZ) * s) : ctx.moveTo((x - b.minX) * s, (z - b.minZ) * s)));
    };
    const areas: Record<string, string> = { pitch_soccer: '#1e6b34', park: '#22543d', playground: '#22543d', cemetery: '#334155', water: '#1f5f8b' };
    for (const a of this.mapData.areas) {
      ctx.fillStyle = areas[a.kind] ?? 'rgba(71, 85, 105, 0.35)';
      line(a.pts);
      ctx.fill();
    }
    for (const h of this.mapData.buildings) {
      ctx.fillStyle = h.kind === 'church' ? '#eab308' : '#2d3b4e';
      line(h.pts);
      ctx.fill();
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const r of this.mapData.roads) {
      if (r.pts.length < 2) continue;
      ctx.strokeStyle = /primary|secondary|tertiary/.test(r.type) ? '#e2e8f0' : r.drivable ? '#7c8ea6' : '#475569';
      ctx.lineWidth = Math.max(r.drivable ? 1.4 : 0.8, r.width * s);
      line(r.pts);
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
    const b = this.part(px);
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
    ctx.fillStyle = '#131d29';
    ctx.fillRect(0, 0, w * k, h * k);
    // North-up radar (easy for Gajary locals to recognize their village layout!)
    ctx.drawImage(this.radarMap, Math.round((w * k) / 2 - (px - b.minX) * scale), Math.round((h * k) / 2 - (pz - b.minZ) * scale));
    ctx.setTransform(k, 0, 0, k, 0, 0);

    ctx.save();
    ctx.translate(cx, cy);
    const toMX = (wx: number) => ((wx - px) * scale) / k;
    const toMY = (wz: number) => ((wz - pz) * scale) / k;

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
      ctx.fillStyle = '#e879f9';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ox, oy, far > 1 ? 3 : 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Today's feast: its sign, at the edge when it is further away
    if (this.feast) {
      let [fx, fy] = [toMX(this.feast.x), toMY(this.feast.z)];
      const far = Math.hypot(fx, fy) / (cx - 13);
      if (far > 1) [fx, fy] = [fx / far, fy / far];
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = this.feast.on ? '#f59e0b' : 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.feast.icon, 0, 1);
      ctx.restore();
    }

    // Target blip (Mission step or Custom GPS Waypoint) — clamped to radar edge if far!
    const target = step ? { x: step.x, z: step.z, color: '#facc15' } : this.customWaypoint ? { ...this.customWaypoint, color: '#ec4899' } : null;
    if (target) {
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
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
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

  private getFullMapTransform() {
    const b = this.part(this.lastPlayerState.x);
    const pad = 24;
    const w = this.fullmapCanvas.width - pad * 2;
    const h = this.fullmapCanvas.height - pad * 2;
    const sx = w / (b.maxX - b.minX);
    const sz = h / (b.maxZ - b.minZ);
    const s = Math.min(sx, sz);
    const ox = (this.fullmapCanvas.width - (b.maxX - b.minX) * s) * 0.5;
    const oz = (this.fullmapCanvas.height - (b.maxZ - b.minZ) * s) * 0.5;
    return { b, s, ox, oz };
  }

  private canvasToWorld(ev: MouseEvent): { x: number; z: number } {
    const rect = this.fullmapCanvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * this.fullmapCanvas.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * this.fullmapCanvas.height;
    const { b, s, ox, oz } = this.getFullMapTransform();
    return {
      x: b.minX + (cx - ox) / s,
      z: b.minZ + (cy - oz) / s,
    };
  }

  private drawFullMap(): void {
    const ctx = this.fullmapCtx;
    const w = this.fullmapCanvas.width;
    const h = this.fullmapCanvas.height;
    const { b, s, ox, oz } = this.getFullMapTransform();
    const mx = (x: number) => ox + (x - b.minX) * s;
    const mz = (z: number) => oz + (z - b.minZ) * s;

    ctx.fillStyle = '#111a26';
    ctx.fillRect(0, 0, w, h);

    // Areas
    for (const a of this.mapData.areas) {
      ctx.fillStyle = a.kind === 'pitch_soccer' ? '#166534' : a.kind === 'cemetery' ? '#334155' : a.kind === 'water' ? '#1f5f8b' : '#1e3a2f';
      ctx.beginPath();
      a.pts.forEach(([x, z], idx) => (idx === 0 ? ctx.moveTo(mx(x), mz(z)) : ctx.lineTo(mx(x), mz(z))));
      ctx.closePath();
      ctx.fill();
    }

    // Buildings
    for (const bld of this.mapData.buildings) {
      ctx.fillStyle = bld.kind === 'church' ? '#facc15' : '#334155';
      ctx.beginPath();
      bld.pts.forEach(([x, z], idx) => (idx === 0 ? ctx.moveTo(mx(x), mz(z)) : ctx.lineTo(mx(x), mz(z))));
      ctx.closePath();
      ctx.fill();
    }

    // Roads
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of this.mapData.roads) {
      const isMain = r.type === 'primary' || r.type === 'secondary' || r.type === 'tertiary';
      ctx.strokeStyle = isMain ? '#f8fafc' : r.drivable ? '#64748b' : '#334155';
      ctx.lineWidth = Math.max(r.drivable ? 1.1 : 0.6, r.width * s);
      ctx.beginPath();
      r.pts.forEach(([x, z], idx) => (idx === 0 ? ctx.moveTo(mx(x), mz(z)) : ctx.lineTo(mx(x), mz(z))));
      ctx.stroke();
    }

    // Autocross
    ctx.strokeStyle = CLAY;
    ctx.lineWidth = Math.max(2, TRACK_WIDTH * s);
    ctx.beginPath();
    LAP.forEach((p, i) => (i ? ctx.lineTo(mx(p.x), mz(p.z)) : ctx.moveTo(mx(p.x), mz(p.z))));
    ctx.stroke();

    // One label per named street, following the longest in-map stretch.
    const streetLabels = new Map<string, { length: number; x: number; z: number; angle: number }>();
    for (const r of this.mapData.roads) {
      if (!r.name || !r.drivable) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [x0, z0] = r.pts[i - 1];
        const [x1, z1] = r.pts[i];
        const x = (x0 + x1) / 2;
        const z = (z0 + z1) / 2;
        if (x < b.minX + 30 || x > b.maxX - 30 || z < b.minZ + 30 || z > b.maxZ - 30) continue;
        const length = Math.hypot(x1 - x0, z1 - z0);
        if (length <= (streetLabels.get(r.name)?.length ?? 0)) continue;
        let angle = Math.atan2(z1 - z0, x1 - x0);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle < -Math.PI / 2) angle += Math.PI;
        streetLabels.set(r.name, { length, x, z, angle });
      }
    }
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (const [name, label] of streetLabels) {
      ctx.save();
      ctx.translate(mx(label.x), mz(label.z));
      ctx.rotate(label.angle);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111a26';
      ctx.strokeText(name, 0, -3);
      ctx.fillStyle = '#d1dce9';
      ctx.fillText(name, 0, -3);
      ctx.restore();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Key POIs with clean non-overlapping labels
    ctx.font = 'bold 11px Inter, sans-serif';
    const keyKinds = new Set(['harbour', 'autocross', 'church', 'restaurant', 'pub', 'car_repair', 'stadium', 'bunker', 'post_office', 'fire_station']);
    const placedLabels: { x: number; y: number; w: number; h: number }[] = [];
    for (const p of this.mapData.pois) {
      if (!keyKinds.has(p.kind) || !within(b, p.x, p.z)) continue;
      const px = mx(p.x);
      const pz = mz(p.z);
      ctx.fillStyle = p.kind === 'car_repair' ? '#38bdf8' : p.kind === 'bunker' ? '#a1a1aa' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(px, pz, 4, 0, Math.PI * 2);
      ctx.fill();

      const labelW = ctx.measureText(p.name).width + 8;
      let ly = pz + 3;
      const lx = px + 7;
      for (const prev of placedLabels) {
        if (lx < prev.x + prev.w && lx + labelW > prev.x && Math.abs(ly - prev.y) < 13) {
          ly = prev.y + 13;
        }
      }
      placedLabels.push({ x: lx, y: ly, w: labelW, h: 12 });
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(lx - 2, ly - 10, labelW, 13);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(p.name, lx + 1, ly);
    }

    if (this.feast && within(b, this.feast.x, this.feast.z)) {
      const [fx, fz] = [mx(this.feast.x), mz(this.feast.z)];
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(fx, fz, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(this.feast.icon, fx, fz + 1);
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111a26';
      ctx.strokeText(this.feast.name, fx + 15, fz);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(this.feast.name, fx + 15, fz);
      ctx.textBaseline = 'alphabetic';
    }

    // Custom Waypoint
    if (this.customWaypoint) {
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(mx(this.customWaypoint.x), mz(this.customWaypoint.z), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Other players
    ctx.font = 'bold 11px Inter, sans-serif';
    for (const o of this.others) {
      if (!within(b, o.x, o.z)) continue;
      const [ox, oz] = [mx(o.x), mz(o.z)];
      ctx.fillStyle = '#e879f9';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ox, oz, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111a26';
      ctx.strokeText(o.name, ox + 8, oz + 4);
      ctx.fillText(o.name, ox + 8, oz + 4);
    }

    // Player marker
    const plx = mx(this.lastPlayerState.x);
    const plz = mz(this.lastPlayerState.z);
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(plx, plz, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private populateFullMapLegend(): void {
    const container = document.getElementById('fullmap-pois')!;

    container.innerHTML = `<div class="legend-title">${tr('RÝCHLY PRESUN', 'FAST TRAVEL')}</div>`;
    if (this.customWaypoint) {
      const go = document.createElement('button');
      go.className = 'poi-jump-btn go';
      go.textContent = tr('📍 Na vybraný bod', '📍 To the chosen point');
      go.addEventListener('click', () => {
        this.fullmapModal.classList.add('hidden');
        this.cb.onFastTravel(this.customWaypoint!.x, this.customWaypoint!.z, tr('Vybraný bod na mape', 'Point chosen on the map'));
      });
      container.appendChild(go);
    }
    for (const f of TRAVEL) {
      const btn = document.createElement('button');
      btn.className = 'poi-jump-btn';
      const name = tr(f.sk, f.en);
      btn.textContent = `${f.icon} ${name}`;
      btn.addEventListener('click', () => {
        this.fullmapModal.classList.add('hidden');
        this.cb.onFastTravel(f.x, f.z, name, f.yaw);
      });
      container.appendChild(btn);
    }
  }
}
