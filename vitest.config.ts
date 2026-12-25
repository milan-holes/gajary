import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/unit/setup.ts'],
    // Each file has its own process: sharing one made the walks across the village many times slower. More than four only fight for the processor.
    poolOptions: { forks: { minForks: 1, maxForks: 4 } },
  },
});
