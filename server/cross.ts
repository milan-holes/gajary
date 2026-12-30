import type { IncomingMessage, ServerResponse } from 'node:http';

/** `ONLINE_ORIGINS`: where else the game is played from. */
export const originsOf = (env: Record<string, string | undefined>): string[] => (env.ONLINE_ORIGINS ?? '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);

/** Lets the game at the addresses in `ONLINE_ORIGINS` read what `/api/…` answers. True if the browser only wanted to know whether it may ask. */
export function handleCross(req: IncomingMessage, res: ServerResponse, env: Record<string, string | undefined>): boolean {
  const { origin } = req.headers;
  if (!(req.url ?? '').startsWith('/api/') || !origin) return false;
  res.setHeader('vary', 'Origin');
  if (originsOf(env).includes(origin)) res.setHeader('access-control-allow-origin', origin);
  if (req.method !== 'OPTIONS') return false;
  res.writeHead(204, { 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400' }).end();
  return true;
}
