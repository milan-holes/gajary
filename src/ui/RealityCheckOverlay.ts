import type { MapMeta } from '../types';
import { getGoogleMapsApiKey } from '../config/mapsKey';
import { tr } from '../i18n';

export interface StoredSvFrame {
  id: string;
  street: string;
  req: { lat: number; lon: number; heading: number; fov: number };
  game: { x: number; z: number };
  url?: string;
  capture: {
    status: string;
    file?: string;
    lat?: number;
    lon?: number;
    heading?: number;
    fov?: number;
    snapDistM?: number;
    address?: string;
    date?: string;
  } | null;
  gsvMeta?: {
    status: string;
    panoId?: string;
    lat?: number;
    lon?: number;
    date?: string;
    snapDistM?: number;
    copyright?: string;
  };
  review?: { status: string; notes: string[] };
}

export interface CameraSnapTarget {
  x: number;
  y: number;
  z: number;
  headingDeg: number; // Compass: 0=North (-Z), 90=East (+X)
  /** Street View's field of view is vertical; checked against known house corners. */
  verticalFov: number;
}

type LookOffset = -90 | 0 | 90;

export class RealityCheckOverlay {
  private meta: MapMeta;
  private onSnapCamera: (target: CameraSnapTarget | null) => void;
  private storedFrames: StoredSvFrame[] = [];
  private liveDenseFrames: StoredSvFrame[] = [];
  private allFrames: StoredSvFrame[] = [];
  private filteredFrames: StoredSvFrame[] = [];
  private currentIndex = 0;
  private active = false;
  private ghostMode = false;
  private liveAllMode = false;
  private lookOffset: LookOffset = 0;

  private panel: HTMLElement;
  private ghostImg: HTMLImageElement;
  private cardImg: HTMLImageElement;
  private liveIframe: HTMLIFrameElement;
  private selectStreet: HTMLSelectElement;
  private counterEl: HTMLElement;
  private metaEl: HTMLElement;
  private opacityInput: HTMLInputElement;
  private ghostBtn: HTMLButtonElement;
  private liveBtn: HTMLButtonElement;
  private btnLeft: HTMLButtonElement;
  private btnAhead: HTMLButtonElement;
  private btnRight: HTMLButtonElement;

  constructor(meta: MapMeta, onSnapCamera: (target: CameraSnapTarget | null) => void) {
    this.meta = meta;
    this.onSnapCamera = onSnapCamera;

    this.panel = document.getElementById('reality-check-panel')!;
    this.ghostImg = document.getElementById('rc-ghost-img') as HTMLImageElement;
    this.cardImg = document.getElementById('rc-card-img') as HTMLImageElement;
    this.liveIframe = document.getElementById('rc-live-iframe') as HTMLIFrameElement;
    this.selectStreet = document.getElementById('rc-street-select') as HTMLSelectElement;
    this.counterEl = document.getElementById('rc-counter')!;
    this.metaEl = document.getElementById('rc-meta')!;
    this.opacityInput = document.getElementById('rc-opacity') as HTMLInputElement;
    this.ghostBtn = document.getElementById('rc-toggle-ghost') as HTMLButtonElement;
    this.liveBtn = document.getElementById('rc-toggle-live') as HTMLButtonElement;
    this.btnLeft = document.getElementById('rc-view-left') as HTMLButtonElement;
    this.btnAhead = document.getElementById('rc-view-ahead') as HTMLButtonElement;
    this.btnRight = document.getElementById('rc-view-right') as HTMLButtonElement;

    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-reality-check')?.addEventListener('click', () => void this.toggle());
    document.getElementById('rc-close')?.addEventListener('click', () => this.close());
    document.getElementById('rc-prev')?.addEventListener('click', () => this.step(-1));
    document.getElementById('rc-next')?.addEventListener('click', () => this.step(1));
    document.getElementById('rc-reload')?.addEventListener('click', () => void this.loadManifest(true));

    this.selectStreet.addEventListener('change', () => {
      this.applyStreetFilter();
      this.showCurrentFrame();
    });

    this.liveBtn.addEventListener('click', () => {
      this.liveAllMode = !this.liveAllMode;
      this.rebuildActivePool(true);
      this.showCurrentFrame();
    });

    this.btnLeft.addEventListener('click', () => this.setLookOffset(-90));
    this.btnAhead.addEventListener('click', () => this.setLookOffset(0));
    this.btnRight.addEventListener('click', () => this.setLookOffset(90));

    this.ghostBtn.addEventListener('click', () => {
      this.ghostMode = !this.ghostMode;
      this.syncGhostView();
    });

    this.opacityInput.addEventListener('input', () => {
      this.ghostImg.style.opacity = String(parseFloat(this.opacityInput.value));
    });
  }

  private setLookOffset(offset: LookOffset): void {
    this.lookOffset = offset;
    this.btnLeft.classList.toggle('active', offset === -90);
    this.btnAhead.classList.toggle('active', offset === 0);
    this.btnRight.classList.toggle('active', offset === 90);
    if (this.active) this.showCurrentFrame();
  }

  public isActive(): boolean {
    return this.active;
  }

  public async toggle(): Promise<void> {
    if (this.active) {
      this.close();
      return;
    }
    await this.loadManifest(false);
    this.active = true;
    this.panel.classList.remove('hidden');
    this.showCurrentFrame();
  }

  public close(): void {
    this.active = false;
    this.ghostMode = false;
    this.panel.classList.add('hidden');
    this.ghostImg.classList.add('hidden');
    this.liveIframe.src = 'about:blank';
    this.onSnapCamera(null);
  }

  public step(delta: number): void {
    if (!this.active || this.filteredFrames.length === 0) return;
    this.currentIndex = (this.currentIndex + delta + this.filteredFrames.length) % this.filteredFrames.length;
    this.showCurrentFrame();
  }

  private async loadManifest(keepFilter: boolean): Promise<void> {
    try {
      const ts = Date.now();
      const [baseResp, denseResp] = await Promise.all([
        fetch(`/references/streetview/manifest.json?t=${ts}`),
        fetch(`/references/streetview/dense-manifest.json?t=${ts}`).catch(() => null),
      ]);
      const baseData = (baseResp.ok ? await baseResp.json() : {}) as { frames?: StoredSvFrame[] };
      const baseFrames: StoredSvFrame[] = baseData.frames || [];
      this.storedFrames = baseFrames.filter(
        (fr) => fr.capture && fr.capture.status === 'ok' && fr.capture.file
      );

      if (denseResp && denseResp.ok) {
        const denseData = await denseResp.json() as { frames?: StoredSvFrame[] };
        this.liveDenseFrames = denseData.frames || baseFrames;
      } else {
        this.liveDenseFrames = baseFrames;
      }

      this.rebuildActivePool(keepFilter);
    } catch {
      this.storedFrames = [];
      this.liveDenseFrames = [];
      this.allFrames = [];
      this.filteredFrames = [];
      this.metaEl.textContent = tr('Žiadne Street View snímky (spusti npm run dev).', 'No Street View pictures (run npm run dev).');
    }
  }

  private rebuildActivePool(keepFilter: boolean): void {
    this.liveBtn.classList.toggle('active', this.liveAllMode);
    this.liveBtn.textContent = this.liveAllMode
      ? `🌐 Live Dense (${this.liveDenseFrames.length})`
      : `🖼️ Stored (${this.storedFrames.length}) → Live ${this.liveDenseFrames.length}`;

    this.allFrames = this.liveAllMode ? [...this.liveDenseFrames] : [...this.storedFrames];

    const prevVal = keepFilter ? this.selectStreet.value : '__all__';
    const streets = Array.from(new Set(this.allFrames.map((f) => f.street))).sort();
    const label = this.liveAllMode ? tr('Všetky ulice — Live 15m', 'All streets — Live 15m') : tr('Všetky uložené ulice', 'All saved streets');
    this.selectStreet.innerHTML = `<option value="__all__">${label} (${this.allFrames.length})</option>`;
    for (const s of streets) {
      const cnt = this.allFrames.filter((f) => f.street === s).length;
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = `${s} (${cnt})`;
      this.selectStreet.appendChild(opt);
    }
    this.selectStreet.value = streets.includes(prevVal) ? prevVal : '__all__';
    this.applyStreetFilter();
  }

  private applyStreetFilter(): void {
    const val = this.selectStreet.value;
    this.filteredFrames =
      val === '__all__' ? [...this.allFrames] : this.allFrames.filter((f) => f.street === val);
    this.currentIndex = 0;
  }

  private syncGhostView(allowGhost = true): void {
    const showGhost = allowGhost && this.ghostMode;
    this.ghostBtn.classList.toggle('active', showGhost);
    this.ghostBtn.textContent = showGhost ? '👻 Ghost ON' : '👻 Ghost Overlay';
    this.ghostBtn.disabled = !allowGhost;
    this.ghostImg.classList.toggle('hidden', !showGhost);
    this.ghostImg.style.opacity = String(parseFloat(this.opacityInput.value));
  }

  private showCurrentFrame(): void {
    if (this.filteredFrames.length === 0) {
      this.counterEl.textContent = '0 / 0';
      this.metaEl.textContent = tr('Zatiaľ žiadne snímky pre tento filter.', 'No pictures for this filter yet.');
      this.cardImg.removeAttribute('src');
      this.ghostImg.removeAttribute('src');
      this.liveIframe.classList.add('hidden');
      return;
    }

    const fr = this.filteredFrames[this.currentIndex];
    const cap = fr.capture;
    const gm = fr.gsvMeta;
    const hasStored = Boolean(cap && cap.status === 'ok' && cap.file);
    const hasLivePano = Boolean(gm && gm.status === 'OK' && gm.panoId);
    const apiKey = getGoogleMapsApiKey();

    const lat = (this.liveAllMode ? gm?.lat : cap?.lat) ?? gm?.lat ?? cap?.lat ?? fr.req.lat;
    const lon = (this.liveAllMode ? gm?.lon : cap?.lon) ?? gm?.lon ?? cap?.lon ?? fr.req.lon;
    const baseHdg = (this.liveAllMode ? fr.req.heading : cap?.heading) ?? fr.req.heading;
    const hdg = this.liveAllMode ? (baseHdg + this.lookOffset + 360) % 360 : baseHdg;
    const fov = cap?.fov ?? fr.req.fov;
    const sideLabel = this.lookOffset === -90 ? 'LEFT' : this.lookOffset === 90 ? 'RIGHT' : 'AHEAD';

    if (!this.liveAllMode && hasStored) {
      const imgUrl = `/${cap!.file}?t=${Date.now()}`;
      this.cardImg.src = imgUrl;
      this.ghostImg.src = imgUrl;
      this.cardImg.classList.remove('hidden');
      this.liveIframe.classList.add('hidden');
      this.syncGhostView(true);
      this.metaEl.textContent = `${fr.street} • ${cap?.address || ''} • ${cap?.date || gm?.date || ''} • ${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E • Hdg ${Math.round(hdg)}°`;
    } else if (apiKey && gm?.status === 'ZERO_RESULTS') {
      this.cardImg.classList.add('hidden');
      this.liveIframe.classList.remove('hidden');
      this.liveIframe.src = `https://www.google.com/maps/embed/v1/view?key=${encodeURIComponent(
        apiKey
      )}&center=${lat.toFixed(6)},${lon.toFixed(6)}&zoom=19&maptype=satellite`;
      this.syncGhostView(false);
      this.metaEl.textContent = `NO STREET VIEW PANO • ${fr.street} • Satelit • ${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E`;
    } else if (apiKey) {
      // Live official Google Maps Embed API Street View ($0 unlimited!) pinned to exact official pano_id!
      this.cardImg.classList.add('hidden');
      this.liveIframe.classList.remove('hidden');
      const panoParam = hasLivePano
        ? `pano=${encodeURIComponent(gm!.panoId!)}`
        : `location=${lat.toFixed(6)},${lon.toFixed(6)}`;
      this.liveIframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(
        apiKey
      )}&${panoParam}&heading=${Math.round(hdg)}&pitch=0&fov=${Math.round(fov)}`;
      this.syncGhostView(false);
      const dateTag = gm?.date ? ` • ${gm.date}` : '';
      const snapTag = gm?.snapDistM !== undefined ? ` • snap ${gm.snapDistM}m` : '';
      this.metaEl.textContent = `LIVE 15m (${sideLabel}) • ${fr.street}${dateTag}${snapTag} • ${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E • Hdg ${Math.round(hdg)}°`;
    } else if (hasStored) {
      const imgUrl = `/${cap!.file}?t=${Date.now()}`;
      this.cardImg.src = imgUrl;
      this.ghostImg.src = imgUrl;
      this.cardImg.classList.remove('hidden');
      this.liveIframe.classList.add('hidden');
      this.syncGhostView(true);
      this.metaEl.textContent = `${fr.street} (stored; nastav VITE_GOOGLE_MAPS_API_KEY pre live 15m)`;
    } else {
      this.cardImg.classList.add('hidden');
      this.liveIframe.classList.remove('hidden');
      this.liveIframe.src = `https://maps.google.com/maps?q=${lat.toFixed(6)},${lon.toFixed(6)}&t=k&z=19&ie=UTF8&iwloc=&output=embed`;
      this.syncGhostView(false);
      this.metaEl.textContent = `Nastav VITE_GOOGLE_MAPS_API_KEY v .env pre live 360° Street View • ${fr.street}`;
    }

    this.counterEl.textContent = `${this.currentIndex + 1} / ${this.filteredFrames.length} • ${fr.id}`;

    // Snap 3D camera to exact Street View GPS position & compass heading (including Left/Ahead/Right offset)!
    const x = (lon - this.meta.lon0) * this.meta.metersPerDeg * this.meta.cosLat;
    const z = -(lat - this.meta.lat0) * this.meta.metersPerDeg;
    this.onSnapCamera({ x, y: 2.5, z, headingDeg: hdg, verticalFov: fov });
  }
}
