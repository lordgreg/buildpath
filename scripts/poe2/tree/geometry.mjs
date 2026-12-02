#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSourceFile } from './validate.mjs';
import { contract } from './validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SOURCE = resolve(process.env.POB2_SOURCE ?? resolve(ROOT, '.cache/poe2-spike/upstream'), contract.source.path);
const OUTPUT = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');

export function compilePoe2TreeGeometry(tree, sourceBlobSha1 = null) {
  if (!Array.isArray(tree?.classes) || !Array.isArray(tree?.groups) ||
      !Array.isArray(tree?.constants?.orbitRadii) ||
      !Array.isArray(tree?.constants?.orbitAnglesByOrbit) ||
      !tree.nodes || typeof tree.nodes !== 'object') {
    throw new Error('PoB tree source is missing geometry fields');
  }
  const nodes = [];
  const edges = new Set();
  const unpositionedNodes = [];
  for (const [id, source] of Object.entries(tree.nodes)) {
    const group = tree.groups[source.group];
    const orbit = source.orbit;
    const angle = tree.constants.orbitAnglesByOrbit[orbit]?.[source.orbitIndex];
    const radius = tree.constants.orbitRadii[orbit];
    const positioned = group && Number.isFinite(group.x) && Number.isFinite(group.y) &&
      Number.isFinite(angle) && Number.isFinite(radius);
    if (!positioned) unpositionedNodes.push({ id, name: source.name ?? '' });
    nodes.push({
      id,
      x: positioned ? group.x + Math.sin(angle) * radius : null,
      y: positioned ? group.y - Math.cos(angle) * radius : null,
      name: source.name ?? '',
      stats: Array.isArray(source.stats) ? source.stats : [],
      classesStart: Array.isArray(source.classesStart) ? source.classesStart : [],
      ascendancyName: source.ascendancyName ?? null,
      notable: source.isNotable === true,
      keystone: source.isKeystone === true,
      connections: (source.connections ?? []).map((edge) => String(edge.id))
        .filter((other) => Object.hasOwn(tree.nodes, other)).sort(),
    });
    for (const connection of source.connections ?? []) {
      const other = String(connection.id);
      if (!Object.hasOwn(tree.nodes, other)) continue;
      edges.add(id < other ? `${id}:${other}` : `${other}:${id}`);
    }
  }
  nodes.sort((a, b) => Number(a.id) - Number(b.id));
  const positionedNodes = nodes.filter((node) => Number.isFinite(node.x) && Number.isFinite(node.y));
  if (positionedNodes.length === 0) throw new Error('PoB tree has no positioned nodes');
  return {
    game: 'poe2',
    gameVersion: '0.5.0',
    pobCommit: contract.source.commit,
    sourceBlobSha1,
    classes: tree.classes.map(({ name, ascendancies }) => ({
      name,
      ascendancies: (ascendancies ?? []).map(({ id, name: label }) => ({ id, name: label })),
    })),
    bounds: {
      minX: Math.min(...positionedNodes.map((node) => node.x)),
      minY: Math.min(...positionedNodes.map((node) => node.y)),
      maxX: Math.max(...positionedNodes.map((node) => node.x)),
      maxY: Math.max(...positionedNodes.map((node) => node.y)),
    },
    nodes,
    edges: [...edges].sort().map((edge) => edge.split(':')),
    unpositionedNodes,
  };
}

export async function buildPoe2TreeGeometry({ sourcePath = SOURCE, outputPath = OUTPUT } = {}) {
  const validation = await validateSourceFile(sourcePath);
  if (!validation.valid) throw new Error(validation.errors.join('\n'));
  const tree = JSON.parse(await readFile(sourcePath, 'utf8'));
  const geometry = compilePoe2TreeGeometry(tree, validation.sha1.split('\0')[1]);
  await writeFile(outputPath, `${JSON.stringify(geometry, null, 2)}\n`);
  return geometry;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const geometry = await buildPoe2TreeGeometry();
    console.log(`Generated ${geometry.nodes.length} PoE 2 tree nodes from pinned PoB data.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
