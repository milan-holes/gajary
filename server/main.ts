/** The game and its online part on one address: `npm start` after `npm run build`. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { Online, fromEnvironment } from './online.ts';
import { handleCross } from './cross.ts';
import { handleLeague } from './league.ts';
import { handleReport } from './report.ts';

const root = path.resolve(import.meta.dirname, '..'), dist = path.resolve(process.env.GAME_DIST ?? path.join(root, 'dist'));
const online = new Online(fromEnvironment(process.env, path.join(root, 'server', 'data')));

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((req, res) => {
  if (online.handle(req, res) || handleCross(req, res, process.env) || handleReport(req, res, process.env) || handleLeague(req, res)) return;
  if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
  let name: string;
  try {
    name = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {
    return void res.writeHead(400).end();
  }
  const file = path.join(dist, name === '/' ? 'index.html' : name);
  // Nothing outside the built game, and no hidden files
  if (!file.startsWith(dist + path.sep) || name.includes('/.') || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  // Names with a hash never change; everything else is asked for again
  const forever = name.startsWith('/assets/');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-length': statSync(file).size, 'cache-control': forever ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' });
  if (req.method === 'HEAD') return void res.end();
  createReadStream(file).pipe(res);
});
online.attach(server);

const port = Number(process.env.PORT) || 8080;
if (!existsSync(path.join(dist, 'index.html'))) console.warn(`No game in ${dist}: run "npm run build" first. The online part works anyway.`);
server.listen(port, () => console.info(`GTA: Gajary on http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => {
  online.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
});
