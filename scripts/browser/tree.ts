import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import geometryJson from '../../src/generated/poe2/tree-geometry.json';
import Poe2TreeThumbnail from '../../src/ui/poe2/Poe2TreeThumbnail.tsx';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function run() {
  const host = document.querySelector<HTMLDivElement>('#tree-host');
  const result = document.querySelector<HTMLOutputElement>('#result');
  assert(host && result, 'Browser evidence page is missing its host or result output');

  const geometry = geometryJson as unknown as { nodes: readonly { id: string; x: number | null; y: number | null }[] };
  const allocated = geometry.nodes
    .filter((node) => node.x !== null && node.y !== null)
    .filter((_, index) => index % 97 === 0)
    .slice(0, 40)
    .map(({ id }) => id);
  const startedAt = performance.now();
  const root = createRoot(host);
  root.render(createElement(Poe2TreeThumbnail, {
    nodes: allocated,
    label: 'Synthetic browser evidence allocation',
  }));

  await new Promise<void>((resolve, reject) => {
    const deadline = performance.now() + 15_000;
    const poll = () => {
      if (host.querySelector('svg[role="img"]')) return resolve();
      if (performance.now() > deadline) return reject(new Error('Passive tree did not render within 15 seconds'));
      requestAnimationFrame(poll);
    };
    poll();
  });

  const svg = host.querySelector<SVGSVGElement>('svg[role="img"]');
  assert(svg, 'Rendered tree is missing its accessible SVG image role');
  assert(
    svg.getAttribute('aria-label') === `Synthetic browser evidence allocation; ${allocated.length} allocated passive nodes`,
    'Rendered tree accessible name does not describe the selected allocation',
  );
  assert(svg.querySelectorAll('circle').length === 4903, 'Rendered node count differs from positioned tree nodes');
  assert(svg.querySelectorAll('title').length === 4903, 'Rendered node title count differs from positioned tree nodes');
  assert(host.querySelector('summary')?.textContent?.includes(`Allocation node IDs (${allocated.length})`),
    'Allocation node IDs are not exposed in a native disclosure');
  assert(svg.querySelectorAll('line').length === 5801, 'Rendered topology connection count differs from positioned tree geometry');

  const elapsedMs = performance.now() - startedAt;
  const elementCount = host.querySelectorAll('*').length;
  assert(elapsedMs < 8_000, `Tree render exceeded 8,000 ms (${elapsedMs.toFixed(1)} ms)`);
  assert(elementCount < 20_000, `Tree DOM exceeded 20,000 elements (${elementCount})`);

  result.dataset.status = 'pass';
  result.dataset.renderMs = elapsedMs.toFixed(1);
  result.dataset.elements = String(elementCount);
  result.dataset.nodes = String(svg.querySelectorAll('circle').length);
  result.dataset.edges = String(svg.querySelectorAll('line').length);
  result.dataset.allocated = String(allocated.length);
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
