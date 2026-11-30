import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

export default defineConfig({
  base: '/buildpath/',
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        filter: resolve(root, 'filter.html'),
        changelog: resolve(root, 'changelog.html'),
        demo: resolve(root, 'demo.html'),
        tests: resolve(root, 'tests.html'),
        build: resolve(root, 'build.html'),
        builds: resolve(root, 'builds.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'agents/skills/*/tests/**/*.test.ts'],
  },
});