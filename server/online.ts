import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { tidyName } from '../src/names.ts';
import { CHATTER, EVERY, NEAR, PATH, PROTOCOL, readPlayer, toRow, type FromPlayer, type FromServer, type Goodbye, type Person, type Refusal, type Row, type Stats } from '../src/online/protocol.ts';
import { Groups } from './groups.ts';
import { Players, type PlayerRecord } from './players.ts';

export interface OnlineOptions {
  /** Directory for the player list and the login record. */
  dir: string;
  /** Most players at the same time. */
  max?: number;
  /** Key for the administration; without it there is none. */
  adminKey?: string;
  /** Other web addresses the game may be played from, besides the server's own. */
  origins?: string[];
  /** Seconds without a word after which a player is let go. */
  idle?: number;
  /** Behind a reverse proxy: the visitor's address is in `X-Forwarded-For`. */
  proxy?: boolean;
}

interface Session {
  ws: WebSocket;
  who: Person;
  record: PlayerRecord;
  since: number;
  heard: number;
  /** Messages in the current second. */
  count: number;
  second: number;
  row: Row | null;
  /** Reported since the last round. */
  fresh: boolean;
  /** Time of the last blow that was passed on. */
  struck: number;
  /** Times of the last messages, and groups that have asked this player in. */
  wrote: number[];
  invited: Set<number>;
}

/** Messages a second one browser may send; the game needs about 15. */
const FLOOD = 60;
/** Connections from one address at a time. Addresses are only counted, never written down. */
const PER_ADDRESS = 12;

/**
 * Meeting point of the players: passes on who is where and who hits whom, counts them and writes down their logins. Attached to any web server;
 * answers only below `/online`.
 */
export class Online {
  readonly players: Players;
  readonly groups: Groups;
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  private readonly sessions = new Map<number, Session>();
  private readonly addresses = new Map<string, number>();
  private readonly options: Required<OnlineOptions>;
  private readonly timer: NodeJS.Timeout;
  private rounds = 0;
  private peak = 0;

  constructor(options: OnlineOptions) {
    this.options = { max: 60, adminKey: '', origins: [], idle: 300, proxy: false, ...options };
    this.players = new Players(options.dir);
    this.groups = new Groups(options.dir, (id) => this.players.byId(id)?.name ?? null);
    this.timer = setInterval(() => this.round(), EVERY);
    this.timer.unref();
  }

  attach(server: Server): void {
    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      if (new URL(req.url ?? '/', 'http://x').pathname !== PATH) return;
      // The last entry is the one the proxy itself has written
      const address = (this.options.proxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').pop()!.trim() : '') || (req.socket.remoteAddress ?? '');
      const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
      if (!this.welcomeFrom(req)) return void refuse('403 Forbidden');
      if ((this.addresses.get(address) ?? 0) >= PER_ADDRESS) return void refuse('429 Too Many Requests');
      this.addresses.set(address, (this.addresses.get(address) ?? 0) + 1);
      socket.once('close', () => {
        const left = (this.addresses.get(address) ?? 1) - 1;
        if (left > 0) this.addresses.set(address, left);
        else this.addresses.delete(address);
      });
      this.wss.handleUpgrade(req, socket, head, (ws) => this.connect(ws));
    });
  }

  /** Only pages of this server, or of the ones allowed, may connect from a browser. */
  private welcomeFrom(req: IncomingMessage): boolean {
    const { origin, host } = req.headers;
    if (!origin || this.options.origins.includes(origin)) return true;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  get stats(): Stats {
    return { online: this.sessions.size, players: this.players.size, peak: this.peak };
  }

  private connect(ws: WebSocket): void {
    let session: Session | null = null;
    // Whoever does not say hello goes again
    const greeting = setTimeout(() => ws.terminate(), 10_000);
    ws.on('error', () => ws.terminate());
    ws.on('message', (data, binary) => {
      const m = binary ? null : readPlayer((data as Buffer).toString('utf8'));
      if (!session) {
        clearTimeout(greeting);
        if (m?.t !== 'hello') return ws.terminate();
        session = this.hello(ws, m);
        return;
      }
      const now = Date.now(), second = Math.floor(now / 1000);
      session.count = second === session.second ? session.count + 1 : 1;
      session.second = second;
      if (session.count > FLOOD) return this.bye(session, 'flood');
      session.heard = now;
      if (m) this.hear(session, m, now);
    });
    ws.on('close', () => {
      clearTimeout(greeting);
      if (session) this.leave(session);
    });
  }

  private hello(ws: WebSocket, m: Extract<FromPlayer, { t: 'hello' }>): Session | null {
    const no = (why: Goodbye): null => {
      this.send(ws, { t: 'bye', why });
      ws.close();
      return null;
    };
    if (m.v !== PROTOCOL) return no('version');
    if (this.sessions.size >= this.options.max) return no('full');
    const record = this.players.login(m.secret, m.name, m.hero);
    if (record.banned) return no('banned');
    const old = this.sessions.get(record.id);
    if (old) this.bye(old, 'elsewhere');
    const now = Date.now();
    const s: Session = { ws, who: { id: record.id, name: record.name, hero: record.hero, pvp: m.pvp, look: m.look }, record, since: now, heard: now, count: 0, second: 0, row: null, fresh: false, struck: 0, wrote: [], invited: new Set() };
    const people = [...this.sessions.values()].map((o) => o.who);
    this.sessions.set(record.id, s);
    this.peak = Math.max(this.peak, this.sessions.size);
    this.send(ws, { t: 'welcome', id: record.id, name: record.name, online: this.sessions.size, people });
    const rows = [...this.sessions.values()].flatMap((o) => (o.row ? [o.row] : []));
    if (rows.length) this.send(ws, { t: 'at', rows });
    this.tell({ t: 'join', who: s.who, online: this.sessions.size }, s);
    this.tellGroups([record.id]);
    return s;
  }

  private hear(s: Session, m: FromPlayer, now: number): void {
    switch (m.t) {
      case 'me':
        s.row = toRow(s.who.id, m);
        s.fresh = true;
        break;
      case 'act':
        this.tell({ t: 'act', id: s.who.id, move: m.move }, s, true);
        break;
      case 'hit': {
        const foe = this.sessions.get(m.to);
        // Both agree to fights, stand next to each other, and nobody strikes faster than an arm can
        if (!foe?.row || !s.row || foe === s || !s.who.pvp || !foe.who.pvp || now - s.struck < 200 || this.apart(s, foe) > 4.5) break;
        s.struck = now;
        this.tell({ t: 'struck', id: m.to, by: s.who.id, move: m.move }, null, true, foe);
        break;
      }
      case 'out':
        if (this.sessions.has(m.by) && m.by !== s.who.id) this.tell({ t: 'out', id: s.who.id, by: m.by });
        break;
      case 'say':
        this.tell({ t: 'say', id: s.who.id, n: m.n }, s, true);
        break;
      case 'dance':
        this.tell({ t: 'dance', id: s.who.id, n: m.n }, s, true);
        break;
      case 'chat':
        this.chat(s, m, now);
        break;
      case 'group':
        this.group(s, m, now);
        break;
      case 'pvp':
        s.who.pvp = m.on;
        this.tell({ t: 'change', who: s.who }, s);
        break;
      case 'forget':
        this.forget(s.who.id);
        this.bye(s, 'forgotten');
        break;
      case 'hello':
        break;
    }
  }

  /** Five in ten seconds: enough to talk, too little to shout everybody else down. */
  private tooMuch(s: Session, now: number): boolean {
    s.wrote = s.wrote.filter((t) => now - t < CHATTER.within);
    if (s.wrote.length >= CHATTER.count) {
      this.send(s.ws, { t: 'no', why: 'slow' });
      return true;
    }
    s.wrote.push(now);
    return false;
  }

  /** Passed on and forgotten: no message is ever written down here. */
  private chat(s: Session, m: Extract<FromPlayer, { t: 'chat' }>, now: number): void {
    const id = Number(m.to.slice(1)), group = m.to[0] === 'g' ? this.groups.of(id) : null;
    const gone = () => this.send(s.ws, { t: 'no', why: 'gone' });
    if (m.to[0] === 'g' && !group?.members.includes(s.who.id)) return gone();
    if (m.to[0] === 'p' && (id === s.who.id || !this.sessions.has(id))) return gone();
    if (this.tooMuch(s, now)) return;
    const out: FromServer = { t: 'chat', from: s.who.id, name: s.who.name, to: m.to, text: m.text };
    if (m.to === 'all') this.tell(out);
    else for (const to of group ? group.members : [s.who.id, id]) this.sendTo(to, out);
  }

  private group(s: Session, m: Extract<FromPlayer, { t: 'group' }>, now: number): void {
    const me = s.who.id, no = (why: Refusal) => this.send(s.ws, { t: 'no', why });
    if (m.do === 'make') {
      if (this.tooMuch(s, now)) return;
      if (!this.groups.make(me, m.name)) return no('enough');
      return this.tellGroups([me]);
    }
    const g = this.groups.of(m.id);
    if (m.do === 'refuse') return void s.invited.delete(m.id);
    if (!g) return no('gone');
    if (m.do === 'join') {
      if (!s.invited.delete(m.id)) return no('gone');
      const why = this.groups.join(m.id, me);
      return why ? no(why) : this.tellGroups(g.members);
    }
    if (!g.members.includes(me)) return no('gone');
    if (m.do === 'invite') {
      const guest = this.sessions.get(m.who);
      if (!guest || g.members.includes(m.who)) return no('gone');
      if (guest.invited.has(m.id) || this.tooMuch(s, now)) return;
      guest.invited.add(m.id);
      return this.send(guest.ws, { t: 'invited', id: m.id, name: g.name, by: s.who.name, who: me });
    }
    const who = m.do === 'drop' ? m.who : me;
    if (who !== me && g.owner !== me) return;
    const were = [...g.members];
    this.groups.leave(m.id, who);
    this.tellGroups(were);
  }

  /** Everything about somebody, also in the groups. */
  private forget(id: number): boolean {
    const others = this.groups.mine(id).flatMap((g) => g.members).filter((q) => q !== id);
    this.groups.forget(id);
    const done = this.players.forget(id);
    this.tellGroups(others);
    return done;
  }

  private sendTo(id: number, m: FromServer): void {
    const s = this.sessions.get(id);
    if (s) this.send(s.ws, m);
  }

  /** Each of these players hears which groups they are in now. */
  private tellGroups(ids: number[]): void {
    for (const id of new Set(ids)) if (this.sessions.has(id)) this.sendTo(id, { t: 'groups', list: this.groups.shown(id) });
  }

  private apart(a: Session, b: Session): number {
    return a.row && b.row ? Math.hypot(a.row[1] - b.row[1], a.row[3] - b.row[3]) : Infinity;
  }

  /** Pass places on: neighbours every round, the whole village once a second. */
  private round(): void {
    this.rounds++;
    const everybody = this.rounds % Math.round(1000 / EVERY) === 0, now = Date.now();
    for (const s of this.sessions.values()) {
      const rows: Row[] = [];
      for (const o of this.sessions.values()) if (o !== s && o.row && (everybody || (o.fresh && this.apart(s, o) < NEAR))) rows.push(o.row);
      if (rows.length) this.send(s.ws, { t: 'at', rows });
    }
    for (const s of [...this.sessions.values()]) {
      s.fresh = false;
      if (now - s.heard > this.options.idle * 1000) this.bye(s, 'idle');
    }
    if (this.rounds % 200 === 0) for (const s of this.sessions.values()) s.ws.ping();
  }

  private send(ws: WebSocket, m: FromServer): void {
    // Whoever cannot keep up misses some places instead of filling the memory
    if (ws.readyState !== ws.OPEN || (m.t === 'at' && ws.bufferedAmount > 200_000)) return;
    ws.send(JSON.stringify(m));
  }

  /** Tell everybody but `except`, or only those near to `around`. */
  private tell(m: FromServer, except: Session | null = null, near = false, around = except): void {
    for (const o of this.sessions.values()) if (o !== except && (!near || !around || this.apart(o, around) < NEAR)) this.send(o.ws, m);
  }

  private leave(s: Session): void {
    if (this.sessions.get(s.who.id) !== s) return;
    this.sessions.delete(s.who.id);
    this.players.logout(s.record, (Date.now() - s.since) / 1000);
    this.tell({ t: 'leave', id: s.who.id, online: this.sessions.size });
  }

  private bye(s: Session, why: Goodbye): void {
    this.send(s.ws, { t: 'bye', why });
    this.leave(s);
    s.ws.close();
  }

  private allowed(req: IncomingMessage): boolean {
    const key = Buffer.from(this.options.adminKey), given = Buffer.from((req.headers.authorization ?? '').replace(/^Bearer /, ''));
    return key.length >= 16 && key.length === given.length && timingSafeEqual(key, given);
  }

  /** Answer a request below `/online`. False if it is for somebody else. */
  handle(req: IncomingMessage, res: ServerResponse): boolean {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!url.pathname.startsWith(`${PATH}/`)) return false;
    const answer = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(JSON.stringify(body));
      return true;
    };
    const what = url.pathname.slice(PATH.length + 1), { origin } = req.headers;
    if (what === 'stats' && req.method === 'GET') {
      if (origin && this.options.origins.includes(origin)) res.setHeader('access-control-allow-origin', origin);
      return answer(200, this.stats);
    }
    if (what !== 'players') return answer(404, { error: 'not found' });
    if (!this.allowed(req)) return answer(401, { error: 'ONLINE_ADMIN_KEY is missing, shorter than 16 characters, or not the one of the server' });
    if (req.method === 'GET') return answer(200, this.players.all().map((r) => ({ ...r, online: this.sessions.has(r.id) })));
    if (req.method !== 'POST') return answer(405, { error: 'GET or POST' });
    const id = Number(url.searchParams.get('id')), session = this.sessions.get(id);
    switch (url.searchParams.get('do')) {
      case 'kick':
        if (session) this.bye(session, 'kicked');
        return answer(session ? 200 : 404, { done: Boolean(session) });
      case 'ban': case 'unban': {
        const on = url.searchParams.get('do') === 'ban', r = this.players.ban(id, on);
        if (r && on && session) this.bye(session, 'banned');
        return answer(r ? 200 : 404, r ?? { done: false });
      }
      case 'rename': {
        const name = tidyName(url.searchParams.get('name') ?? '');
        const r = name ? this.players.rename(id, name) : null;
        if (r && session) {
          session.who.name = r.name;
          this.tell({ t: 'change', who: session.who });
        }
        return answer(r ? 200 : 404, r ?? { done: false });
      }
      case 'delete': {
        const done = this.forget(id);
        if (session) this.bye(session, 'forgotten');
        return answer(done ? 200 : 404, { done });
      }
      default: return answer(400, { error: 'do=kick|ban|unban|rename|delete' });
    }
  }

  /** Say goodbye to everybody and write the list. */
  close(): void {
    clearInterval(this.timer);
    for (const s of [...this.sessions.values()]) this.bye(s, 'closing');
    this.players.flush();
    this.groups.flush();
    this.wss.close();
  }
}

/** Settings of the server from the environment (`.env.local` or the hosting). */
export const fromEnvironment = (env: Record<string, string | undefined>, dir: string): OnlineOptions => ({
  dir: env.ONLINE_DATA || dir,
  max: Number(env.ONLINE_MAX) || 60,
  proxy: env.ONLINE_PROXY === '1',
  adminKey: env.ONLINE_ADMIN_KEY ?? '',
  origins: (env.ONLINE_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean),
});
