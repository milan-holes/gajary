import data from '../changelog.json';

export interface Change {
  type: 'feat' | 'fix';
  sk: string;
  en: string;
}
export interface Release {
  version: string;
  date: string;
  changes: Change[];
}

const log = data as { next: Change[]; releases: Release[] };

/** Released versions, newest first. */
export const releases: readonly Release[] = log.releases;
/** What is done but not released yet; only shown on the development server. */
export const upcoming: readonly Change[] = import.meta.env.PROD ? [] : log.next;
export const released: string = releases[0].version;
