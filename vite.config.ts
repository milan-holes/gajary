import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import { offlineGame } from './pwa/plugin';

export default defineConfig({
  base: '/',
  server: {
    port: 5173,
    host: true,
  },
  plugins: [
    offlineGame(),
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
});
