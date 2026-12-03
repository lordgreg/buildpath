import { readdir, readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
const output = path.join(repository, 'dist');
const runtime = path.join(directory, '.runtime');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(runtime, 'browsers');
const require = createRequire(path.join(runtime, 'runner.cjs'));
const { chromium } = require('playwright');
const iterations = Number(process.env.PERF_ITERATIONS ?? 5);
if (!Number.isInteger(iterations) || iterations < 1) {
  throw new Error('PERF_ITERATIONS must be a positive integer');
}

async function unusedPort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function javascriptAssets(directoryPath) {
  const files = [];
  for (const entry of await readdir(directoryPath, { withFileTypes: true })) {
    const file = path.join(directoryPath, entry.name);
    if (entry.isDirectory()) files.push(...await javascriptAssets(file));
    else if (entry.name.endsWith('.js')) {
      const bytes = await readFile(file);
      files.push({
        file: path.relative(output, file).split(path.sep).join('/'),
        bytes: bytes.length,
        gzipBytes: gzipSync(bytes).length,
        brotliBytes: brotliCompressSync(bytes).length,
      });
    }
  }
  return files.sort((a, b) => a.file.localeCompare(b.file));
}

const port = await unusedPort();
const preview = spawn(process.execPath, [
  path.join(repository, 'node_modules/vite/bin/vite.js'),
  'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort',
], { cwd: repository, stdio: ['ignore', 'pipe', 'inherit'] });
let previewOutput = '';
preview.stdout.setEncoding('utf8');
preview.stdout.on('data', (chunk) => { previewOutput += chunk; });
let browser;
try {
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (preview.exitCode !== null) throw new Error(`Vite preview exited: ${previewOutput}`);
    try {
      const response = await fetch(`${baseUrl}/filter.html`);
      if (response.ok) break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const routes = [
    { name: 'poe1-builder', path: '/filter.html' },
    { name: 'poe2-local-beta-guides', path: '/poe2-builds.html' },
  ];
  const measurements = [];
  for (const route of routes) {
    for (let iteration = 1; iteration <= iterations; iteration += 1) {
      const context = await browser.newContext({ viewport: { width: 1365, height: 900 } });
      const page = await context.newPage();
      const failures = [];
      page.on('pageerror', (error) => failures.push(error.message));
      const response = await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'load' });
      await page.waitForTimeout(500);
      const data = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource')
          .filter((entry) => entry.initiatorType === 'script' && entry.name.endsWith('.js'));
        return {
          domInteractiveMs: Math.round(nav.domInteractive),
          domCompleteMs: Math.round(nav.domComplete),
          loadEventEndMs: Math.round(nav.loadEventEnd),
          scriptResourceCount: resources.length,
          scriptTransferBytes: resources.reduce((sum, entry) => sum + entry.transferSize, 0),
          scripts: resources.map((entry) => ({
            file: new URL(entry.name).pathname.split('/').at(-1),
            transferBytes: entry.transferSize,
            decodedBytes: entry.decodedBodySize,
          })),
        };
      });
      if (response?.status() !== 200 || failures.length > 0) {
        await context.close();
        throw new Error(
          `${route.name} failed: HTTP ${response?.status() ?? 'no response'}; ` +
          `page errors: ${failures.join('; ') || 'none'}`,
        );
      }
      measurements.push({
        route: route.name,
        url: route.path,
        iteration,
        httpStatus: response?.status() ?? null,
        ...data,
        pageErrors: failures,
      });
      await context.close();
    }
  }
  const files = await javascriptAssets(path.join(output, 'assets'));
  const totals = files.reduce((result, file) => ({
    bytes: result.bytes + file.bytes,
    gzipBytes: result.gzipBytes + file.gzipBytes,
    brotliBytes: result.brotliBytes + file.brotliBytes,
  }), { bytes: 0, gzipBytes: 0, brotliBytes: 0 });
  console.log(JSON.stringify({
    generatedAt: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      architecture: process.arch,
      browser: browser.version(),
      viewport: '1365x900',
      iterations,
      deployEnv: 'production',
      baseUrl,
    },
    routes: measurements,
    productionJavascript: { totals, files },
  }, null, 2));
} finally {
  await browser?.close();
  if (preview.exitCode === null) {
    preview.kill('SIGTERM');
    await new Promise((resolve) => preview.once('exit', resolve));
  }
}
