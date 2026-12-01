import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/compatibility/poe1-baseline.test.ts'],
  },
});
