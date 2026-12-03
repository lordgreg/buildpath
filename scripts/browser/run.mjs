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
    console.log(`Chromium persistence proof: ${result}`);

    const keyboardPage = await browser.newPage({ acceptDownloads: true });
    const candidateRoute =
      'filter.html#game=poe2&mode=family&familyId=crossbow&phase=leveling&strictness=soft';
    await keyboardPage.goto(new URL(candidateRoute, address).href);
    await keyboardPage.getByRole('heading', { name: 'Filter builder' }).waitFor();
    const betaNotice = keyboardPage.getByRole('note', { name: 'PoE 2 beta notice' });
    if (!(await betaNotice.isVisible())) {
      throw new Error('Public candidate route did not show the PoE 2 beta notice');
    }
    const heading = await keyboardPage.locator('h1').textContent();
    if (heading !== 'Filter builder') throw new Error(`Unexpected builder heading: ${heading}`);

    async function tabTo(name) {
      for (let index = 0; index < 120; index += 1) {
        await keyboardPage.keyboard.press('Tab');
        const label = await keyboardPage.evaluate(() => {
          const element = document.activeElement;
          return element?.getAttribute('aria-label') ||
            element?.textContent?.trim().replace(/\s+/g, ' ') ||
            element?.getAttribute('title') || '';
        });
        if (label.includes(name)) return;
      }
      throw new Error(`Keyboard focus did not reach "${name}"`);
    }

    await tabTo('Compile filter');
    await keyboardPage.keyboard.press('Enter');
    await keyboardPage
      .getByText('Validated file:', { exact: false })
      .waitFor({ timeout: 10_000 });
    await tabTo('Download .filter');
    const downloadPromise = keyboardPage.waitForEvent('download');
    await keyboardPage.keyboard.press('Enter');
    const download = await downloadPromise;
    if (!download.suggestedFilename().endsWith('.filter')) {
      throw new Error(`Keyboard export used unexpected filename: ${download.suggestedFilename()}`);
    }
    console.log('Chromium keyboard accessibility slice: PASS');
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
