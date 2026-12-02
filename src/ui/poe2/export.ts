import type { Poe2CandidateState } from './candidateState.ts';

export interface Poe2Diagnostic {
  line: number;
  message: string;
}

export interface Poe2CompileInput {
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
}

export interface Poe2CompileResult {
  ok: boolean;
  text?: string;
  fileName?: string;
  diagnostics?: readonly Poe2Diagnostic[];
  notices?: readonly string[];
}

/**
 * The compiler adapter is supplied by the #58 work. The UI never compiles or
 * expands a PoE 2 filter itself, so an absent adapter leaves export disabled.
 */
export interface Poe2ExportAdapter {
  compile(input: Poe2CompileInput): Poe2CompileResult;
}

export interface Poe2FolderWriteInput {
  fileName: string;
  text: string;
}

export interface Poe2FolderWriteResult {
  ok: boolean;
  message: string;
  cancelled?: boolean;
}

/** Folder writing is supplied by the folder-controls work (#63). */
export interface Poe2FolderAdapter {
  name: string;
  write(input: Poe2FolderWriteInput): Promise<Poe2FolderWriteResult>;
}
