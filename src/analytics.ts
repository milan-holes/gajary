/**
 * Google Analytics 4, only if the build was given a measurement id (`VITE_GA_ID`). On by default by the user's wish (2026-12-30): the start screen says so
 * and offers to switch it off, which holds from then on. No advertising, no names, no positions.
 */
import { setSettings, settings, onSettings } from './settings';

const ID: string = (import.meta.env.VITE_GA_ID ?? '').trim();

/** Is there anything to switch off? */
export const analyticsOffered: boolean = /^G-[A-Z0-9]{4,}$/i.test(ID);

/** Everybody is counted who has not refused. */
export const counted = (): boolean => settings.analytics !== 'no';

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
  if (started && counted()) w.gtag?.('event', event, data);
}

/** Say so on the start screen until the player has answered, and follow the switch in the settings. */
export function bindAnalytics(): void {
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
