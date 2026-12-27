import type { DataConnection, Peer as PeerType } from 'peerjs';
import type { Trouble, Wire } from './Room';

/**
 * Wires between browsers with WebRTC. PeerJS and its free public server (0.peerjs.com) only bring the two together; what is played goes straight from one
 * browser to the other, or encrypted through a relay where that is impossible. Loaded only when somebody invites or follows an invitation.
 */
const PREFIX = 'gta-gajary-';
/** No letters that look like others. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Cannot be guessed: whoever has it may come in. */
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => LETTERS[n % LETTERS.length]).join('');

function wire(c: DataConnection): Wire {
  const w: Wire = {
    // Closing connections throw; the other side hears of it anyway
    send: (data) => { try { if (c.open) void c.send(data); } catch { /* gone */ } },
    close: () => c.close(),
    onData: null, onClose: null,
  };
  let closed = false;
  const end = () => {
    if (closed) return;
    closed = true;
    w.onClose?.();
  };
  c.on('data', (d) => w.onData?.(d));
  c.on('close', end);
  c.on('error', end);
  return w;
}

const troubleOf = (type: string): Trouble => (type === 'peer-unavailable' ? 'missing' : 'network');

async function open(id: string): Promise<PeerType> {
  const { Peer } = await import('peerjs'), peer = new Peer(id, { debug: 0 });
  return new Promise((done, fail) => {
    const late = setTimeout(() => { peer.destroy(); fail(new Error('network')); }, 15000);
    peer.once('open', () => { clearTimeout(late); done(peer); });
    peer.once('error', (e) => { clearTimeout(late); peer.destroy(); fail(new Error(troubleOf(e.type))); });
  });
}

/** Wait for friends under this code. Returns what ends the waiting and all connections. */
export async function listen(code: string, met: (w: Wire) => void): Promise<() => void> {
  const peer = await open(PREFIX + code);
  peer.on('connection', (c) => c.once('open', () => met(wire(c))));
  // The meeting place may drop the line; who is already here stays, and new ones need it again
  peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 3000); });
  peer.on('error', () => undefined);
  return () => setTimeout(() => peer.destroy(), 500);
}

/** Go to a friend's game. */
export async function call(code: string): Promise<{ wire: Wire; end: () => void }> {
  const peer = await open(PREFIX + newCode() + newCode());
  return new Promise((done, fail) => {
    const give = (why: Trouble) => { clearTimeout(late); peer.destroy(); fail(new Error(why)); };
    const late = setTimeout(() => give('network'), 20000);
    peer.on('error', (e) => give(troubleOf(e.type)));
    const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    c.on('open', () => {
      clearTimeout(late);
      peer.off('error');
      peer.on('error', () => undefined);
      done({ wire: wire(c), end: () => setTimeout(() => peer.destroy(), 500) });
    });
  });
}
