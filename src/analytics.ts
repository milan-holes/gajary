/**
 * Google Analytics 4, only if the build was given a measurement id (`VITE_GA_ID`) and only after the player has agreed. Until then nothing is
 * loaded and nothing is sent; no advertising, no names, no positions.
 */
import { setSettings, settings, onSettings } from './settings';

const ID: string = (import.meta.env.VITE_GA_ID ?? '').trim();

/** Is there anything to agree to? */
export const analyticsOffered: boolean = /^G-[A-Z0-9]{4,}$/i.test(ID);

type Gtag = (...args: unknown[]) => void;
const w = window as unknown as { dataLayer?: unknown[]; gtag?: Gtag } & Record<string, unknown>;

let started = false;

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
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  // Blocked or offline: the game goes on without it
  s.onerror = () => undefined;
  document.head.appendChild(s);
}

/** Count something the player did, for instance that a game was started. */
export function track(event: string, data: Record<string, string | number> = {}): void {
  if (started && settings.analytics === 'yes') w.gtag?.('event', event, data);
}

/** Ask once on the start screen, and follow the switch in the settings. */
export function bindAnalytics(): void {
  const box = document.getElementById('consent')!;
  const follow = () => {
    box.classList.toggle('hidden', !analyticsOffered || settings.analytics !== 'ask');
    if (analyticsOffered) w[`ga-disable-${ID}`] = settings.analytics !== 'yes';
    if (settings.analytics === 'yes') start();
  };
  document.getElementById('consent-yes')!.addEventListener('click', () => setSettings({ analytics: 'yes' }));
  document.getElementById('consent-no')!.addEventListener('click', () => setSettings({ analytics: 'no' }));
  onSettings((changed) => changed.includes('analytics') && follow());
  follow();
}
