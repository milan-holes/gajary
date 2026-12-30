import { hero, heroName } from '../entities/Characters';
import { packLook } from '../entities/Wardrobe';
import { settings } from '../settings';
import { ONLINE } from './offered';
import { EVERY, PATH, PROTOCOL, fromRow, packPlace, type FromPlayer, type FromServer, type Goodbye, type Group, type MoveName, type Person, type Place, type Refusal, type Stats } from './protocol';

const KEY = 'gta-gajary-online';
/** Address of the online part when the game itself lies somewhere else; `off` for builds without one. */
const SERVER = (import.meta.env.VITE_ONLINE_URL ?? '').trim().replace(/\/$/, '');
const base = (): string => SERVER || location.origin;

export type Status = 'off' | 'connecting' | 'on' | 'waiting' | 'refused';

export type Said = Extract<FromServer, { t: 'chat' }>;

/** What the game wants to know as it happens. */
export interface OnlineEvents {
  status(): void;
  join(who: Person): void;
  change(who: Person): void;
  leave(who: Person): void;
  at(id: number, place: Place): void;
  act(id: number, move: MoveName): void;
  struck(id: number, by: number, move: MoveName): void;
  out(id: number, by: number): void;
  say(id: number, n: number): void;
  dance(id: number, n: number): void;
  chat(m: Said): void;
  /** The player's groups have changed. */
  groups(): void;
  invited(m: Extract<FromServer, { t: 'invited' }>): void;
  no(why: Refusal): void;
}

/** A secret by which the server knows this browser again. It stands for the login; there is no password and no e-mail. */
function secret(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[0-9a-f]{32,64}$/.test(saved)) return saved;
  } catch {
    // Blocked storage: a new player every time
  }
  const s = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(KEY, s);
  } catch {
    // As above
  }
  return s;
}

/** Number of players at this moment, `null` if there is no online part here. */
export async function fetchStats(): Promise<Stats | null> {
  if (!ONLINE || SERVER === 'off') return null;
  try {
    const r = await fetch(`${base()}${PATH}/stats`, { cache: 'no-store' });
    // A plain web server may answer with its start page
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return null;
    return (await r.json()) as Stats;
  } catch {
    return null;
  }
}

/** Connection to the online part. Comes back by itself after an interruption. */
export class OnlineClient {
  public status: Status = 'off';
  public why: Goodbye | null = null;
  public id = 0;
  /** The name the server has given, which may have a number behind it. */
  public name = '';
  public online = 0;
  public readonly people = new Map<number, Person>();
  public groups: Group[] = [];
  private ws: WebSocket | null = null;
  private retry = 0;
  private timer = 0;
  private lastSent = 0;

  constructor(private readonly on: OnlineEvents) {}

  public connect(): void {
    if (this.ws || !ONLINE || SERVER === 'off') return;
    window.clearTimeout(this.timer);
    this.why = null;
    this.set('connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${base().replace(/^http/, 'ws')}${PATH}`);
    } catch {
      this.set('refused');
      return;
    }
    this.ws = ws;
    ws.addEventListener('open', () => this.send({ t: 'hello', v: PROTOCOL, name: heroName(), hero: settings.hero, look: packLook(hero().look), secret: secret(), pvp: settings.pvp }));
    ws.addEventListener('message', (e) => this.hear(JSON.parse(String(e.data)) as FromServer));
    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.empty();
      // Sent away for a reason: only the player can try again. Otherwise the line was cut
      if (this.why && this.why !== 'closing' && this.why !== 'idle') return this.set('refused');
      this.set('waiting');
      this.timer = window.setTimeout(() => this.connect(), Math.min(30_000, 1500 * 2 ** this.retry++));
    });
  }

  public disconnect(): void {
    window.clearTimeout(this.timer);
    const { ws } = this;
    this.ws = null;
    this.retry = 0;
    ws?.close();
    this.empty();
    this.set('off');
  }

  /** Log in again under a changed name or character. */
  public renew(): void {
    if (!this.ws) return;
    this.disconnect();
    this.connect();
  }

  private empty(): void {
    for (const p of this.people.values()) this.on.leave(p);
    this.people.clear();
    this.groups = [];
    this.online = 0;
  }

  private set(status: Status): void {
    this.status = status;
    this.on.status();
  }

  private hear(m: FromServer): void {
    switch (m.t) {
      case 'welcome':
        [this.id, this.name, this.online, this.retry] = [m.id, m.name, m.online, 0];
        for (const p of m.people) this.add(p);
        this.set('on');
        break;
      case 'join':
        this.online = m.online;
        this.add(m.who);
        this.on.status();
        break;
      case 'change':
        if (m.who.id === this.id) this.name = m.who.name;
        else {
          this.people.set(m.who.id, m.who);
          this.on.change(m.who);
        }
        this.on.status();
        break;
      case 'leave': {
        this.online = m.online;
        const p = this.people.get(m.id);
        this.people.delete(m.id);
        if (p) this.on.leave(p);
        this.on.status();
        break;
      }
      case 'at':
        for (const r of m.rows) if (this.people.has(r[0])) this.on.at(r[0], fromRow(r));
        break;
      case 'act': this.on.act(m.id, m.move); break;
      case 'struck': this.on.struck(m.id, m.by, m.move); break;
      case 'out': this.on.out(m.id, m.by); break;
      case 'say': this.on.say(m.id, m.n); break;
      case 'dance': this.on.dance(m.id, m.n); break;
      case 'chat': this.on.chat(m); break;
      case 'groups':
        this.groups = m.list;
        this.on.groups();
        break;
      case 'invited': this.on.invited(m); break;
      case 'no': this.on.no(m.why); break;
      case 'bye': this.why = m.why; break;
    }
  }

  private add(p: Person): void {
    this.people.set(p.id, p);
    this.on.join(p);
  }

  public send(m: FromPlayer): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  /** Report one's own place, not more often than the server passes it on. */
  public report(place: () => Place): void {
    const now = performance.now();
    if (this.status !== 'on' || now - this.lastSent < EVERY) return;
    this.lastSent = now;
    this.send(packPlace(place()));
  }

  /** Let the server delete everything about this player, and forget the secret. */
  public forget(): void {
    this.send({ t: 'forget' });
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing was stored then
    }
  }
}
