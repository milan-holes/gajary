import { defineConfig } from 'vitest/config';

// Each file plays in a browser of its own, one in two: with more side by side they starve each other, and tests fail by chance
export default defineConfig({
  test: { include: ['tests/browser/**/*.test.ts'], maxWorkers: 3, minWorkers: 1, globalSetup: ['tests/browser/server.ts'], testTimeout: 60_000, hookTimeout: 120_000 },
});
