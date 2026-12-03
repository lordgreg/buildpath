import { useEffect, useMemo, useState } from 'react';

interface TreeNodeGeometry {
  id: string;
  x: number | null;
  y: number | null;
  name: string;
  ascendancyName?: string | null;
  stats: readonly string[];
  notable: boolean;
  keystone: boolean;
}

interface TreeGeometry {
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  nodes: readonly TreeNodeGeometry[];
  edges: readonly (readonly [string, string])[];
  unpositionedNodes: readonly { id: string; name: string }[];
}

export interface WeaponSetAssignment {
  weaponSet: 1 | 2;
  nodeIds: readonly number[];
}

export type WeaponSetClassification = 'set-1' | 'set-2' | 'both';

export function classifyWeaponSetAssignments(
  assignments: readonly WeaponSetAssignment[],
): ReadonlyMap<string, WeaponSetClassification> {
  const sets = new Map<string, Set<1 | 2>>();
  for (const assignment of assignments) {
    for (const id of assignment.nodeIds) {
      const key = String(id);
      const membership = sets.get(key) ?? new Set<1 | 2>();
      membership.add(assignment.weaponSet);
      sets.set(key, membership);
    }
  }
  return new Map([...sets].map(([id, membership]) => [
    id,
    membership.size === 2 ? 'both' : membership.has(1) ? 'set-1' : 'set-2',
  ]));
}

export function WeaponSetLegend() {
  return (
    <div role="group" aria-label="Weapon set assignment legend" className="flex flex-wrap gap-3 text-xs text-zinc-300">
      <span><i aria-hidden="true" className="mr-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-400 px-1 text-[9px] font-semibold not-italic text-ink-950">1</i>Set 1</span>
      <span><i aria-hidden="true" className="mr-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-purple-400 px-1 text-[9px] font-semibold not-italic text-ink-950">2</i>Set 2</span>
      <span><i aria-hidden="true" className="mr-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-300 px-1 text-[9px] font-semibold not-italic text-ink-950">1+2</i>Both sets</span>
    </div>
  );
}

export function isAscendancyNode(node: Pick<TreeNodeGeometry, 'ascendancyName'>): boolean {
  return Boolean(node.ascendancyName);
}

export function AscendancyLegendMarker() {
  return (
    <span>
      <i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rotate-45 border-2 border-amber-200 align-middle" />
      Ascendancy node
    </span>
  );
}

let geometryPromise: Promise<TreeGeometry> | undefined;

function loadGeometry(): Promise<TreeGeometry> {
  geometryPromise ??= import('../../generated/poe2/tree-geometry.json')
    .then((module) => module.default as unknown as TreeGeometry);
  return geometryPromise;
}

export default function Poe2TreeThumbnail({
  nodes,
  label,
  weaponSetAssignments,
}: {
  nodes: readonly string[];
  label: string;
  weaponSetAssignments?: readonly WeaponSetAssignment[];
}) {
  const [geometry, setGeometry] = useState<TreeGeometry>();
  const [loadError, setLoadError] = useState(false);
  const allocated = useMemo(() => new Set(nodes), [nodes]);
  const weaponSetByNode = useMemo(
    () => classifyWeaponSetAssignments(weaponSetAssignments ?? []),
    [weaponSetAssignments],
  );

  useEffect(() => {
    let active = true;
    void loadGeometry().then(
      (data) => { if (active) setGeometry(data); },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, []);

  if (!geometry) {
    return (
      <div role="status" className="text-sm text-zinc-400">
        {loadError ? 'Tree visualization unavailable; allocation node IDs follow.' : 'Loading passive tree…'}
        {loadError && <p className="mt-1 break-all font-mono text-xs">{nodes.join(', ')}</p>}
      </div>
    );
  }

  const byId = new Map(geometry.nodes.map((node) => [node.id, node]));
  const positioned = geometry.nodes.filter((node) => node.x !== null && node.y !== null);
  const unpositionedAllocated = nodes
    .filter((id) => byId.get(id)?.x == null || byId.get(id)?.y == null)
    .map((id) => ({ id, name: byId.get(id)?.name ?? geometry.unpositionedNodes.find((node) => node.id === id)?.name ?? '' }));
  const { minX, minY, maxX, maxY } = geometry.bounds;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const padding = Math.max(width, height) * 0.025;

  return (
    <figure className="space-y-2">
      <svg
        viewBox={`${minX - padding} ${minY - padding} ${width + padding * 2} ${height + padding * 2}`}
        role="img"
        aria-label={`${label}; ${nodes.length} allocated passive nodes`}
        className="max-h-[34rem] w-full rounded-lg border border-ink-700 bg-ink-950"
      >
        {geometry.edges.map(([from, to]) => {
          const a = byId.get(from);
          const b = byId.get(to);
          if (a?.x === null || a?.y === null || b?.x === null || b?.y === null ||
              a?.x === undefined || a?.y === undefined || b?.x === undefined || b?.y === undefined) return null;
          return <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
            stroke="#3f3f46" strokeWidth={Math.max(width, height) * 0.00045} />;
        })}
        {positioned.map((node) => (
          <g key={node.id}>
            {allocated.has(node.id) && isAscendancyNode(node) ? (
              <rect
                x={node.x! - Math.max(width, height) * 0.0017}
                y={node.y! - Math.max(width, height) * 0.0017}
                width={Math.max(width, height) * 0.0034}
                height={Math.max(width, height) * 0.0034}
                transform={`rotate(45 ${node.x} ${node.y})`}
                fill={weaponSetByNode.has(node.id)
                  ? weaponSetByNode.get(node.id) === 'set-1' ? '#38bdf8'
                    : weaponSetByNode.get(node.id) === 'set-2' ? '#c084fc' : '#fbbf24'
                  : '#f59e0b'}
                stroke={weaponSetByNode.has(node.id) ? '#fff' : '#fde68a'}
                strokeWidth={Math.max(width, height) * 0.00055}
              >
                <title>{`${node.name}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''} (allocated ascendancy node: ${node.ascendancyName})${weaponSetByNode.has(node.id) ? ` (weapon ${weaponSetByNode.get(node.id) === 'both' ? 'sets 1 and 2' : weaponSetByNode.get(node.id) === 'set-1' ? 'set 1' : 'set 2'})` : ''}`}</title>
              </rect>
            ) : (
              <circle
              cx={node.x!}
                cy={node.y!}
                r={Math.max(width, height) * (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115)}
                fill={weaponSetByNode.has(node.id)
                  ? weaponSetByNode.get(node.id) === 'set-1' ? '#38bdf8'
                    : weaponSetByNode.get(node.id) === 'set-2' ? '#c084fc' : '#fbbf24'
                  : allocated.has(node.id) ? '#f59e0b' : '#52525b'}
                stroke={weaponSetByNode.has(node.id) ? '#fff' : allocated.has(node.id) ? '#fde68a' : 'none'}
                strokeWidth={Math.max(width, height) * 0.0004}
              >
              <title>{`${node.name}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''}${allocated.has(node.id) ? ' (allocated)' : ''}${weaponSetByNode.has(node.id) ? ` (weapon ${weaponSetByNode.get(node.id) === 'both' ? 'sets 1 and 2' : weaponSetByNode.get(node.id) === 'set-1' ? 'set 1' : 'set 2'})` : ''}`}</title>
            </circle>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="text-xs text-zinc-500">
        Allocated nodes are highlighted. Coordinates and connections come from the pinned PoB2 tree.
      </figcaption>
      {weaponSetAssignments && (
        <WeaponSetLegend />
      )}
      <div role="group" aria-label="Tree node marker legend" className="flex flex-wrap gap-3 text-xs text-zinc-300">
        <AscendancyLegendMarker />
      </div>
      {unpositionedAllocated.length > 0 && (
        <ul aria-label="Allocated nodes without map coordinates" className="text-xs text-zinc-400">
          {unpositionedAllocated.map((node) => <li key={node.id}>{node.name || 'Passive node'} ({node.id})</li>)}
        </ul>
      )}
      <details>
        <summary className="cursor-pointer text-xs text-zinc-400">Allocation node IDs ({nodes.length})</summary>
        <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">{nodes.join(', ')}</p>
      </details>
      {weaponSetAssignments && (
        <details>
          <summary className="cursor-pointer text-xs text-zinc-400">Weapon set assignment node IDs</summary>
          <p className="mt-1 break-all font-mono text-[10px] text-sky-300">Set 1: {weaponSetAssignments.filter((assignment) => assignment.weaponSet === 1).flatMap((assignment) => assignment.nodeIds).map(String).join(', ') || 'none'}</p>
          <p className="break-all font-mono text-[10px] text-purple-300">Set 2: {weaponSetAssignments.filter((assignment) => assignment.weaponSet === 2).flatMap((assignment) => assignment.nodeIds).map(String).join(', ') || 'none'}</p>
        </details>
      )}
    </figure>
  );
}
