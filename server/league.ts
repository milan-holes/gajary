import type { IncomingMessage, ServerResponse } from 'node:http';
import { league } from '../api/league.ts';

/** The function of `api/league.ts` for Node's own server. False if the request is for somebody else. */
export function handleLeague(req: IncomingMessage, res: ServerResponse): boolean {
  if ((req.url ?? '').split('?')[0] !== '/api/league') return false;
  void league(new Request('http://x/api/league', { method: req.method ?? 'GET' })).catch(() => Response.json({ error: 'server' }, { status: 500 })).then(async (r) => {
    const out: Record<string, string> = {};
    r.headers.forEach((v, k) => (out[k] = v));
    res.writeHead(r.status, out).end(await r.text());
  });
  return true;
}
