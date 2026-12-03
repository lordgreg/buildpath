import { useEffect, useState } from 'react';
import {
  tryDecodePoe2BuildCode,
  joinSlotsAndItems,
  type Inflate,
  type Poe2DecodedBuild,
} from '../../core/poe2/pob-code.ts';
import Poe2TreeThumbnail from './Poe2TreeThumbnail.tsx';
import type { Poe2BuildArtifact, Poe2CheckpointEvidence } from '../../poe2/builds/catalogue.ts';

interface Poe2StageSelectorProps {
  steps: readonly { id: string; trigger: string; description: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/**
 * Selects the progression stage whose decoded skills, equipment, level and
 * measurements drive all stage-specific guide content.
 */
export function Poe2StageSelector({
  steps,
  selectedId,
  onSelect,
}: Poe2StageSelectorProps) {
  return (
    <section aria-label="Progression stage" className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
      <h2 id="progression-stage-heading" className="text-xl font-semibold text-white">
        Progression stage
      </h2>
      <p className="mt-1 text-xs text-zinc-500">
        Selecting a checkpoint decodes its exact PoB2 code and refreshes the
        skills, equipment, level, measurements and tree below.
      </p>
      <nav className="mt-3 flex flex-wrap gap-2" aria-labelledby="progression-stage-heading">
        {steps.map((step) => (
          <button
            key={step.id}
            type="button"
            aria-pressed={selectedId === step.id}
            onClick={() => onSelect(step.id)}
            className={`rounded border px-3 py-1.5 text-sm ${
              selectedId === step.id
                ? 'border-gold-400/50 bg-gold-400/10 text-gold-200'
                : 'border-ink-700 text-zinc-300 hover:border-gold-400/50 hover:bg-ink-800'
            }`}
          >
            {step.trigger}
          </button>
        ))}
      </nav>
    </section>
  );
}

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
}: {
  skills: readonly {
    name: string;
    level: number;
    quality: number;
    enabled: boolean;
    role: 'main' | 'support';
  }[];
}) {
  const enabledSkills = skills.filter((skill) => skill.enabled);
  if (enabledSkills.length === 0) return null;
  return (
    <section className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
      <h3 className="font-medium text-white">Skills and supports</h3>
      <p className="mt-1 text-xs text-zinc-500">Decoded from the selected checkpoint's PoB2 code.</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {enabledSkills.map((skill, index) => (
          <li key={`${skill.name}-${index}`} className="rounded border border-ink-700 p-3">
            <div className="flex items-center gap-2">
              <span className="shrink-0 rounded border border-ink-600 bg-ink-950 px-2 py-0.5 text-[10px] text-zinc-400">
                {skill.role === 'main' ? 'Main skill' : 'Support'} · L{skill.level}
              </span>
              <span className="text-sm text-zinc-200">{skill.name}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EquipmentPanel({
  slots,
}: {
  slots: readonly {
    slot: { name: string; itemId: string };
    item: { id: string; rarity: string; name: string; itemLevel?: number; modifiers: readonly string[] } | undefined;
  }[];
}) {
  if (slots.length === 0) return null;
  const slotNames: Record<string, string> = {
    'Weapon 1': 'Weapon set 1 · Main hand',
    'Weapon 2': 'Weapon set 2 · Main hand',
    Amulet: 'Amulet',
    'Ring 1': 'Ring 1',
    'Ring 2': 'Ring 2',
    'Body Armour': 'Body armour',
    Helmet: 'Helmet',
    Gloves: 'Gloves',
    Boots: 'Boots',
    Belt: 'Belt',
  };
  return (
    <section className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
      <h3 className="font-medium text-white">Equipment</h3>
      <p className="mt-1 text-xs text-zinc-500">Decoded from the selected checkpoint's PoB2 code.</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {slots.map(({ slot, item }, index) => (
          <li key={`${slot.name}-${index}`} className="rounded border border-ink-700 p-3">
            <span className="text-xs text-zinc-500">{slotNames[slot.name] ?? slot.name}</span>
            {item ? (
              <>
                <p className="text-sm text-zinc-200">{item.name}</p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {item.rarity}{item.itemLevel ? ` · ilvl ${item.itemLevel}` : ''}
                </p>
                {item.modifiers.length > 0 && (
                  <ul className="mt-2 space-y-0.5 text-xs text-zinc-300">
                    {item.modifiers.slice(0, 3).map((modifier) => <li key={modifier}>{modifier}</li>)}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-sm text-zinc-500">Not equipped</p>
            )}
          </li>
        ))}
      </ul>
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
      <h3 className="font-medium text-white">Measured values</h3>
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
}

/** Independent passive-tree comparison selectors for any two measured stages. */
export function Poe2TreeComparison({
  checkpoints,
  firstId,
  secondId,
  onChange,
}: Poe2TreeComparisonProps) {
  const comparable = checkpoints.filter((checkpoint) =>
    Array.isArray(checkpoint.allocatedNodeIds) && checkpoint.allocatedNodeIds!.length > 0,
  );
  const first = comparable.find((checkpoint) => checkpoint.id === firstId);
  const second = comparable.find((checkpoint) => checkpoint.id === secondId);
  return (
    <section aria-labelledby="tree-comparison-heading" className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
      <h3 id="tree-comparison-heading" className="font-semibold text-white">Compare passive tree stages</h3>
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
              />
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-zinc-400">
          A comparison needs at least two measured checkpoints with recorded allocation IDs.
        </p>
      )}
    </section>
  );
}

/**
 * Renders the selected stage's decoded character, skills, equipment and measured
 * values, plus the PoB2 code copy and expandable diagnostics. Fails closed:
 * when the PoB2 code cannot be decoded, code-derived content is hidden and an
 * error is shown instead of fabricated values.
 */
export function Poe2StagePanel({ step, progression = [step], checkpoint, requirements, inflate }: Poe2StagePanelProps) {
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

  const attached = decoded ? joinSlotsAndItems(decoded) : [];

  return (
    <section aria-labelledby="stage-content-heading" className="space-y-4">
      <h2 id="stage-content-heading" className="text-xl font-semibold text-white">{step.trigger}</h2>
      <p className="text-xs text-zinc-500">{step.trigger}</p>
      <p className="mt-1 text-sm text-zinc-300">{step.description}</p>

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
          <div className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
            <h3 className="font-medium text-white">Character</h3>
            <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-zinc-500">Class</dt>
                <dd className="text-zinc-200">{decoded!.className}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Level</dt>
                <dd className="text-zinc-200">{decoded!.level}</dd>
              </div>
              {decoded.ascendClassName && decoded.ascendClassName !== 'None' && (
                <div>
                  <dt className="text-xs text-zinc-500">Ascendancy</dt>
                  <dd className="text-zinc-200">{decoded.ascendClassName}</dd>
                </div>
              )}
            </dl>
          </div>

          <SkillsPanel skills={decoded.skills} />
          <EquipmentPanel slots={attached} />
          {requirements && (
            <RequirementsPanel
              requirements={requirements}
              skills={decoded.skills}
              stepId={step.id}
              progression={progression}
              measurements={checkpoint?.measurements ?? {}}
            />
          )}
          {checkpoint?.allocatedNodeIds && checkpoint.allocatedNodeIds.length > 0 && (
            <section className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
              <h3 className="font-medium text-white">Passive tree</h3>
              <Poe2TreeThumbnail
                nodes={checkpoint.allocatedNodeIds.map(String)}
                weaponSetAssignments={checkpoint.weaponSetAssignments}
                label={`${step.id} passive tree`}
              />
            </section>
          )}
          {checkpoint && <MeasurementsPanel measurements={checkpoint.measurements ?? {}} />}
          <CopyStageCode code={step.pobCode} />
          <Poe2PobCodeDiagnostics step={step} checkpoint={checkpoint} />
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
      <h3 className="font-medium text-white">Requirements</h3>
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
