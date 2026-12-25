export interface Change { type: string; sk: string; en: string }
export interface Log { next: Change[]; releases: { version: string; date: string; changes: Change[] }[] }
export function nextVersion(version: string, how: string): string;
export function stepFor(changes: { type: string }[]): 'minor' | 'patch';
export function release(log: Log, date: string, how?: string): Log;
export function notes(changes: Change[]): string;
export function markdown(log: Log): string;
export function format(log: Log): string;
