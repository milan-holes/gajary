import { tr } from '../i18n';
import { version } from '../offline';
import { settings, touchOn } from '../settings';

/** Where bugs and ideas are collected. */
export const ISSUES = 'https://github.com/milan-holes/gajary/issues';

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

/** What can be wrong with a place. */
export const FINDING_KINDS = [
  ['shape', 'Tvar alebo výška domu', 'Shape or height of a house'], ['look', 'Farba, okná, dvere, strecha', 'Colour, windows, doors, roof'], ['missing', 'Niečo chýba', 'Something is missing'],
  ['extra', 'Niečo tu nemá byť', 'Something should not be here'], ['name', 'Názov, číslo, nápis', 'Name, number, sign'], ['road', 'Cesta, chodník, plot', 'Road, pavement, fence'], ['other', 'Iné', 'Something else'],
] as const;
export type FindingKind = (typeof FINDING_KINDS)[number][0];

export interface FindingPlace {
  /** Metres of the game, as in the map files. */
  x: number;
  z: number;
  /** Height above the ground of the spot itself. */
  y: number;
  lat: number;
  lon: number;
  /** Where the player looked, degrees from north. */
  heading: number;
  street: string;
  /** Nearest real address, "Hlavná 64"; may be empty. */
  address: string;
  /** Id of the building in the map; 0 is none. */
  building: number;
}

export interface Finding extends FindingPlace {
  id: number;
  made: string;
  kind: FindingKind;
  text: string;
  sent: boolean;
  /** Address of the issue the game has made of it. */
  issue?: string;
  /** Number of pictures, the one of the game included. */
  pictures: number;
}

export const pictureNames = (f: Finding): string[] => Array.from({ length: f.pictures }, (_, i) => `gajary-${f.id}-${i ? `foto-${i}` : 'hra'}.jpg`);

export const findingTitle = (f: Finding): string => {
  const kind = FINDING_KINDS.find(([id]) => id === f.kind)!;
  return `${tr('Skutočnosť', 'Reality')}: ${f.address || f.street} — ${tr(kind[1], kind[2]).toLowerCase()}`;
};

/** One place that differs from reality: words for people, and the exact place once more in a block a program can read. `sent`: the pictures come along. */
export function findingBody(f: Finding, sent: boolean): string {
  const kind = FINDING_KINDS.find(([id]) => id === f.kind)!, at = `${f.lat.toFixed(6)},${f.lon.toFixed(6)}`;
  const exact = { x: +f.x.toFixed(2), z: +f.z.toFixed(2), y: +f.y.toFixed(2), lat: +f.lat.toFixed(6), lon: +f.lon.toFixed(6), heading: Math.round(f.heading), address: f.address, street: f.street, building: f.building || null, kind: f.kind, version, noted: f.made };
  return [
    `**${tr('Čo nesedí', 'What is wrong')}:** ${tr(kind[1], kind[2])}`, '', `**${tr('Ako je to v skutočnosti', 'How it is in reality')}**`, '', f.text || '…', '',
    ...(sent ? [] : [`**${tr('Obrázky', 'Pictures')}** (${tr('pretiahni ich sem zo stiahnutých súborov', 'drag them here from your downloads')})`, '', ...pictureNames(f).map((n) => `- ${n}`), '']), '---',
    `**${tr('Presné miesto', 'Exact place')}:** ${f.address || f.street}`,
    `- [OpenStreetMap](https://www.openstreetmap.org/?mlat=${f.lat.toFixed(6)}&mlon=${f.lon.toFixed(6)}#map=19/${f.lat.toFixed(6)}/${f.lon.toFixed(6)})`,
    `- [Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${at}&heading=${Math.round(f.heading)})`, '', '```json', JSON.stringify(exact), '```',
  ].join('\n');
}

/** GitHub's own form, filled in. An address cannot carry pictures: the player adds them there. */
export const findingUrl = (f: Finding): string => `${ISSUES}/new?${new URLSearchParams({ title: findingTitle(f), body: findingBody(f, false), labels: 'reality' })}`;
