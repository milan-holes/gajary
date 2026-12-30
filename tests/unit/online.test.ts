import { HARBOUR } from '../../src/world/Morava';
import fs from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { Online, type OnlineOptions } from '../../server/online';
import { Players } from '../../server/players';
import { Mode, PROTOCOL, fromRow, packPlace, readPlayer, toRow, type FromPlayer, type FromServer } from '../../src/online/protocol';

const KEY = 'a-key-only-for-the-tests';
let dir: string, server: Server, online: Online, port: number;
const open: WebSocket[] = [];

async function begin(options: Partial<OnlineOptions> = {}): Promise<void> {
  online = new Online({ dir, adminKey: KEY, ...options });
  server = createServer((q, r) => { if (!online.handle(q, r)) r.writeHead(404).end(); });
  online.attach(server);
  await new Promise<void>((ok) => { server.listen(0, '127.0.0.1', ok); });
  port = (server.address() as AddressInfo).port;
}
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gajary-test-')); });
afterEach(async () => {
  for (const w of open.splice(0)) w.terminate();
  online.close();
  await new Promise((ok) => { server.close(ok); });
  fs.rmSync(dir, { recursive: true });
});

/** A player with nothing but a wire. */
class Bot {
  readonly heard: FromServer[] = [];
  readonly ws: WebSocket;
  closed = false;
  constructor(readonly name: string, readonly secret: string, pvp = true, origin?: string) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/online`, { origin });
    open.push(this.ws);
    this.ws.on('open', () => this.say({ t: 'hello', v: PROTOCOL, name, hero: 'driver', look: '', secret, pvp }));
    this.ws.on('message', (d) => this.heard.push(JSON.parse((d as Buffer).toString()) as FromServer));
    this.ws.on('close', () => { this.closed = true; });
    this.ws.on('error', () => undefined);
  }
  say(m: FromPlayer): void { this.ws.send(JSON.stringify(m)); }
  at(x: number, z: number): void { this.say(packPlace({ x, y: 0, z, yaw: 0, speed: 0, mode: Mode.foot, car: '', colour: 0 })); }
  all<T extends FromServer['t']>(t: T) { return this.heard.filter((m): m is Extract<FromServer, { t: T }> => m.t === t); }
  async wait<T extends FromServer['t']>(t: T, n = 1): Promise<Extract<FromServer, { t: T }>> {
    await until(() => this.all(t).length >= n);
    return this.all(t)[n - 1];
  }
}
async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 300; i++) {
    if (done()) return;
    await new Promise((ok) => { setTimeout(ok, 10); });
  }
  throw new Error('It did not happen');
}
const secret = (c: string) => c.repeat(48);
const admin = (query = '', method = 'GET', key = KEY) => fetch(`http://127.0.0.1:${port}/online/players${query}`, { method, headers: { authorization: `Bearer ${key}` } });
const stats = async () => (await fetch(`http://127.0.0.1:${port}/online/stats`)).json() as Promise<{ online: number; players: number; peak: number }>;

describe('messages and groups', () => {
  const settle = () => new Promise((ok) => { setTimeout(ok, 60); });

  it('takes messages of one line, short and without addresses', async () => {
    await begin();
    const read = (text: unknown, to: unknown = 'all') => readPlayer(JSON.stringify({ t: 'chat', to, text }));
    expect(read('  Ahoj\n\u202e svet  ')).toEqual({ t: 'chat', to: 'all', text: 'Ahoj svet' });
    expect(read('pozri https://zlo.example/x a www.zlo.sk alebo zlo.com/a')).toMatchObject({ text: 'pozri […] a […] alebo […]' });
    expect(read('Poď na pivo. Nie? Tak o 18.00.')).toMatchObject({ text: 'Poď na pivo. Nie? Tak o 18.00.' });
    expect((read('x'.repeat(900)) as { text: string }).text).toHaveLength(200);
    for (const bad of [read('  '), read(5), read('a', 'x1'), read('a', 'p0'), read('a', 'g-3'), read('a', undefined)]) expect(bad?.t === 'chat' && bad.to !== 'all').toBe(false);
  });

  it('reaches everybody, or only the one it is meant for, and not faster than one can talk', async () => {
    await begin();
    const a = new Bot('A', secret('a')), b = new Bot('B', secret('b')), c = new Bot('C', secret('c'));
    const [ia, ib] = (await Promise.all([a, b, c].map((p) => p.wait('welcome')))).map((w) => w.id);
    a.say({ t: 'chat', to: 'all', text: 'Dobrý deň' });
    for (const p of [a, b, c]) expect(await p.wait('chat')).toEqual({ t: 'chat', from: ia, name: 'A', to: 'all', text: 'Dobrý deň' });
    a.say({ t: 'chat', to: `p${ib}`, text: 'Tajne' });
    expect(await b.wait('chat', 2)).toMatchObject({ to: `p${ib}`, text: 'Tajne' });
    a.say({ t: 'chat', to: 'p999', text: 'Haló?' });
    expect(await a.wait('no')).toEqual({ t: 'no', why: 'gone' });
    for (let i = 0; i < 6; i++) a.say({ t: 'chat', to: 'all', text: `${i}` });
    expect(await a.wait('no', 2)).toEqual({ t: 'no', why: 'slow' });
    await settle();
    expect(c.all('chat').map((m) => m.text)).toEqual(['Dobrý deň', '0', '1', '2']);
  });

  it('keeps groups: only those invited get in, only members read and write, the founder may send away', async () => {
    await begin();
    const a = new Bot('A', secret('a')), b = new Bot('B', secret('b')), c = new Bot('C', secret('c'));
    const [ia, ib, ic] = (await Promise.all([a, b, c].map((p) => p.wait('welcome')))).map((w) => w.id);
    a.say({ t: 'group', do: 'make', name: 'Hasiči' });
    a.say({ t: 'group', do: 'make', name: 'Pivo' });
    const [g, pivo] = (await a.wait('groups', 3)).list;
    expect([g.name, pivo.name, g.owner]).toEqual(['Hasiči', 'Pivo', ia]);
    // Nobody lets themselves in
    c.say({ t: 'group', do: 'join', id: g.id });
    c.say({ t: 'chat', to: `g${g.id}`, text: 'Pustite ma' });
    expect((await c.wait('no', 2)).why).toBe('gone');
    a.say({ t: 'group', do: 'invite', id: g.id, who: ib });
    a.say({ t: 'group', do: 'invite', id: pivo.id, who: ib });
    expect(await b.wait('invited')).toEqual({ t: 'invited', id: g.id, name: 'Hasiči', by: 'A', who: ia });
    await b.wait('invited', 2);
    b.say({ t: 'group', do: 'join', id: g.id });
    b.say({ t: 'group', do: 'join', id: pivo.id });
    expect((await b.wait('groups', 3)).list.map((q) => q.members.map((m) => m.name))).toEqual([['A', 'B'], ['A', 'B']]);
    b.say({ t: 'chat', to: `g${g.id}`, text: 'Horí!' });
    expect(await a.wait('chat')).toMatchObject({ from: ib, to: `g${g.id}`, text: 'Horí!' });
    // Members do not throw out the founder; the founder does
    b.say({ t: 'group', do: 'drop', id: g.id, who: ia });
    a.say({ t: 'group', do: 'drop', id: g.id, who: ib });
    expect((await b.wait('groups', 4)).list.map((q) => q.name)).toEqual(['Pivo']);
    await settle();
    expect([c.all('chat'), c.all('groups').at(-1)!.list, ic > 0]).toEqual([[], [], true]);
  });

  it('knows the groups after a restart, writes down no message, and forgets with the player', async () => {
    await begin();
    const a = new Bot('A', secret('a')), b = new Bot('B', secret('b')), ia = (await a.wait('welcome')).id, ib = (await b.wait('welcome')).id;
    a.say({ t: 'group', do: 'make', name: 'Kolkári' });
    const { id } = (await a.wait('groups', 2)).list[0];
    a.say({ t: 'group', do: 'invite', id, who: ib });
    await b.wait('invited');
    b.say({ t: 'group', do: 'join', id });
    await b.wait('groups', 2);
    b.say({ t: 'chat', to: `g${id}`, text: 'tajomstvo-kolkárov' });
    await a.wait('chat');
    online.close();
    await new Promise((ok) => { server.close(ok); });
    for (const f of fs.readdirSync(dir)) expect(fs.readFileSync(path.join(dir, f), 'utf8')).not.toContain('tajomstvo');
    await begin();
    const again = new Bot('B', secret('b'));
    expect((await again.wait('groups')).list).toMatchObject([{ id, name: 'Kolkári', owner: ia }]);
    // The founder is deleted: the group goes on with the next one
    const back = new Bot('A', secret('a'));
    await back.wait('welcome');
    back.say({ t: 'forget' });
    expect((await again.wait('groups', 2)).list).toEqual([{ id, name: 'Kolkári', owner: ib, members: [{ id: ib, name: 'B' }] }]);
  });

  it('passes on dances', async () => {
    await begin();
    const a = new Bot('A', secret('a')), b = new Bot('B', secret('b')), { id } = await a.wait('welcome');
    await b.wait('welcome');
    a.at(0, 0); b.at(5, 0);
    await a.wait('at');
    a.say({ t: 'dance', n: 6 });
    expect(await b.wait('dance')).toEqual({ t: 'dance', id, n: 6 });
    expect(readPlayer('{"t":"dance","n":2.5}')).toBeNull();
  });
});

describe('online play', () => {
  it('takes places at both ends of the world as they are', async () => {
    await begin();
    for (const { x, z } of [HARBOUR, { x: -4950, z: -1950 }, { x: 1110, z: 790 }]) {
      const m = readPlayer(JSON.stringify(packPlace({ x, y: 0, z, yaw: 0, speed: 5, mode: Mode.vehicle, car: 'motorboat', colour: 0 })));
      expect(m).toMatchObject({ t: 'me', car: 'motorboat' });
      expect((m as { at: number[] }).at.slice(0, 3)).toEqual([x, 0, z]);
    }
  });

  it('counts players and tells them about each other', async () => {
    await begin();
    const a = new Bot('Jano', secret('a')), hello = await a.wait('welcome');
    expect(hello).toMatchObject({ name: 'Jano', online: 1, people: [] });
    const b = new Bot('jano', secret('b')), other = await b.wait('welcome');
    // The same name twice would be confusing
    expect(other.name).toBe('jano 2');
    expect(other.people).toEqual([{ id: hello.id, name: 'Jano', hero: 'driver', pvp: true, look: '' }]);
    expect(await a.wait('join')).toMatchObject({ online: 2, who: { name: 'jano 2' } });
    expect(await stats()).toEqual({ online: 2, players: 2, peak: 2 });
    b.at(12, 34);
    const row = (await a.wait('at')).rows[0];
    expect(row[0]).toBe(other.id);
    expect(fromRow(row)).toMatchObject({ x: 12, z: 34, mode: Mode.foot });
    b.ws.close();
    expect(await a.wait('leave')).toMatchObject({ id: other.id, online: 1 });
  });

  it('passes on blows only between neighbours who both agree', async () => {
    await begin();
    const a = new Bot('A', secret('a')), b = new Bot('B', secret('b')), peace = new Bot('C', secret('c'), false);
    const [ia, ib, ic] = (await Promise.all([a, b, peace].map((p) => p.wait('welcome')))).map((w) => w.id);
    a.at(0, 0); b.at(1, 0); peace.at(0, 1);
    await a.wait('at');
    a.say({ t: 'hit', to: ic, move: 'kick' });
    a.say({ t: 'hit', to: ia, move: 'kick' });
    a.say({ t: 'hit', to: ib, move: 'hook' });
    expect(await b.wait('struck')).toEqual({ t: 'struck', id: ib, by: ia, move: 'hook' });
    // Far away nobody is hit
    b.at(50, 0);
    await a.wait('at', 3);
    await new Promise((ok) => { setTimeout(ok, 220); });
    a.say({ t: 'hit', to: ib, move: 'jab' });
    b.say({ t: 'out', by: ia });
    await a.wait('out');
    expect(b.all('struck')).toHaveLength(1);
  });

  it('writes logins down, without secret or address, and the owner can read them', async () => {
    await begin();
    const a = new Bot('Mara', secret('a')), { id } = await a.wait('welcome');
    expect((await admin('', 'GET', 'wrong')).status).toBe(401);
    expect(await (await admin()).json()).toMatchObject([{ id, name: 'Mara', visits: 1, online: true }]);
    a.ws.close();
    await until(() => online.stats.online === 0);
    const again = new Bot('Mara', secret('a'));
    expect((await again.wait('welcome')).id).toBe(id);
    online.players.flush();
    const files = ['players.json', 'logins.jsonl'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
    expect(files[1].trim().split('\n').map((l) => (JSON.parse(l) as { what: string }).what)).toEqual(['login', 'logout', 'login']);
    for (const f of files) {
      expect(f).not.toContain(secret('a'));
      expect(f).not.toContain('127.0.0.1');
    }
    expect(new Players(dir).all()).toMatchObject([{ id, name: 'Mara', visits: 2 }]);
  });

  it('the owner can throw out, ban and rename; the player can have everything deleted', async () => {
    await begin();
    const a = new Bot('Zlý', secret('a')), { id } = await a.wait('welcome');
    await admin(`?do=rename&id=${id}&name=Dobrý`, 'POST');
    expect((await a.wait('change')).who.name).toBe('Dobrý');
    await admin(`?do=kick&id=${id}`, 'POST');
    expect((await a.wait('bye')).why).toBe('kicked');
    await until(() => a.closed);
    await admin(`?do=ban&id=${id}`, 'POST');
    const back = new Bot('Iný', secret('a'));
    expect((await back.wait('bye')).why).toBe('banned');
    await admin(`?do=unban&id=${id}`, 'POST');
    const last = new Bot('Iný', secret('a'));
    await last.wait('welcome');
    last.say({ t: 'forget' });
    expect((await last.wait('bye')).why).toBe('forgotten');
    await until(() => last.closed);
    online.players.flush();
    expect(online.players.all()).toEqual([]);
    expect(fs.readFileSync(path.join(dir, 'logins.jsonl'), 'utf8')).toBe('');
  });

  it('keeps out strangers, crowds and floods', async () => {
    await begin({ max: 1 });
    const stranger = new Bot('X', secret('d'), true, 'https://elsewhere.example');
    await until(() => stranger.closed);
    expect(stranger.heard).toEqual([]);
    const a = new Bot('A', secret('a'), true, `http://127.0.0.1:${port}`);
    await a.wait('welcome');
    expect((await new Bot('B', secret('b')).wait('bye')).why).toBe('full');
    for (let i = 0; i < 200; i++) a.at(i, 0);
    expect((await a.wait('bye')).why).toBe('flood');
  });

  it('the same player in a second window takes over', async () => {
    await begin();
    const a = new Bot('A', secret('a'));
    await a.wait('welcome');
    const b = new Bot('A', secret('a'));
    expect(await b.wait('welcome')).toMatchObject({ name: 'A', online: 1 });
    expect((await a.wait('bye')).why).toBe('elsewhere');
  });
});

describe('protocol', () => {
  it('reads what is right and nothing else', async () => {
    await begin();
    const place = { x: 1.234, y: 0, z: -5.678, yaw: 7, speed: 3.33, mode: Mode.vehicle, car: 'tractor', colour: 0xff0000 };
    const sent = readPlayer(JSON.stringify(packPlace(place)));
    expect(fromRow(toRow(5, sent as { at: number[]; car: string }))).toMatchObject({ x: 1.23, z: -5.68, speed: 3.3, car: 'tractor', colour: 0xff0000 });
    const hello = { t: 'hello', v: 1, name: '  Jano\n<b> ', hero: 'x y', secret: secret('a'), pvp: true };
    expect(readPlayer(JSON.stringify(hello))).toMatchObject({ name: 'Jano <b>', hero: 'driver' });
    for (const bad of ['', '[]', 'null', '{"t":"me","at":[1,2],"car":""}', '{"t":"me","at":[1,2,null,4,5,1,1],"car":""}', '{"t":"me","at":[1,2,3,4,5,1,1],"car":"<img>"}', '{"t":"say","n":99}', '{"t":"hit","to":1,"move":"axe"}', '{"t":"hit","to":-1,"move":"jab"}', JSON.stringify({ ...hello, secret: 'short' }), JSON.stringify({ ...hello, name: ' ' })]) expect(readPlayer(bad)).toBeNull();
  });
});

describe('player list', () => {
  it('forgets whoever has not played for a year, but not those who are banned', async () => {
    await begin();
    const p = online.players, old = new Date('2020-01-01');
    p.login(secret('a'), 'Old', 'driver', old);
    const bad = p.login(secret('b'), 'Bad', 'driver', old);
    p.ban(bad.id, true);
    p.login(secret('c'), 'New', 'driver');
    p.flush();
    expect(new Players(dir).all().map((r) => r.name).sort()).toEqual(['Bad', 'New']);
    expect(fs.readFileSync(path.join(dir, 'logins.jsonl'), 'utf8').trim().split('\n')).toHaveLength(1);
  });
});
