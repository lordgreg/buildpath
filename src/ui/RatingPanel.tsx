import type { BuildIndexEntry } from '../core/builds/types.ts';
import type {
  BuildMedal,
  BuildRatingEvidence,
  BuildRatingSummary,
  BuildRatings,
} from '../core/builds/ratings.ts';
import { SITE_NAME } from '../core/site.ts';
import {
  RATING_METHODOLOGY_URL,
  evidenceHeadline,
  ratingConfidenceLabel,
  ratingsView,
  ratingStatusLabel,
  ratingValueLabel,
  signOffLabel,
  type EvidenceTone,
  type RatingAxisView,
} from './ratingView.ts';

const MEDAL_STYLE: Record<BuildMedal, string> = {
  C: 'border-zinc-500/50 bg-zinc-500/10 text-zinc-300',
  B: 'border-sky-500/50 bg-sky-500/10 text-sky-300',
  A: 'border-gold-400/60 bg-gold-400/10 text-gold-200',
  S: 'border-emerald-400/60 bg-emerald-400/10 text-emerald-200',
  'S+': 'border-fuchsia-400/60 bg-fuchsia-400/10 text-fuchsia-200',
};

export function MedalBadge({ medal, small = false }: { medal: BuildMedal; small?: boolean }) {
  return (
    <span
      title={`${SITE_NAME} medal ${medal}. Derived from the four endgame axes; campaign leveling never changes it.`}
      className={`inline-flex items-center justify-center rounded-full border font-semibold tracking-wide ${
        MEDAL_STYLE[medal]
      } ${small ? 'h-7 min-w-7 px-1.5 text-[11px]' : 'h-12 min-w-12 px-2 text-lg'}`}
    >
      {medal}
    </span>
  );
}

type ChipTone = 'neutral' | 'emerald' | 'sky' | 'amber' | 'rose';

const CHIP_STYLE: Record<ChipTone, string> = {
  neutral: 'border-ink-600 bg-ink-900/60 text-zinc-400',
  emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  sky: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

function Chip({
  children,
  title,
  tone = 'neutral',
}: {
  children: string;
  title?: string;
  tone?: ChipTone;
}) {
  return (
    <span
      title={title}
      className={`rounded border px-1 py-0.5 text-[9px] uppercase tracking-wide ${CHIP_STYLE[tone]}`}
    >
      {children}
    </span>
  );
}

const EVIDENCE_TONE: Record<EvidenceTone, ChipTone> = {
  signed: 'emerald',
  'unproven-high': 'rose',
  legacy: 'amber',
  unmeasured: 'neutral',
  provisional: 'amber',
};

const STATUS_TITLE: Record<RatingAxisView['status'], string> = {
  VERIFIED: 'Reproducible evidence of this dimension settles the score, with a named sign-off.',
  REVIEWED: 'A named reviewer assessed this dimension from scoped evidence and signed it off.',
  ESTIMATED: 'Reasoned from mechanics or proxy data, with no representative gameplay evidence.',
  UNMEASURED: 'Not enough evidence to defend this score; the gap is recorded instead of invented.',
};

const STATUS_TONE: Record<RatingAxisView['status'], ChipTone> = {
  VERIFIED: 'emerald',
  REVIEWED: 'sky',
  ESTIMATED: 'amber',
  UNMEASURED: 'neutral',
};

function Bullets({ title, items, tone }: { title: string; items: string[]; tone?: 'amber' }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-2">
      <p className="text-[9px] uppercase tracking-[0.14em] text-zinc-600">{title}</p>
      <ul
        className={`mt-0.5 list-disc space-y-0.5 pl-4 text-[11px] leading-snug ${
          tone === 'amber' ? 'text-amber-200/80' : 'text-zinc-400'
        }`}
      >
        {items.map((item, index) => (
          <li key={`${title}-${index}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function AxisCard({ axis, campaign = false }: { axis: RatingAxisView; campaign?: boolean }) {
  const border = axis.unmeasured
    ? 'border-dashed border-ink-600 bg-ink-950/30'
    : axis.legacy
      ? 'border-amber-500/30 bg-amber-500/[0.04]'
      : axis.provisional
        ? 'border-amber-500/20 bg-ink-900/40'
        : 'border-ink-700 bg-ink-900/40';
  const valueTone = axis.unmeasured
    ? 'text-[10px] font-semibold uppercase tracking-wide text-zinc-500'
    : axis.provisional
      ? 'text-lg font-semibold text-amber-200'
      : 'text-lg font-semibold text-zinc-100';

  return (
    <article aria-labelledby={`rating-${axis.axis}`} className={`rounded-md border p-2.5 ${border}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4
            id={`rating-${axis.axis}`}
            className={campaign ? 'sr-only' : 'text-[11px] font-semibold text-zinc-300'}
          >
            {axis.label}
          </h4>
          <p className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-zinc-600">
            {campaign ? 'Acts 1–10 · campaign · not in the medal' : axis.scope}
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className={valueTone}>{ratingValueLabel(axis)}</span>
        </p>
      </div>

      {axis.unmeasured ? (
        <div
          aria-hidden="true"
          className="mt-1.5 h-1.5 rounded-full border border-dashed border-ink-600"
        />
      ) : (
        <div
          role="img"
          aria-label={`${axis.label}: ${axis.value} out of 10`}
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800"
        >
          <div
            className={`h-full rounded-full ${
              axis.provisional
                ? 'bg-gradient-to-r from-amber-500/70 to-amber-300/70'
                : 'bg-gradient-to-r from-gold-500 to-gold-300'
            }`}
            style={{ width: `${(axis.value ?? 0) * 10}%` }}
          />
        </div>
      )}

      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <Chip tone={STATUS_TONE[axis.status]} title={STATUS_TITLE[axis.status]}>
          {ratingStatusLabel(axis.status)}
        </Chip>
        {axis.confidence && (
          <Chip title="How directly the evidence supports this claim.">
            {ratingConfidenceLabel(axis.confidence) ?? ''}
          </Chip>
        )}
        {axis.legacy && (
          <Chip tone="rose" title="Carried from a pre-schema seed; no rationale or sign-off exists.">
            legacy number
          </Chip>
        )}
        {axis.provisional && !axis.legacy && !axis.unmeasured && (
          <Chip tone="amber" title="The score is estimated, or its review is unsigned or stale.">
            provisional
          </Chip>
        )}
        {axis.high && axis.provisional && (
          <Chip tone="rose" title="A 9/10 needs dimension-specific evidence, a comparator and a sign-off.">
            high score unproven
          </Chip>
        )}
        {axis.signOff === 'signed' && (
          <Chip tone="emerald" title="A named reviewer accepted this score at a recorded revision.">
            {signOffLabel(axis.signOff)}
          </Chip>
        )}
        {axis.signOff === 'stale' && (
          <Chip tone="rose" title="A score, rationale or cited fact changed after the review.">
            {signOffLabel(axis.signOff)}
          </Chip>
        )}
        {axis.signOff === 'missing' && !axis.legacy && (
          <Chip tone="neutral" title="No named reviewer has accepted this score.">
            unsigned
          </Chip>
        )}
      </div>

      {axis.rationale ? (
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-300">{axis.rationale}</p>
      ) : (
        <p
          className={`mt-2 text-[11px] leading-relaxed ${
            axis.gap ? 'text-amber-200/90' : 'text-zinc-500'
          }`}
        >
          {axis.gap ??
            (axis.unmeasured
              ? 'No score has been recorded for this axis.'
              : 'No rationale is included in this summary.')}
        </p>
      )}

      <Bullets title="Evidence" items={axis.evidence} />
      <Bullets title="Limitations" items={axis.limitations} tone="amber" />

      {axis.comparator && (
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
          Comparator
          {axis.comparator.build ? (
            <>
              {': '}
              <a
                href={`./build.html#build=${axis.comparator.build}`}
                className="text-zinc-200 underline-offset-2 hover:underline"
              >
                {axis.comparator.build}
              </a>
            </>
          ) : null}
          {` · ${axis.comparator.stage}: `}
          {axis.comparator.comparison}
        </p>
      )}

      {axis.facts.length > 0 && (
        <p className="mt-1.5 text-[9px] leading-snug text-zinc-600">
          Facts cited: <code>{axis.facts.join(' · ')}</code>
        </p>
      )}

      <p className="mt-2 border-t border-ink-700/60 pt-1.5 text-[9px] leading-snug text-zinc-600">
        {axis.signOff === 'signed' && axis.signedBy
          ? `Signed off by ${axis.signedBy}${axis.signedAt ? ` · ${axis.signedAt.slice(0, 10)}` : ''}`
          : axis.signOff === 'stale'
            ? 'Sign-off stale: re-review required before this score can be presented as evidence.'
            : axis.legacy
              ? 'Legacy number: no evidence record or sign-off.'
              : 'No reviewer sign-off.'}
        {axis.claimHash && axis.signOff !== 'missing' ? ` · claim ${axis.claimHash}` : ''}
      </p>
    </article>
  );
}

/** The catalogue's compact endgame row plus the separate Acts 1–10 campaign line. */
export function CatalogueRatings({
  entry,
  compact = false,
}: {
  entry: BuildIndexEntry;
  compact?: boolean;
}) {
  const view = ratingsView(entry);
  if (!view) return null;
  const headline = evidenceHeadline(view);
  return (
    <div
      role="group"
      aria-label="Editorial ratings"
      className={compact ? 'mt-1' : 'mt-3 border-t border-ink-700 pt-2.5'}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
        <span className="text-[9px] uppercase tracking-[0.14em] text-zinc-600">Endgame</span>
        {view.endgame.map((axis) => (
          <CompactAxis key={axis.axis} axis={axis} />
        ))}
        <Chip tone={EVIDENCE_TONE[headline.tone]} title={headline.title}>
          {headline.label}
        </Chip>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[11px]">
        <span className="text-[9px] uppercase tracking-[0.14em] text-zinc-600">Campaign</span>
        <span className="text-[10px] text-zinc-500">Acts 1–10</span>
        <CompactAxis axis={view.leveling} label={false} />
      </div>
    </div>
  );
}

function CompactAxis({ axis, label = true }: { axis: RatingAxisView; label?: boolean }) {
  const status = ratingStatusLabel(axis.status).toLowerCase();
  const qualifiers = axis.unmeasured
    ? ''
    : `, ${status}${axis.provisional ? ', provisional' : ''}${axis.legacy ? ', legacy' : ''}`;
  return (
    <span
      className="inline-flex items-baseline gap-1"
      title={`${axis.label}: ${
        axis.unmeasured ? status : `${axis.value} of 10${qualifiers}`
      }`}
    >
      {label && <span className="text-zinc-600">{axis.shortLabel}</span>}
      {axis.unmeasured ? (
        <span className="rounded border border-dashed border-ink-600 px-1 text-[10px] italic text-zinc-500">
          Unmeasured
        </span>
      ) : (
        <span
          className={
            axis.high && axis.provisional
              ? 'font-semibold text-amber-200'
              : axis.provisional
                ? 'text-zinc-300'
                : 'text-zinc-100'
          }
        >
          {axis.value}
          {axis.provisional && (
            <span aria-hidden="true" className="text-amber-300">
              †
            </span>
          )}
        </span>
      )}
      {qualifiers && <span className="sr-only">{qualifiers}</span>}
    </span>
  );
}

export default function RatingPanel({
  ratings,
  medal,
  ratingSummary,
  ratingEvidence,
}: {
  ratings: BuildRatings;
  medal?: BuildMedal;
  ratingSummary?: BuildRatingSummary;
  ratingEvidence?: BuildRatingEvidence;
}) {
  const view = ratingsView({ ratings, ratingSummary, ratingEvidence });
  if (!view) return null;

  return (
    <section aria-labelledby="ratings" className="rounded-lg border border-ink-700 bg-ink-900/40 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h3
            id="ratings"
            className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500"
          >
            Ratings
          </h3>
          <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-500">
            Editorial 1–10; 10 is best. 5 is average, 8 very good, 9 excellent (needs a
            comparator) and 10 exceptional. Cost is inverted: 10 is cheapest.
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">
            These are editorial claims, not PoB gate results. Campaign leveling has its own
            scale and never changes the medal.{' '}
            <a
              href={RATING_METHODOLOGY_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline"
            >
              Rating methodology
            </a>
            .
          </p>
        </div>
        {medal && (
          <div className="text-center">
            <MedalBadge medal={medal} />
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-zinc-600">medal</p>
          </div>
        )}
      </div>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {view.endgame.map((axis) => (
          <li key={axis.axis}>
            <AxisCard axis={axis} />
          </li>
        ))}
      </ul>

      <div className="mt-4 border-t border-ink-700 pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Campaign leveling
          </h4>
          <p className="text-[9px] uppercase tracking-[0.14em] text-zinc-600">
            Acts 1–10 · separate from the medal
          </p>
        </div>
        <div className="mt-2">
          <AxisCard axis={view.leveling} campaign />
        </div>
      </div>
    </section>
  );
}