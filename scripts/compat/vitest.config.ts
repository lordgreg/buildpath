import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'scripts/compat/poe2-isolation.test.ts',
      'src/compatibility/poe1-baseline.test.ts',
    ],
  },
});
