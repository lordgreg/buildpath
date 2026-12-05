import { useMemo, useState } from 'react';
import { copyText } from '../download.ts';
import {
  POE2_MODES,
  defaultPoe2State,
  describePoe2Selection,
  poe2CatalogueIds,
  poe2BuildIds,
  updatePoe2State,
  type Poe2Catalogue,
  type Poe2BuildFilterOption,
  type Poe2StatePatch,
} from './catalogue.ts';
import { Poe2Controls } from './Poe2Controls.tsx';
import { Poe2BetaNoticePanel } from './Poe2BetaNotice.tsx';
import { Poe2EconomyPanel } from './Poe2EconomyPanel.tsx';
import { Poe2MyRulesPanel } from './Poe2MyRulesPanel.tsx';
import { Poe2SharePanel } from './Poe2SharePanel.tsx';
import { Poe2SavedBuildsPanel } from './Poe2SavedBuildsPanel.tsx';
import { getPoe2BetaNotice } from './beta.ts';
import {
  validatePoe2CandidateState,
  encodePoe2CandidateShare,
  type Poe2CandidateState,
} from './candidateState.ts';
import { POE2_ECONOMY, type Poe2EconomySnapshot } from './economy.ts';
import { decodePoe2Share } from './share.ts';
import { clearPoe2Rules, loadPoe2Rules, savePoe2Rules } from './rules.ts';
import {
  deletePoe2Build,
  listPoe2SavedBuilds,
  savePoe2Build,
  type Poe2SavedBuild,
} from './savedBuilds.ts';
import Poe2SavePanel from '../save/Poe2SavePanel.tsx';
import SiteHeader from '../SiteHeader.tsx';
import { PageHeading } from '../PageHeading.tsx';
import type { Poe2CompileResult, Poe2ExportAdapter } from './export.ts';
import Poe2ClipboardView from '../demo/poe2/Poe2ClipboardView.tsx';

const BETA_NOTICE = getPoe2BetaNotice();

export interface Poe2BuilderProps {
  catalogue: Poe2Catalogue;
  economy?: Poe2EconomySnapshot | null;
  initialState?: Poe2CandidateState;
  presetVersion?: string;
  /** The local candidate compiler. The builder never writes an unchecked file. */
  compile: Poe2ExportAdapter;
  /** Rules imported from a share code; used in memory without overwriting storage. */
  initialRules?: readonly Record<string, unknown>[];
  /** Deterministic clock for the economy freshness notice in tests. */
  now?: number;
  onStateChange?: (state: Poe2CandidateState) => void;
  /** Development-only guide/build fixtures; never loaded from production catalogues. */
  buildProfiles?: readonly Poe2BuildFilterOption[];
}

function initialSelection(
  catalogue: Poe2Catalogue,
  initialState: Poe2CandidateState | undefined,
  builds: readonly Poe2BuildFilterOption[],
): Poe2CandidateState {
  if (
    initialState &&
    validatePoe2CandidateState(initialState, {
      ...poe2CatalogueIds(catalogue),
      builds: poe2BuildIds(builds),
    })
  ) {
    return initialState;
  }
  return defaultPoe2State(catalogue);
}

export function Poe2Builder({
  catalogue,
  economy = POE2_ECONOMY,
  initialState,
  presetVersion,
  compile,
  initialRules,
  now,
  onStateChange,
  buildProfiles = [],
}: Poe2BuilderProps) {
  const ids = useMemo(
    () => ({ ...poe2CatalogueIds(catalogue), builds: poe2BuildIds(buildProfiles) }),
    [catalogue, buildProfiles],
  );
  const [state, setState] = useState<Poe2CandidateState>(() =>
    initialSelection(catalogue, initialState, buildProfiles),
  );
  const [initialLoaded] = useState(() => loadPoe2Rules(state));
  const [rules, setRules] = useState<readonly Record<string, unknown>[]>(
    initialRules && initialRules.length > 0 ? initialRules : initialLoaded.rules,
  );
  const [ruleNotices, setRuleNotices] = useState<readonly string[]>(
    initialRules && initialRules.length > 0
      ? ['Imported rules from the share code. Save them if you want to keep them.']
      : initialLoaded.notices,
  );
  const [builds, setBuilds] = useState<Poe2SavedBuild[]>(() =>
    listPoe2SavedBuilds(ids),
  );
  const [buildName, setBuildName] = useState('');
  const [shareCode, setShareCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [compiled, setCompiled] = useState<Poe2CompileResult | null>(null);
  const summary = describePoe2Selection(catalogue, state, buildProfiles);
  const modeLabel =
    POE2_MODES.find((mode) => mode.id === state.mode)?.label ?? state.mode;

  const applyState = (next: Poe2CandidateState, message?: string) => {
    setState(next);
    const loaded = loadPoe2Rules(next);
    setRules(loaded.rules);
    setRuleNotices(loaded.notices);
    setCompiled(null);
    setError(null);
    setNotice(message ?? null);
    onStateChange?.(next);
  };

  const change = (patch: Poe2StatePatch) => {
    const next = updatePoe2State(state, patch, catalogue, buildProfiles);
    if (!next) {
      setError('That selection combination is not supported by the PoE 2 beta.');
      return;
    }
    applyState(next);
  };

  const handleRulesChange = (nextRules: readonly Record<string, unknown>[]) => {
    const saved = savePoe2Rules(state, nextRules);
    setRules(nextRules);
    setCompiled(null);
    setRuleNotices(saved.ok ? [] : [saved.message]);
  };

  const clearRules = () => {
    clearPoe2Rules(state);
    setRules([]);
    setRuleNotices([]);
    setCompiled(null);
    setNotice('Cleared My rules for this selection.');
  };

  const copyShare = async () => {
    setBusy(true);
    setError(null);
    try {
      const { code, tooLarge } = await encodePoe2CandidateShare(
        {
          label: summary.title,
          presetVersion: presetVersion ?? 'poe2-beta',
          state,
          customRules: rules,
        },
        ids,
      );
      if (tooLarge) {
        setError('This code is too large to copy. Remove some My rules first.');
        return;
      }
      if (!(await copyText(code))) {
        setError('Could not copy the PoE 2 code.');
        return;
      }
      setCopied(true);
      setNotice('PoE 2 share code copied. It carries the selection and My rules.');
    } catch {
      setError('Could not create a PoE 2 share code.');
    } finally {
      setBusy(false);
    }
  };

  const importShare = async () => {
    const code = shareCode.trim();
    if (!code) {
      setError('Paste a Path of Exile 2 v2 code first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await decodePoe2Share(code, ids);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const next = result.payload.state;
      const saved = savePoe2Rules(next, result.payload.customRules ?? []);
      setShareCode('');
      applyState(
        next,
        'Imported the PoE 2 selection and My rules from the code.',
      );
      if (!saved.ok) setRuleNotices([saved.message]);
    } finally {
      setBusy(false);
    }
  };

  const saveBuild = () => {
    const saved = savePoe2Build(
      {
        name: buildName.trim() || summary.title,
        state,
        rules,
        presetVersion,
      },
      ids,
    );
    if (!saved) {
      setError('Could not save this PoE 2 build.');
      return;
    }
    setBuilds(listPoe2SavedBuilds(ids));
    setBuildName('');
    setError(null);
    setNotice(`Saved ${saved.name} in the PoE 2 build scope.`);
  };

  const loadBuild = (build: Poe2SavedBuild) => {
    if (!build.state) {
      setError(build.problem ?? 'This saved build cannot be loaded.');
      return;
    }
    const saved = savePoe2Rules(build.state, build.rules);
    applyState(build.state, `Loaded ${build.name}.`);
    if (!saved.ok) setRuleNotices([saved.message]);
    setBuildName(build.name);
  };

  const removeBuild = (build: Poe2SavedBuild) => {
    deletePoe2Build(build.id);
    setBuilds(listPoe2SavedBuilds(ids));
    if (buildName === build.name) setBuildName('');
    setNotice(`Deleted ${build.name} from the PoE 2 build scope.`);
  };

  const compileFilter = () => {
    setBusy(true);
    setError(null);
    try {
      const result = compile.compile({ state, rules });
      setCompiled(result);
      if (!result.ok) {
        setError('The PoE 2 compiler rejected this filter.');
      } else {
        setNotice('Compiled the PoE 2 beta filter.');
      }
    } catch (caught) {
      setCompiled(null);
      setError(
        caught instanceof Error
          ? caught.message
          : 'The PoE 2 compiler could not run.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader active="filter" game="poe2" />
      <div className="mx-auto flex max-w-6xl flex-col px-5 py-8 pb-28 sm:px-8 sm:py-12 lg:pb-12">
        <header>
          <PageHeading
            eyebrow={
              <>
                Path of Exile 2{' '}
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-amber-300">
                  beta
                </span>
              </>
            }
            title="Filter builder"
            description="Create an explicitly unverified local PoE 2 filter candidate. Choose a general gear focus, phase and emphasis, add reviewed classes or bases, inspect the offline preview, then download the candidate for later client testing."
          />
        </header>

        <main className="mt-6 flex-1 space-y-5">
          <Poe2BetaNoticePanel notice={BETA_NOTICE} />

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <div className="min-w-0 space-y-5">
              <section className="rounded-xl border border-gold-400/25 bg-ink-800/70 p-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-gold-400">
                  {summary.eyebrow}
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  {summary.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                  {summary.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                    {modeLabel}
                  </span>
                  <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                    {catalogue.phases.find((phase) => phase.id === state.phase)?.name ??
                      state.phase}
                  </span>
                  <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                    {catalogue.strictness.find(
                      (strictness) => strictness.id === state.strictness,
                    )?.name ?? state.strictness}
                  </span>
                  <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                    {rules.length} My rules
                  </span>
                </div>
              </section>

              <Poe2Controls
                catalogue={catalogue}
                state={state}
                onChange={change}
                builds={buildProfiles}
              />
            </div>

            <div className="min-w-0 space-y-5">
              <Poe2EconomyPanel economy={economy} now={now} />
              <Poe2MyRulesPanel
                rules={rules}
                notices={ruleNotices}
                onChange={handleRulesChange}
                onClear={clearRules}
              />
              <Poe2SharePanel
                code={shareCode}
                onCodeChange={setShareCode}
                onCopy={() => void copyShare()}
                onImport={() => void importShare()}
                busy={busy}
              />
              <Poe2SavedBuildsPanel
                builds={builds}
                name={buildName}
                onNameChange={setBuildName}
                onSave={saveBuild}
                onLoad={loadBuild}
                onDelete={removeBuild}
              />
              <section className="rounded-xl border border-ink-700 bg-ink-800/40 p-4">
                <h3 className="text-sm font-semibold text-zinc-200">
                  PoE 2 filter
                </h3>
                <button
                  type="button"
                  className="mt-3 rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 disabled:opacity-40"
                  disabled={busy}
                  onClick={compileFilter}
                >
                  Generate candidate filter
                </button>
                {compiled && !compiled.ok && (
                  <div role="alert" className="mt-3 space-y-1 text-xs text-red-300">
                    {(compiled.diagnostics ?? []).map((diagnostic) => (
                      <p key={`${diagnostic.line}:${diagnostic.message}`}>
                        {diagnostic.line > 0 ? `Line ${diagnostic.line}: ` : ''}
                        {diagnostic.message}
                      </p>
                    ))}
                  </div>
                )}
                {compiled?.ok && (
                  <div className="mt-3 space-y-1 text-xs text-zinc-400">
                    {(compiled.notices ?? []).map((message) => (
                      <p key={message}>{message}</p>
                    ))}
                  </div>
                )}
              </section>
              <Poe2SavePanel
                artifact={compiled?.ok ? compiled.artifact ?? null : null}
                unavailableNote={
                  compiled
                    ? 'Compile the filter again after fixing the diagnostics.'
                    : 'Compile the PoE 2 filter before downloading or writing it.'
                }
              />
              {compiled?.ok && compiled.evaluate && (
                <Poe2ClipboardView evaluator={compiled.evaluate} embedded />
              )}
            </div>
          </div>

          {notice && (
            <p role="status" className="text-[11px] text-amber-300">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-[11px] text-red-300">
              {error}
            </p>
          )}
          {copied && (
            <p className="text-[11px] text-zinc-500">
              The code is on your clipboard. Paste it into another PoE 2 beta
              session to restore the selection and My rules.
            </p>
          )}
        </main>

        <p className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-zinc-500">
          Base item data from RePoE. PoE 2 economy tiers from poe.ninja. No PoE 2
          guides are published.
        </p>
      </div>
    </div>
  );
}
