import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';

const directory = path.dirname(fileURLToPath(import.meta.url));

export default {
  configFile: false,
  plugins: [react()],
  root: path.resolve(directory, '../..'),
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-runtime'] },
};
