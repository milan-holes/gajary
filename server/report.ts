import type { IncomingMessage, ServerResponse } from 'node:http';
import { report, type Env } from '../api/report.ts';

const MOST = 5_000_000;

/** The function of `api/report.ts` for Node's own server. False if the request is for somebody else. */
export function handleReport(req: IncomingMessage, res: ServerResponse, env: Env): boolean {
  if ((req.url ?? '').split('?')[0] !== '/api/report') return false;
  const parts: Buffer[] = [], out: Record<string, string> = {};
  let size = 0;
  req.on('data', (d: Buffer) => {
    size += d.length;
    if (size <= MOST) parts.push(d);
    else if (!res.headersSent) {
      res.writeHead(413, { 'content-type': 'application/json', connection: 'close' }).end('{"error":"size"}');
      parts.length = 0;
    } else if (size > 4 * MOST) req.destroy();
  });
  req.on('end', () => {
    if (res.headersSent) return;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const method = req.method ?? 'GET', body = method === 'POST' ? Buffer.concat(parts) : undefined;
    void report(new Request(`http://${req.headers.host ?? 'x'}/api/report`, { method, headers, body }), env).catch(() => Response.json({ error: 'server' }, { status: 500 })).then(async (r) => {
      r.headers.forEach((v, k) => (out[k] = v));
      res.writeHead(r.status, out).end(Buffer.from(await r.arrayBuffer()));
    });
  });
  return true;
}
