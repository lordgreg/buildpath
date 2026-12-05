import { useMemo } from 'react';
import FilterLootPreview from '../FilterLootPreview.tsx';
import { getPoe2Registry } from '../../poe2/poe2Registry.ts';
import type { Poe2Evaluator, StyleFields } from './Poe2ClipboardView.tsx';
import type { Poe2Rule } from '../../../core/filter/poe2/types.ts';

interface PreviewSample {
  id: string;
  label: string;
  item: { className?: string; baseType?: string };
}

function color(value: readonly [number, number, number, number] | undefined) {
  return value
    ? `rgba(${value[0]}, ${value[1]}, ${value[2]}, ${value[3] / 255})`
    : undefined;
}

function toCss(style: StyleFields | undefined): React.CSSProperties {
  return {
    color: color(style?.textColor) ?? '#f0d98a',
    backgroundColor: color(style?.backgroundColor) ?? 'rgba(2, 3, 6, 0.92)',
    borderColor: color(style?.borderColor) ?? '#d6ae52',
    fontSize: `${Math.min(28, Math.max(12, style?.fontSize ?? 13))}px`,
  };
}

/** Uses only reviewed PoE 2 registry names; this is not client verification. */
export default function Poe2CandidatePreview({
  evaluator,
  rules,
  href,
}: {
  evaluator: Poe2Evaluator;
  rules: readonly Poe2Rule[];
  href: string;
}) {
  const items = useMemo(() => {
    const registry = getPoe2Registry();
    const registrySamples: PreviewSample[] = [
      ...registry.bases.map((baseType) => ({
        id: `base:${baseType}`,
        label: baseType,
        item: { baseType },
      })),
      ...registry.classes.map((className) => ({
        id: `class:${className}`,
        label: className,
        item: { className },
      })),
    ];
    const authoredTargets: PreviewSample[] = [];
    for (const rule of rules) {
      for (const { condition, value } of rule.conditions) {
        if (condition === 'Class') {
          authoredTargets.push({
            id: `class:${value}`,
            label: value,
            item: { className: value },
          });
        } else if (condition === 'BaseType') {
          authoredTargets.push({
            id: `base:${value}`,
            label: value,
            item: { baseType: value },
          });
        }
      }
    }
    const samples = [...new Map<string, PreviewSample>(
      [...authoredTargets, ...registrySamples].map((sample) => [sample.id, sample]),
    ).values()].slice(0, 9);
    return samples.map((sample) => {
      const result = evaluator(sample.item);
      return {
        id: sample.id,
        label: sample.label,
        shown: result.status === 'matched' && result.action === 'Show',
        style: toCss(result.status === 'matched' ? result.style : undefined),
      };
    });
  }, [evaluator, rules]);

  return (
    <div>
      <FilterLootPreview items={items} href={href} gameName="PoE 2" />
    </div>
  );
}
