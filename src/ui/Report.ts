import { tr } from '../i18n';
import { version } from '../offline';
import { settings, touchOn } from '../settings';

/** Where bugs and ideas are collected. */
export const ISSUES = 'https://github.com/milan-holes/gta-gajary/issues';

export type ReportKind = 'bug' | 'idea';

export interface ReportPlace {
  street: string;
  x: number;
  z: number;
  lat: number;
  lon: number;
}

/**
 * Address of GitHub's own form for a new issue, already filled in. Nothing is sent from here: the player reads the text, changes it and
 * submits it there. It never holds the name typed for the character or any saved key.
 */
export function reportUrl(kind: ReportKind, place: ReportPlace | null): string {
  const bug = kind === 'bug';
  const lines = bug
    ? [tr('**Čo sa stalo?**', '**What happened?**'), '', '', tr('**Čo malo byť inak?**', '**What should have happened?**'), '', '']
    : [tr('**Čo by si v hre chcel(a)?**', '**What would you like in the game?**'), '', '', tr('**Ako je to v skutočných Gajaroch?** (ak ide o miesto alebo dom)', '**How is it in the real Gajary?** (for a place or a house)'), '', ''];
  lines.push('---');
  if (place) {
    lines.push(`- ${tr('Miesto', 'Place')}: ${place.street}, x ${place.x.toFixed(0)}, z ${place.z.toFixed(0)}`);
    lines.push(`- https://www.openstreetmap.org/?mlat=${place.lat.toFixed(6)}&mlon=${place.lon.toFixed(6)}#map=19/${place.lat.toFixed(6)}/${place.lon.toFixed(6)}`);
  }
  lines.push(`- ${tr('Verzia', 'Version')}: ${version} · ${settings.lang} · ${settings.quality}${touchOn() ? ' · gamepad' : ''}`);
  if (bug) lines.push(`- ${navigator.userAgent}`);
  const query = new URLSearchParams({
    title: bug ? tr('Chyba: ', 'Bug: ') : tr('Nápad: ', 'Idea: '),
    body: lines.join('\n'),
    labels: bug ? 'bug' : 'enhancement',
  });
  return `${ISSUES}/new?${query}`;
}

let where: () => ReportPlace | null = () => null;

/** Buttons marked `data-report` open the form in a new tab. `place` tells where the player stands, once they play. */
export function bindReports(place: () => ReportPlace | null): void {
  where = place;
  document.querySelectorAll<HTMLElement>('[data-report]').forEach((b) => b.addEventListener('click', () => {
    b.blur();
    openReport(b.dataset.report as ReportKind);
  }));
}

export function openReport(kind: ReportKind): void {
  document.exitPointerLock?.();
  window.open(reportUrl(kind, where()), '_blank', 'noopener');
}
