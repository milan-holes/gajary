/*
 * Keeps the whole game on the device. `pwa/plugin.ts` fills in the two constants when the game is built.
 *
 * Every file is stored under its content hash, so an update downloads only files that changed, an interrupted
 * download goes on where it stopped, and the running version keeps its own files until the new one takes over.
 */
const VERSION = '__VERSION__';
/** [path, content hash, bytes] of everything the game is made of. */
const FILES = __FILES__; // eslint-disable-line no-undef

const CACHE = 'gta-gajary';
const scope = self.registration.scope;
const key = (path, hash) => new URL(`${path}?rev=${hash}`, scope).href;
const byPath = new Map(FILES.map(([path, hash]) => [new URL(path, scope).pathname, key(path, hash)]));

async function tell(message) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage({ ...message, version: VERSION });
}

async function download() {
  const cache = await caches.open(CACHE);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = FILES.filter(([path, hash]) => !have.has(key(path, hash)));
  const total = todo.reduce((n, f) => n + f[2], 0);
  let done = 0, told = 0;
  const progress = (bytes) => {
    done += bytes;
    if (Date.now() - told < 150 && done < total) return;
    told = Date.now();
    tell({ type: 'progress', done: Math.min(done, total), total });
  };
  const one = async ([path, hash]) => {
    // Names under assets/ change with their content; anything else could be an old copy in the browser's cache
    const res = await fetch(new URL(path, scope), { cache: path.startsWith('assets/') ? 'default' : 'no-cache' });
    const type = res.headers.get('content-type') ?? '';
    // Many servers answer a missing file with the start page
    if (!res.ok || (type.includes('text/html') && !path.endsWith('.html'))) throw new Error(`${path}: HTTP ${res.status} ${type}`);
    const parts = [];
    const reader = res.body.getReader();
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      parts.push(value);
      progress(value.length);
    }
    await cache.put(key(path, hash), new Response(new Blob(parts), { headers: { 'content-type': type } }));
  };
  const queue = [...todo];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) await one(queue.shift());
  }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(download().catch((err) => {
    tell({ type: 'failed' });
    throw err;
  }));
});

// A new version waits until the player agrees or every window of the game is closed: a restart ends the current play
self.addEventListener('message', (e) => {
  if (e.data === 'take-over') self.skipWaiting();
  if (e.data === 'version') e.source.postMessage({ type: 'version', version: VERSION });
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const mine = new Set(byPath.values());
    for (const r of await cache.keys()) if (!mine.has(r.url)) await cache.delete(r);
    // Windows opened before the game was stored belong to this version too; otherwise the next one would not wait for them
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // The aerial photograph, Google Maps and the like always come from the internet and are not kept here
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' && (url.href.split(/[?#]/)[0] === scope || url.pathname.endsWith('/index.html'));
  const stored = page ? byPath.get(new URL('index.html', scope).pathname) : byPath.get(url.pathname);
  if (!stored) return;
  e.respondWith((async () => (await (await caches.open(CACHE)).match(stored)) ?? fetch(e.request))());
});
