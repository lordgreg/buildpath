import { useCallback, useEffect, useState } from 'react';
import {
  tryDecodePoe2BuildCode,
  type Inflate,
  type Poe2DecodedBuild,
} from '../../core/poe2/pob-code.ts';
import Poe2TreeThumbnail from './Poe2TreeThumbnail.tsx';
import Poe2GuideInventory from './Poe2GuideInventory.tsx';
import { copyText } from '../download.ts';
import type { Poe2BuildArtifact, Poe2CheckpointEvidence } from '../../poe2/builds/catalogue.ts';

const sectionHeading = 'text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500';
const panelClass = 'rounded-lg border border-ink-700 bg-ink-900/40 p-4';

const dps = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)}M`
    : value >= 1_000
      ? `${(value / 1_000).toFixed(1)}k`
      : String(value);

/**
 * Labels and formatters for the measurement keys PoB2 records. The list is an
 * allowlist, not a translation layer: a value is only shown when the selected
 * checkpoint's validated report contains it.
 */
const measurementDefinitions = [
  ['hitDps', 'Hit DPS', dps],
  ['ehp', 'Effective hit pool', (value: number) => String(Math.round(value))],
  ['physicalMaxHit', 'Physical max hit', (value: number) => String(Math.round(value))],
  ['life', 'Life', (value: number) => String(Math.round(value))],
  ['energyShield', 'Energy shield', (value: number) => String(Math.round(value))],
  ['manaRegen', 'Mana regeneration', (value: number) => value.toFixed(1)],
  ['manaSpendRate', 'Mana spend rate', (value: number) => value.toFixed(1)],
  ['manaUnreserved', 'Unreserved mana', (value: number) => String(Math.round(value))],
  ['fireResist', 'Fire resistance', (value: number) => `${Math.round(value)}%`],
  ['coldResist', 'Cold resistance', (value: number) => `${Math.round(value)}%`],
  ['lightningResist', 'Lightning resistance', (value: number) => `${Math.round(value)}%`],
] as const;

const measurementFormatters = new Map<string, (value: number) => string>(
  measurementDefinitions.map(([key, , format]) => [key, format]),
);

function metricLabel(key: string): string {
  const defined = measurementDefinitions.find(([candidate]) => candidate === key);
  if (defined) return defined[1];
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (character) => character.toUpperCase());
}

function formatMetric(key: string, value: number): string {
  const format = measurementFormatters.get(key);
  return format ? format(value) : String(Math.round(value * 100) / 100);
}

interface Poe2StagePanelProps {
  step: {
    id: string;
    trigger: string;
    description: string;
    notes?: string;
    pobCode?: string;
    gates?: readonly { metric: string; category: string; minimum: number }[];
  };
  progression?: readonly { id: string; trigger: string }[];
  checkpoint: Poe2CheckpointEvidence | undefined;
  requirements?: Poe2BuildArtifact['requirements'];
  inflate?: Inflate;
  comparing?: boolean;
  onToggleComparison?: () => void;
  comparison?: Poe2TreeComparisonProps;
  anchorId?: string | null;
  /** Developer-only evidence diagnostics; off in production builds. */
  showDiagnostics?: boolean;
}

/** Copy the exact PoB2 code for this checkpoint, styled like the PoE 1 section. */
function Poe2PobCode({ code }: { code?: string }) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  if (!code) {
    return <p className="text-sm text-zinc-500">No PoB2 code is attached to this checkpoint.</p>;
  }
  return (
    <div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => setCopied((await copyText(code)) ? 'ok' : 'fail')}
          className="rounded border border-ink-600 bg-ink-800/60 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200"
        >
          {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy PoB2 code'}
        </button>
        <span className="text-[10px] text-zinc-600">{(code.length / 1024).toFixed(1)} KB</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-zinc-500 hover:text-zinc-300">
          show the code
        </summary>
        <textarea
          readOnly
          value={code}
          rows={4}
          spellCheck={false}
          aria-label="PoB2 build code"
          className="mt-2 w-full resize-y rounded border border-ink-700 bg-ink-950/60 p-2 font-mono text-[10px] leading-snug text-zinc-400"
        />
      </details>
    </div>
  );
}

function SkillsPanel({
  skills,
  level,
}: {
  skills: Poe2DecodedBuild['skills'];
  level: number;
}) {
  const enabledSkills = skills.filter((skill) => skill.enabled);
  if (enabledSkills.length === 0) return null;
  return (
    <section id="gems" aria-labelledby="gems-heading" className="scroll-mt-24">
      <h3 id="gems-heading" className={sectionHeading}>Gems at level {level}</h3>
      <table className="mt-3 w-full text-left text-sm text-zinc-300">
        <thead className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
          <tr>
            <th scope="col" className="py-1 pr-4 font-normal">Gem</th>
            <th scope="col" className="py-1 font-normal">Role and level</th>
          </tr>
        </thead>
        <tbody>
          {enabledSkills.map((skill, index) => (
            <tr key={`${skill.name}-${index}`} className="border-t border-ink-700 align-top">
              <td className="py-2 pr-4 text-zinc-300">{skill.name}</td>
              <td className="py-2 text-zinc-400">
                {skill.role === 'main' ? 'Main skill' : 'Support'} · L{skill.level}
                {skill.quality > 0 && ` · Q${skill.quality}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * The selected checkpoint's measurements in the same "measured / gate" shape
 * the PoE 1 gate report uses. Targets come only from `gateChecks`, so a draft
 * with no calibrated gates shows the measured values without inventing a pass.
 */
function Poe2MeasuredValues({ checkpoint }: { checkpoint: Poe2CheckpointEvidence | undefined }) {
  const measurements = checkpoint?.measurements ?? {};
  const gateChecks = checkpoint?.gateChecks ?? [];
  const gateByMetric = new Map(gateChecks.map((gate) => [gate.metric, gate]));
  const entries: { key: string; label: string; value: number }[] =
    measurementDefinitions.flatMap(([key, label]) => {
      const value = measurements[key];
      return Number.isFinite(value) ? [{ key, label, value: value! }] : [];
    });
  for (const gate of gateChecks) {
    if (entries.some((entry) => entry.key === gate.metric)) continue;
    const value = measurements[gate.metric];
    if (!Number.isFinite(value)) continue;
    entries.push({ key: gate.metric, label: metricLabel(gate.metric), value: value! });
  }
  if (entries.length === 0) {
    return (
      <section className={panelClass}>
        <h3 className={sectionHeading}>Measured values</h3>
        <p className="mt-1 text-xs text-zinc-500">
          No measured values are recorded for this checkpoint yet.
        </p>
      </section>
    );
  }
  const failures = gateChecks.filter((gate) => !gate.passed).length;
  const gateState = gateChecks.length === 0 ? 'not-evaluated' : failures === 0 ? 'pass' : 'fail';
  return (
    <section className={panelClass} data-testid="poe2-measured-values" data-gate-state={gateState}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={sectionHeading}>Measured values</h3>
        {gateState === 'pass' && (
          <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-emerald-300">
            all gates met
          </span>
        )}
        {gateState === 'fail' && (
          <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-rose-300">
            {failures} gate {failures === 1 ? 'failure' : 'failures'}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        From the selected checkpoint's validated report; not authored.
      </p>
      {gateState === 'not-evaluated' && (
        <p role="status" className="mt-2 rounded border border-amber-700/40 bg-amber-900/20 p-2 text-[11px] leading-snug text-amber-200">
          Gate evaluation: not recorded for this checkpoint. These values are measured, but a
          draft or uncalibrated checkpoint is not gate-evaluated — this is not a gate failure.
        </p>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-[0.14em] text-zinc-600">
              <th className="py-1.5 pr-3 font-normal">Metric</th>
              <th className="py-1.5 pr-3 font-normal">Measured</th>
              <th className="py-1.5 font-normal">Gate</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(({ key, label, value }) => {
              const gate = gateByMetric.get(key);
              return (
                <tr key={key} className="border-t border-ink-800/80" data-metric={key}>
                  <td className="py-1 pr-3 text-zinc-500">{label}</td>
                  <td className="py-1 pr-3 text-zinc-200">{formatMetric(key, value)}</td>
                  <td className={gate && !gate.passed ? 'py-1 text-rose-300' : 'py-1 text-zinc-500'}>
                    {gate ? `>= ${formatMetric(key, gate.minimum)}` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Gate targets for the selected stage. Verified checkpoints carry their own
 * `gateChecks`; an authored `step.gates` target is labelled as unmeasured so a
 * draft never reads as a pass or a fail.
 */
function GoalsThisStep({
  checkpoint,
  step,
}: {
  checkpoint: Poe2CheckpointEvidence | undefined;
  step: Poe2StagePanelProps['step'];
}) {
  const gateChecks = checkpoint?.gateChecks ?? [];
  const authored = step.gates ?? [];
  const headingId = `goals-${step.id}`;
  return (
    <section aria-labelledby={headingId}>
      <h4 id={headingId} className="text-[10px] uppercase tracking-[0.16em] text-emerald-300">
        Goals this step
      </h4>
      {gateChecks.length > 0 ? (
        <ul className="mt-1.5 space-y-1 text-xs leading-snug text-zinc-300">
          {gateChecks.map((gate) => (
            <li key={gate.metric} className="flex gap-1.5">
              <span aria-hidden className={gate.passed ? 'text-emerald-400' : 'text-rose-400'}>
                {gate.passed ? '+' : '−'}
              </span>
              <span>
                {metricLabel(gate.metric)} ≥ {formatMetric(gate.metric, gate.minimum)}
                {!gate.passed && Number.isFinite(gate.actual ?? NaN) && (
                  <span className="text-rose-300"> (measured {formatMetric(gate.metric, gate.actual!)})</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : authored.length > 0 ? (
        <>
          <ul className="mt-1.5 space-y-1 text-xs leading-snug text-zinc-400">
            {authored.map((gate) => (
              <li key={gate.metric} className="flex gap-1.5">
                <span aria-hidden className="text-zinc-600">·</span>
                <span>
                  {metricLabel(gate.metric)} ≥ {formatMetric(gate.metric, gate.minimum)}
                  <span className="ml-1 text-[10px] text-zinc-600">authored target, not measured</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[10px] leading-snug text-zinc-600">
            These targets are authored; this checkpoint has not been gate-evaluated.
          </p>
        </>
      ) : (
        <p className="mt-1.5 text-xs leading-snug text-zinc-500">
          No gate targets or measurements are recorded for this checkpoint yet.
        </p>
      )}
    </section>
  );
}

interface Poe2PobCodeDiagnosticsProps {
  step: { id: string; pobCode?: string; notes?: string };
  checkpoint: Poe2CheckpointEvidence | undefined;
}

/**
 * Expandable developer evidence (hashes, raw IDs and precise values) for the
 * selected stage. Kept out of the normal reading flow and rendered only when
 * `Poe2StagePanel` is asked to show diagnostics.
 */
export function Poe2PobCodeDiagnostics({ step, checkpoint }: Poe2PobCodeDiagnosticsProps) {
  const hasDiagnostics = Boolean(step.pobCode) || Boolean(step.notes) ||
    Boolean(checkpoint?.codeSha256) || Boolean(checkpoint?.inputSha256) ||
    Boolean(checkpoint?.measurements);
  if (!hasDiagnostics) return null;
  return (
    <details className="rounded-lg border border-ink-700 bg-ink-900/20 p-4">
      <summary className="cursor-pointer font-medium text-gold-300">Developer diagnostics</summary>
      <div className="mt-3 space-y-2">
        {step.notes && (
          <div className="rounded border border-ink-700 bg-ink-950 p-2">
            <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Authored checkpoint notes</dt>
            <p className="mt-1 whitespace-pre-wrap text-xs text-zinc-300">{step.notes}</p>
          </div>
        )}
        {step.pobCode && (
          <div className="rounded border border-ink-700 bg-ink-950 p-2">
            <dt className="text-[10px] uppercase tracking-wide text-zinc-500">PoB2 build code</dt>
            <textarea readOnly value={step.pobCode}
              className="mt-1 w-full break-all font-mono text-[10px] text-zinc-300 bg-ink-950 p-2" />
          </div>
        )}
        {checkpoint && (
          <>
            {checkpoint.codeSha256 && (
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Code SHA-256</dt>
                  <dd className="break-all font-mono text-xs text-zinc-200">{checkpoint.codeSha256}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Input SHA-256</dt>
                  <dd className="break-all font-mono text-xs text-zinc-200">{checkpoint.inputSha256}</dd>
                </div>
              </div>
            )}
            {checkpoint.allocatedNodeIds && checkpoint.allocatedNodeIds.length > 0 && (
              <div className="rounded border border-ink-700 bg-ink-950 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Allocated node IDs</dt>
                <p className="mt-1 break-all font-mono text-[10px] text-zinc-300">
                  {checkpoint.allocatedNodeIds.join(', ')}
                </p>
              </div>
            )}
            {checkpoint.weaponSetAssignments && checkpoint.weaponSetAssignments.length > 0 && (
              <div className="mt-2 rounded border border-ink-700 bg-ink-950 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Weapon set assignments</dt>
                {checkpoint.weaponSetAssignments.map((assignment) => (
                  <div key={assignment.weaponSet} className="mt-0.5 text-sm text-zinc-200">
                    Set {assignment.weaponSet}: {assignment.nodeIds.map(String).join(', ') || 'none'}
                  </div>
                ))}
              </div>
            )}
            {checkpoint.measurements && (
              <div className="rounded border border-ink-700 bg-ink-950 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">All report measurements (raw precision)</dt>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(checkpoint.measurements).map(([name, value]) => (
                    <div key={name}>
                      <dt className="text-zinc-500">{name}</dt>
                      <dd className="break-all font-mono text-zinc-300">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}

interface Poe2TreeComparisonProps {
  checkpoints: readonly Poe2CheckpointEvidence[];
  firstId: string;
  secondId: string;
  onChange: (next: { first: string; second: string }) => void;
  onTreeSettled?: () => void;
}

/** Independent passive-tree comparison selectors for any two measured stages. */
export function Poe2TreeComparison({
  checkpoints,
  firstId,
  secondId,
  onChange,
  onTreeSettled,
}: Poe2TreeComparisonProps) {
  const comparable = checkpoints.filter((checkpoint) =>
    Array.isArray(checkpoint.allocatedNodeIds) && checkpoint.allocatedNodeIds!.length > 0,
  );
  const first = comparable.find((checkpoint) => checkpoint.id === firstId);
  const second = comparable.find((checkpoint) => checkpoint.id === secondId);
  return (
    <div>
      {comparable.length >= 2 ? (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-400">
              First tree stage
              <select
                value={firstId}
                onChange={(event) => onChange({ first: event.target.value, second: secondId })}
                aria-label="First tree stage"
                className="mt-1 block w-full rounded border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm text-zinc-200"
              >
                {comparable.map((checkpoint) => (
                  <option key={checkpoint.id} value={checkpoint.id}>
                    {checkpoint.id}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-400">
              Second tree stage
              <select
                value={secondId}
                onChange={(event) => onChange({ first: firstId, second: event.target.value })}
                aria-label="Second tree stage"
                className="mt-1 block w-full rounded border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm text-zinc-200"
              >
                {comparable.map((checkpoint) => (
                  <option key={checkpoint.id} value={checkpoint.id}>
                    {checkpoint.id}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {first && second && (
            <div className="mt-4">
              <Poe2TreeThumbnail
                nodes={second.allocatedNodeIds!.map(String)}
                previousNodes={first.allocatedNodeIds!.map(String)}
                weaponSetAssignments={second.weaponSetAssignments}
                label={`${first.id} to ${second.id} passive tree comparison`}
                onSettled={onTreeSettled}
              />
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-zinc-400">
          A comparison needs at least two measured checkpoints with recorded allocation IDs.
        </p>
      )}
    </div>
  );
}

/**
 * Renders the selected stage's decoded character, skills, equipment and measured
 * values, plus the PoB2 code copy and expandable diagnostics. Fails closed:
 * when the PoB2 code cannot be decoded, code-derived content is hidden and an
 * error is shown instead of fabricated values.
 */
export function Poe2StagePanel({
  step, progression = [step], checkpoint, requirements, inflate,
  comparing, onToggleComparison, comparison, anchorId,
  showDiagnostics = import.meta.env.DEV,
}: Poe2StagePanelProps) {
  const missingEvidence = !checkpoint
    ? 'The matching checkpoint report is missing'
    : !checkpoint.measurements || !Array.isArray(checkpoint.allocatedNodeIds)
      ? 'The matching checkpoint report is missing measurements or passive allocation evidence'
      : !step.pobCode
        ? 'No matching PoB2 build code is attached to this stage'
        : checkpoint.pobCode !== step.pobCode
          ? 'The checkpoint report and progression stage contain different PoB2 codes'
          : null;
  const [decoded, setDecoded] = useState<Poe2DecodedBuild | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(missingEvidence);
  const [loading, setLoading] = useState(!missingEvidence);

  useEffect(() => {
    if (missingEvidence) {
      setDecoded(null);
      setDecodeError(missingEvidence);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setDecoded(null);
    setDecodeError(null);
    void tryDecodePoe2BuildCode(step.pobCode!, inflate).then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.ok) setDecoded(result.build);
      else setDecodeError(result.reason);
    });
    return () => { active = false; };
  }, [step.pobCode, checkpoint, inflate, missingEvidence]);

  const [treeSettled, setTreeSettled] = useState(false);
  const markTreeSettled = useCallback(() => setTreeSettled(true), []);
  const stageId = `step-${step.id}`;
  const selectedNodes = decoded ? checkpoint?.allocatedNodeIds : undefined;
  const showComparison = Boolean(comparing && comparison);
  const hasTree = showComparison || Boolean(selectedNodes?.length);
  useEffect(() => {
    if (loading || !anchorId || !['tree', 'gear', 'gems', 'pob'].includes(anchorId)) return;
    const target = document.getElementById(anchorId);
    // Let the lazy tree take up its final space before jumping to a lower section.
    if (target && hasTree && !treeSettled && anchorId !== 'tree') return;
    (target ?? document.getElementById(stageId))?.scrollIntoView?.({ behavior: 'smooth' });
  }, [decoded, loading, anchorId, stageId, hasTree, treeSettled]);

  const measuredDps = decoded && Number.isFinite(checkpoint?.measurements?.hitDps)
    ? checkpoint!.measurements!.hitDps
    : undefined;

  return (
    <section id={stageId} aria-labelledby="stage-content-heading" className="flex scroll-mt-24 flex-col gap-6">
      <div>
        <h3 id="stage-content-heading" className={sectionHeading}>This step</h3>
        <p className="mt-1 text-xs leading-relaxed text-zinc-300">{step.description}</p>
        {(decoded || measuredDps !== undefined) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
            {decoded && (
              <span>
                Level {decoded.level} · {decoded.className}
                {decoded.ascendClassName && decoded.ascendClassName !== 'None' && ` · ${decoded.ascendClassName}`}
              </span>
            )}
            {measuredDps !== undefined && (
              <span>
                <span className="mx-1 text-zinc-700">·</span>
                Hit DPS <span className="text-zinc-300">{dps(measuredDps)}</span>
              </span>
            )}
          </p>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-zinc-400">Decoding this checkpoint's PoB2 build code…</p>
      ) : decodeError ? (
        <div className="rounded border border-rose-700/50 bg-rose-900/20 p-3 text-sm text-rose-200">
          {step.pobCode ? 'Could not validate this checkpoint’s PoB2 build code:' : 'Stage evidence is incomplete:'} {decodeError}.
          Skills, equipment, level and tree for this stage are hidden until valid evidence is provided.
        </div>
      ) : !decoded ? (
        <p className="text-sm text-zinc-500">No PoB2 build code is attached to this checkpoint.</p>
      ) : (
        <>
          <div className={`${panelClass} grid gap-3 lg:grid-cols-2`}>
            <GoalsThisStep checkpoint={checkpoint} step={step} />
            {requirements && (
              <AttributesToLookFor
                requirements={requirements}
                skills={decoded.skills}
                stepId={step.id}
                progression={progression}
                measurements={checkpoint?.measurements ?? {}}
              />
            )}
          </div>
          <Poe2MeasuredValues checkpoint={checkpoint} />
        </>
      )}

      {(hasTree || onToggleComparison) && (
        <section id="tree" aria-labelledby="tree-heading" className="scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="tree-heading" className={sectionHeading}>
              {showComparison ? 'Passive Tree Comparison' :
                decoded ? `Passive Tree at level ${decoded.level}` : 'Passive Tree'}
            </h3>
            {onToggleComparison && (
              <button type="button" onClick={onToggleComparison} aria-pressed={showComparison}
                className="rounded-md border border-ink-700 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-gold-400/50">
                Compare passive tree stages
              </button>
            )}
          </div>
          {showComparison && comparison ? (
            <div className="mt-3"><Poe2TreeComparison {...comparison} onTreeSettled={markTreeSettled} /></div>
          ) : selectedNodes?.length ? (
            <div className="mt-3">
              <Poe2TreeThumbnail
                nodes={selectedNodes.map(String)}
                weaponSetAssignments={checkpoint?.weaponSetAssignments}
                label={`${step.id} passive tree`}
                onSettled={markTreeSettled}
              />
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-zinc-500">No passive allocation is available for this step.</p>
          )}
        </section>
      )}

      {decoded && (
        <>
          {decoded.slots.some(({ itemId }) => decoded.items.some(({ id }) => id === itemId)) && (
            <section id="gear" aria-labelledby="gear-heading" className="scroll-mt-24">
              <h3 id="gear-heading" className={sectionHeading}>Gear at level {decoded.level}</h3>
              <p className="mt-1 text-[11px] text-zinc-500">
                Modeled gear from this checkpoint’s PoB2 code. Inspect each slot for its modifiers.
              </p>
              <div className="mt-3"><Poe2GuideInventory build={decoded} /></div>
            </section>
          )}
          <SkillsPanel skills={decoded.skills} level={decoded.level} />
        </>
      )}

      {/*
       * The exact code and its hashes stay available even when decoding fails:
       * only fields derived from the decoded code are hidden above.
       */}
      <section id="pob" aria-labelledby="pob-heading" className="space-y-3 scroll-mt-24">
        <h3 id="pob-heading" className={sectionHeading}>Path of Building</h3>
        <p className="text-[11px] leading-relaxed text-zinc-500">
          {decoded
            ? 'Copy the exact PoB2 code measured for this checkpoint, then import it into Path of Building 2. The values above are what the pinned verifier measured from this code.'
            : 'The exact PoB2 code recorded for this checkpoint is still available here. Code-derived skills, equipment, level and tree stay hidden until the code decodes.'}
        </p>
        <Poe2PobCode code={step.pobCode} />
        <Poe2CheckpointProvenance checkpoint={checkpoint} />
        {showDiagnostics && <Poe2PobCodeDiagnostics step={step} checkpoint={checkpoint} />}
      </section>
    </section>
  );
}

/**
 * Code and input hashes are provenance, not gameplay evidence. They stay
 * available in every build (collapsed) so a reader can still identify the
 * measured checkpoint when the decoded view cannot be rendered.
 */
export function Poe2CheckpointProvenance({
  checkpoint,
}: {
  checkpoint: Poe2CheckpointEvidence | undefined;
}) {
  if (!checkpoint?.codeSha256 && !checkpoint?.inputSha256) return null;
  return (
    <details className="text-[11px] text-zinc-500">
      <summary className="cursor-pointer text-zinc-500 hover:text-zinc-300">
        Checkpoint provenance
      </summary>
      <dl className="mt-2 space-y-1">
        {checkpoint.codeSha256 && (
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-zinc-600">PoB2 code SHA-256</dt>
            <dd className="break-all font-mono text-[10px] text-zinc-400">{checkpoint.codeSha256}</dd>
          </div>
        )}
        {checkpoint.inputSha256 && (
          <div>
            <dt className="text-[10px] uppercase tracking-wide text-zinc-600">Measurement input SHA-256</dt>
            <dd className="break-all font-mono text-[10px] text-zinc-400">{checkpoint.inputSha256}</dd>
          </div>
        )}
      </dl>
    </details>
  );
}

/**
 * Authored attribute/resource requirements that apply to the selected stage.
 * A requirement whose stage cannot be resolved is never shown as verified.
 */
function AttributesToLookFor({
  requirements,
  skills,
  stepId,
  progression,
  measurements,
}: {
  requirements: Poe2BuildArtifact['requirements'];
  skills: readonly { name: string; level: number; enabled: boolean; role: 'main' | 'support' }[];
  stepId: string;
  progression: readonly { id: string; trigger: string }[];
  measurements: Readonly<Record<string, number>>;
}) {
  const normalize = (value: string) => value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  const applicability = (appliesTo: string) => {
    const match = /^(.+?)\s+level\s*[:#]?\s*(\d+)\b/i.exec(appliesTo.trim().replace(/\s+/g, ' '));
    if (!match) {
      const value = appliesTo.toLowerCase().replace(/[-_]/g, ' ');
      const current = value.includes(stepId.toLowerCase().replace(/[-_]/g, ' '));
      const anotherStage = progression.some((candidate) => candidate.id !== stepId &&
        candidate.id.toLowerCase().split(/[-_]/).some((word) =>
          word.length > 2 && new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(value),
        ));
      return { matches: current, relevant: current || !anotherStage };
    }
    const gemName = match[1].replace(/[\s(),;:\-\[\]]+$/, '').trim();
    const context = appliesTo.slice(match[0].length).toLowerCase().replace(/[-_]/g, ' ');
    const targetLevel = /\blevel\s+(\d+)\b/i.exec(context)?.[1];
    const idWords = progression.map((candidate) => ({
      candidate,
      words: candidate.id.toLowerCase().split(/[-_]/)
        .filter((word) => word.length > 2 && word !== 'level' && !/^\d+$/.test(word)),
    }));
    const identifiesStage = idWords.filter(({ candidate, words }) => {
      const hasContextWord = (word: string) =>
        new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(context);
      const normalizedId = candidate.id.toLowerCase().replace(/[-_]/g, ' ');
      return context.includes(normalizedId) || words.some(hasContextWord);
    }).map(({ candidate }) => candidate);
    const levelMatches = targetLevel === undefined ? [] : progression.filter((candidate) =>
      /\blevel\s+(\d+)\b/i.exec(candidate.trigger)?.[1] === targetLevel,
    );
    const stageCandidates = (identifiesStage.length > 0 ? identifiesStage : levelMatches)
      .filter((candidate) => {
        const triggerLevel = /\blevel\s+(\d+)\b/i.exec(candidate.trigger)?.[1];
        return !targetLevel || !triggerLevel || triggerLevel === targetLevel;
      });
    const stageContextAmbiguous = (identifiesStage.length > 0 || targetLevel !== undefined) &&
      stageCandidates.length !== 1;
    const targetStep = stageCandidates.length === 1 ? stageCandidates[0] : undefined;
    const relevant = !targetStep || targetStep.id === stepId;
    const expected = normalize(gemName);
    return {
      relevant,
      matches: relevant && !stageContextAmbiguous && skills.some((skill) =>
        skill.enabled && normalize(skill.name) === expected && skill.level === Number(match[2]),
      ),
    };
  };
  const attributeResults = requirements.attributes.map((requirement) => ({
    requirement,
    ...applicability(requirement.appliesTo),
  }));
  const resourceResults = requirements.resources.map((requirement) => ({
    requirement,
    ...applicability(requirement.appliesTo),
  }));
  const attributes = attributeResults.filter(({ matches }) => matches).map(({ requirement }) => requirement);
  const resources = resourceResults.filter(({ matches }) => matches).map(({ requirement }) => requirement);
  const unresolvedCount = [...attributeResults, ...resourceResults]
    .filter(({ relevant, matches }) => relevant && !matches).length;
  const headingId = `look-${stepId}`;
  if (attributes.length === 0 && resources.length === 0 && unresolvedCount === 0) return null;
  return (
    <section aria-labelledby={headingId}>
      <h4 id={headingId} className="text-[10px] uppercase tracking-[0.16em] text-gold-200">
        Attributes to look for
      </h4>
      <p className="mt-1.5 text-xs text-zinc-500">
        Matched to the active gem levels in this checkpoint's PoB2 code.
      </p>
      {unresolvedCount > 0 && (
        <p role="status" className="mt-2 rounded border border-amber-700/50 bg-amber-900/20 p-2 text-xs text-amber-200">
          {unresolvedCount} authored requirement{unresolvedCount === 1 ? ' does' : 's do'} not match this checkpoint's PoB2 code and are not presented as verified.
        </p>
      )}
      <dl className="mt-2 grid gap-2">
        {attributes.map((requirement, index) => {
          const actual = measurements[requirement.attribute.toLowerCase()];
          return (
            <div key={`${requirement.attribute}-${index}`} className="rounded border border-ink-700 p-2">
              <dt className="text-xs capitalize text-zinc-500">{requirement.attribute} · {requirement.appliesTo}</dt>
              <dd className="text-sm text-zinc-200">
                {requirement.amount} required{Number.isFinite(actual) ? ` · ${actual} measured` : ''}
              </dd>
            </div>
          );
        })}
        {resources.map((requirement, index) => {
          const actual = measurements[requirement.resource.toLowerCase()];
          return (
            <div key={`resource-${index}`} className="rounded border border-ink-700 p-2">
              <dt className="text-xs text-zinc-500">{requirement.resource} · {requirement.appliesTo}</dt>
              <dd className="text-sm text-zinc-200">
                {requirement.amount} required{Number.isFinite(actual) ? ` · ${actual} measured` : ''}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
