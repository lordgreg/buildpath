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

type AllocationStatus = 'allocated' | 'unallocated' | 'new' | 'retained' | 'refunded';

function allocationStatus(
  id: string,
  allocated: ReadonlySet<string>,
  previous: ReadonlySet<string>,
  comparing: boolean,
): AllocationStatus {
  if (!comparing) return allocated.has(id) ? 'allocated' : 'unallocated';
  if (allocated.has(id)) return previous.has(id) ? 'retained' : 'new';
  return previous.has(id) ? 'refunded' : 'unallocated';
}

function describeTreeNode(
  node: TreeNodeGeometry,
  allocated: ReadonlySet<string>,
  previous: ReadonlySet<string>,
  comparing: boolean,
  weaponSetByNode: ReadonlyMap<string, WeaponSetClassification>,
): string {
  const status = allocationStatus(node.id, allocated, previous, comparing);
  const stage = status === 'new' ? 'new allocation'
    : status === 'retained' ? 'allocated at both stages'
      : status === 'refunded' ? 'refunded'
        : status === 'allocated' ? 'allocated at this checkpoint'
          : comparing ? 'not allocated at either stage' : 'not allocated';
  const membership = weaponSetByNode.get(node.id);
  const setLabel = membership === 'both' ? 'weapon sets 1 and 2'
    : membership === 'set-1' ? 'weapon set 1'
      : membership === 'set-2' ? 'weapon set 2' : '';
  return `${node.name}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''} (${stage})${node.ascendancyName ? ` (ascendancy node: ${node.ascendancyName})` : ''}${setLabel ? ` (${setLabel})` : ''}`;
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

/** Pinned PoB2 ascendancy nodes with checkpoint-selected nodes highlighted. */
export function Poe2AscendancyPanel({
  ascendancy,
  selectedNodeIds = [],
}: {
  ascendancy: string;
  selectedNodeIds?: readonly number[];
}) {
  const [nodes, setNodes] = useState<readonly TreeNodeGeometry[]>();
  const [edges, setEdges] = useState<TreeGeometry['edges']>([]);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    let active = true;
    setNodes(undefined);
    setEdges([]);
    setLoadError(false);
    void loadGeometry().then((geometry) => {
      if (active) {
        const ascendancyNodes = geometry.nodes.filter((node) => node.ascendancyName === ascendancy);
        const ids = new Set(ascendancyNodes.map((node) => node.id));
        setNodes(ascendancyNodes);
        setEdges(geometry.edges.filter(([from, to]) => ids.has(from) && ids.has(to)));
      }
    }, () => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [ascendancy]);
  const selected = useMemo(() => new Set(selectedNodeIds.map(String)), [selectedNodeIds]);
  const positionedNodes = (nodes ?? []).filter((node) => node.x !== null && node.y !== null);
  const bounds = positionedNodes.length > 0 ? {
    minX: Math.min(...positionedNodes.map((node) => node.x!)),
    minY: Math.min(...positionedNodes.map((node) => node.y!)),
    maxX: Math.max(...positionedNodes.map((node) => node.x!)),
    maxY: Math.max(...positionedNodes.map((node) => node.y!)),
  } : null;
  const padding = bounds ? Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.12 : 0;
  const nodesById = new Map((nodes ?? []).map((node) => [node.id, node]));
  if (loadError) return <p role="status" className="text-xs text-zinc-500">Pinned ascendancy data is unavailable.</p>;
  if (!nodes) return <p role="status" className="text-xs text-zinc-500">Loading pinned ascendancy nodes…</p>;
  if (nodes.length === 0) return <p className="text-xs text-zinc-500">No {ascendancy} node data is present in the pinned PoB2 tree.</p>;
  const chosen = nodes.filter((node) => selected.has(node.id));
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900/30 p-3" data-ascendancy={ascendancy}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-medium text-gold-200">{ascendancy}</h4>
        <span className="text-[10px] text-zinc-600">
          {chosen.length} selected node{chosen.length === 1 ? '' : 's'} · pinned PoB2 tree
        </span>
      </div>
      {bounds && (
        <svg
          role="img"
          aria-label={`${ascendancy} ascendancy node connections`}
          viewBox={`${bounds.minX - padding} ${bounds.minY - padding} ${Math.max(bounds.maxX - bounds.minX, 1) + padding * 2} ${Math.max(bounds.maxY - bounds.minY, 1) + padding * 2}`}
          className="mt-2 h-48 w-full rounded border border-ink-800 bg-ink-950/30"
        >
          {edges.map(([from, to]) => {
            const a = nodesById.get(from);
            const b = nodesById.get(to);
            if (a?.x === null || a?.y === null || b?.x === null || b?.y === null ||
                a?.x === undefined || a?.y === undefined || b?.x === undefined || b?.y === undefined) return null;
            const allocatedEdge = selected.has(from) && selected.has(to);
            return (
              <line
                key={`${from}-${to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={allocatedEdge ? '#d4a84f' : '#3f3f46'}
                strokeWidth={Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.004}
              />
            );
          })}
          {positionedNodes.map((node) => {
            const allocated = selected.has(node.id);
            const size = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) *
              (node.keystone ? 0.018 : node.notable ? 0.014 : 0.009);
            return (
              <g key={node.id}>
                <circle cx={node.x!} cy={node.y!} r={size}
                  fill={allocated ? '#d4a84f' : '#52525b'}
                  stroke={allocated ? '#fef3c7' : '#a1a1aa'}
                  strokeWidth={size * 0.25}>
                  <title>{node.name}{node.stats.length ? ` — ${node.stats.join(', ')}` : ''}</title>
                </circle>
              </g>
            );
          })}
        </svg>
      )}
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {nodes.map((node) => {
          const allocated = selected.has(node.id);
          return (
            <li
              key={node.id}
              data-node-id={node.id}
              data-selected={allocated ? 'true' : 'false'}
              className={`rounded border p-2 ${allocated
                ? 'border-gold-400/50 bg-gold-400/[0.07]'
                : 'border-ink-800 bg-ink-950/20 opacity-60'}`}
            >
              <p className={`text-xs ${allocated ? 'text-gold-100' : 'text-zinc-400'}`}>
                {allocated ? '◆ ' : ''}{node.name || passiveNodeClassification(node)}
              </p>
              {node.stats.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-[10px] leading-snug text-zinc-500">
                  {node.stats.map((stat) => <li key={stat}>{stat}</li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[10px] text-zinc-600">
        Highlighted nodes are the recorded allocation for this checkpoint. The display does not infer trial completion or gameplay effects beyond pinned node text.
      </p>
    </div>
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

  // Ascendancy trees are separate trees in-game; keep their nodes exclusively
  // in the dedicated ascendancy panel rather than duplicating them at the rim.
  const passiveNodes = useMemo(
    () => (geometry?.nodes ?? []).filter((node) => !isAscendancyNode(node)),
    [geometry],
  );
  const allNodesById = useMemo(
    () => new Map((geometry?.nodes ?? []).map((node) => [node.id, node])),
    [geometry],
  );
  const byId = useMemo(() => new Map(passiveNodes.map((node) => [node.id, node])), [passiveNodes]);
  const positioned = useMemo(
    () => passiveNodes.filter((node) => node.x !== null && node.y !== null),
    [passiveNodes],
  );
  const passiveEdges = useMemo(
    () => (geometry?.edges ?? []).filter(([from, to]) => byId.has(from) && byId.has(to)),
    [geometry, byId],
  );
  const unpositionedAllocated = nodes
    .filter((id) => !allNodesById.get(id)?.ascendancyName &&
      (byId.get(id)?.x == null || byId.get(id)?.y == null))
    .map((id) => ({
      id,
      name: byId.get(id)?.name ?? geometry?.unpositionedNodes.find((node) => node.id === id)?.name ?? '',
    }));
  const { minX, minY, maxX, maxY } = geometry?.bounds ?? { minX: 0, minY: 0, maxX: 1, maxY: 1 };
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const navigable = useMemo(
    () => positioned.filter((node) => allocated.has(node.id) || previous.has(node.id)),
    [positioned, allocated, previous],
  );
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
  const artwork = useMemo(() => {
    if (!geometry) return null;
    const stageFill = (id: string) => {
      switch (allocationStatus(id, allocated, previous, previousNodes !== undefined)) {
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
        default: {
          const status = allocationStatus(id, allocated, previous, previousNodes !== undefined);
          return status === 'new' ? '#a7f3d0'
            : status === 'refunded' ? '#fda4af'
              : status === 'retained' || status === 'allocated' ? '#fde68a' : 'none';
        }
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
    return (
      <>
        {passiveEdges.map(([from, to]) => {
          const a = byId.get(from);
          const b = byId.get(to);
          if (a?.x === null || a?.y === null || b?.x === null || b?.y === null ||
              a?.x === undefined || a?.y === undefined || b?.x === undefined || b?.y === undefined) return null;
          const currentEdge = allocated.has(from) && allocated.has(to);
          const previousEdge = previous.has(from) && previous.has(to);
          const edgeColor = currentEdge && (previousNodes === undefined || previousEdge)
            ? '#d4a84f'
            : currentEdge
              ? '#4ade80'
              : previousEdge
                ? '#fb7185'
                : '#3f3f46';
          return <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
            stroke={edgeColor} strokeWidth={Math.max(width, height) * (currentEdge || previousEdge ? 0.0007 : 0.00045)} />;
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
                stroke={weaponStroke(node.id)}
                strokeDasharray={weaponDash(node.id)}
                strokeWidth={Math.max(width, height) * 0.00055}
              >
                <title>{describeTreeNode(node, allocated, previous, previousNodes !== undefined, weaponSetByNode)}</title>
              </rect>
            ) : (
              <circle
                cx={node.x!}
                cy={node.y!}
                r={Math.max(width, height) * (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115)}
                fill={stageFill(node.id)}
                stroke={weaponStroke(node.id)}
                strokeDasharray={weaponDash(node.id)}
                strokeWidth={Math.max(width, height) * 0.0004}
              >
                <title>{describeTreeNode(node, allocated, previous, previousNodes !== undefined, weaponSetByNode)}</title>
              </circle>
            )}
          </g>
        ))}
      </>
    );
  }, [geometry, passiveEdges, byId, positioned, allocated, previous, previousNodes, weaponSetByNode, width, height]);

  if (!geometry) {
    return (
      <div role="status" className="text-sm text-zinc-400">
        {loadError ? 'Tree visualization unavailable; allocation node IDs follow.' : 'Loading passive tree…'}
        {loadError && <p className="mt-1 break-all font-mono text-xs">{nodes.join(', ')}</p>}
      </div>
    );
  }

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
        {artwork}
        {active && active.x !== null && active.y !== null && (
          <circle
            cx={active.x}
            cy={active.y}
            r={Math.max(width, height) * 0.0035}
            fill="none"
            stroke="#ffffff"
            strokeWidth={Math.max(width, height) * 0.00055}
            pointerEvents="none"
          />
        )}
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
        Allocated nodes and their connecting paths are highlighted. Coordinates and connections come from the pinned PoB2 tree.
      </figcaption>
      <div className="grid gap-3 rounded-lg border border-ink-700 bg-ink-900/50 p-3 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Allocation</p>
          <div className="flex flex-wrap gap-3 text-xs text-zinc-300">
            <StageLegend comparison={previousNodes !== undefined} />
          </div>
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Node type</p>
          <div role="group" aria-label="Tree node marker legend" className="flex flex-wrap gap-3 text-xs text-zinc-300">
            <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border border-zinc-400 align-middle" />Passive</span>
            <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rotate-45 border border-amber-300 align-middle" />Ascendancy · separate tree</span>
          </div>
        </div>
        {weaponSetAssignments && (
          <div className="sm:col-span-2">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Weapon sets</p>
            <WeaponSetLegend />
          </div>
        )}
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
