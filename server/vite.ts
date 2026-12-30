import type { Server } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';
import { Online, fromEnvironment } from './online.ts';
import { handleCross } from './cross.ts';
import { handleLeague } from './league.ts';
import { handleReport } from './report.ts';

/** Puts the online part into the development server, so that `npm run dev` is enough to play together. */
export function onlinePlay(env: Record<string, string | undefined>): Plugin {
  return {
    name: 'online-play',
    apply: 'serve',
    configureServer(server) {
      if (!server.httpServer) return;
      const online = new Online(fromEnvironment(env, path.join(server.config.root, 'server', 'data')));
      online.attach(server.httpServer as Server);
      server.httpServer.once('close', () => online.close());
      server.middlewares.use((req, res, next) => {
        if (!online.handle(req, res) && !handleCross(req, res, env) && !handleReport(req, res, env) && !handleLeague(req, res)) next();
      });
    },
  };
}
