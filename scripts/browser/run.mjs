import { mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(directory, '.runtime/browsers');
const require = createRequire(path.join(directory, '.runtime', 'runner.cjs'));
const { chromium } = require('playwright');
const temporaryRoot = process.env.TMPDIR?.startsWith('/tmp/opencode/')
  ? process.env.TMPDIR
  : '/tmp/opencode';
const profile = await mkdtemp(path.join(temporaryRoot, 'buildpath-chromium-'));
const viteCli = path.join(repository, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [viteCli, '--config', path.join(directory, 'vite.config.mjs')], {
  cwd: repository,
  env: { ...process.env, VITE_POE2_BETA_CANDIDATE: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let serverOutput = '';
server.stdout.setEncoding('utf8');
server.stdout.on('data', (chunk) => {
  serverOutput += chunk;
});

function bounded(promise, milliseconds, message) {
  let timeout;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error(message)), milliseconds);
    }),
  ]).finally(() => clearTimeout(timeout));
}

function waitForServer() {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error, address) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      server.stdout.off('data', onOutput);
      server.off('error', onError);
      server.off('exit', onExit);
      if (error) reject(error);
      else resolve(address);
    };
    const findAddress = () => /Local:\s+(http:\/\/127\.0\.0\.1:\d+\/)/.exec(serverOutput);
    const onOutput = () => {
      const match = findAddress();
      if (match) finish(null, match[1]);
    };
    const onError = (error) => finish(error);
    const onExit = (code, signal) =>
      finish(new Error(`Vite exited before startup (code ${code}, signal ${signal ?? 'none'})`));
    const timeout = setTimeout(() => finish(new Error('Timed out waiting for Vite startup')), 15_000);
    server.stdout.on('data', onOutput);
    server.once('error', onError);
    server.once('exit', onExit);
    onOutput();
  });
}

function waitForServerExit() {
  if (server.exitCode !== null || server.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => server.once('exit', resolve));
}

try {
  const address = await waitForServer();

  const browser = await chromium.launchPersistentContext(profile, {
    headless: true,
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    const uncaughtPageError = new Promise((_, reject) => {
      page.on('pageerror', (error) => {
        pageErrors.push(error.message);
        reject(error);
      });
    });
    await page.goto(new URL('scripts/browser/test.html', address).href);
    await Promise.race([
      page.waitForFunction(() => {
        const status = document.querySelector('#result')?.getAttribute('data-status');
        return status === 'pass' || status === 'fail';
      }, null, { timeout: 20_000 }),
      uncaughtPageError,
    ]);
    const result = await page.locator('#result').textContent();
    if (pageErrors.length) throw new Error(`Uncaught browser error(s): ${pageErrors.join('; ')}`);
    if (result !== 'PASS') throw new Error(result ?? 'Browser assertion failed');

    await page.goto(new URL('filter.html', address).href);
    await page.getByRole('heading', { name: 'Filter', exact: true }).waitFor();
    if (await page.getByRole('button', { name: 'Path of Exile 1' }).getAttribute('aria-pressed') !== 'true') {
      throw new Error('The public builder did not select PoE 1 by default');
    }
    await page.getByRole('button', { name: 'Path of Exile 2' }).click();
    await page.getByText('beta', { exact: true }).waitFor();
    const candidateUrl = new URL(page.url());
    if (!candidateUrl.hash.includes('game=poe2')) {
      throw new Error('Switching games did not navigate to the local PoE 2 candidate route');
    }
    const expected = await page.evaluate(async (hash) => {
      const [{ compileLocalPoe2Filter, POE2_LOCAL_CATALOGUE }, { defaultPoe2State }] =
        await Promise.all([
          import('/src/ui/poe2/localCandidate.ts'),
          import('/src/ui/poe2/catalogue.ts'),
        ]);
      const params = new URLSearchParams(hash.slice(1));
      const state = params.has('mode')
        ? {
            mode: params.get('mode'),
            ...(params.has('family') ? { familyId: params.get('family') } : {}),
            ...(params.has('ascendancy') ? { ascendancyId: params.get('ascendancy') } : {}),
            phase: params.get('phase'),
            strictness: params.get('strictness'),
          }
        : defaultPoe2State(POE2_LOCAL_CATALOGUE);
      const result = compileLocalPoe2Filter({ state, rules: [] });
      if (!result.ok) {
        throw new Error(`Could not compile expected PoE 2 artifact: ${result.diagnostics.map(({ message }) => message).join('; ')}`);
      }
      return { fileName: result.artifact.fileName, text: result.artifact.text };
    }, candidateUrl.hash);
    await page.getByRole('button', { name: 'Compile filter' }).click();
    await page.getByText('Compiled the PoE 2 beta filter.').waitFor();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .filter' }).click();
    const download = await downloadPromise;
    if (download.suggestedFilename() !== expected.fileName) {
      throw new Error(`Unexpected PoE 2 download filename: ${download.suggestedFilename()} (expected ${expected.fileName})`);
    }
    const downloadPath = path.join(profile, download.suggestedFilename());
    await download.saveAs(downloadPath);
    const { readFile } = await import('node:fs/promises');
    const filterBytes = await readFile(downloadPath);
    const expectedBytes = Buffer.from(expected.text, 'utf8');
    if (!filterBytes.equals(expectedBytes)) {
      throw new Error(`Downloaded PoE 2 candidate filter differs from expected bytes (downloaded ${filterBytes.length} bytes, expected ${expectedBytes.length})`);
    }
    if (pageErrors.length) throw new Error(`Uncaught browser error(s): ${pageErrors.join('; ')}`);
    console.log(`Chromium persistence and route/export proof: ${result}`);
  } finally {
    await bounded(browser.close(), 5_000, 'Timed out closing Chromium context');
  }
} catch (error) {
  console.error('Chromium persistence proof failed.');
  console.error(error);
  if (serverOutput) console.error(serverOutput);
  process.exitCode = 1;
} finally {
  try {
    if (server.exitCode === null && server.signalCode === null) {
      server.kill('SIGTERM');
      try {
        await bounded(waitForServerExit(), 2_000, 'Vite did not stop after SIGTERM');
      } catch {
        server.kill('SIGKILL');
        await bounded(waitForServerExit(), 2_000, 'Vite did not stop after SIGKILL');
      }
    }
  } catch (error) {
    console.error('Vite cleanup failed:', error);
    process.exitCode = 1;
  } finally {
    await bounded(rm(profile, { recursive: true, force: true }), 3_000, 'Timed out removing Chromium profile')
      .catch((error) => {
        console.error('Chromium profile cleanup failed:', error);
        process.exitCode = 1;
      });
  }
}
