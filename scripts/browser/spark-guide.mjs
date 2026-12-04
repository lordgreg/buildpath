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
const browserRequests = [];
const buildId = 'spark-sorceress-chronomancer-guide-draft';
const readJson = async (relativePath) =>
  JSON.parse(await readFile(path.join(repository, relativePath), 'utf8'));
const [seed, report, inputs, draftCompilation] = await Promise.all([
  readJson('src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json'),
  readJson('src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json'),
  readJson('src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json'),
  readJson('.cache/poe2-builds/drafts/spark-sorceress-chronomancer-guide-draft.json'),
]);
const geometry = await readJson('src/generated/poe2/tree-geometry.json');
const geometryById = new Map(geometry.nodes.map((node) => [String(node.id), node]));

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
  assert.equal(checkpoint.pobCode, code, `Report code differs from inputs at ${checkpoint.id}`);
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
  const equipment = itemLines.map((lines) => {
    const levelIndex = lines.findIndex((line) => /^Item Level:/i.test(line));
    const rarity = lines.find((line) => /^Rarity:/i.test(line))?.replace(/^Rarity:\s*/i, '');
    const requirements = lines.find((line) => /^Requirements:/i.test(line))
      ?.replace(/^Requirements:\s*/i, '');
    const base = lines.slice(1, levelIndex < 0 ? undefined : levelIndex).at(-1);
    const modifierStart = levelIndex < 0 ? lines.length : levelIndex + 1;
    return {
      base,
      rarity,
      itemLevel: levelIndex < 0 ? undefined : Number(lines[levelIndex].replace(/^Item Level:\s*/i, '')),
      requirements,
      modifiers: lines.slice(modifierStart).filter((line) => !/^Requirements:/i.test(line)),
    };
  }).filter(({ base }) => base);
  const spark = gems.find(({ name }) => name === 'Spark');
  assert(spark && Number.isFinite(checkpoint.measurements.hitDps),
    `Incomplete checkpoint data for ${checkpoint.id}`);
  return {
    id: checkpoint.id,
    trigger: step.trigger,
    kind: step.kind,
    description: step.description,
    label: step.trigger.replace(/^Level (\d+) modeled checkpoint$/i, 'Lv $1'),
    characterLevel: step.state.fields.characterLevel,
    skillLevel: Number(spark.level),
    mainGems: gems.filter(({ name }) => name === 'Spark'),
    supports: gems.filter(({ name }) => name !== 'Spark').map(({ name, level }) => ({ name, level })),
    equipment,
    nodeIds: checkpoint.allocatedNodeIds.map(String).sort(),
    ordinaryPoints: checkpoint.pointAccounting.counts.ordinary,
    ascendancyPoints: checkpoint.pointAccounting.counts.ascendancy,
    ordinaryNodeIds: checkpoint.allocatedNodeIds.map(String)
      .filter((id) => !geometryById.get(id)?.ascendancyName).sort(),
    ascendancyNodeIds: checkpoint.allocatedNodeIds.map(String)
      .filter((id) => geometryById.get(id)?.ascendancyName === seed.ascendancy).sort(),
    measurements: checkpoint.measurements,
    transitions: seed.transitions.filter(({ from, to }) => from === checkpoint.id || to === checkpoint.id),
    code,
  };
});

assert.equal(seed.id, buildId);
assert.equal(stages.length, 8, 'The browser proof covers exactly the authored eight checkpoints.');
assert.deepEqual(
  stages.map(({ id }) => id),
  seed.progression.map(({ id }) => id),
  'Every progression checkpoint has measured browser evidence.',
);
assert.equal(draftCompilation.id, buildId);
assert.equal(draftCompilation.progression.length, 8);
  assert.equal(draftCompilation.evidence?.status, 'draft');
assert.deepEqual(draftCompilation.evidence?.checkpoints, [],
  'Draft compilation must not promote or synthesize checkpoint evidence.');
assert.equal(report.status, 'draft');
assert.equal(report.checkpoints.length, 8);
for (const [index, stage] of stages.entries()) {
  const expected = seed.progression[index].state.fields;
  assert.equal(stage.ordinaryPoints, expected.ordinaryPassivePoints,
    `Ordinary point count differs from the authored level budget at ${stage.id}`);
  assert.equal(stage.ordinaryPoints, stage.characterLevel - 1,
    `Ordinary point allocation does not use the confirmed level budget at ${stage.id}`);
  assert.equal(stage.ascendancyPoints, expected.chronomancerPoints,
    `Ascendancy point count differs from the authored trial event at ${stage.id}`);
}

const expectedRequestFragments = [
  '/src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json',
  '/src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json',
  '/src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json',
];

const metricFormatters = {
  hitDps: formatDps,
  ehp: (value) => String(Math.round(value)),
  physicalMaxHit: (value) => String(Math.round(value)),
  life: (value) => String(Math.round(value)),
  energyShield: (value) => String(Math.round(value)),
  manaRegen: (value) => value.toFixed(1),
  manaSpendRate: (value) => value.toFixed(1),
  manaUnreserved: (value) => String(Math.round(value)),
  manaCost: (value) => value.toFixed(1),
  fireResist: (value) => `${Math.round(value)}%`,
  coldResist: (value) => `${Math.round(value)}%`,
  lightningResist: (value) => `${Math.round(value)}%`,
  chaosResist: (value) => `${Math.round(value)}%`,
  strength: (value) => String(Math.round(value)),
  dexterity: (value) => String(Math.round(value)),
  intelligence: (value) => String(Math.round(value)),
  spirit: (value) => String(Math.round(value)),
  unreservedSpirit: (value) => String(Math.round(value)),
  speed: (value) => value.toFixed(2),
};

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
    'spark-sorceress-chronomancer-guide-draft',
    'spark-sorceress-chronomancer-draft',
    'character-level-1',
    'campaign-level-42',
    'Spark Sorceress · Chronomancer (Guide Draft)',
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
    const root = stage.kind === 'campaign' ? 'Campaign' : 'Endgame';
    await steps.getByRole('button', { name: new RegExp(`^${root}`) }).click();
    selector = steps.getByRole('button', { name: stage.label, exact: true });
  }
  await selector.click();
  await selector.waitFor({ state: 'visible' });
  assert.equal(await selector.getAttribute('aria-current'), 'step');
  const stagePanel = page.locator('[aria-labelledby="stage-content-heading"]');
  await stagePanel.getByText(stage.description, { exact: true }).waitFor({ state: 'visible' });
  const skillSection = stagePanel.getByRole('heading', {
    name: `Gems at level ${stage.characterLevel}`,
    exact: true,
  }).locator('xpath=..');
  await skillSection.waitFor({ state: 'visible' });
  const mainGem = stage.mainGems[0];
  assert(mainGem, `No main gem expectation for ${stage.id}`);
  const mainEntry = skillSection.getByText(mainGem.name, { exact: true }).first();
  await mainEntry.waitFor({ state: 'visible' });
  assert((await mainEntry.locator('xpath=..').innerText()).includes(`Main skill · L${mainGem.level}`),
    `Main gem level/role differs from PoB2 code at ${stage.id}`);
  for (const support of stage.supports) {
    const supportName = skillSection.getByText(support.name, { exact: true }).first();
    await supportName.waitFor({ state: 'visible' });
    assert((await supportName.locator('xpath=..').innerText()).includes(`Support · L${support.level}`),
      `${support.name} role/level differs from PoB2 code at ${stage.id}`);
  }
  const attributePanel = stagePanel.getByRole('heading', {
    name: 'Attributes to look for',
    exact: true,
  }).locator('xpath=..');
  const applicableRequirements = seed.requirements.attributes.filter((requirement) => {
    const match = /^(.+?)\s+level\s*[:#]?\s*(\d+)\b/i.exec(requirement.appliesTo.trim());
    return match && stage.mainGems.some((gem) =>
      gem.name.toLocaleLowerCase() === match[1].toLocaleLowerCase() &&
      Number(gem.level) === Number(match[2]),
    );
  });
  for (const requirement of applicableRequirements) {
    const measured = stage.measurements[requirement.attribute];
    assert(Number.isFinite(measured), `Missing measured ${requirement.attribute} at ${stage.id}`);
    await attributePanel.getByText(
      `${requirement.amount} required · ${Math.round(measured)} measured`,
      { exact: true },
    ).waitFor({ state: 'visible' });
  }
  const gearSection = stagePanel.getByRole('heading', {
    name: `Gear at level ${stage.characterLevel}`,
    exact: true,
  });
  if (stage.equipment.length) {
    await gearSection.waitFor({ state: 'visible' });
    const gearContent = gearSection.locator('xpath=..');
    for (const item of stage.equipment) {
      await gearContent.getByText(item.base, { exact: true }).first().waitFor({ state: 'visible' });
      if (item.modifiers.length) {
        await gearContent.getByText(item.modifiers[0], { exact: true }).first().waitFor({ state: 'visible' });
      }
      await gearContent.getByText(item.base, { exact: true }).first().hover();
      const rarityLabel = item.rarity?.toLocaleLowerCase();
      assert(rarityLabel, `PoB2 item rarity is missing for ${item.base} at ${stage.id}`);
      await page.getByText(`${rarityLabel[0].toLocaleUpperCase()}${rarityLabel.slice(1)} item`, {
        exact: true,
      }).first().waitFor({ state: 'visible' });
      if (item.requirements) {
        await page.getByText(`requires ${item.requirements}`, { exact: false })
          .first().waitFor({ state: 'visible' });
      }
    }
    await page.mouse.move(0, 0);
  } else {
    assert.equal(await gearSection.count(), 0, `Unexpected equipment displayed for empty start at ${stage.id}`);
  }
  const gateReport = page.locator('#gates');
  if (await gateReport.getAttribute('open') === null) await gateReport.locator('summary').click();
  const measurements = gateReport.locator('[data-testid="poe2-measured-values"]');
  await measurements.waitFor({ state: 'visible' });
  assert.equal(await measurements.getAttribute('data-gate-state'), 'not-evaluated',
    `Draft measurements must not imply gates at ${stage.id}`);
  for (const [key, value] of Object.entries(stage.measurements)) {
    const displayed = metricFormatters[key]?.(value) ?? String(Math.round(value * 100) / 100);
    const row = measurements.locator(`tr[data-metric="${key}"]`);
    await row.waitFor({ state: 'visible' });
    assert.equal((await row.locator('td').nth(1).innerText()).trim(), displayed,
      `${key} does not match the selected checkpoint report at ${stage.id}`);
  }

  const tree = page.locator(`svg[aria-label*="${stage.id} passive tree"]`).first();
  await tree.waitFor({ state: 'visible' });
  assert((await tree.getAttribute('aria-label')).includes(`${stage.nodeIds.length} allocated passive nodes`),
    `Passive allocation count does not match report evidence for ${stage.id}`);
  const selectedPassiveIds = await tree.locator('g[data-node-id]').evaluateAll((groups) =>
    groups.filter((group) => ['#f59e0b', '#34d399'].includes(
      group.querySelector('circle, rect')?.getAttribute('fill'),
    )).map((group) => group.getAttribute('data-node-id')).sort(),
  );
  assert.deepEqual(selectedPassiveIds, stage.ordinaryNodeIds,
    `Highlighted passive node IDs do not match report evidence for ${stage.id}`);
  const selectedAscendancyIds = await page.locator(
    '[data-ascendancy="Chronomancer"] li[data-node-id][data-selected="true"]',
  ).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-node-id')).sort());
  assert.deepEqual(selectedAscendancyIds, stage.ascendancyNodeIds,
    `Highlighted ascendancy nodes do not match report evidence for ${stage.id}`);

  const transitionsSection = page.locator('[aria-label="Progression transitions"]');
  const transitionCards = transitionsSection.locator('[data-transition-id]');
  assert.equal(await transitionCards.count(), stage.transitions.length,
    `Transition cards do not match this checkpoint at ${stage.id}`);
  for (const transition of stage.transitions) {
    const card = transitionsSection.locator(`[data-transition-id="${transition.id}"]`);
    await card.waitFor({ state: 'visible' });
    const transitionText = await card.innerText();
    for (const action of transition.actions) {
      for (const instruction of [...action.changes, ...action.preconditions]) {
        assert(transitionText.includes(instruction),
          `Transition ${transition.id} omits authored instruction: ${instruction}`);
      }
      if (action.availability.classification === 'D') {
        assert(transitionText.includes(`Availability for PoE 2 ${action.availability.gameVersion} is unverified.`),
          `Transition ${transition.id} omits its availability warning`);
      }
    }
  }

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
      const requestStart = browserRequests.length;
      page.on('request', (request) => browserRequests.push({ url: request.url() }));
      page.on('response', (response) => {
        const request = browserRequests.findLast((entry) => entry.url === response.url() && entry.status === undefined);
        if (request) request.status = response.status();
        if (response.status() >= 400) {
          browserErrors.push(`HTTP ${response.status()}: ${response.url()}`);
        }
      });
      page.on('requestfailed', (request) =>
        browserErrors.push(`request failed: ${request.url()} (${request.failure()?.errorText})`));
      page.on('pageerror', (error) => browserErrors.push(`uncaught: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
      });
      await page.goto(new URL(`poe2-builds.html#build=${encodeURIComponent(buildId)}`, address).href);
      await page.getByRole('heading', { name: /Spark Sorceress/i }).waitFor({ state: 'visible' });
      await page.getByText(/Uncalibrated draft · local review only/i).waitFor({ state: 'visible' });
      assert.equal(await page.getByRole('heading', { name: /Spark Sorceress/i }).count(), 1);
      assert.equal(await page.getByText('Loading draft evidence...', { exact: true }).count(), 0);
      for (const fragment of expectedRequestFragments) {
        assert(browserRequests.some(({ url }) => url.includes(fragment)),
          `Browser did not request committed draft evidence ${fragment}`);
      }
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
      const viewportRequests = browserRequests.slice(requestStart);
      assert(viewportRequests.every(({ status }) => Number.isInteger(status)),
        `Some browser requests were not completed at ${viewport.width}px`);
      console.log(
        `Browser ${viewport.width}px: ${viewportRequests.length} completed network requests; ` +
        `${browserErrors.length} console/page/network errors.`,
      );
      for (const fragment of expectedRequestFragments) {
        const evidenceRequests = viewportRequests.filter(({ url }) => url.includes(fragment));
        assert(evidenceRequests.length > 0, `No network evidence for ${fragment}`);
        console.log(`  ${evidenceRequests.map(({ status, url }) => `${status} ${new URL(url).pathname}`).join('\n  ')}`);
      }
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
