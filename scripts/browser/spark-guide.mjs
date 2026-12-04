import assert from 'node:assert/strict';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { inflateSync } from 'node:zlib';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
const screenshotDirectory = path.join(repository, 'docs/review/spark-guide');
const playwrightRoot = path.join(directory, '.runtime');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(playwrightRoot, 'browsers');
const require = createRequire(path.join(playwrightRoot, 'runner.cjs'));
const { chromium } = require('playwright');
const viteCli = path.join(repository, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [
  viteCli,
  '--config',
  path.join(directory, 'vite.config.mjs'),
], {
  cwd: repository,
  env: { ...process.env, VITE_POE2_BETA_CANDIDATE: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let serverOutput = '';
server.stdout.setEncoding('utf8');
server.stdout.on('data', (chunk) => { serverOutput += chunk; });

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
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      server.kill('SIGKILL');
      reject(new Error('Vite did not stop within 5 seconds after SIGTERM'));
    }, 5_000);
    server.once('exit', (...args) => {
      clearTimeout(timeout);
      resolve(args);
    });
  });
}

const browserErrors = [];
const buildId = 'spark-sorceress-chronomancer-draft';
const readJson = async (relativePath) =>
  JSON.parse(await readFile(path.join(repository, relativePath), 'utf8'));
const [seed, report, inputs] = await Promise.all([
  readJson('src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json'),
  readJson('src/poe2/builds/verification/spark-sorceress-chronomancer-draft.json'),
  readJson('src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json'),
]);

function decodePobCode(code) {
  assert.match(code, /^[A-Za-z0-9_-]+={0,2}$/, 'PoB2 code must use base64url');
  assert.notEqual(code.length % 4, 1, 'PoB2 code has invalid base64url length');
  const base64 = code.replaceAll('-', '+').replaceAll('_', '/');
  return inflateSync(Buffer.from(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='), 'base64'))
    .toString('utf8');
}

function formatDps(value) {
  return value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)}M`
    : value >= 1_000
      ? `${(value / 1_000).toFixed(1)}k`
      : String(value);
}

const stages = report.checkpoints.map((checkpoint) => {
  const step = seed.progression.find(({ id }) => id === checkpoint.id);
  const code = inputs.checkpoints.find(({ id }) => id === checkpoint.id)?.pobCode;
  assert(step && code === step.pobCode, `No matching authored PoB2 input for ${checkpoint.id}`);
  const xml = decodePobCode(code);
  const skillsMatch = xml.match(/<Skills\b([^>]*)>([\s\S]*?)<\/Skills>/);
  assert(skillsMatch, `PoB2 code has no complete skill section for ${checkpoint.id}`);
  const activeSkillSetId = /\bactiveSkillSet="([^"]+)"/.exec(skillsMatch[1])?.[1];
  const activeSkillSet = [...skillsMatch[2].matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/g)]
    .find(([, attributes]) => /\bid="([^"]+)"/.exec(attributes)?.[1] === activeSkillSetId);
  assert(activeSkillSet, `PoB2 code has no active skill set for ${checkpoint.id}`);
  const gems = [...activeSkillSet[2].matchAll(/<Skill\b([^>]*)>([\s\S]*?)<\/Skill>/g)]
    .flatMap(([, skillAttributes, skillXml]) => {
      if (/\benabled="false"/.test(skillAttributes)) return [];
      return [...skillXml.matchAll(/<Gem\b([^>]*?)\/?>/g)].flatMap(([, attributes]) => {
        const name = /\bnameSpec="([^"]+)"/.exec(attributes)?.[1];
        const level = /\blevel="(\d+)"/.exec(attributes)?.[1];
        const enabled = /\benabled="([^"]+)"/.exec(attributes)?.[1];
        return name && level && enabled !== 'false' ? [{ name, level }] : [];
      });
    });
  assert(gems.length > 0, `PoB2 code has no enabled gems for ${checkpoint.id}`);
  const itemXml = xml.match(/<Items\b[^>]*>([\s\S]*?)<\/Items>/)?.[0] ?? '';
  assert(itemXml, `PoB2 code has no item set for ${checkpoint.id}`);
  const itemLines = [...itemXml.matchAll(/<Item\b[^>]*>([\s\S]*?)<\/Item>/g)]
    .map(([, item]) => item.split('\n').map((line) => line.trim()).filter(Boolean));
  const spark = gems.find(({ name }) => name === 'Spark');
  const wand = itemLines.flat().find((line) => /\bWand$/.test(line));
  const requirements = seed.requirements.attributes.filter(({ appliesTo }) =>
    spark && appliesTo.includes(`Spark level ${spark.level}`));
  const hitDps = checkpoint.measurements.hitDps;
  assert(spark && wand && Number.isFinite(hitDps), `Incomplete checkpoint data for ${checkpoint.id}`);
  return {
    id: checkpoint.id,
    trigger: step.trigger,
    label: step.trigger.replace(/^Level (\d+) modeled checkpoint$/i, 'Lv $1'),
    characterLevel: Number(/^Level (\d+)/i.exec(step.trigger)?.[1]),
    skillLevel: spark.level,
    wand,
    dps: formatDps(hitDps),
    requirements: requirements.map(({ amount }) => String(amount)),
    supports: gems.filter(({ name }) => name !== 'Spark').map(({ name }) => name),
    nodeCount: checkpoint.allocatedNodeIds.length,
    code,
  };
});

assert.deepEqual(stages.map(({ id }) => id), ['campaign-level-42', 'endgame-level-90']);
const codeSupports = new Set(stages.flatMap(({ supports }) => supports));
const unsupportedSeedSupports = seed.skills.flatMap(({ supports }) => supports)
  .filter((support) => !codeSupports.has(support));

async function assertProductionExcludesDraft() {
  const assetDirectory = path.join(repository, 'dist/assets');
  let assets;
  try {
    assets = await readdir(assetDirectory);
  } catch {
    throw new Error('Production dist/assets is missing. Run `npm run build` before this browser regression.');
  }
  const content = await Promise.all(assets
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFile(path.join(assetDirectory, name), 'utf8')));
  const forbidden = [
    'spark-sorceress-chronomancer-draft',
    'campaign-level-42',
    'Spark Sorceress · Chronomancer (Uncalibrated Draft)',
  ];
  for (const identifier of forbidden) {
    assert(!content.some((chunk) => chunk.includes(identifier)),
      `Production JavaScript contains local draft identifier: ${identifier}`);
  }
}

async function assertStage(page, stage) {
  const steps = page.getByLabel('Guide steps');
  let selector = steps.getByRole('button', { name: stage.label, exact: true });
  if (!(await selector.isVisible())) {
    const root = stage.id.startsWith('campaign-') ? 'Campaign' : 'Endgame';
    await steps.getByRole('button', { name: new RegExp(`^${root}`) }).click();
    selector = steps.getByRole('button', { name: stage.label, exact: true });
  }
  await selector.click();
  await selector.waitFor({ state: 'visible' });
  assert.equal(await selector.getAttribute('aria-current'), 'step');
  await page.getByText(stage.wand, { exact: false }).first().waitFor({ state: 'visible' });
  await page.getByText(stage.dps, { exact: false }).first().waitFor({ state: 'visible' });
  for (const support of stage.supports) {
    const supportName = page.getByText(support, { exact: true }).first();
    await supportName.waitFor({ state: 'visible' });
    assert((await supportName.locator('xpath=../..').innerText()).includes('Support'),
      `${support} is visible but is not identified as a support for ${stage.id}`);
  }
  const requirementPanel = page.getByRole('heading', { name: 'Attributes to look for', exact: true })
    .locator('xpath=..');
  for (const requirement of stage.requirements)
    await requirementPanel.getByText(new RegExp(`${requirement} required`)).waitFor({ state: 'visible' });
  await page.getByRole('heading', { name: `Gems at level ${stage.characterLevel}`, exact: true })
    .waitFor({ state: 'visible' });
  await page.getByRole('heading', { name: /gear at level/i }).waitFor({ state: 'visible' });
  const gateReport = page.locator('#gates');
  if (await gateReport.getAttribute('open') === null) await gateReport.locator('summary').click();
  await gateReport.locator('[data-testid="poe2-measured-values"]').waitFor({ state: 'visible' });

  const bodyText = await page.locator('main').innerText();
  assert(bodyText.includes(stage.skillLevel), `Skill level ${stage.skillLevel} is not visible for ${stage.id}`);
  const skillsHeading = page.getByRole('heading', { name: `Gems at level ${stage.characterLevel}`, exact: true });
  const skillsText = await skillsHeading.locator('xpath=..').innerText();
  assert(skillsText.includes(`Main skill · L${stage.skillLevel}`),
    `Main skill badge for level ${stage.skillLevel} is not shown at ${stage.id}`);
  await gateReport.locator('[data-testid="poe2-measured-values"]').getByText(stage.dps, { exact: true })
    .waitFor({ state: 'visible' });
  for (const unsupported of unsupportedSeedSupports) {
    assert(!skillsText.includes(unsupported),
      `Seed-only support ${unsupported} was shown as active at ${stage.id}`);
  }
  const tree = page.locator(`[aria-label*="${stage.id} passive tree"]`).first();
  await tree.waitFor({ state: 'visible' });
  assert((await tree.getAttribute('aria-label')).includes(`${stage.nodeCount} allocated passive nodes`),
    `Passive allocation count does not match report evidence for ${stage.id}`);
  const copyButton = page.getByRole('button', { name: 'Copy PoB2 code', exact: true });
  await copyButton.waitFor({ state: 'visible' });
  const diagnostics = page.locator('details').filter({
    has: page.getByText('Developer diagnostics', { exact: true }),
  }).first();
  await diagnostics.waitFor({ state: 'visible' });
  assert.equal(await diagnostics.getAttribute('open'), null,
    `Checkpoint diagnostics should start collapsed at ${stage.id}`);
  await diagnostics.getByText('Developer diagnostics', { exact: true }).click();
  assert.equal(await diagnostics.getAttribute('open'), '',
    `Checkpoint diagnostics did not expand at ${stage.id}`);
  const shownCode = await diagnostics.locator('textarea').inputValue();
  assert.equal(shownCode, stage.code,
    `Rendered PoB2 code does not match ${stage.id} report evidence`);
  await diagnostics.getByText('Developer diagnostics', { exact: true }).click();
  const openEvidence = page.locator('details[open]');
  assert.equal(await openEvidence.count(), 1, 'Only the explicitly opened gate report should be expanded');
  const pageSize = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(pageSize.scrollWidth <= pageSize.width,
    `Horizontal page overflow at ${pageSize.width}px: scrollWidth=${pageSize.scrollWidth}`);
}

async function captureStage(page, viewport, stage) {
  await page.setViewportSize(viewport);
  await assertStage(page, stage);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
  await mkdir(screenshotDirectory, { recursive: true });
  const filename = `${stage.id}-${viewport.width}x${viewport.height}.png`;
  await page.screenshot({
    path: path.join(screenshotDirectory, filename),
    fullPage: true,
    animations: 'disabled',
  });
  console.log(`Captured ${filename}`);
}

try {
  await assertProductionExcludesDraft();
  const address = await waitForServer();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const viewport of [{ width: 1365, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      page.on('pageerror', (error) => browserErrors.push(`uncaught: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
      });
      await page.goto(new URL(`poe2-builds.html#build=${encodeURIComponent(buildId)}`, address).href);
      await page.getByRole('heading', { name: /Spark Sorceress/i }).waitFor({ state: 'visible' });
      await page.getByText(/Uncalibrated draft · local review only/i).waitFor({ state: 'visible' });
      for (const stage of stages) {
        await captureStage(page, viewport, stage);
      }

      await page.getByRole('button', { name: 'Compare passive tree stages', exact: true }).click();
      const treeSelectors = [
        page.getByRole('combobox', { name: 'First tree stage' }),
        page.getByRole('combobox', { name: 'Second tree stage' }),
      ];
      await treeSelectors[0].selectOption('endgame-level-90');
      await treeSelectors[1].selectOption('campaign-level-42');
      const comparison = page.locator('[aria-label*="passive tree comparison"]').first();
      await comparison.waitFor({ state: 'visible' });
      assert((await comparison.getAttribute('aria-label'))
        .includes('endgame-level-90 to campaign-level-42 passive tree comparison'),
      'Tree comparison does not reflect the selected first and second stages');
      assert.equal(
        await page.getByLabel('Guide steps')
          .getByRole('button', { name: stages.at(-1).label, exact: true }).getAttribute('aria-current'),
        'step',
        'Tree comparison changed the selected progression stage',
      );
      assert.deepEqual(browserErrors, [], `Browser errors at ${viewport.width}px`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log('Spark guide browser regression and screenshots passed.');
} finally {
  server.kill('SIGTERM');
  await waitForServerExit();
}
