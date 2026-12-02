import {
  poe2EconomyFreshness,
  type Poe2EconomySnapshot,
} from './economy.ts';

export function Poe2EconomyPanel({
  economy,
  now,
}: {
  economy: Poe2EconomySnapshot | null;
  now?: number;
}) {
  if (!economy) {
    return (
      <section
        aria-labelledby="poe2-economy-heading"
        className="rounded-xl border border-amber-500/40 bg-ink-800/40 px-4 py-3"
      >
        <h2
          id="poe2-economy-heading"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
        >
          PoE 2 economy
        </h2>
        <p className="mt-2 text-[11px] leading-relaxed text-amber-300">
          The committed PoE 2 economy snapshot could not be read. Currency
          tiers are unavailable; the builder and filters still work.
        </p>
      </section>
    );
  }
  const freshness = poe2EconomyFreshness(economy, now);
  const currencyCount = Object.keys(economy.tiers.currency).length;
  return (
    <section
      aria-labelledby="poe2-economy-heading"
      className="rounded-xl border border-ink-700 bg-ink-800/40 px-4 py-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="poe2-economy-heading"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
        >
          PoE 2 economy
        </h2>
        <span className="text-[11px] text-zinc-500">
          {currencyCount} currency entries
        </span>
      </div>
      <p className="mt-2 text-sm text-zinc-200">
        League:{' '}
        <span className="font-medium text-white">{economy.league.name}</span>
      </p>
      <p
        className={
          freshness.stale
            ? 'mt-1 text-[11px] leading-relaxed text-amber-300'
            : 'mt-1 text-[11px] leading-relaxed text-zinc-500'
        }
      >
        {freshness.notice}
      </p>
      <p className="mt-1 text-[10px] text-zinc-600">
        Source: {economy.source}. PoE 1 economy data is separate and unchanged.
      </p>
    </section>
  );
}
