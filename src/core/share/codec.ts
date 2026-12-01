import type { Rule } from '../filter/types.ts';
import { shapeRules } from '../rules/sanitize.ts';

export const SHARE_CODE_LIMIT = 8000;

/** A share code longer than this cannot come from the builder. */
export const MAX_CODE_LENGTH = 64_000;

/** A decoded payload larger than this is treated as hostile, not as a build. */
export const MAX_PAYLOAD_BYTES = 256 * 1024;

interface SharePayloadFields {
  label: string;
  presetVersion: string;
  /** Whole build state (mode, selection, phase, strictness, theme). */
  state?: unknown;
  /** Generated rules at save time. */
  baseRules?: unknown;
  /** Edited rules at save time. */
  editedRules?: unknown;
  /** User rules only; the preset is regenerated. */
  customRules?: unknown;
  /** Legacy rules-only payload. */
  rules?: unknown;
}

type RulePayloadFields = Omit<
  SharePayloadFields,
  'baseRules' | 'editedRules' | 'customRules' | 'rules'
> & {
  baseRules?: Rule[];
  editedRules?: Rule[];
  customRules?: Rule[];
  rules?: Rule[];
};

export type SharePayload =
  | (RulePayloadFields & { v: 1; game?: 'poe1' })
  | (RulePayloadFields & { v: 2; game: 'poe1' })
  | (SharePayloadFields & { v: 2; game: 'poe2' });

const RULE_KEYS = ['rules', 'customRules', 'baseRules', 'editedRules'] as const;
const ENVELOPE_KEYS = new Set<string>(['state', ...RULE_KEYS]);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function concat(chunks: readonly Uint8Array[], length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Decompresses a deflate-raw payload, refusing to grow past `MAX_PAYLOAD_BYTES`
 * so a small hostile code cannot exhaust memory.
 */
async function inflateBounded(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    length += value.byteLength;
    if (length > MAX_PAYLOAD_BYTES) {
      await reader.cancel();
      throw new Error('Share code is too large');
    }
    chunks.push(value);
  }

  return concat(chunks, length);
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as unknown as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Returns a prefixed, base64url share code. */
export async function encodeShare(
  payload: SharePayload,
): Promise<{ code: string; tooLarge: boolean }> {
  const version = payload.v === 2 ? 2 : 1;
  const json = encoder.encode(JSON.stringify(payload));
  let code: string;

  if (typeof CompressionStream === 'undefined') {
    code = `r${version}.${bytesToBase64Url(json)}`;
  } else {
    code = `d${version}.${bytesToBase64Url(await deflate(json))}`;
  }

  return { code, tooLarge: code.length > SHARE_CODE_LIMIT };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function skipJsonWhitespace(json: string, index: number): number {
  while (index < json.length && /\s/.test(json[index]!)) index += 1;
  return index;
}

/**
 * JSON.parse keeps only the last copy of a key. Scan the already validated,
 * size-bounded text so an earlier identity cannot be hidden by that overwrite.
 */
function hasAmbiguousKeys(json: string): boolean {
  const rootKeys = new Set<string>();
  let stateHasIdentity = false;
  let inState = false;
  let depth = 0;
  for (let index = 0; index < json.length; index += 1) {
    const char = json[index];
    if (char === '{' || char === '[') {
      depth += 1;
    } else if (char === '}' || char === ']') {
      if (depth === 2) inState = false;
      depth -= 1;
    } else if (char === '"') {
      const start = index;
      while (json[++index] !== '"') {
        if (json[index] === '\\') index += 1;
      }

      if (depth !== 1 && !(depth === 2 && inState)) continue;
      const colon = skipJsonWhitespace(json, index + 1);
      if (json[colon] !== ':') continue;
      const key: string = JSON.parse(json.slice(start, index + 1));
      const identity = key === 'game' || key === 'gameId';
      if (depth === 2) {
        if (identity && stateHasIdentity) return true;
        if (identity) stateHasIdentity = true;
      } else if (identity || ENVELOPE_KEYS.has(key)) {
        const canonical = identity ? 'game' : key;
        if (rootKeys.has(canonical)) return true;
        rootKeys.add(canonical);
        if (key === 'state') {
          inState = json[skipJsonWhitespace(json, colon + 1)] === '{';
        }
      }
    }
  }
  return false;
}

/**
 * Decodes a share code. The envelope is validated, decompression is bounded and
 * PoE 1 rule arrays are structurally sanitised. Explicit PoE 2 payloads retain
 * unknown rules and are never applied by the PoE 1 builder.
 */
export async function decodeShare(code: string): Promise<SharePayload> {
  const trimmed = code.trim();
  if (trimmed.length > MAX_CODE_LENGTH) {
    throw new Error('Share code is too large');
  }

  const [prefix, data] = [trimmed.slice(0, 3), trimmed.slice(3)];
  const formatVersion = prefix === 'd1.' || prefix === 'r1.' ? 1
    : prefix === 'd2.' || prefix === 'r2.' ? 2 : null;

  let bytes: Uint8Array;
  if (prefix === 'd1.' || prefix === 'd2.') {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decompress share codes');
    }
    bytes = await inflateBounded(base64UrlToBytes(data));
  } else if (prefix === 'r1.' || prefix === 'r2.') {
    bytes = base64UrlToBytes(data);
    if (bytes.byteLength > MAX_PAYLOAD_BYTES) {
      throw new Error('Share code is too large');
    }
  } else {
    throw new Error('Unknown share code format');
  }

  const json = decoder.decode(bytes);
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid share code');
  }
  if (
    !isPlainObject(parsed) ||
    parsed.v !== formatVersion ||
    ('state' in parsed && !isPlainObject(parsed.state)) ||
    hasAmbiguousKeys(json)
  ) {
    throw new Error('Invalid share code');
  }
  if (
    (parsed.v === 2 && parsed.game !== 'poe1' && parsed.game !== 'poe2') ||
    (parsed.v === 1 && parsed.game !== undefined && parsed.game !== 'poe1')
  ) {
    throw new Error('Invalid share code');
  }
  const declaredGame = parsed.v === 1 ? 'poe1' : parsed.game;
  for (const candidate of [parsed, parsed.state]) {
    if (!isPlainObject(candidate)) continue;
    if (
      ('game' in candidate && candidate.game !== declaredGame) ||
      ('gameId' in candidate && candidate.gameId !== declaredGame)
    ) {
      throw new Error('Invalid share code');
    }
  }

  const present = RULE_KEYS.filter((key) => key in parsed);
  if (
    present.some((key) => !Array.isArray(parsed[key])) ||
    (present.length === 0 && !('state' in parsed))
  ) {
    throw new Error('Invalid share code');
  }

  for (const key of present) {
    if (declaredGame !== 'poe2') parsed[key] = shapeRules(parsed[key]).rules;
  }

  return parsed as unknown as SharePayload;
}
