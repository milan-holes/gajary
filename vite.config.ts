import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { offlineGame } from './pwa/plugin';
import { onlinePlay } from './server/vite';

/** A build is what gets deployed, and every deploy needs a release: say so if there are changes without one. */
function remindOfRelease() {
  return {
    name: 'remind-of-release',
    apply: 'build' as const,
    buildStart(this: { warn: (text: string) => void }) {
      const { next } = JSON.parse(fs.readFileSync(new URL('./changelog.json', import.meta.url), 'utf8')) as { next: unknown[] };
      if (next.length) this.warn(`${next.length} changes are not released yet. Before a deploy run: npm run release`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: '/',
  // Vercel sets VERCEL while it builds; only there is somebody who counts the visits
  define: { 'import.meta.env.VITE_VISITS': JSON.stringify(process.env.VERCEL ? 'vercel' : '') },
  server: {
    port: 5173,
    host: true,
    watch: { ignored: ['**/server/data/**'] },
  },
  plugins: [
    offlineGame(),
    remindOfRelease(),
    onlinePlay({ ...loadEnv(mode, process.cwd(), ['ONLINE_', 'GITHUB_REPORT_']), ...process.env }),
    {
      name: 'serve-dev-streetview-references',
      configureServer(server) {
        server.middlewares.use('/references/streetview', (req, res, next) => {
          const cleanUrl = (req.url || '/').split('?')[0];
          const safeRel = path.normalize(cleanUrl).replace(/^(\.\.(\/|\\|$))+/, '');
          const abs = path.join(process.cwd(), 'references', 'streetview', safeRel);
          if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
            const ext = path.extname(abs).toLowerCase();
            res.setHeader(
              'Content-Type',
              ext === '.json'
                ? 'application/json; charset=utf-8'
                : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.png'
                ? 'image/png'
                : 'application/octet-stream'
            );
            fs.createReadStream(abs).pipe(res);
            return;
          }
          next();
        });
      },
    },
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
}));
