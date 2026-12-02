import type { Poe2CompileResult } from './export.ts';

export function Poe2ExportPanel({
  available,
  folderName,
  compiled,
  busy,
  onCompile,
  onDownload,
  onWriteFolder,
}: {
  available: boolean;
  folderName?: string;
  compiled: Poe2CompileResult | null;
  busy: boolean;
  onCompile: () => void;
  onDownload: () => void;
  onWriteFolder: () => void;
}) {
  const canUseText = compiled?.ok === true && !!compiled.text;
  const canWriteFolder = canUseText && !!compiled.fileName && !!folderName;
  return (
    <section
      aria-labelledby="poe2-export-heading"
      className="rounded-xl border border-ink-700 bg-ink-800/40 px-4 py-3"
    >
      <h2
        id="poe2-export-heading"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
      >
        Export
      </h2>
      {!available ? (
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
          PoE 2 export is unavailable until the beta compiler is enabled. This
          UI validates the selection and My rules now; it does not emit a filter
          on its own.
        </p>
      ) : (
        <>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Compile runs the game-specific beta compiler. Diagnostics are shown
            here; nothing is downloaded unless compilation succeeds.
          </p>
          <button
            type="button"
            onClick={onCompile}
            disabled={busy}
            className="mt-3 rounded-lg bg-gold-400 px-3 py-2 text-xs font-semibold text-ink-950 transition-colors hover:bg-gold-300 disabled:opacity-40"
          >
            Compile PoE 2 beta filter
          </button>
        </>
      )}

      {compiled && (
        <div className="mt-3 space-y-2" aria-live="polite">
          {(compiled.diagnostics ?? []).map((diagnostic, index) => (
            <p key={index} className="text-[11px] text-red-300">
              {diagnostic.line > 0 ? `Line ${diagnostic.line}: ` : ''}
              {diagnostic.message}
            </p>
          ))}
          {(compiled.notices ?? []).map((notice) => (
            <p key={notice} className="text-[11px] text-amber-300">
              {notice}
            </p>
          ))}
          {canUseText ? (
            <>
              <p className="text-[11px] text-zinc-400">
                {compiled.fileName ?? 'Filter text compiled'}
              </p>
              <pre className="max-h-56 overflow-auto rounded border border-ink-700 bg-ink-900/60 p-2 text-[10px] leading-relaxed text-zinc-400">
                {compiled.text}
              </pre>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onDownload}
                  disabled={busy}
                  className="rounded border border-ink-600 px-3 py-1.5 text-[11px] text-zinc-200 transition-colors hover:border-ink-500 disabled:opacity-40"
                >
                  Download .filter
                </button>
                <button
                  type="button"
                  onClick={onWriteFolder}
                  disabled={busy || !canWriteFolder}
                  title={
                    folderName
                      ? undefined
                      : 'Folder controls are not connected in this build.'
                  }
                  className="rounded border border-ink-600 px-3 py-1.5 text-[11px] text-zinc-200 transition-colors hover:border-ink-500 disabled:opacity-40"
                >
                  {folderName ? `Save to ${folderName}` : 'Save to folder'}
                </button>
              </div>
            </>
          ) : (
            <p className="text-[11px] text-red-300">
              Compilation did not produce filter text.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
