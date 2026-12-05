import { useState } from 'react';
import { getPoe2Registry, validatePoe2MyRule } from './poe2Registry.ts';
import {
  POE2_CANDIDATE_APPEARANCES,
  type Poe2CandidateAppearanceId,
} from '../../core/filter/poe2/appearance.ts';

export interface Poe2MyRule extends Record<string, unknown> {
  action: 'Show';
  Class?: string;
  BaseType?: string;
  appearance?: Poe2CandidateAppearanceId;
}

export interface Poe2MyRulesPanelProps {
  rules: readonly Record<string, unknown>[];
  notices: readonly string[];
  onChange: (rules: readonly Record<string, unknown>[]) => void;
  onClear: () => void;
}

function RuleEditor({
  registry,
  initialRule,
  onSave,
  onCancel,
}: {
  registry: ReturnType<typeof getPoe2Registry>;
  initialRule?: Poe2MyRule;
  onSave: (rule: Poe2MyRule) => void;
  onCancel: () => void;
}) {
  const [conditionType, setConditionType] = useState<'Class' | 'BaseType'>(
    initialRule?.Class ? 'Class' : 'BaseType',
  );
  const [value, setValue] = useState(initialRule?.Class ?? initialRule?.BaseType ?? '');
  const [appearance, setAppearance] = useState(initialRule?.appearance ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const rule: Poe2MyRule = {
      action: 'Show',
    };
    if (conditionType === 'Class') {
      rule.Class = value.trim();
    } else {
      rule.BaseType = value.trim();
    }
    if (appearance) rule.appearance = appearance as Poe2CandidateAppearanceId;

    const validation = validatePoe2MyRule(rule);
    if (!validation.ok) {
      setError(validation.message ?? 'Invalid rule.');
      return;
    }

    setError(null);
    onSave(rule);
  };

  const options = conditionType === 'Class' ? registry.classes : registry.bases;
  const placeholder = conditionType === 'Class' ? 'Select a class…' : 'Select a base type…';

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2 p-3 rounded border border-ink-600 bg-ink-900/40">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[11px] text-zinc-400">Condition</label>
        <select
          value={conditionType}
          onChange={(e) => setConditionType(e.target.value as 'Class' | 'BaseType')}
          className="flex-1 min-w-[140px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
        >
          <option value="Class">Class</option>
          <option value="BaseType">BaseType</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="poe2-rule-appearance" className="text-[11px] text-zinc-400">
          Candidate style
        </label>
        <select
          id="poe2-rule-appearance"
          value={appearance}
          onChange={(event) => setAppearance(event.target.value)}
          className="flex-1 min-w-[180px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
        >
          <option value="">Default priority style</option>
          {POE2_CANDIDATE_APPEARANCES.map(({ id, label }) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>
      </div>
      <p className="text-[10px] leading-relaxed text-amber-300/80">
        Style arguments occur in probe fixtures. Their use on this item rule,
        visual result, sound and minimap behavior are not client-verified.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[11px] text-zinc-400">Value</label>
        <select
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="flex-1 min-w-[140px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
              {registry.matched.includes(option) ? ' - target matched' : ''}
            </option>
          ))}
        </select>
      </div>
      <p className="text-[10px] leading-relaxed text-zinc-500">
        Only names marked "target matched" have a positive match on the target
        client. Unmarked names loaded without a rejected filter but were not
        match-tested.
      </p>
      {error && <p className="text-[10px] text-red-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="flex-1 rounded bg-gold-400 px-2 py-1 text-[11px] font-semibold text-ink-950 hover:bg-gold-300"
        >
          {initialRule ? 'Save changes' : 'Add rule'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 hover:border-ink-500"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function RuleItem({
  rule,
  index,
  onEdit,
  onRemove,
}: {
  rule: Record<string, unknown>;
  index: number;
  onEdit: (_rule: Record<string, unknown>, index: number) => void;
  onRemove: (index: number) => void;
}) {
  const className = rule.Class as string | undefined;
  const baseType = rule.BaseType as string | undefined;
  const appearance = POE2_CANDIDATE_APPEARANCES.find(
    ({ id }) => id === rule.appearance,
  )?.label;
  const label = [
    className ? `Class: "${className}"` : baseType ? `BaseType: "${baseType}"` : 'Invalid rule',
    appearance,
  ].filter(Boolean).join(' · ');

  return (
    <li className="flex flex-wrap items-center gap-2 rounded bg-ink-900/60 px-2 py-1.5">
      <span className="flex-1 min-w-0 font-mono text-[10px] text-zinc-400 truncate">
        {label}
      </span>
      <button
        type="button"
        onClick={() => onEdit(rule, index)}
        className="rounded border border-ink-600 px-2 py-0.5 text-[10px] text-zinc-300 transition-colors hover:border-ink-500"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={() => onRemove(index)}
        className="rounded border border-ink-600 px-2 py-0.5 text-[10px] text-red-400 transition-colors hover:border-red-500"
      >
        Remove
      </button>
    </li>
  );
}

export function Poe2MyRulesPanel({
  rules,
  notices,
  onChange,
  onClear,
}: Poe2MyRulesPanelProps) {
  const registry = getPoe2Registry();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  const handleAdd = () => {
    setAdding(true);
    setEditingIndex(null);
  };

  const handleEdit = (_rule: Record<string, unknown>, index: number) => {
    setEditingIndex(index);
    setAdding(false);
  };

  const handleSave = (rule: Poe2MyRule) => {
    const nextRules = [...rules];
    if (editingIndex !== null) {
      nextRules[editingIndex] = rule;
    } else {
      nextRules.push(rule);
    }
    onChange(nextRules);
    setEditingIndex(null);
    setAdding(false);
  };

  const handleCancel = () => {
    setEditingIndex(null);
    setAdding(false);
  };

  const handleRemove = (index: number) => {
    const nextRules = [...rules];
    nextRules.splice(index, 1);
    onChange(nextRules);
    if (editingIndex === index) setEditingIndex(null);
    else if (editingIndex !== null && editingIndex > index) setEditingIndex(editingIndex - 1);
  };

  const handleClear = () => {
    onClear();
    setEditingIndex(null);
    setAdding(false);
  };

  return (
    <section
      aria-labelledby="poe2-rules-heading"
      className="rounded-xl border border-ink-700 bg-ink-800/40 px-4 py-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="poe2-rules-heading"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
        >
          My rules
        </h2>
        <span className="text-[11px] text-zinc-500">
          {rules.length} saved for this selection
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
        Only <code className="font-mono text-zinc-300">Show</code> rules with a single{' '}
        <code className="font-mono text-zinc-300">Class</code> or{' '}
        <code className="font-mono text-zinc-300">BaseType</code> from the reviewed PoE 2 registry
        are available. Styling uses only exact probe arguments and remains an
        unverified candidate when applied to a new condition.
      </p>
      {notices.map((notice) => (
        <p key={notice} className="mt-2 text-[11px] text-amber-300">
          {notice}
        </p>
      ))}
      {(adding || editingIndex !== null) ? (
        <RuleEditor
          registry={registry}
          initialRule={editingIndex !== null ? (rules[editingIndex] as Poe2MyRule) : undefined}
          onSave={handleSave}
          onCancel={handleCancel}
        />
      ) : (
        <>
          {rules.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-600">
              No My rules are stored for this selection. Import a v2 PoE 2 code to
              bring its rules with it, or add a rule below.
            </p>
          ) : (
            <ul className="mt-2 max-h-48 space-y-1 overflow-auto pr-1">
              {rules.map((rule, index) => (
                <RuleItem
                  key={index}
                  rule={rule}
                  index={index}
                  onEdit={handleEdit}
                  onRemove={handleRemove}
                />
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={adding || editingIndex !== null}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 transition-colors hover:border-ink-500 disabled:opacity-40"
            >
              Add rule
            </button>
            {rules.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 transition-colors hover:border-ink-500"
              >
                Clear all My rules for this selection
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
