import { createHash, randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** What is kept about somebody who has played online. No address, no e-mail, no place. */
export interface PlayerRecord {
  /** Number shown to the owner of the server; not secret. */
  id: number;
  name: string;
  hero: string;
  /** Times as ISO strings. */
  first: string;
  last: string;
  visits: number;
  minutes: number;
  banned?: boolean;
}

/** Whoever has not been here for so long is forgotten. */
const KEEP_DAYS = 365;

const digest = (secret: string): string => createHash('sha256').update(secret).digest('hex');

/**
 * Everybody who has ever logged in, in `players.json`, and every login and logout as a line of `logins.jsonl`. A player is recognised by a secret their
 * browser made up; only its hash is stored, so the file cannot be used to log in as somebody else.
 */
export class Players {
  readonly dir: string;
  private readonly list = new Map<string, PlayerRecord>();
  private timer: NodeJS.Timeout | null = null;

  constructor(dir: string, now = new Date()) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'players.json');
    if (fs.existsSync(file)) {
      // A broken file must not be overwritten by an empty one: better not to start
      const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, PlayerRecord>;
      const oldest = now.getTime() - KEEP_DAYS * 86_400_000;
      for (const [key, r] of Object.entries(saved)) if (r.banned || Date.parse(r.last) > oldest) this.list.set(key, r);
      this.trimLog(oldest);
    }
  }

  get size(): number {
    return this.list.size;
  }

  all(): PlayerRecord[] {
    return [...this.list.values()].sort((a, b) => b.last.localeCompare(a.last));
  }

  byId(id: number): PlayerRecord | null {
    return this.all().find((r) => r.id === id) ?? null;
  }

  /** Write down a login. A name somebody else already has gets a number behind it. */
  login(secret: string, name: string, hero: string, now = new Date()): PlayerRecord {
    const key = digest(secret), time = now.toISOString();
    let r = this.list.get(key);
    if (r?.banned) return r;
    if (!r) {
      let id: number;
      do id = randomInt(1000, 1_000_000); while (this.byId(id));
      r = { id, name: '', hero, first: time, last: time, visits: 0, minutes: 0 };
      this.list.set(key, r);
    }
    Object.assign(r, { name: this.freeName(name, r), hero, last: time, visits: r.visits + 1 });
    this.note('login', r, now);
    return r;
  }

  logout(r: PlayerRecord, seconds: number, now = new Date()): void {
    // Forgotten meanwhile: do not write them down again
    if (!this.byId(r.id)) return;
    r.minutes = Math.round((r.minutes + seconds / 60) * 10) / 10;
    r.last = now.toISOString();
    this.note('logout', r, now, Math.round(seconds / 6) / 10);
  }

  private freeName(name: string, own: PlayerRecord): string {
    const taken = new Set([...this.list.values()].filter((r) => r !== own).map((r) => r.name.toLocaleLowerCase('sk')));
    if (!taken.has(name.toLocaleLowerCase('sk'))) return name;
    let n = 2;
    while (taken.has(`${name} ${n}`.toLocaleLowerCase('sk'))) n++;
    return `${name} ${n}`;
  }

  rename(id: number, name: string): PlayerRecord | null {
    const r = this.byId(id);
    if (r) {
      r.name = this.freeName(name, r);
      this.save();
    }
    return r;
  }

  ban(id: number, banned: boolean): PlayerRecord | null {
    const r = this.byId(id);
    if (r) {
      if (banned) r.banned = true;
      else delete r.banned;
      this.save();
    }
    return r;
  }

  /** Remove somebody and every line about them. */
  forget(id: number): boolean {
    for (const [key, r] of this.list) {
      if (r.id !== id) continue;
      this.list.delete(key);
      this.rewriteLog((line) => line.id !== id);
      this.save();
      return true;
    }
    return false;
  }

  private get log(): string {
    return path.join(this.dir, 'logins.jsonl');
  }

  private note(what: 'login' | 'logout', r: PlayerRecord, now: Date, minutes?: number): void {
    fs.appendFileSync(this.log, `${JSON.stringify({ time: now.toISOString(), what, id: r.id, name: r.name, minutes })}\n`, { mode: 0o600 });
    this.save();
  }

  private trimLog(oldest: number): void {
    this.rewriteLog((line) => Date.parse(line.time) > oldest);
  }

  private rewriteLog(keep: (line: { id: number; time: string }) => boolean): void {
    if (!fs.existsSync(this.log)) return;
    const lines = fs.readFileSync(this.log, 'utf8').split('\n').filter((l) => l && keep(JSON.parse(l) as { id: number; time: string }));
    this.replace(this.log, lines.map((l) => `${l}\n`).join(''));
  }

  /** Written whole and then swapped in, so that a crash never leaves half a file. */
  private replace(file: string, text: string): void {
    fs.writeFileSync(`${file}.new`, text, { mode: 0o600 });
    fs.renameSync(`${file}.new`, file);
  }

  private save(): void {
    this.timer ??= setTimeout(() => this.flush(), 2000).unref();
  }

  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.replace(path.join(this.dir, 'players.json'), `${JSON.stringify(Object.fromEntries(this.list), null, 1)}\n`);
  }
}
