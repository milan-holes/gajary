import { tr } from '../i18n';
import { ICONS, type Hint } from './Icons';

export type TouchMode = 'foot' | 'car' | 'bus' | 'drone' | 'duel' | 'heli';

export interface TouchHooks {
  /** Finger moved over the picture, in CSS pixels. */
  look: (dx: number, dy: number) => void;
  /** Same codes as the keyboard. */
  press: (code: string) => void;
}

interface Button {
  id: string;
  /** Drawn on a 24 × 24 grid. */
  icon: string;
  sk: string;
  en: string;
  /** Pressed once, held down, or switched on and off. */
  kind: 'tap' | 'hold' | 'switch';
  code?: string;
  modes: TouchMode[];
  /** Only there while it can do something, see `offer`. */
  extra?: boolean;
}

const BUTTONS: Button[] = [
  { id: 'use', icon: ICONS.hand, sk: 'Použiť', en: 'Use', kind: 'tap', code: 'KeyF', modes: ['heli', 'duel', 'foot', 'car', 'bus'] },
  { id: 'jump', icon: '<path d="M12 20V6M6 11l6-6 6 6"/>', sk: 'Skok / preliezť / strela', en: 'Jump / climb / shoot', kind: 'hold', modes: ['duel', 'foot'] },
  { id: 'fist', icon: '<path d="M6 12V8.5a1.5 1.5 0 0 1 3 0V7a1.5 1.5 0 0 1 3 0v.5a1.5 1.5 0 0 1 3 0V9a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5zM9 8.5V12M12 7.5V12M15 9v3"/>', sk: 'Úder / prihrávka', en: 'Punch / pass', kind: 'tap', code: 'KeyQ', modes: ['duel', 'foot'] },
  { id: 'kick', icon: '<path d="M8 3v8l-2 4v2h4l3-1h7a1 1 0 0 0 1-1c0-2-2-3-4-3l-4-2V3M6 20h15"/>', sk: 'Kopnúť', en: 'Kick', kind: 'tap', code: 'KeyL', modes: ['duel', 'foot'] },
  { id: 'bell', icon: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0M12 3v2"/>', sk: 'Zazvoniť', en: 'Ring the bell', kind: 'tap', code: 'KeyU', modes: ['foot'], extra: true },
  { id: 'turbo', icon: '<path d="M13 2 5 13h6l-1 9 8-12h-6z"/>', sk: 'Turbo', en: 'Turbo', kind: 'hold', modes: ['car'], extra: true },
  { id: 'fire', icon: ICONS.shell, sk: 'Výstrel', en: 'Fire', kind: 'tap', code: 'KeyQ', modes: ['car'], extra: true },
  { id: 'brake', icon: '<circle cx="12" cy="12" r="9"/><path d="M9.5 17V7h3.2a2.9 2.9 0 0 1 0 5.8H9.5"/>', sk: 'Ručná brzda', en: 'Handbrake', kind: 'hold', modes: ['car'] },
  { id: 'run', icon: '<circle cx="15" cy="4" r="1.7"/><path d="M7 9.5 11 7l3 2-2.5 5 3 2.5-1 5M11.5 14 9 17H4.5M14 9l2 2.5h3.5"/>', sk: 'Beh', en: 'Run', kind: 'switch', modes: ['foot'] },
  { id: 'horn', icon: '<path d="M4 10v4h3l7 5V5L7 10zM17.5 9a4 4 0 0 1 0 6M20 6.5a8 8 0 0 1 0 11"/>', sk: 'Klaksón', en: 'Horn', kind: 'tap', code: 'KeyH', modes: ['car'] },
  { id: 'torch', icon: ICONS.torch, sk: 'Baterka', en: 'Torch', kind: 'tap', code: 'KeyH', modes: ['foot'], extra: true },
  { id: 'radio', icon: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="m7 8 10-5M14 12h4M14 16h4"/><circle cx="8" cy="14" r="2.6"/>', sk: 'Rádio', en: 'Radio', kind: 'tap', code: 'KeyR', modes: ['heli', 'car'] },
  { id: 'view', icon: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="m15 11 6-3.5v9L15 13"/>', sk: 'Pohľad kamery', en: 'Camera view', kind: 'tap', code: 'KeyC', modes: ['heli', 'duel', 'foot', 'car', 'bus'] },
  { id: 'dance', icon: ICONS.dance, sk: 'Tancovať', en: 'Dance', kind: 'tap', code: 'Period', modes: ['foot'], extra: true },
  { id: 'block', icon: '<path d="M12 3 5 5.5V11c0 5 3 8 7 10 4-2 7-5 7-10V5.5z"/>', sk: 'Kryt', en: 'Block', kind: 'hold', modes: ['duel'] },
  { id: 'up', icon: '<path d="M12 21V8M6 13.5 12 7.5l6 6M5 3h14"/>', sk: 'Hore', en: 'Up', kind: 'hold', modes: ['drone', 'heli'] },
  { id: 'down', icon: '<path d="M12 3v13M6 10.5l6 6 6-6M5 21h14"/>', sk: 'Dole', en: 'Down', kind: 'hold', modes: ['drone', 'heli'] },
  { id: 'photo', icon: ICONS.photo, sk: 'Odfotiť', en: 'Take a picture', kind: 'tap', code: 'KeyL', modes: ['drone'] },
  { id: 'home', icon: '<circle cx="6" cy="11.5" r="2.2"/><path d="M2.5 21c0-3.8 1.4-5.2 3.5-5.2S9.5 17.2 9.5 21M20 3.5v6a5 5 0 0 1-5 5h-2M16.5 11 13 14.5l3.5 3.5"/>', sk: 'Dron späť ku mne', en: 'Drone back to me', kind: 'tap', code: 'KeyF', modes: ['drone'] },
  { id: 'fast', icon: ICONS.turbo, sk: 'Rýchlo', en: 'Fast', kind: 'switch', modes: ['drone'] },
];

const svg = (draw: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${draw}</svg>`;

/** On-screen gamepad: a stick under the left thumb, buttons under the right one, the rest of the screen turns the camera. */
export class TouchControls {
  /** Stick: x to the left like the A key, y forwards, both -1 … 1. */
  public x = 0;
  public y = 0;
  private readonly down = new Set<string>();
  private readonly root: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private mode: TouchMode = 'foot';
  private readonly offered = new Set<string>();

  constructor(private readonly hooks: TouchHooks) {
    this.root = document.getElementById('touch')!;
    this.bindStick();
    this.bindLook();
    const pad = document.getElementById('touch-buttons')!;
    for (const b of BUTTONS) {
      const e = document.createElement('button');
      e.type = 'button';
      e.className = `pad-btn pad-${b.id}`;
      e.innerHTML = svg(b.icon);
      const off = () => {
        this.down.delete(b.id);
        e.classList.remove('on');
      };
      e.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if (b.kind === 'switch') {
          if (this.down.has(b.id)) off();
          else {
            this.down.add(b.id);
            e.classList.add('on');
          }
          return;
        }
        e.setPointerCapture(ev.pointerId);
        this.down.add(b.id);
        e.classList.add('on');
        if (b.code) this.hooks.press(b.code);
        navigator.vibrate?.(12);
      });
      if (b.kind !== 'switch') for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(t, off);
      e.addEventListener('contextmenu', (ev) => ev.preventDefault());
      pad.appendChild(e);
      this.buttons.set(b.id, e);
    }
    this.translate();
    this.arrange();
  }

  public get jump(): boolean {
    return this.down.has('jump') || this.down.has('brake');
  }

  public get run(): boolean {
    return this.down.has('run') || this.down.has('turbo') || this.down.has('fast');
  }

  public show(on: boolean): void {
    this.root.classList.toggle('hidden', !on);
    document.body.classList.toggle('touch', on);
    if (!on) this.release();
  }

  public setMode(mode: TouchMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.arrange();
  }

  /** Is the button under a finger right now? */
  public held(id: 'use' | 'fist' | 'up' | 'down' | 'block'): boolean {
    return this.down.has(id);
  }

  /** The button shows what it does here: a car, a fishing rod, a beer. `null`: what it always shows, and for "use" that there is nothing to do. */
  public face(id: 'use' | 'jump' | 'fist', hint: Hint | null, urgent = false): void {
    const e = this.buttons.get(id)!, now = hint?.use ?? '';
    e.classList.toggle('idle', id === 'use' && !hint);
    e.classList.toggle('urgent', urgent);
    const label = hint?.text ?? '';
    if (e.dataset.icon === now && e.dataset.label === label) return;
    if (e.dataset.icon !== now) e.innerHTML = svg(hint ? ICONS[hint.use] : BUTTONS.find((b) => b.id === id)!.icon);
    Object.assign(e.dataset, { icon: now, label });
    this.name(e, id);
  }

  /** Make a button stand out while what it started is going on. */
  public mark(id: 'home', on: boolean): void {
    this.buttons.get(id)!.classList.toggle('urgent', on);
  }

  private name(e: HTMLButtonElement, id: string): void {
    const b = BUTTONS.find((q) => q.id === id)!;
    e.title = e.ariaLabel = e.dataset.label || tr(b.sk, b.en);
  }

  /** Show or hide a button that is not always of use. */
  public offer(id: 'bell' | 'turbo' | 'fire' | 'torch' | 'dance', on: boolean): void {
    if (this.offered.has(id) === on) return;
    if (on) this.offered.add(id);
    else {
      this.offered.delete(id);
      this.down.delete(id);
    }
    this.arrange();
  }

  public translate(): void {
    for (const b of BUTTONS) {
      const e = this.buttons.get(b.id);
      if (e) this.name(e, b.id);
    }
  }

  /** Let go of everything, for instance when a menu opens. */
  public release(): void {
    this.x = this.y = 0;
    for (const id of ['jump', 'brake', 'use', 'fist', 'turbo', 'up', 'down', 'block']) {
      this.down.delete(id);
      this.buttons.get(id)?.classList.remove('on');
    }
  }

  private arrange(): void {
    for (const b of BUTTONS) this.buttons.get(b.id)!.classList.toggle('hidden', !b.modes.includes(this.mode) || (b.extra === true && !this.offered.has(b.id)));
    // A finger that is still on a button of the last mode counts no more
    for (const id of ['jump', 'brake', 'up', 'down', 'fast', 'block']) {
      this.down.delete(id);
      this.buttons.get(id)?.classList.remove('on');
    }
  }

  private bindStick(): void {
    const zone = document.getElementById('touch-move')!;
    const base = document.getElementById('touch-stick')!;
    const knob = document.getElementById('touch-knob')!;
    let id: number | null = null;
    let cx = 0, cy = 0;
    const move = (e: PointerEvent) => {
      const R = base.offsetWidth * 0.38;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        // The stick follows a thumb that slides away
        cx += (dx / d) * (d - R);
        cy += (dy / d) * (d - R);
        dx *= R / d;
        dy *= R / d;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = (v: number) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
      this.x = -dead(dx / R);
      this.y = -dead(dy / R);
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId;
      zone.setPointerCapture(id);
      const r = zone.getBoundingClientRect(), half = base.offsetWidth / 2;
      cx = Math.max(r.left + half, e.clientX);
      cy = Math.min(r.bottom - half, e.clientY);
      base.style.left = `${cx - r.left - half}px`;
      base.style.top = `${cy - r.top - half}px`;
      base.style.bottom = 'auto';
      base.classList.add('on');
      move(e);
    });
    zone.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      this.x = this.y = 0;
      knob.style.transform = '';
      base.style.left = base.style.top = base.style.bottom = '';
      base.classList.remove('on');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  private bindLook(): void {
    const zone = document.getElementById('touch-look')!;
    let id: number | null = null;
    let lx = 0, ly = 0;
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId;
      zone.setPointerCapture(id);
      [lx, ly] = [e.clientX, e.clientY];
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      this.hooks.look(e.clientX - lx, e.clientY - ly);
      [lx, ly] = [e.clientX, e.clientY];
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === id) id = null;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }
}
