import { useEffect, useMemo, useState } from 'react';
import Tooltip from '../Tooltip.tsx';

interface TreeNodeGeometry {
  id: string;
  x: number | null;
  y: number | null;
  name: string;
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

let geometryPromise: Promise<TreeGeometry> | undefined;

function loadGeometry(): Promise<TreeGeometry> {
  geometryPromise ??= import('../../generated/poe2/tree-geometry.json')
    .then((module) => module.default as unknown as TreeGeometry);
  return geometryPromise;
}

export default function Poe2TreeThumbnail({
  nodes,
  label,
  previousNodes,
}: {
  nodes: readonly string[];
  label: string;
  previousNodes?: readonly string[];
}) {
  const [geometry, setGeometry] = useState<TreeGeometry>();
  const [loadError, setLoadError] = useState(false);
  const allocated = useMemo(() => new Set(nodes), [nodes]);
  const previous = useMemo(() => new Set(previousNodes ?? []), [previousNodes]);
  const [activeNode, setActiveNode] = useState<string | null>(null);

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
  const navigable = positioned.filter((node) => allocated.has(node.id) || previous.has(node.id));
  const active = navigable.find((node) => node.id === activeNode);
  const tooltipContent = active ? (
    <div>
      <strong className="text-gold-300">{active.name || `Passive ${active.id}`}</strong>
      <p className="mt-1 text-[10px] uppercase text-zinc-500">
        {allocated.has(active.id) ? previous.has(active.id) ? 'Allocated at both stages' : 'New allocation' : 'Refunded'}
      </p>
      {active.stats.length > 0 && <ul className="mt-1 list-disc pl-4">{active.stats.map((stat) => <li key={stat}>{stat}</li>)}</ul>}
    </div>
  ) : <p>Focus the tree and use the arrow keys to inspect allocated nodes.</p>;

  return (
    <figure className="space-y-2">
      <Tooltip asChild content={tooltipContent} className="max-w-72">
        <svg
        viewBox={`${minX - padding} ${minY - padding} ${width + padding * 2} ${height + padding * 2}`}
        role="group"
        tabIndex={0}
        aria-label={`${label}; ${nodes.length} allocated passive nodes. Use arrow keys to inspect allocations.`}
        className="max-h-[34rem] w-full rounded-lg border border-ink-700 bg-ink-950"
        onKeyDown={(event) => {
          if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key) || navigable.length === 0) return;
          event.preventDefault();
          const current = navigable.findIndex((node) => node.id === activeNode);
          const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
          const start = current < 0 ? (direction > 0 ? -1 : 0) : current;
          setActiveNode(navigable[(start + direction + navigable.length) % navigable.length]!.id);
        }}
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
          <circle
            key={node.id}
            cx={node.x!}
            cy={node.y!}
            r={Math.max(width, height) * (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115)}
            fill={allocated.has(node.id) ? previous.has(node.id) ? '#f59e0b' : '#34d399' : previous.has(node.id) ? '#ef6b73' : '#52525b'}
            stroke={node.id === activeNode ? '#ffffff' : allocated.has(node.id) ? '#fde68a' : 'none'}
            strokeWidth={Math.max(width, height) * 0.0004}
            pointerEvents="auto"
            onPointerEnter={() => setActiveNode(node.id)}
          >
            <title>{`${node.name}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''}${allocated.has(node.id) ? ' (allocated)' : ''}`}</title>
          </circle>
        ))}
        </svg>
      </Tooltip>
      <figcaption className="text-xs text-zinc-500">
        Allocated nodes are highlighted. {previousNodes ? 'Green nodes are new, red nodes were refunded, and gold nodes remain allocated. ' : ''}Coordinates and connections come from the pinned PoB2 tree.
      </figcaption>
      {unpositionedAllocated.length > 0 && (
        <ul aria-label="Allocated nodes without map coordinates" className="text-xs text-zinc-400">
          {unpositionedAllocated.map((node) => <li key={node.id}>{node.name || 'Passive node'} ({node.id})</li>)}
        </ul>
      )}
      <details>
        <summary className="cursor-pointer text-xs text-zinc-400">Allocation node IDs ({nodes.length})</summary>
        <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">{nodes.join(', ')}</p>
      </details>
    </figure>
  );
}
