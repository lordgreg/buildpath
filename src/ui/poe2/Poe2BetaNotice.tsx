import type { Poe2BetaNotice } from './beta.ts';

export function Poe2BetaNoticePanel({ notice }: { notice: Poe2BetaNotice }) {
  return (
    <section
      role="note"
      aria-label="PoE 2 beta notice"
      className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
    >
      <h2 className="text-sm font-semibold text-amber-200">{notice.title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
        {notice.summary}
      </p>
      <p className="mt-2 text-xs font-medium text-amber-200">
        {notice.guide.message}
      </p>
      {notice.target && (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-100/70">
          Validation reference: target client {notice.target.clientTag} (Steam
          build {notice.target.steamBuildId}) paired with data export{' '}
          {notice.target.dataExport}. Release equivalence is{' '}
          {notice.target.releaseEquivalenceProven ? 'proven' : 'not proven'}.
        </p>
      )}
      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-medium text-amber-200">
          Assumed and disabled capabilities ({notice.assumptions.length} assumed,{' '}
          {notice.disabled.length} disabled)
        </summary>
        <ul className="mt-2 space-y-1.5 pl-4 text-[11px] leading-relaxed text-amber-100/80">
          {notice.assumptions.map((capability) => (
            <li key={capability.id}>
              <span className="font-medium text-amber-100">{capability.id}</span>
              : {capability.assumption}
            </li>
          ))}
        </ul>
        {notice.disabled.length > 0 && (
          <p className="mt-2 text-[11px] text-amber-100/70">
            Disabled on the beta channel:{' '}
            {notice.disabled.join(', ')}.
          </p>
        )}
      </details>
    </section>
  );
}
