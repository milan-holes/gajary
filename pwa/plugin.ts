import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const hash = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex').slice(0, 12);

function list(dir: string, below = ''): string[] {
  return fs.readdirSync(path.join(dir, below), { withFileTypes: true }).flatMap((f) => {
    const p = below ? `${below}/${f.name}` : f.name;
    return f.isDirectory() ? list(dir, p) : [p];
  });
}

/**
 * After a build: write `sw.js` with the list of all files, and the version into the page. The version is a hash
 * of the content, so building the same game twice is not an update.
 */
export function offlineGame(): Plugin {
  return {
    name: 'offline-game',
    apply: 'build',
    enforce: 'post',
    writeBundle: {
      order: 'post',
      sequential: true,
      handler(options) {
        const dir = options.dir!;
        const paths = list(dir).filter((p) => p !== 'sw.js' && !p.endsWith('.map') && !p.split('/').some((s) => s.startsWith('.'))).sort();
        const worker = fs.readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8');
        const read = (p: string) => fs.readFileSync(path.join(dir, p));
        const version = hash(worker + paths.map((p) => `${p} ${hash(read(p))}`).join('\n')).slice(0, 8);
        const page = path.join(dir, 'index.html');
        const html = fs.readFileSync(page, 'utf8');
        const stamped = html.replace('name="app-version" content="dev"', `name="app-version" content="${version}"`);
        if (stamped === html) this.error('index.html has no <meta name="app-version" content="dev">');
        fs.writeFileSync(page, stamped);
        const files = paths.map((p) => {
          const data = read(p);
          return [p, hash(data), data.length] as const;
        });
        fs.writeFileSync(path.join(dir, 'sw.js'), worker.replace('__VERSION__', () => version).replace('__FILES__', () => JSON.stringify(files)));
        this.info(`version ${version}: ${files.length} files, ${(files.reduce((n, f) => n + f[2], 0) / 1e6).toFixed(1)} MB for offline play`);
      },
    },
  };
}
