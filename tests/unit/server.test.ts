import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { handleCross } from '../../server/cross';
import { handleReport } from '../../server/report';
import { askServer, tidy, whereabouts } from '../../src/online/server';
import { canSend } from '../../src/ui/ReportSender';

describe('where the server is', () => {
  it('is the address of the game unless a build says otherwise', () => {
    expect(whereabouts({})).toEqual({ online: false, play: '', api: [''] });
    expect(whereabouts({ VITE_ONLINE: 'on' })).toEqual({ online: true, play: '', api: [''] });
  });

  it('one address moves everything and switches online play on', () => {
    expect(whereabouts({ VITE_SERVER_URL: 'https://online.example.com/' })).toEqual({ online: true, play: 'https://online.example.com', api: ['https://online.example.com', ''] });
    expect(whereabouts({ VITE_SERVER_URL: 'https://a.example', VITE_ONLINE: 'off' }).online).toBe(false);
    expect(whereabouts({ VITE_SERVER_URL: 'https://a.example', VITE_ONLINE_URL: 'off' }).online).toBe(false);
    expect(whereabouts({ VITE_SERVER_URL: 'https://a.example', VITE_ONLINE_URL: 'https://b.example' })).toEqual({ online: true, play: 'https://b.example', api: ['https://a.example', ''] });
  });

  it('takes an address as people type it', () => {
    expect([' online.example.com/ ', 'localhost:8080', 'http://10.0.0.1:8080//', ''].map(tidy)).toEqual(['https://online.example.com', 'http://localhost:8080', 'http://10.0.0.1:8080', '']);
  });

  it('asks the next one when the first does not answer', async () => {
    const ask = vi.fn((url: string) => (url.startsWith('https://') ? Promise.reject(new Error('down')) : Promise.resolve(new Response('x'))));
    expect(await (await askServer('/api/league', ask as unknown as typeof fetch, ['https://a.example', '']))!.text()).toBe('x');
    expect(ask.mock.calls.map(([u]) => u)).toEqual(['https://a.example/api/league', '/api/league']);
    expect(await askServer('/api/league', ask as unknown as typeof fetch, ['https://a.example'])).toBeNull();
  });
});

describe('a server on another address than the game', () => {
  const env = { ONLINE_ORIGINS: 'https://game.example/, https://second.example', GITHUB_REPORT_TOKEN: 'not-a-real-token' };
  let server: Server, at = '';
  beforeAll(async () => {
    server = createServer((req, res) => void (handleCross(req, res, env) || handleReport(req, res, env) || res.writeHead(404).end()));
    await new Promise<void>((ok) => void server.listen(0, '127.0.0.1', ok));
    at = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterAll(() => void server.close());
  const post = async (origin: string) => {
    const form = new FormData();
    form.set('title', '');
    return fetch(`${at}/api/report`, { method: 'POST', body: form, headers: { origin } });
  };

  it('lets the game read its answers, and nobody else', async () => {
    const seen = async (origin: string, method = 'GET') => (await fetch(`${at}/api/report`, { method, headers: { origin } })).headers.get('access-control-allow-origin');
    expect(await seen('https://game.example')).toBe('https://game.example');
    expect(await seen('https://second.example', 'OPTIONS')).toBe('https://second.example');
    expect(await seen('https://elsewhere.example')).toBeNull();
    // 400: read, and refused only because there is no text in it
    expect((await post('https://game.example')).status).toBe(400);
    expect((await post('https://elsewhere.example')).status).toBe(403);
  });

  it('is preferred for reports, but not needed', async () => {
    expect(await canSend(['http://127.0.0.1:1', at])).toBe(true);
    expect(await canSend(['http://127.0.0.1:1'])).toBe(false);
  });
});
