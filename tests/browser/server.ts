import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import { createServer } from 'vite';

declare module 'vitest' {
  interface ProvidedContext { url: string }
}

/** Own web server on a free port, so that a running `npm run dev` is neither needed nor disturbed. */
export default async function serve(project: TestProject): Promise<() => Promise<void>> {
  // Players of the tests must not get into the list of the real ones
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'gajary-online-'));
  Object.assign(process.env, { ONLINE_DATA: data, ONLINE_ADMIN_KEY: '', GITHUB_REPORT_TOKEN: '', VITE_GA_ID: '', VITE_ONLINE_URL: '', VITE_GOOGLE_MAPS_API_KEY: '' });
  const server = await createServer({ cacheDir: 'node_modules/.vite-tests', logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
  await server.listen();
  project.provide('url', server.resolvedUrls!.local[0]);
  return async () => {
    await server.close();
    fs.rmSync(data, { recursive: true });
  };
}
