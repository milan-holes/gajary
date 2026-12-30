/**
 * Counting visits. Everybody is counted without cookies, by the hosting itself (Vercel Web Analytics; only in builds made there): nothing is stored on the device, so
 * nobody has to be asked. Google Analytics 4 sets cookies and therefore starts only after a yes; it needs a measurement id (`VITE_GA_ID`). No advertising, no names, no positions.
 */
import { inject } from '@vercel/analytics';
import { setSettings, settings, onSettings } from './settings';

const ID: string = (import.meta.env.VITE_GA_ID ?? '').trim();

/** Is there anything to ask? */
export const analyticsOffered: boolean = /^G-[A-Z0-9]{4,}$/i.test(ID);
/** Does the hosting count visits? */
export const visitsCounted: boolean = import.meta.env.VITE_VISITS === 'vercel';

/** Only those who have agreed. */
export const counted = (): boolean => settings.analytics === 'yes';

type Call = (...args: unknown[]) => void;
const w = window as unknown as { dataLayer?: unknown[]; gtag?: Call } & Record<string, unknown>;

let started = false;

function load(src: string): void {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  // Blocked or offline: the game goes on without it
  s.onerror = () => undefined;
  document.head.appendChild(s);
}

function start(): void {
  if (started || !analyticsOffered) return;
  started = true;
  w.dataLayer ??= [];
  // Google's script looks for the arguments object itself, an array would be ignored
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  w.gtag('js', new Date());
  w.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`);
}

/** Count something the player did, for instance that a game was started. */
export function track(event: string, data: Record<string, string | number> = {}): void {
  if (started && counted()) w.gtag?.('event', event, data);
}

/** The question stands small at the foot of the start screen until it has been answered; the switch in the settings holds as well. */
export function bindAnalytics(): void {
  if (visitsCounted) {
    // The code of an invitation to a friend's game stands behind the question mark: nobody else's business
    inject({ mode: 'production', beforeSend: (e) => ({ ...e, url: e.url.split(/[?#]/)[0] }) }, import.meta.env.VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG);
  }
  const box = document.getElementById('consent')!;
  const follow = () => {
    box.classList.toggle('hidden', !analyticsOffered || settings.analytics !== 'ask');
    if (analyticsOffered) w[`ga-disable-${ID}`] = !counted();
    if (counted()) start();
  };
  document.getElementById('consent-yes')!.addEventListener('click', () => setSettings({ analytics: 'yes' }));
  document.getElementById('consent-no')!.addEventListener('click', () => setSettings({ analytics: 'no' }));
  onSettings((changed) => changed.includes('analytics') && follow());
  follow();
}
