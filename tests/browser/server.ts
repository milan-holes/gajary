import type { TestProject } from 'vitest/node';
import { createServer } from 'vite';

declare module 'vitest' {
  interface ProvidedContext { url: string }
}

/** Own web server on a free port, so that a running `npm run dev` is neither needed nor disturbed. */
export default async function serve(project: TestProject): Promise<() => Promise<void>> {
  const server = await createServer({ cacheDir: 'node_modules/.vite-tests', logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
  await server.listen();
  project.provide('url', server.resolvedUrls!.local[0]);
  return () => server.close();
}
