import { useCallback, useEffect, useState } from 'react';
import {
  tryDecodePoe2BuildCode,
  type Inflate,
  type Poe2DecodedBuild,
} from '../../core/poe2/pob-code.ts';
import Poe2TreeThumbnail from './Poe2TreeThumbnail.tsx';
import Poe2GuideInventory from './Poe2GuideInventory.tsx';
import type { Poe2BuildArtifact, Poe2CheckpointEvidence } from '../../poe2/builds/catalogue.ts';

const sectionHeading = 'text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500';

interface Poe2StagePanelProps {
  step: {
    id: string;
    trigger: string;
    description: string;
    notes?: string;
    pobCode?: string;
  };
  progression?: readonly { id: string; trigger: string }[];
  checkpoint: Poe2CheckpointEvidence | undefined;
  requirements?: Poe2BuildArtifact['requirements'];
  inflate?: Inflate;
  comparing?: boolean;
  onToggleComparison?: () => void;
  comparison?: Poe2TreeComparisonProps;
  anchorId?: string | null;
}

const dps = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)}M`
    : value >= 1_000
      ? `${(value / 1_000).toFixed(1)}k`
      : String(value);

function CopyStageCode({ code }: { code?: string }) {
  const [message, setMessage] = useState('');
  const [fallback, setFallback] = useState(false);
  if (!code) return <p className="text-sm text-zinc-500">No PoB2 code is attached to this checkpoint.</p>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('PoB2 code copied.');
      setFallback(false);
    } catch {
      setMessage('Clipboard unavailable. Select and copy the code below.');
      setFallback(true);
    }
  };
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => void copy()}
        className="rounded border border-gold-400/40 px-3 py-1.5 text-sm text-gold-200 hover:bg-gold-400/10">
        Copy PoB2 code
      </button>
      <p role="status" className="text-xs text-zinc-400">{message}</p>
      {fallback && <textarea aria-label="PoB2 build code" readOnly value={code}
        className="min-h-24 w-full rounded border border-ink-600 bg-ink-950 p-2 font-mono text-xs" />}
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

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

function MeasurementsPanel({ measurements }: { measurements: Readonly<Record<string, number>> }) {
  const entries = measurementDefinitions.flatMap(([key, label, format]) => {
    const value = measurements[key];
    return Number.isFinite(value) ? [{ key, label, value, formatted: format(value) }] : [];
  });
  if (entries.length === 0) return null;
  return (
    <section className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
      <h3 className={sectionHeading}>Measured values</h3>
      <p className="mt-1 text-xs text-zinc-500">From the validated checkpoint report; not authored.</p>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {entries.map(({ key, label, formatted }) => (
          <div key={key}>
            <dt className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</dt>
            <dd className="text-sm text-zinc-200">{formatted}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface Poe2PobCodeDiagnosticsProps {
  step: { id: string; pobCode?: string; notes?: string };
  checkpoint: Poe2CheckpointEvidence | undefined;
}

/** Expandable diagnostics holding hashes, raw IDs and precise values for the selected stage. */
export function Poe2PobCodeDiagnostics({ step, checkpoint }: Poe2PobCodeDiagnosticsProps) {
  const hasDiagnostics = Boolean(step.pobCode) || Boolean(step.notes) ||
    Boolean(checkpoint?.codeSha256) || Boolean(checkpoint?.inputSha256) ||
    Boolean(checkpoint?.measurements);
  if (!hasDiagnostics) return null;
  return (
    <details className="rounded-lg border border-ink-700 bg-ink-900/20 p-4">
      <summary className="cursor-pointer font-medium text-gold-300">Checkpoint diagnostics</summary>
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

  return (
    <section id={stageId} aria-labelledby="stage-content-heading" className="flex scroll-mt-24 flex-col gap-6">
      <div>
        <h3 id="stage-content-heading" className={sectionHeading}>This step</h3>
        <p className="mt-1 text-xs leading-relaxed text-zinc-300">{step.description}</p>
        {decoded && (
          <p className="mt-1 text-[11px] text-zinc-500">
            Level {decoded.level} · {decoded.className}
            {decoded.ascendClassName && decoded.ascendClassName !== 'None' && ` · ${decoded.ascendClassName}`}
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
      ) : checkpoint && <MeasurementsPanel measurements={checkpoint.measurements ?? {}} />}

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
          {requirements && (
            <RequirementsPanel
              requirements={requirements}
              skills={decoded.skills}
              stepId={step.id}
              progression={progression}
              measurements={checkpoint?.measurements ?? {}}
            />
          )}
          <section id="pob" aria-labelledby="pob-heading" className="space-y-3 scroll-mt-24">
            <h3 id="pob-heading" className={sectionHeading}>Path of Building</h3>
            <CopyStageCode code={step.pobCode} />
            <Poe2PobCodeDiagnostics step={step} checkpoint={checkpoint} />
          </section>
        </>
      )}
    </section>
  );
}

function RequirementsPanel({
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
  if (attributes.length === 0 && resources.length === 0 && unresolvedCount === 0) return null;
  return (
    <section className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
      <h3 className={sectionHeading}>Requirements</h3>
      <p className="mt-1 text-xs text-zinc-500">Matched to the active gem levels in this checkpoint's PoB2 code.</p>
      {unresolvedCount > 0 && (
        <p role="status" className="mt-2 rounded border border-amber-700/50 bg-amber-900/20 p-2 text-xs text-amber-200">
          {unresolvedCount} authored requirement{unresolvedCount === 1 ? ' does' : 's do'} not match this checkpoint's PoB2 code and are not presented as verified.
        </p>
      )}
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {attributes.map((requirement, index) => {
          const actual = measurements[requirement.attribute.toLowerCase()];
          return (
            <div key={`${requirement.attribute}-${index}`} className="rounded border border-ink-700 p-3">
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
            <div key={`resource-${index}`} className="rounded border border-ink-700 p-3">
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
