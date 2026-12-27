/**
 * The game as an installed app: storing it on the device, updates and installation. The service worker behind it
 * is `pwa/service-worker.js`; it exists only in built versions, never on the development server.
 */
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface AppState {
  /** `none`: not possible here (development server, old browser, no https). */
  status: 'none' | 'starting' | 'checking' | 'downloading' | 'stored' | 'update' | 'failed';
  /** Share of the running download, 0 … 1. */
  progress: number;
  /** A downloaded version the player has not been asked about yet. */
  fresh: boolean;
  /** The browser offers to install the game. */
  installable: boolean;
}

export const version = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content ?? 'dev';
export const app: AppState = { status: 'none', progress: 0, fresh: false, installable: false };

/** Development goes fast: ask for a new version every hour of play. */
export const CHECK_EVERY = 60 * 60 * 1000;
/** Timers stand still while a device sleeps, so the clock decides, not the count of ticks. */
export const due = (now: number, last: number): boolean => now - last >= CHECK_EVERY;

export const isInstalled = (): boolean =>
  ['standalone', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement) ||
  Boolean((navigator as { standalone?: boolean }).standalone);

/** iPhones and iPads install only by hand, from the share menu. */
export const isApple = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

const listeners: (() => void)[] = [];
export const onApp = (l: () => void): void => void listeners.push(l);
function set(patch: Partial<AppState>): void {
  Object.assign(app, patch);
  for (const l of listeners) l();
}

let registration: ServiceWorkerRegistration | null = null;
let installPrompt: InstallPrompt | null = null;
let restarting = false;
/** When the server was last asked, and the version for which the player has said "later". */
let asked = 0;
let declined: ServiceWorker | null = null;

const newest = (): ServiceWorker | null => registration?.waiting ?? registration?.active ?? null;
/** The player goes on with the old version; the next question comes with the next version. */
export function later(): void {
  declined = newest();
  set({ fresh: false });
}
const arrived = (): void => set({ status: 'update', progress: 1, fresh: newest() !== declined });

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e as InstallPrompt;
  set({ installable: true });
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  set({ installable: false });
  keep();
});

/** Ask the browser not to throw the stored game away when the disk fills up. */
function keep(): void {
  navigator.storage?.persist?.().catch(() => undefined);
}

/** Where things stand, read from the workers themselves. */
function settle(): void {
  if (!registration) return;
  const { installing, waiting, active } = registration;
  if (installing) set({ status: 'downloading' });
  else if (waiting && active) arrived();
  else if (active || waiting) {
    set({ status: 'stored', progress: 1 });
    // This page may be older than what is stored: another window restarted into a new version
    active?.postMessage('version');
  }
  else set({ status: 'failed' });
}

function follow(worker: ServiceWorker | null): void {
  if (!worker) return;
  set({ status: 'downloading', progress: 0 });
  worker.addEventListener('statechange', settle);
}

async function register(): Promise<void> {
  asked = Date.now();
  try {
    const r = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' });
    if (r !== registration) r.addEventListener('updatefound', () => follow(r.installing));
    registration = r;
    if (r.installing) follow(r.installing);
    else settle();
  } catch (err) {
    console.warn('The game could not be stored for offline play:', err);
    set({ status: 'failed' });
  }
}

/** Start keeping the game on the device. Called once the map is loaded, so that the two do not compete. */
export async function startOffline(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  set({ status: 'starting' });
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e) => {
    const m = e.data as { type?: string; version?: string; done?: number; total?: number };
    if (m.type === 'version' && m.version !== version && app.status === 'stored') arrived();
    // The last of these can arrive after the download has ended
    if (m.type === 'progress' && (!registration || registration.installing)) set({ status: 'downloading', progress: m.total ? m.done! / m.total : 1 });
  });
  // Another window may have switched the version; only the window that asked for it starts afresh
  sw.addEventListener('controllerchange', () => restarting && location.reload());
  await register();
  if (isInstalled()) keep();
  const ask = () => void (due(Date.now(), asked) && navigator.onLine && check());
  window.setInterval(ask, 60 * 1000);
  // Back from another window or from sleep
  document.addEventListener('visibilitychange', () => document.hidden || ask());
  window.addEventListener('online', () => void check());
}

/** Ask the server for a newer version; it is downloaded by itself. */
export async function check(): Promise<void> {
  if (app.status === 'none' || app.status === 'downloading' || app.status === 'checking') return;
  const before = app.status;
  asked = Date.now();
  set({ status: 'checking' });
  // The first download failed: nothing to update yet, begin again
  if (!registration?.active) return register();
  try {
    await registration.update();
    settle();
  } catch {
    // No internet, or the server is down: what is stored goes on working
    set({ status: before });
  }
}

/** Switch to the downloaded version. Ends the current play. */
export function restart(): void {
  if (!registration?.waiting) return location.reload();
  restarting = true;
  registration.waiting.postMessage('take-over');
}

export async function install(): Promise<void> {
  const p = installPrompt;
  if (!p) return;
  installPrompt = null;
  set({ installable: false });
  await p.prompt();
}
