import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/browser/**/*.test.ts'], globalSetup: ['tests/browser/server.ts'], testTimeout: 60_000, hookTimeout: 120_000 },
});
