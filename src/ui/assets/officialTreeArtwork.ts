import { useEffect, useMemo, useState } from 'react';
import type { TreeSpriteFrame } from './TreeSprite.tsx';

type GameSource = 'poe1-passive' | 'poe2-passive';
type NodeArtStates = { active?: TreeSpriteFrame; inactive?: TreeSpriteFrame };
type TreeArtMap = ReadonlyMap<string, NodeArtStates>;

interface SpriteSheet {
  filename: string;
  w: number;
  h: number;
  coords: Record<string, SpriteRect>;
}

interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Poe1Node {
  icon?: string;
  isMastery?: boolean;
  isNotable?: boolean;
  isKeystone?: boolean;
  activeIcon?: string;
  inactiveIcon?: string;
}

interface Poe1Export {
  nodes: Record<string, Poe1Node>;
  sprites: Record<string, Record<string, SpriteSheet>>;
}

interface Poe2Node {
  icon?: string;
  isMastery?: boolean;
  isNotable?: boolean;
  isKeystone?: boolean;
  activeEffectImage?: string;
}

interface Poe2Export {
  nodes: Record<string, Poe2Node>;
}

interface Poe2Atlas {
  frames: Record<string, { frame: SpriteRect }>;
  meta: { image: string; size: { w: number; h: number } };
}

const DEV_ENABLED = import.meta.env.DEV
  && import.meta.env.EXILEFOUNDRY_OFFICIAL_ASSETS === '1';
const BASE = '/__official-assets';
const LOADS = new Map<GameSource, Promise<TreeArtMap>>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error(`Local official tree data unavailable (${response.status})`);
  return response.json() as Promise<T>;
}

function safeLocalAssetUrl(source: GameSource, filename: string): string | undefined {
  if (typeof filename !== 'string' || filename.length === 0) return undefined;
  try {
    // Export metadata includes CDN URLs. Parse only the final filename; never
    // request the URL embedded in the export.
    const path = new URL(filename, 'https://local.invalid').pathname;
    const basename = path.slice(path.lastIndexOf('/') + 1);
    if (!/^[A-Za-z0-9._-]+$/.test(basename) || basename === '.' || basename === '..') return undefined;
    return `${BASE}/${source}/assets/${basename}`;
  } catch {
    return undefined;
  }
}

function poe1Frame(
  data: Poe1Export,
  source: GameSource,
  spriteKey: string,
  icon: string | undefined,
): TreeSpriteFrame | undefined {
  if (!icon) return undefined;
  const sheet = data.sprites[spriteKey]?.['0.5'];
  const crop = sheet?.coords?.[icon];
  const href = sheet && safeLocalAssetUrl(source, sheet.filename);
  if (!sheet || !crop || !href || !validRect(crop)
    || !Number.isFinite(sheet.w) || !Number.isFinite(sheet.h)) return undefined;
  return {
    href,
    sheetWidth: sheet.w,
    sheetHeight: sheet.h,
    x: crop.x,
    y: crop.y,
    width: crop.w,
    height: crop.h,
  };
}

function loadPoe1(): Promise<TreeArtMap> {
  const source: GameSource = 'poe1-passive';
  return getJson<Poe1Export>(`${BASE}/${source}/data.json`)
    .then((data) => buildPoe1TreeArtMap(data));
}

export function buildPoe1TreeArtMap(data: Poe1Export): TreeArtMap {
  const source: GameSource = 'poe1-passive';
  if (!isRecord(data.nodes) || !isRecord(data.sprites)) return new Map();
  const frames = new Map<string, NodeArtStates>();
  for (const [id, node] of Object.entries(data.nodes)) {
    if (!node || typeof node !== 'object') continue;
    if (node.isMastery) {
      const active = poe1Frame(data, source, 'masteryActiveSelected', node.activeIcon);
      const inactive = poe1Frame(data, source, 'masteryInactive', node.inactiveIcon);
      if (active || inactive) frames.set(id, { active, inactive });
      continue;
    }
    const type = node.isKeystone ? 'keystone' : node.isNotable ? 'notable' : 'normal';
    const active = poe1Frame(data, source, `${type}Active`, node.icon);
    const inactive = poe1Frame(data, source, `${type}Inactive`, node.icon);
    if (active || inactive) frames.set(id, { active, inactive });
  }
  return frames;
}

export function buildPoe1AscendancyPortrait(
  data: Poe1Export,
  ascendancyId: string,
): TreeSpriteFrame | undefined {
  const name = ascendancyId.charAt(0).toUpperCase() + ascendancyId.slice(1);
  return poe1Frame(data, 'poe1-passive', 'ascendancy', `Classes${name}`);
}

function poe2Frame(
  source: GameSource,
  metadata: Poe2Atlas,
  key: string,
): TreeSpriteFrame | undefined {
  const crop = metadata.frames[key]?.frame;
  const href = safeLocalAssetUrl(source, metadata.meta.image);
  if (!crop || !href || !validRect(crop)
    || !Number.isFinite(metadata.meta.size?.w) || !Number.isFinite(metadata.meta.size?.h)) return undefined;
  return {
    href,
    sheetWidth: metadata.meta.size.w,
    sheetHeight: metadata.meta.size.h,
    x: crop.x,
    y: crop.y,
    width: crop.w,
    height: crop.h,
  };
}

function loadPoe2(): Promise<TreeArtMap> {
  const source: GameSource = 'poe2-passive';
  const path = `${BASE}/${source}/assets`;
  return Promise.all([
    getJson<Poe2Export>(`${BASE}/${source}/data.json`),
    getJson<Poe2Atlas>(`${path}/skills.json`),
    getJson<Poe2Atlas>(`${path}/skills-disabled.json`),
    getJson<Poe2Atlas>(`${path}/mastery-effect-active.json`),
    getJson<Poe2Atlas>(`${path}/mastery-effect-disabled.json`),
  ]).then(([data, activeSkills, inactiveSkills, activeMasteries, inactiveMasteries]) =>
    buildPoe2TreeArtMap(data, activeSkills, inactiveSkills, activeMasteries, inactiveMasteries));
}

export function buildPoe2TreeArtMap(
  data: Poe2Export,
  activeSkills: Poe2Atlas,
  inactiveSkills: Poe2Atlas,
  activeMasteries: Poe2Atlas,
  inactiveMasteries: Poe2Atlas,
): TreeArtMap {
  const source: GameSource = 'poe2-passive';
  if (!isRecord(data.nodes)) return new Map();
  const frames = new Map<string, NodeArtStates>();
  for (const [id, node] of Object.entries(data.nodes)) {
    if (!node || typeof node !== 'object') continue;
    if (node.isMastery) {
      if (!node.activeEffectImage) continue;
      const active = poe2Frame(source, activeMasteries, `masteryEffectActive:${node.activeEffectImage}`);
      const inactive = poe2Frame(source, inactiveMasteries, `masteryEffectInactive:${node.activeEffectImage}`);
      if (active || inactive) frames.set(id, { active, inactive });
      continue;
    }
    if (!node.icon) continue;
    const type = node.isKeystone ? 'keystone' : node.isNotable ? 'notable' : 'normal';
    const active = poe2Frame(source, activeSkills, `${type}Active:${node.icon}`);
    const inactive = poe2Frame(source, inactiveSkills, `${type}Inactive:${node.icon}`);
    if (active || inactive) frames.set(id, { active, inactive });
  }
  return frames;
}

function validRect(rect: SpriteRect): boolean {
  return [rect.x, rect.y, rect.w, rect.h].every(Number.isFinite)
    && rect.x >= 0 && rect.y >= 0 && rect.w > 0 && rect.h > 0;
}

function loadTreeArt(source: GameSource): Promise<TreeArtMap> {
  let load = LOADS.get(source);
  if (!load) {
    load = (source === 'poe1-passive' ? loadPoe1() : loadPoe2()).catch(() => new Map());
    LOADS.set(source, load);
  }
  return load;
}

/**
 * Loads official sprite metadata only when the Vite dev server is explicitly
 * enabled. Production and ordinary development return no artwork and preserve
 * the existing neutral tree rendering.
 */
export function useOfficialTreeArtwork(source: GameSource) {
  const [frames, setFrames] = useState<TreeArtMap>(() => new Map());
  useEffect(() => {
    if (!DEV_ENABLED) return;
    let active = true;
    void loadTreeArt(source).then((result) => {
      if (active) setFrames(result);
    });
    return () => { active = false; };
  }, [source]);

  return useMemo(() => {
    if (!DEV_ENABLED) return undefined;
    return (nodeId: number | string, allocated: boolean) => {
      const node = frames.get(String(nodeId));
      return allocated ? node?.active ?? node?.inactive : node?.inactive ?? node?.active;
    };
  }, [frames]);
}

/** Official class portrait from the pinned PoE 1 export, local-dev only. */
export function useOfficialAscendancyPortrait(ascendancyId: string) {
  const [frame, setFrame] = useState<TreeSpriteFrame>();
  useEffect(() => {
    if (!DEV_ENABLED) return;
    let active = true;
    void getJson<Poe1Export>(`${BASE}/poe1-passive/data.json`).then((data) => {
      const result = buildPoe1AscendancyPortrait(data, ascendancyId);
      if (active) setFrame(result);
    }).catch(() => {
      if (active) setFrame(undefined);
    });
    return () => { active = false; };
  }, [ascendancyId]);
  return DEV_ENABLED ? frame : undefined;
}
