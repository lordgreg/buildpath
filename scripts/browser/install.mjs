import { mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const runtime = path.join(directory, '.runtime');
const environment = {
  ...process.env,
  PLAYWRIGHT_BROWSERS_PATH: path.join(runtime, 'browsers'),
};
await mkdir(runtime, { recursive: true });

const install = spawnSync(
  'npm',
  [
    'install',
    '--prefix',
    runtime,
    '--no-save',
    '--no-package-lock',
    'playwright@1.58.2',
  ],
  { stdio: 'inherit', env: environment },
);
if (install.status !== 0) process.exit(install.status ?? 1);

const playwrightCli = path.join(runtime, 'node_modules', 'playwright', 'cli.js');
const browser = spawnSync(process.execPath, [playwrightCli, 'install', 'chromium'], {
  stdio: 'inherit',
  env: environment,
});
if (browser.status !== 0) process.exit(browser.status ?? 1);
