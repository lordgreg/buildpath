import { useState, useCallback, useMemo } from 'react';
import { parsePoe2ClipboardText, type Poe2ClipboardResult, type Poe2ClipboardItem, type Poe2ClipboardDiagnostic } from '../../../core/demo/poe2/parse-clipboard.ts';
import SiteHeader from '../../SiteHeader.tsx';
import SiteFooter from '../../SiteFooter.tsx';
import { PageHeading } from '../../PageHeading.tsx';

/**
 * Discriminated union for PoE2 rule evaluation results.
 * - 'matched': a rule matched, provides index, action, and optional style fields
 * - 'no-match': no rule matched (item defaults to visible)
 * - 'incomplete': evaluator needs more data (e.g. baseType) to decide
 */
export type Poe2EvaluationResult =
  | { status: 'matched'; index: number; action: 'Show' | 'Hide'; style?: StyleFields }
  | { status: 'no-match'; reason: string }
  | { status: 'incomplete'; missing: string[] };

/** Exact style fields that may be returned by the evaluator. */
export interface StyleFields {
  textColor?: readonly [number, number, number, number];
  borderColor?: readonly [number, number, number, number];
  backgroundColor?: readonly [number, number, number, number];
  fontSize?: number;
  alertSound?: readonly [number, number];
  effect?: string;
  minimapIcon?: readonly [number, string, string];
}

/**
 * Evaluator callback signature for PoE2 rule evaluation.
 * Takes the parsed clipboard item directly (className, baseType, waystoneTier).
 * Returns a discriminated evaluation result.
 */
export interface Poe2Evaluator {
  (item: Poe2ClipboardItem): Poe2EvaluationResult;
}

/**
 * Render a style chip showing actual font, border, and text colors.
 * Reports actual font size in tooltip; visually caps at 16px for readability.
 */
function cssColor(color: readonly [number, number, number, number] | undefined, fallback: string): string {
  if (!color) return fallback;
  const [red, green, blue, alpha] = color;
  return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
}

function StyleChip({ style }: { style: StyleFields | undefined }) {
  if (!style) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-ink-600 bg-ink-900 px-2 py-1 text-xs text-zinc-500">
        No style
      </span>
    );
  }

  const textColor = cssColor(style.textColor, 'inherit');
  const borderColor = cssColor(style.borderColor, 'transparent');
  const bgColor = cssColor(style.backgroundColor, 'transparent');
  const fontSizeValue = style.fontSize ?? 12;
  const displayFontSize = `${Math.min(fontSizeValue, 16)}px`;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className="inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono"
        style={{
          fontSize: displayFontSize,
          color: textColor,
          borderColor,
          backgroundColor: bgColor,
        }}
        title={`text: ${textColor}, border: ${borderColor}, bg: ${bgColor}, size: ${fontSizeValue}px`}
      >
        Aa
      </span>
      {style.alertSound && (
        <span className="rounded border border-ink-600 px-1.5 py-1 text-[10px] text-zinc-300">
          Sound {style.alertSound[0]} · {style.alertSound[1]}
        </span>
      )}
      {style.effect && (
        <span className="rounded border border-ink-600 px-1.5 py-1 text-[10px] text-zinc-300">
          Effect: {style.effect}
        </span>
      )}
      {style.minimapIcon && (
        <span className="rounded border border-ink-600 px-1.5 py-1 text-[10px] text-zinc-300">
          Map: {style.minimapIcon[1]} {style.minimapIcon[2]} · size {style.minimapIcon[0]}
        </span>
      )}
    </span>
  );
}

/**
 * Render a single diagnostic entry.
 */
function DiagnosticRow({ diagnostic }: { diagnostic: Poe2ClipboardDiagnostic }) {
  return (
    <div className="flex gap-2 text-xs text-zinc-400 font-mono">
      <span className="text-zinc-600 w-10 shrink-0">L{diagnostic.line}</span>
      <span className="text-zinc-500 truncate">{diagnostic.message}</span>
      <span className="text-zinc-600 max-w-[20rem] truncate">{diagnostic.value}</span>
    </div>
  );
}

/**
 * Render the evaluation result for a usable item.
 */
function EvaluationResult({ result }: { result: Poe2EvaluationResult | null }) {
  if (!result) {
    return (
      <div className="text-xs text-zinc-500">
        No evaluation result (no evaluator provided)
      </div>
    );
  }

  switch (result.status) {
    case 'matched': {
      return (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className={result.action === 'Show' ? 'text-emerald-300' : 'text-zinc-500'}>
              {result.action}
            </span>
            <span className="text-zinc-600">by rule</span>
            <code className="rounded bg-ink-900 px-1.5 py-0.5 text-xs text-zinc-300">
              #{result.index + 1}
            </code>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-zinc-600 text-xs">Style:</span>
            <StyleChip style={result.style} />
          </div>
        </div>
      );
    }
    case 'no-match': {
      return (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500">No candidate rule matched</span>
            <span className="text-zinc-600">no rule matched</span>
          </div>
          <p className="text-xs text-zinc-400">
            {result.reason} This offline result does not claim how the game
            client will display the item.
          </p>
          <div className="flex items-center gap-2">
            <span className="text-zinc-600 text-xs">Style:</span>
            <StyleChip style={undefined} />
          </div>
        </div>
      );
    }
    case 'incomplete': {
      return (
        <div className="space-y-1.5 text-xs">
          <span className="text-amber-300">Evaluation incomplete</span>
          <p className="text-zinc-400">Missing fields: {result.missing.join(', ')}</p>
          <p className="text-zinc-500">Provide base type or other required data to evaluate.</p>
        </div>
      );
    }
  }
}

/**
 * Main PoE2 Clipboard View component.
 */
export default function Poe2ClipboardView({
  evaluator,
  embedded = false,
}: {
  /** Optional evaluator callback for rule matching. Takes parsed Poe2ClipboardItem directly. */
  evaluator?: Poe2Evaluator;
  /** Render the clipboard matcher inside the filter builder. */
  embedded?: boolean;
}) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Poe2ClipboardResult[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const parse = useCallback((inputText: string) => {
    if (!inputText.trim()) {
      setMessage('Paste clipboard text starting with "Item Class:".');
      return;
    }
    const parsed = parsePoe2ClipboardText(inputText);
    if (parsed.length === 0) {
      setMessage('No valid item blocks found. Each block must start with "Item Class:".');
      setResults([]);
      return;
    }
    setResults(parsed);
    setMessage(`Parsed ${parsed.length} item block(s).`);
  }, []);

  const handlePaste = useCallback((event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = event.clipboardData.getData('text');
    if (!/Item Class:/i.test(pastedText)) return;
    event.preventDefault();
    parse(pastedText);
    setMessage(`Parsed from clipboard.`);
    // Clear the controlled source so we don't retain pasted text
    setText('');
    // Also clear the textarea's raw value
    (event.target as HTMLTextAreaElement).value = '';
  }, [parse]);

  const handleParseClick = useCallback(() => {
    parse(text);
    setText('');
  }, [text, parse]);

  const evaluatedResults = useMemo((): Array<{ parsed: Poe2ClipboardResult; evaluation: Poe2EvaluationResult | null }> => {
    return results.map((parsed) => {
      if (!parsed.usable || !evaluator) {
        return { parsed, evaluation: null };
      }
      // Pass the parsed item directly to the evaluator - no fabricated fields
      const evaluation = evaluator(parsed.item);
      return { parsed, evaluation };
    });
  }, [results, evaluator]);

  return (
    <div className={embedded ? '' : 'min-h-dvh'}>
      {!embedded && <SiteHeader active="demo" game="poe2" />}
      <div className={embedded ? '' : 'mx-auto flex max-w-4xl flex-col px-4 py-6 sm:px-8 sm:py-10'}>
        {!embedded && (
          <header className="mb-6">
            <PageHeading
              eyebrow="PoE 2 Clipboard Preview"
              title="Paste item clipboard text"
              description={
                <>
                  Paste the full item text from Path of Exile 2 (Ctrl+C on an item).
                  The parser extracts class, rarity, base type, and tier where evidenced.
                  <strong> Text is not retained after parsing.</strong>
                </>
              }
            />
          </header>
        )}

        <section className="rounded-xl border border-ink-700 bg-ink-800/40 p-4">
          {embedded && (
            <div className="mb-3">
              <h3 className="text-sm font-semibold text-zinc-200">Offline preview</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-300">
                Simulates the compiled candidate rules against parsed clipboard
                fields. It is not proof of client syntax acceptance or in-game matching.
              </p>
            </div>
          )}
          <label htmlFor="clipboard-input" className="sr-only">
            Clipboard text
          </label>
          <textarea
            id="clipboard-input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onPaste={handlePaste}
            placeholder={[
              'Item Class: Waystones',
              'Rarity: Rare',
              'Example item name',
              'Waystone (Tier 1)',
              '--------',
              'Waystone Tier: 1',
            ].join('\n')}
            className="h-32 w-full rounded-lg border border-ink-600 bg-ink-950 p-3 font-mono text-xs text-zinc-300 outline-none focus:border-gold-400"
            rows={6}
            aria-describedby="clipboard-hint"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleParseClick}
              disabled={!text.trim()}
              className="rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Parse
            </button>
            <p id="clipboard-hint" className="text-[11px] text-zinc-500">
              Separator lines (---) and blank lines delimit blocks. Unknown
              fields are diagnosed but ignored. The placeholder is a format
              example; paste your own item text.
            </p>
          </div>
          {message && (
            <p className="mt-2 text-xs text-zinc-400" role="status" aria-live="polite">
              {message}
            </p>
          )}
        </section>

        {results.length > 0 && (
          <section className="space-y-4" aria-label="Parsed items">
            {evaluatedResults.map(({ parsed, evaluation }, index) => (
              <article
                key={index}
                className="rounded-xl border border-ink-700 bg-ink-800/40 p-4"
              >
                <header className="mb-3 flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.28em] text-gold-400">
                      Block {index + 1}
                    </span>
                    {parsed.usable ? (
                      <span className="rounded bg-emerald-900/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Usable
                      </span>
                    ) : (
                      <span className="rounded bg-red-900/30 px-2 py-0.5 text-[10px] font-semibold text-red-300">
                        Unusable
                      </span>
                    )}
                    {parsed.item.className && (
                      <span className="text-xs text-zinc-400 font-mono">
                        {parsed.item.className}
                      </span>
                    )}
                  </div>
                  {parsed.item.waystoneTier !== undefined && (
                    <span className="text-xs text-zinc-400 font-mono">
                      Tier: {parsed.item.waystoneTier}
                    </span>
                  )}
                </header>

                {/* Parsed fields */}
                <dl className="mb-3 grid gap-1.5 text-xs sm:grid-cols-2">
                  <dt className="text-zinc-600">Class</dt>
                  <dd className="text-zinc-300 font-mono">{parsed.item.className ?? '—'}</dd>
                  <dt className="text-zinc-600">Base Type</dt>
                  <dd className="text-zinc-300 font-mono">{parsed.item.baseType ?? '—'}</dd>
                  <dt className="text-zinc-600">Waystone Tier</dt>
                  <dd className="text-zinc-300 font-mono">
                    {parsed.item.waystoneTier?.toString() ?? '—'}
                  </dd>
                </dl>

                {/* Diagnostics */}
                {parsed.diagnostics.length > 0 && (
                  <details className="mb-3 group">
                    <summary className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                      <span className="text-zinc-500">Diagnostics ({parsed.diagnostics.length})</span>
                      <svg className="size-4 shrink-0 transition-transform group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </summary>
                    <div className="mt-2 ml-6 space-y-1 border-l border-ink-700 pl-3">
                      {parsed.diagnostics.map((diag, diagIndex) => (
                        <DiagnosticRow key={diagIndex} diagnostic={diag} />
                      ))}
                    </div>
                  </details>
                )}

                {/* Evaluation result */}
                {!parsed.usable ? (
                  <p className="text-xs text-zinc-500">
                    Item header could not be safely identified. No rule evaluation performed.
                  </p>
                ) : !evaluator ? (
                  <p className="text-xs text-zinc-500">
                    No evaluator provided. Wire a PoE2 evaluator callback to see rule matches.
                  </p>
                ) : (
                  <div className="rounded-lg border border-ink-700 bg-ink-900/50 p-3">
                    <div className="mb-2 flex items-center gap-2 text-xs">
                      <span className="text-zinc-500 uppercase tracking-wide">Evaluation</span>
                      <span className="rounded border border-ink-600 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        item: {parsed.item.className ?? 'unknown'}
                      </span>
                    </div>
                    <EvaluationResult result={evaluation} />
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        <p className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-zinc-500">
          Parser covers only evidenced PoE 2 item headers (Waystones, Stackable Currency,
          Uncut Gems, Augment, Crossbows, Spears, Bucklers). Unknown fields are diagnosed
          and ignored. Unusable items are never evaluated.
        </p>
      </div>
      {!embedded && <SiteFooter />}
    </div>
  );
}

// Re-export types for consumers
export type { Poe2ClipboardResult, Poe2ClipboardItem, Poe2ClipboardDiagnostic } from '../../../core/demo/poe2/parse-clipboard.ts';
// Poe2Evaluator, Poe2EvaluationResult, StyleFields are defined in this file and exported above
