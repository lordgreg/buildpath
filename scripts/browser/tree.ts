import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import treeFixture from './tree-fixture.json';
import Poe2TreeThumbnail from '../../src/ui/poe2/Poe2TreeThumbnail.tsx';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function tooltipText() {
  return document.querySelector<HTMLElement>('[role="tooltip"]')?.textContent ?? '';
}

async function pressArrow(svg: SVGSVGElement) {
  svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function waitForTree(host: HTMLElement) {
  return new Promise<SVGSVGElement>((resolve, reject) => {
    // Harness timeout only; it is not a calibrated render-time budget.
    const deadline = performance.now() + 15_000;
    const poll = () => {
      const svg = host.querySelector<SVGSVGElement>('svg[role="group"]');
      if (svg) return resolve(svg);
      if (performance.now() > deadline) return reject(new Error('Passive tree render harness timed out after 15 seconds'));
      requestAnimationFrame(poll);
    };
    poll();
  });
}

function waitForTreeRemount(host: HTMLElement, previous: SVGSVGElement) {
  return new Promise<SVGSVGElement>((resolve, reject) => {
    // Harness timeout only; it is not a calibrated render-time budget.
    const deadline = performance.now() + 15_000;
    const poll = () => {
      const svg = host.querySelector<SVGSVGElement>('svg[role="group"]');
      if (svg && svg !== previous) return resolve(svg);
      if (performance.now() > deadline) return reject(new Error('Passive tree screenshot remount harness timed out after 15 seconds'));
      requestAnimationFrame(poll);
    };
    poll();
  });
}

async function navigateUntil(
  svg: SVGSVGElement,
  predicate: () => boolean,
  maximumSteps: number,
  failureMessage: string,
) {
  for (let step = 0; step < maximumSteps && !predicate(); step += 1) await pressArrow(svg);
  assert(predicate(), failureMessage);
}

async function run() {
  const host = document.querySelector<HTMLDivElement>('#tree-host');
  const result = document.querySelector<HTMLOutputElement>('#result');
  assert(host && result, 'Browser evidence page is missing its host or result output');

  const currentNodes = treeFixture.currentNodeIds;
  const previousNodes = treeFixture.previousNodeIds;
  const unionIds = new Set([...currentNodes, ...previousNodes]);
  assert(treeFixture.gameVersion === '0.5.0', 'Fixture no longer targets the pinned PoE 2 game version');
  assert(treeFixture.sourceBlobSha1 === '61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c',
    'Fixture no longer identifies the pinned passive-tree source');
  assert(currentNodes[0] === treeFixture.keyboardFirstNodeId, 'Fixture must begin with a measured allocation after a long unallocated prefix');
  assert(unionIds.size === 72, 'Fixture comparison allocation union changed; update the browser expectations');
  assert(!currentNodes.includes(treeFixture.refundedNodeId), 'Refunded fixture node must not be in the selected checkpoint');
  assert(previousNodes.includes(treeFixture.refundedNodeId), 'Refunded fixture node must exist in the prior checkpoint');
  assert(currentNodes.includes(treeFixture.retainedNodeId) && previousNodes.includes(treeFixture.retainedNodeId),
    'Retained fixture node must be present in both checkpoint allocations');

  const weaponSetAssignments = [
    { weaponSet: 1 as const, nodeIds: [Number(treeFixture.keyboardFirstNodeId), Number(treeFixture.retainedNodeId)] },
    { weaponSet: 2 as const, nodeIds: [Number(treeFixture.retainedNodeId), Number(treeFixture.ascendancyNodeId)] },
  ];
  const label = 'Synthetic checkpoint comparison';
  const props = { nodes: currentNodes, previousNodes, weaponSetAssignments, label };
  const startedAt = performance.now();
  const root = createRoot(host);
  root.render(createElement(Poe2TreeThumbnail, props));
  const svg = await waitForTree(host);
  const renderMs = performance.now() - startedAt;
  const elementCount = host.querySelectorAll('*').length;

  assert(
    svg.getAttribute('aria-label') ===
      `${label}; ${currentNodes.length} allocated passive nodes. Use arrow keys to inspect allocations.`,
    'Rendered tree accessible name or keyboard instructions differ',
  );
  assert(svg.tabIndex === 0, 'Passive tree must provide one keyboard focus stop');
  assert(host.querySelectorAll('[tabindex]').length === 1, 'Passive tree added unexpected tabindex stops');

  const markers = svg.querySelectorAll('circle, rect');
  const circles = svg.querySelectorAll('circle');
  const rectangles = svg.querySelectorAll('rect');
  assert(svg.querySelectorAll('g[data-node-id]').length === 4903,
    'Rendered SVG group count differs from the pinned positioned tree geometry');
  assert(markers.length === 4903, 'Circle and rectangle markers do not cover every positioned node');
  assert(svg.querySelectorAll('title').length === 4903,
    'Rendered marker title count differs from positioned tree nodes');
  assert(svg.querySelectorAll('line').length === 5801, 'Rendered topology edge count differs from pinned geometry');

  const allocationDetails = [...host.querySelectorAll('details')]
    .find((details) => details.querySelector('summary')?.textContent?.startsWith('Allocation node IDs'));
  assert(allocationDetails, 'Exact checkpoint allocation IDs are not exposed in a native disclosure');
  assert(allocationDetails.querySelector('p')?.textContent === currentNodes.join(', '),
    'Displayed allocation IDs differ from the selected checkpoint artifact');

  const stageLegend = host.querySelector<HTMLElement>('[aria-label="Allocation stage legend"]');
  const weaponLegend = host.querySelector<HTMLElement>('[aria-label="Weapon set assignment legend"]');
  const nodeLegend = host.querySelector<HTMLElement>('[aria-label="Tree node marker legend"]');
  assert(stageLegend?.textContent?.includes('New') &&
    stageLegend.textContent.includes('Retained') &&
    stageLegend.textContent.includes('Refunded'), 'Comparison stage legend is incomplete');
  assert(weaponLegend?.textContent?.includes('Set 1') &&
    weaponLegend.textContent.includes('Set 2') &&
    weaponLegend.textContent.includes('Both'), 'Weapon-set legend is incomplete');
  assert(nodeLegend?.textContent?.includes('Ascendancy node'), 'Ascendancy marker legend is missing');

  const marker = (id: string) => svg.querySelector<SVGCircleElement | SVGRectElement>(
    `g[data-node-id="${id}"] > circle, g[data-node-id="${id}"] > rect`,
  );
  assert(marker(treeFixture.keyboardFirstNodeId)?.getAttribute('fill') === '#34d399',
    'New checkpoint allocation does not use its stage color');
  assert(marker(treeFixture.keyboardFirstNodeId)?.getAttribute('stroke') === '#38bdf8',
    'Weapon-set 1 assignment does not use its separate outline');
  assert(marker(treeFixture.retainedNodeId)?.getAttribute('fill') === '#f59e0b',
    'Retained allocation does not use its stage color');
  assert(marker(treeFixture.retainedNodeId)?.getAttribute('stroke') === '#fbbf24' &&
    marker(treeFixture.retainedNodeId)?.getAttribute('stroke-dasharray') === '1 1',
  'Both weapon-set assignment is not distinguished by its dotted outline');
  assert(marker(treeFixture.refundedNodeId)?.getAttribute('fill') === '#ef6b73',
    'Prior-only allocation does not use its refunded stage color');
  assert(marker(treeFixture.ascendancyNodeId)?.tagName.toLowerCase() === 'rect',
    'Allocated ascendancy node is missing its diamond marker');
  assert(marker(treeFixture.ascendancyNodeId)?.querySelector('title')?.textContent
    ?.includes('Sacred Flow — +40 to Spirit for each of your empty Charm slots (new allocation) (ascendancy node: Shaman)'),
  'Ascendancy marker title differs from its generated metadata and checkpoint state');

  svg.focus();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(document.activeElement === svg, 'Passive tree did not receive keyboard focus');
  assert(tooltipText().includes('Focus the tree'), 'Shared tooltip does not explain keyboard navigation');

  await pressArrow(svg);
  assert(tooltipText().includes('Critical Mastery'), 'First keyboard step did not reach the checkpoint allocation');
  assert(tooltipText().includes('New allocation'), 'Keyboard tooltip omitted the selected checkpoint state');
  assert(tooltipText().includes('Weapon set: 1'), 'Keyboard tooltip omitted the recorded weapon-set assignment');

  await pressArrow(svg);
  assert(tooltipText().includes('Sacred Flow'), 'Keyboard navigation skipped the allocated ascendancy node');
  assert(tooltipText().includes('Ascendancy: Shaman'), 'Shared tooltip omitted generated ascendancy metadata');
  assert(tooltipText().includes('Weapon set: 2'), 'Ascendancy tooltip omitted its weapon-set assignment');

  await navigateUntil(svg, () => tooltipText().includes('Hazard Damage'), unionIds.size,
    'Keyboard navigation did not reach the retained checkpoint allocation');
  assert(tooltipText().includes('Allocated at both stages'), 'Comparison tooltip omitted retained-node status');
  assert(tooltipText().includes('Weapon set: 1 and 2'), 'Comparison tooltip omitted exact shared weapon sets');

  await navigateUntil(svg, () => tooltipText().includes('Bleed Chance'), unionIds.size,
    'Keyboard navigation did not reach the prior-only checkpoint allocation');
  assert(tooltipText().includes('Refunded'), 'Comparison tooltip omitted refunded-node status');

  svg.blur();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(!document.querySelector('[role="tooltip"]'), 'Keyboard tooltip did not close when focus left the tree');
  host.querySelector(`[data-node-id="${treeFixture.unrelatedNodeId}"]`)!
    .dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(tooltipText().includes('Shock Chance'), 'Pointer inspection could not inspect an unrelated positioned node');
  assert(tooltipText().includes('Not allocated at either stage'),
    'Pointer tooltip omitted the unrelated node comparison state');
  assert(document.querySelectorAll('[role="tooltip"]').length === 1,
    'Tree interactions created a tooltip separate from the shared tooltip component');

  // Remount neutral state so the pinned screenshot shows the integrated comparison, not a transient focus/hover state.
  root.render(createElement(Poe2TreeThumbnail, { ...props, key: 'visual-baseline' }));
  const finalSvg = await waitForTreeRemount(host, svg);
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(document.activeElement !== finalSvg, 'Neutral screenshot state should not retain keyboard focus');

  result.dataset.status = 'pass';
  result.dataset.renderMs = renderMs.toFixed(1);
  result.dataset.elements = String(elementCount);
  result.dataset.nodes = String(circles.length);
  result.dataset.rectangles = String(rectangles.length);
  result.dataset.svgNodes = String(markers.length);
  result.dataset.edges = String(svg.querySelectorAll('line').length);
  result.dataset.currentAllocations = String(currentNodes.length);
  result.dataset.previousAllocations = String(previousNodes.length);
  result.dataset.keyboardUnion = String(unionIds.size);
  result.dataset.viewport = `${window.innerWidth}x${window.innerHeight}`;
  result.dataset.devicePixelRatio = String(window.devicePixelRatio);
  result.textContent = 'PASS';
}

void run().catch((error: unknown) => {
  const result = document.querySelector<HTMLOutputElement>('#result');
  if (result) {
    result.dataset.status = 'fail';
    result.textContent = `FAIL: ${String(error)}`;
  }
  console.error(error);
});
