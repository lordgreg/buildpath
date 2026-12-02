import type { Poe2SavedBuild } from './savedBuilds.ts';

export function Poe2SavedBuildsPanel({
  builds,
  name,
  onNameChange,
  onSave,
  onLoad,
  onDelete,
}: {
  builds: readonly Poe2SavedBuild[];
  name: string;
  onNameChange: (value: string) => void;
  onSave: () => void;
  onLoad: (build: Poe2SavedBuild) => void;
  onDelete: (build: Poe2SavedBuild) => void;
}) {
  return (
    <section
      aria-labelledby="poe2-builds-heading"
      className="rounded-xl border border-ink-700 bg-ink-800/40 px-4 py-3"
    >
      <h2
        id="poe2-builds-heading"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
      >
        Saved PoE 2 builds
      </h2>
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
        Saved only in the PoE 2 storage scope. PoE 1 saved builds and folder
        handles are not read or changed.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          aria-label="PoE 2 build name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="Build name"
          className="min-w-0 flex-1 rounded border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-zinc-200"
        />
        <button
          type="button"
          onClick={onSave}
          className="rounded bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 transition-colors hover:bg-gold-300"
        >
          Save build
        </button>
      </div>
      {builds.length === 0 ? (
        <p className="mt-2 text-xs text-zinc-600">No PoE 2 builds are saved.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {builds.map((build) => (
            <li
              key={build.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-ink-700 bg-ink-900/40 px-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs text-zinc-200">{build.name}</p>
                <p className="text-[10px] text-zinc-600">
                  {build.updatedAt ?? build.createdAt}
                  {build.problem ? ` - ${build.problem}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => onLoad(build)}
                  disabled={build.state === null}
                  className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-300 transition-colors hover:border-ink-500 disabled:opacity-40"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(build)}
                  className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-400 transition-colors hover:border-ink-500"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
