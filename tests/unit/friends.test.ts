import { readReport, sidesFor } from '../../src/gameplay/FootballFriends';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invitation } from '../../src/friends/Friends';
import { Hosting, Joining, readPerson, Sieve, type Trouble, type Wire } from '../../src/friends/Room';

/** Two ends of a wire inside this test; everything goes through JSON as it does in reality. */
export function cable(): [Wire, Wire] {
  const ends: Wire[] = [];
  for (const i of [0, 1]) ends.push({
    send: (d) => ends[1 - i].onData?.(JSON.parse(JSON.stringify(d))),
    close: () => ends[1 - i].onClose?.(), onData: null, onClose: null,
  });
  return ends as [Wire, Wire];
}

function visit(host: Hosting, name: string): Joining {
  const [a, b] = cable();
  host.admit(a);
  return new Joining(b, { name, hero: 'driver' });
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('room with friends', () => {
  it('seats friends and carries what the game says', () => {
    const host = new Hosting('faraon', { name: 'Janko', hero: 'driver' }), a = visit(host, 'Marka'), b = visit(host, 'Ferko'), heard: unknown[] = [];
    expect(host.people.map((p) => p.name)).toEqual(['Janko', 'Marka', 'Ferko']);
    expect([a.me, b.me]).toEqual([1, 2]);
    expect(a.people).toHaveLength(3);
    host.onGame = (from, d) => heard.push([from, d]);
    b.send({ do: 'draw' });
    expect(heard).toEqual([[2, { do: 'draw' }]]);
    a.onGame = (_, d) => heard.push(d);
    b.onGame = () => heard.push('b');
    host.send(1, 'for a');
    expect(heard.at(-1)).toBe('for a');
  });

  it('lets nobody in once it is full or has begun', () => {
    const host = new Hosting('sach', { name: 'A', hero: '' });
    const b = visit(host, 'B');
    const late = cable();
    let no: unknown;
    late[1].onData = (d) => (no = d);
    host.admit(late[0]);
    late[1].send({ t: 'hello', v: 2, name: 'C' });
    expect(no).toEqual({ t: 'no', why: 'full' });
    expect(host.people).toHaveLength(2);
    let why: Trouble | null = null;
    b.onEnd = (w) => (why = w);
    host.close();
    expect(why).toBe('lost');
  });

  it('keeps whoever has a seat, even if a refusal comes after it', () => {
    const host = new Hosting('sach', { name: 'A', hero: '' }), [x, y] = cable(), ended = vi.fn();
    host.admit(x);
    const b = new Joining(y, { name: 'B', hero: '' });
    b.onEnd = ended;
    x.send({ t: 'no', why: 'full' });
    expect(ended).not.toHaveBeenCalled();
    expect(host.people).toHaveLength(2);
  });

  it('moves up before the game, and keeps the seat free during it', () => {
    const host = new Hosting('futbal', { name: 'A', hero: '' }), b = visit(host, 'B'), c = visit(host, 'C'), left: number[] = [];
    host.onLeave = (s) => left.push(s);
    b.close();
    expect(c.me).toBe(1);
    host.locked = true;
    c.close();
    expect(host.people).toEqual([{ name: 'A', hero: '' }, { name: 'C', hero: 'driver', gone: true }]);
    expect(left).toEqual([1, 1]);
    const d = (host.unlock(), visit(host, 'D'));
    expect(host.people.map((p) => p.name)).toEqual(['A', 'D']);
    expect(d.me).toBe(1);
  });

  it('notices when the other side has fallen silent', () => {
    const host = new Hosting('sach', { name: 'A', hero: '' }), [x, y] = cable();
    host.admit(x);
    y.send({ t: 'hello', v: 2, name: 'B', hero: '' });
    expect(host.size).toBe(2);
    vi.advanceTimersByTime(20000);
    expect(host.size).toBe(1);
  });

  it('believes nothing it is told', () => {
    expect(readPerson({ name: '  <b>x</b>\n\u202e ', hero: '../../x' })).toEqual({ name: '<b>x</b>', hero: 'x' });
    expect(readPerson(null).name).toBe('Kamarát');
    const host = new Hosting('sach', { name: 'A', hero: '' }), [x, y] = cable(), heard: unknown[] = [];
    host.onGame = (_, d) => heard.push(d);
    host.admit(x);
    for (const bad of [null, 5, 'x', [], { t: 'game', d: 1 }, { t: 'room' }]) y.send(bad);
    expect(heard).toEqual([]);
    y.send({ t: 'hello', v: 2 });
    y.send({ t: 'game', d: 'x'.repeat(5000) });
    expect(heard).toEqual([]);
    const s = new Sieve(10);
    expect(Array.from({ length: 100 }, () => s.pass(1000)).filter(Boolean)).toHaveLength(30);
  });

  it('reads an invitation from the address', () => {
    expect(invitation('?hra=sach-abcdefgh23')).toEqual({ game: 'sach', code: 'abcdefgh23' });
    for (const bad of ['', '?hra=sach', '?hra=poker-abcdefgh23', '?hra=sach-ABC<script>'])
      expect(invitation(bad)).toBeNull();
  });
});

describe('football with friends', () => {
  it('believes only reports that make sense', () => {
    expect(readReport({ x: 1, z: 2, yaw: 3, speed: -4, slide: 'yes' })).toEqual({ x: 1, z: 2, yaw: 3, speed: 0, slide: false });
    for (const d of [null, 5, {}, { x: NaN, z: 0, yaw: 0, speed: 0 }, { x: '1', z: 0, yaw: 0, speed: 0 }]) expect(readReport(d)).toBeNull();
  });

  it('puts everybody on one side, or makes the sides even', () => {
    expect(sidesFor(3, true)).toEqual([0, 0, 0]);
    expect(sidesFor(3, false)).toEqual([1, 0, 1]);
  });
});
