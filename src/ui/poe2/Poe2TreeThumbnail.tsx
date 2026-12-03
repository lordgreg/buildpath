import { useEffect, useMemo, useRef, useState } from 'react';
import Tooltip from '../Tooltip.tsx';
import {
  fitTreeView,
  panTreeView,
  treeBounds,
  treeFocalPoint,
  zoomTreeView,
  type Poe2TreeView,
} from './treeView.ts';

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
      <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-sky-400 align-middle" />Set 1 · solid outline</span>
      <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-dashed border-purple-400 align-middle" />Set 2 · dashed outline</span>
      <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-dotted border-amber-300 align-middle" />Both · dotted outline</span>
    </div>
  );
}

export function StageLegend({ comparison }: { comparison: boolean }) {
  return (
    <div role="group" aria-label="Allocation stage legend" className="flex flex-wrap gap-3 text-xs text-zinc-300">
      {comparison ? (
        <>
          <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-emerald-400 align-middle" />New</span>
          <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-amber-400 align-middle" />Retained</span>
          <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-rose-400 align-middle" />Refunded</span>
        </>
      ) : (
        <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-amber-400 align-middle" />Allocated</span>
      )}
    </div>
  );
}

export function isAscendancyNode(node: Pick<TreeNodeGeometry, 'ascendancyName'>): boolean {
  return Boolean(node.ascendancyName);
}

export function passiveNodeClassification(node: Pick<TreeNodeGeometry, 'keystone' | 'notable'>): string {
  if (node.keystone) return 'Keystone';
  if (node.notable) return 'Notable';
  // The pinned geometry records positive Keystone/Notable flags, but does not
  // distinguish small passives from mastery, class-start, or other special
  // nodes. Use a neutral label unless the source supplies explicit evidence.
  return 'Passive node';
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
  previousNodes,
  weaponSetAssignments,
  onSettled,
}: {
  nodes: readonly string[];
  label: string;
  previousNodes?: readonly string[];
  weaponSetAssignments?: readonly WeaponSetAssignment[];
  onSettled?: () => void;
}) {
  const [geometry, setGeometry] = useState<TreeGeometry>();
  const [loadError, setLoadError] = useState(false);
  const [view, setView] = useState<Poe2TreeView | null>(null);
  const allocated = useMemo(() => new Set(nodes), [nodes]);
  const previous = useMemo(() => new Set(previousNodes ?? []), [previousNodes]);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const weaponSetByNode = useMemo(
    () => classifyWeaponSetAssignments(weaponSetAssignments ?? []),
    [weaponSetAssignments],
  );

  useEffect(() => {
    let active = true;
    void loadGeometry().then(
      (data) => {
        if (active) {
          setGeometry(data);
          setView(treeBounds(data.bounds));
        }
      },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, []);

  const full = useMemo(() => geometry ? treeBounds(geometry.bounds) : null, [geometry]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !full) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const factor = Math.exp(event.deltaY * 0.0015);
      setActiveNode(null);
      setView((current) => {
        if (!current) return current;
        const { fx, fy } = treeFocalPoint(current, rect, event.clientX, event.clientY);
        return zoomTreeView(current, current.w * factor, fx, fy, full);
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [geometry, full]);

  useEffect(() => {
    if (geometry || loadError) onSettled?.();
  }, [geometry, loadError, onSettled]);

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
  const navigable = positioned.filter((node) => allocated.has(node.id) || previous.has(node.id));
  const active = positioned.find((node) => node.id === activeNode);
  const tooltipContent = active ? (
    <div>
      <strong className="text-gold-300">{active.name || `Passive ${active.id}`}</strong>
      <p className="text-xs text-zinc-300">{passiveNodeClassification(active)}</p>
      <p className="mt-1 text-[10px] uppercase text-zinc-500">
        {previousNodes === undefined
          ? allocated.has(active.id) ? 'Allocated at this checkpoint' : 'Not allocated'
          : allocated.has(active.id)
            ? previous.has(active.id) ? 'Allocated at both stages' : 'New allocation'
            : previous.has(active.id) ? 'Refunded' : 'Not allocated at either stage'}
      </p>
      {active.ascendancyName && <p className="text-xs text-amber-200">Ascendancy: {active.ascendancyName}</p>}
      {weaponSetByNode.has(active.id) && (
        <p className="text-xs text-zinc-300">
          Weapon set: {weaponSetByNode.get(active.id) === 'both'
            ? '1 and 2'
            : weaponSetByNode.get(active.id) === 'set-1' ? '1' : '2'}
        </p>
      )}
      {active.stats.length > 0 && <ul className="mt-1 list-disc pl-4">{active.stats.map((stat) => <li key={stat}>{stat}</li>)}</ul>}
    </div>
  ) : <p>Focus the tree and use the arrow keys to inspect passive nodes.</p>;
  const stageStatus = (id: string) => {
    if (previousNodes === undefined) return allocated.has(id) ? 'allocated' : 'unallocated';
    if (allocated.has(id)) return previous.has(id) ? 'retained' : 'new';
    return previous.has(id) ? 'refunded' : 'unallocated';
  };
  const weaponSetLabel = (id: string) => {
    const membership = weaponSetByNode.get(id);
    if (!membership) return '';
    return membership === 'both' ? 'weapon sets 1 and 2' : membership === 'set-1' ? 'weapon set 1' : 'weapon set 2';
  };
  const stageFill = (id: string) => {
    switch (stageStatus(id)) {
      case 'new': return '#34d399';
      case 'retained': return '#f59e0b';
      case 'refunded': return '#ef6b73';
      case 'allocated': return '#f59e0b';
      default: return '#52525b';
    }
  };
  const weaponStroke = (id: string) => {
    switch (weaponSetByNode.get(id)) {
      case 'set-1': return '#38bdf8';
      case 'set-2': return '#c084fc';
      case 'both': return '#fbbf24';
      default: return stageStatus(id) === 'new' ? '#a7f3d0'
        : stageStatus(id) === 'refunded' ? '#fda4af'
          : stageStatus(id) === 'retained' || stageStatus(id) === 'allocated' ? '#fde68a' : 'none';
    }
  };
  const weaponDash = (id: string) => {
    switch (weaponSetByNode.get(id)) {
      case 'set-1': return undefined;
      case 'set-2': return '3 2';
      case 'both': return '1 1';
      default: return undefined;
    }
  };
  const nodeDescription = (node: TreeNodeGeometry) => {
    const status = stageStatus(node.id);
    const stage = status === 'new' ? 'new allocation'
      : status === 'retained' ? 'allocated at both stages'
        : status === 'refunded' ? 'refunded'
          : status === 'allocated' ? 'allocated at this checkpoint'
            : previousNodes === undefined ? 'not allocated' : 'not allocated at either stage';
    return `${node.name}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''} (${stage})${node.ascendancyName ? ` (ascendancy node: ${node.ascendancyName})` : ''}${weaponSetLabel(node.id) ? ` (${weaponSetLabel(node.id)})` : ''}`;
  };

  return (
    <figure className="relative space-y-2">
      <Tooltip asChild content={tooltipContent} className="max-w-72">
        <svg
        ref={svgRef}
        viewBox={view ? `${view.x} ${view.y} ${view.w} ${view.h}` : undefined}
        role="group"
        tabIndex={0}
        aria-label={`${label}; ${nodes.length} allocated passive nodes. Use arrow keys to inspect allocations. Drag to pan and use the mouse wheel to zoom.`}
        className="max-h-[34rem] w-full touch-none cursor-grab select-none rounded-lg border border-ink-700 bg-ink-950 active:cursor-grabbing"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const previousPoint = drag.current;
          if (!previousPoint || !full) return;
          const dx = event.clientX - previousPoint.x;
          const dy = event.clientY - previousPoint.y;
          const rect = event.currentTarget.getBoundingClientRect();
          drag.current = { x: event.clientX, y: event.clientY };
          if (dx === 0 && dy === 0) return;
          setActiveNode(null);
          setView((current) => {
            if (!current) return current;
            const pixelsPerUnit = Math.min(rect.width / current.w, rect.height / current.h);
            return panTreeView(current, dx, dy, pixelsPerUnit, full);
          });
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={(event) => {
          if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key) || navigable.length === 0) return;
          event.preventDefault();
          const current = navigable.findIndex((node) => node.id === activeNode);
          const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
          const start = current < 0 ? (direction > 0 ? -1 : 0) : current;
          setActiveNode(navigable[(start + direction + navigable.length) % navigable.length]!.id);
        }}
        onPointerOver={(event) => {
          const target = event.target;
          if (!(target instanceof Element)) return;
          const nodeGroup = target.closest<SVGGElement>('[data-node-id]');
          if (nodeGroup && event.currentTarget.contains(nodeGroup)) {
            setActiveNode(nodeGroup.dataset.nodeId ?? null);
          }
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
          <g key={node.id} data-node-id={node.id}>
            {(allocated.has(node.id) || previous.has(node.id)) && isAscendancyNode(node) ? (
              <rect
                x={node.x! - Math.max(width, height) * 0.0017}
                y={node.y! - Math.max(width, height) * 0.0017}
                width={Math.max(width, height) * 0.0034}
                height={Math.max(width, height) * 0.0034}
                transform={`rotate(45 ${node.x} ${node.y})`}
                fill={stageFill(node.id)}
                stroke={node.id === activeNode ? '#ffffff' : weaponStroke(node.id)}
                strokeDasharray={weaponDash(node.id)}
                strokeWidth={Math.max(width, height) * 0.00055}
              >
                <title>{nodeDescription(node)}</title>
              </rect>
            ) : (
              <circle
                cx={node.x!}
                cy={node.y!}
                r={Math.max(width, height) * (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115)}
                fill={stageFill(node.id)}
                stroke={node.id === activeNode ? '#ffffff' : weaponStroke(node.id)}
                strokeDasharray={weaponDash(node.id)}
                strokeWidth={Math.max(width, height) * 0.0004}
              >
                <title>{nodeDescription(node)}</title>
              </circle>
            )}
          </g>
        ))}
        </svg>
      </Tooltip>
      <div role="group" aria-label="Passive tree view controls" className="absolute right-3 top-3 flex gap-1">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => {
            setActiveNode(null);
            setView((current) => current && full
              ? zoomTreeView(current, current.w * 1.35, 0.5, 0.5, full)
              : current);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >−</button>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => {
            setActiveNode(null);
            setView((current) => current && full
              ? zoomTreeView(current, current.w / 1.35, 0.5, 0.5, full)
              : current);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >+</button>
        <button
          type="button"
          onClick={() => {
            setActiveNode(null);
            setView((current) => {
              if (!full) return current;
              const points = nodes.concat(previousNodes ?? [])
                .map((id) => byId.get(id))
                .filter((node): node is TreeNodeGeometry =>
                  Boolean(node && node.x !== null && node.y !== null))
                .map((node) => ({ x: node.x!, y: node.y! }));
              return fitTreeView(points, full);
            });
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >Fit</button>
        <button
          type="button"
          onClick={() => {
            setActiveNode(null);
            setView(full);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >All</button>
      </div>
      <figcaption className="text-xs text-zinc-500">
        Allocated nodes are highlighted. {previousNodes !== undefined
          ? 'Green nodes are new, red nodes were refunded, and gold nodes remain allocated. '
          : 'Gold nodes are allocated at this checkpoint. '}
        Weapon-set membership uses outline patterns; ascendancy allocations use diamond markers. Coordinates and connections come from the pinned PoB2 tree.
      </figcaption>
      <StageLegend comparison={previousNodes !== undefined} />
      {weaponSetAssignments && <WeaponSetLegend />}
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
