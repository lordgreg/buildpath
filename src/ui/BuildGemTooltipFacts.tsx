import type { GemAvailability, GemLink } from '../core/builds/types.ts';

export default function BuildGemTooltipFacts({
  gem,
  role,
  availability,
}: {
  gem: GemLink;
  role: 'main skill' | 'support';
  availability: GemAvailability | undefined;
}) {
  return (
    <>
      <span className="block text-[9px] uppercase tracking-[0.14em] text-zinc-600">
        This build
      </span>
      <span className="block text-zinc-500">
        Level {gem.level}
        {gem.quality ? ` · ${gem.quality}% quality` : ''} · {role}
      </span>
      {availability && (
        <>
          <span className="mt-2 block border-t border-ink-700 pt-1.5 text-[9px] uppercase tracking-[0.14em] text-zinc-600">
            Base gem data
          </span>
          <span className="block text-zinc-400">
            Minimum character level to use gem: {availability.requiredLevel}
          </span>
        </>
      )}
    </>
  );
}
