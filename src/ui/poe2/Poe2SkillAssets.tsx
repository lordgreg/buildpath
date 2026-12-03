import AssetPlaceholder from '../assets/AssetPlaceholder.tsx';

const placeholder = {
  game: 'poe2',
  entityType: 'skill',
  alt: 'Synthetic placeholder — not official PoE 2 gem artwork',
  accessibleLabel: 'Synthetic placeholder — not official PoE 2 gem artwork',
} as const;

function GemPlaceholder() {
  return (
    <span className="inline-flex h-6 w-6 shrink-0 align-middle">
      <AssetPlaceholder descriptor={placeholder} />
    </span>
  );
}

export default function Poe2SkillAssets({
  name,
  supports,
}: {
  name: string;
  supports: readonly string[];
}) {
  return (
    <div>
      <p className="inline-flex items-center gap-1 font-medium text-zinc-100">
        <GemPlaceholder />
        {name}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-zinc-400">
      {supports.length ? (
        <>
          <span aria-hidden>·</span>
          {supports.map((support, index) => (
            <span key={`${support}-${index}`} className="inline-flex items-center gap-1">
              <GemPlaceholder />
              {support}
              {index < supports.length - 1 && <span aria-hidden>·</span>}
            </span>
          ))}
        </>
      ) : <span>· No supports listed</span>}
      </p>
    </div>
  );
}
