import path from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));

export default {
  configFile: false,
  root: path.resolve(directory, '../..'),
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify('browser-test'),
    __BUILD_ENV__: JSON.stringify('development'),
    __COMMIT_SHA__: JSON.stringify(''),
  },
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: { include: ['react', 'react-dom/client'] },
};
