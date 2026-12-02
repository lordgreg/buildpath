import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePoe2TreeGeometry } from './geometry.mjs';

test('compiles deterministic PoB node positions and omits dangling pruned connections', () => {
  const tree = {
    classes: [{ name: 'Ranger', ascendancies: [] }],
    groups: [{ x: 10, y: 20 }],
    constants: { orbitRadii: [0, 5], orbitAnglesByOrbit: [[0], [Math.PI / 2]] },
    nodes: {
      1: { group: 0, orbit: 0, orbitIndex: 0, name: 'Start', classesStart: ['Ranger'], connections: [{ id: 2 }] },
      2: { group: 0, orbit: 1, orbitIndex: 0, name: 'Path', connections: [{ id: 1 }, { id: 99 }] },
    },
  };
  const geometry = compilePoe2TreeGeometry(tree, 'blobhash');
  assert.deepEqual(geometry.nodes.map(({ id, x, y }) => ({ id, x, y })), [
    { id: '1', x: 10, y: 20 },
    { id: '2', x: 15, y: 20 },
  ]);
  assert.deepEqual(geometry.edges, [['1', '2']]);
  assert.equal(geometry.sourceBlobSha1, 'blobhash');
});

test('preserves nodes without positions for textual fallback', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: {
      1: { group: 2, orbit: 0, orbitIndex: 0 },
      2: { group: 0, orbit: 0, orbitIndex: 0 },
    },
  });
  assert.deepEqual(geometry.unpositionedNodes, [{ id: '1', name: '' }]);
  assert.equal(geometry.nodes[0].x, null);
});
