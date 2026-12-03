import { useEffect, useState } from 'react';
import buildIndex from '../../generated/poe2/builds/index.json';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { RATING_METHODOLOGY_URL } from '../ratingView.ts';
import {
  POE2_PRODUCTION_VERSION,
  selectVerifiedPoe2Builds,
  type Poe2BuildArtifact,
  type Poe2BuildIndex,
  type Poe2CatalogueResult,
} from '../../poe2/builds/catalogue.ts';
import Poe2SkillAssets from './Poe2SkillAssets.tsx';
import {
  Poe2StageSelector,
  Poe2StagePanel,
  Poe2TreeComparison,
} from './Poe2GuideStage.tsx';
import { validateDraftGuideEvidence } from '../../poe2/builds/draft-evidence.ts';

const generatedArtifacts = import.meta.glob('../../generated/poe2/builds/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const files = Object.fromEntries(
  Object.entries(generatedArtifacts)
    .filter(([path]) => !path.endsWith('/index.json'))
    .map(([path, value]) => [path.slice(path.lastIndexOf('/') + 1), value]),
);

const localDraftBuildId = import.meta.env.DEV ? 'spark-sorceress-chronomancer-draft' : '';
const emptyCatalogue: Poe2CatalogueResult = { builds: [], rejected: [] };
const equipmentSlotNames: Record<string, string> = {
  helmet: 'Helmet',
  bodyArmour: 'Body armour',
  gloves: 'Gloves',
  boots: 'Boots',
  belt: 'Belt',
  amulet: 'Amulet',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
  weaponSet1MainHand: 'Weapon set 1 · Main hand',
  weaponSet1OffHand: 'Weapon set 1 · Off hand',
  weaponSet2MainHand: 'Weapon set 2 · Main hand',
  weaponSet2OffHand: 'Weapon set 2 · Off hand',
};

export function parsePoe2GuideHash(hash: string): { buildId: string | null; anchorId: string | null } {
  const parts = hash.replace(/^#/, '').split('&').filter(Boolean);
  const buildPart = parts.find((part) => part.startsWith('build='));
  const anchorPart = parts.find((part) => !part.startsWith('build='));
  const decode = (value: string | undefined) => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  };
  return {
    buildId: decode(buildPart?.slice('build='.length)),
    anchorId: decode(anchorPart),
  };
}

export function guideAnchorHash(buildId: string, anchorId: string): string {
  return `#${encodeURIComponent(anchorId)}&build=${encodeURIComponent(buildId)}`;
}

export function SkillSection({
  skills,
}: {
  skills: Poe2BuildArtifact['skills'];
}) {
  return (
    <section aria-labelledby="skills-heading">
      <h2 id="skills-heading" className="text-xl font-semibold text-white">Skills and supports</h2>
      <p className="mt-1 text-xs text-zinc-500">
        Icons are synthetic placeholders, not official PoE 2 gem artwork.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {skills.map((skill, index) => (
          <li key={`${skill.name}-${index}`} className="rounded border border-ink-700 p-3">
            <Poe2SkillAssets skill={skill} />
            {skill.notes && <p className="mt-2 text-xs text-zinc-400">{skill.notes}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Poe2BuildLoadout = Pick<Poe2BuildArtifact, 'spirit' | 'charms' | 'weaponSets' | 'equipment' | 'requirements'>;

export function BuildLoadout({ build }: { build: Poe2BuildLoadout }) {
  const { spirit, charms, weaponSets, equipment, requirements } = build;
  const hasRequirements = requirements.attributes.length > 0 || requirements.resources.length > 0;
  return (
    <section aria-label="Build loadout" className="space-y-5">
      <section aria-labelledby="spirit-heading" className="rounded-lg border border-ink-700 p-4">
        <h2 id="spirit-heading" className="text-xl font-semibold text-white">Spirit</h2>
        <p className="mt-2 text-sm text-zinc-200">{spirit.enabled ? 'Enabled' : 'Disabled'}</p>
        {spirit.allocationNotes && <p className="mt-1 text-sm text-zinc-400">{spirit.allocationNotes}</p>}
      </section>

      {weaponSets.length > 0 && (
        <section aria-labelledby="weapon-sets-heading">
          <h2 id="weapon-sets-heading" className="text-xl font-semibold text-white">Weapon sets</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {weaponSets.map((set) => (
              <li key={set.set} className="rounded border border-ink-700 p-3">
                <h3 className="font-medium text-white">Weapon set {set.set}</h3>
                <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-zinc-500">Main hand</dt><dd className="text-zinc-200">{set.mainHand ?? 'Not specified'}</dd></div>
                  <div><dt className="text-xs text-zinc-500">Off hand</dt><dd className="text-zinc-200">{set.offHand ?? 'Not specified'}</dd></div>
                </dl>
                {set.notes && <p className="mt-2 text-sm text-zinc-400">{set.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {equipment.length > 0 && (
        <section aria-labelledby="equipment-heading">
          <h2 id="equipment-heading" className="text-xl font-semibold text-white">Equipment</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {equipment.map((item, index) => (
              <li key={`${item.slot}-${index}`} className="rounded border border-ink-700 p-3">
                <span className="text-xs text-zinc-500">{equipmentSlotNames[item.slot] ?? item.slot}</span>
                <p className="text-sm text-zinc-200">{item.item}</p>
                {'notes' in item && item.notes && <p className="mt-1 text-xs text-zinc-400">{item.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {charms.length > 0 && (
        <section aria-labelledby="charms-heading">
          <h2 id="charms-heading" className="text-xl font-semibold text-white">Charms</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {charms.map((charm) => (
              <li key={charm.slot} className="rounded border border-ink-700 p-3">
                <span className="text-xs text-zinc-500">Charm slot {charm.slot}</span>
                <p className="text-sm text-zinc-200">{charm.item}</p>
                {charm.notes && <p className="mt-1 text-xs text-zinc-400">{charm.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasRequirements && (
        <section aria-labelledby="requirements-heading">
          <h2 id="requirements-heading" className="text-xl font-semibold text-white">Authored requirements</h2>
          <p className="mt-1 text-xs text-zinc-500">Guide annotations, separate from measured checkpoint values.</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            {requirements.attributes.map((requirement, index) => (
              <div key={`attribute-${index}`} className="rounded border border-ink-700 p-3">
                <dt className="text-xs capitalize text-zinc-500">{requirement.attribute} · {requirement.appliesTo}</dt>
                <dd className="text-sm text-zinc-200">{requirement.amount}</dd>
                {requirement.notes && <p className="mt-1 text-xs text-zinc-400">{requirement.notes}</p>}
              </div>
            ))}
            {requirements.resources.map((requirement, index) => (
              <div key={`resource-${index}`} className="rounded border border-ink-700 p-3">
                <dt className="text-xs text-zinc-500">{requirement.resource} · {requirement.appliesTo}</dt>
                <dd className="text-sm text-zinc-200">{requirement.amount}</dd>
                {requirement.notes && <p className="mt-1 text-xs text-zinc-400">{requirement.notes}</p>}
              </div>
            ))}
          </dl>
        </section>
      )}
    </section>
  );
}

export function BuildGuide({ build }: { build: Poe2BuildArtifact }) {
  const steps = [...build.progression].sort((a, b) => a.order - b.order);
  const checkpointsById = new Map(
    build.evidence.checkpoints.map((checkpoint) => [checkpoint.id, checkpoint]),
  );
  const [selectedStageId, setSelectedStageId] = useState(() => steps[0]?.id ?? '');
  const selectedStep = steps.find((step) => step.id === selectedStageId);
  const comparableCheckpoints = build.evidence.checkpoints.filter(
    (checkpoint) => Array.isArray(checkpoint.allocatedNodeIds),
  );
  const [comparison, setComparison] = useState(() => ({
    first: comparableCheckpoints[0]?.id ?? '',
    second: comparableCheckpoints[1]?.id ?? comparableCheckpoints[0]?.id ?? '',
  }));
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8">
      <a href="./poe2-builds.html" className="text-sm text-gold-300 hover:text-gold-100">← PoE 2 Guides</a>
      <header>
        <PageHeading
          eyebrow={`PoE 2 ${build.gameVersion} / ${build.class}${build.ascendancy ? ` / ${build.ascendancy}` : ''}`}
          title={build.name}
          description={`${build.evidence.status === 'draft' ? 'Candidate codes use' : 'Measured by'} PoB2 ${build.evidence.pobVersion}. Calculator results are not gameplay ratings.`}
        />
        {build.evidence.status === 'draft' && (
          <p role="status" className="mt-2 text-sm text-amber-300">
            Uncalibrated draft · local review only · not in the verified catalogue
          </p>
        )}
      </header>

      <section aria-labelledby="progression-heading">
        <h2 id="progression-heading" className="text-xl font-semibold text-white">Progression</h2>
        <Poe2StageSelector
          steps={steps}
          selectedId={selectedStageId}
          onSelect={setSelectedStageId}
        />
        <ol className="mt-4 space-y-3">
          {steps.map((step) => (
            <li key={step.id} id={`step-${step.id}`} className="scroll-mt-24 border-l-2 border-gold-500/50 pl-4">
              <h3 className="font-medium text-white">{step.trigger}</h3>
            </li>
          ))}
        </ol>
        {selectedStep && (
          <Poe2StagePanel
            key={selectedStep.id}
            step={selectedStep}
            progression={steps}
            checkpoint={checkpointsById.get(selectedStep.id)}
            requirements={build.requirements}
          />
        )}
      </section>

      <section aria-labelledby="tree-comparison-heading" className="space-y-4">
        <h2 id="tree-comparison-heading" className="text-xl font-semibold text-white">Passive tree progression</h2>
        <Poe2TreeComparison
          checkpoints={build.evidence.checkpoints}
          firstId={comparison.first}
          secondId={comparison.second}
          onChange={(next) => setComparison(next)}
        />
      </section>

      <aside className="rounded-lg border border-ink-700 bg-ink-900/30 p-4 text-sm text-zinc-400">
        Supported scope: PoE 2 0.5.0 and PoB2 v0.23.1. No claim is made for later patches, quest
        availability, actual item drops or gameplay performance. Ratings are separate from PoB gates.{' '}
        <a
          href={RATING_METHODOLOGY_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="text-zinc-300 underline-offset-2 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          Read the rating methodology <span className="sr-only">(opens in a new tab)</span>
        </a>
        .
      </aside>
    </main>
  );
}

export default function Poe2GuidesPage() {
  const [route, setRoute] = useState(() => parsePoe2GuideHash(window.location.hash));
  const [catalogue, setCatalogue] = useState(emptyCatalogue);
  const [localDraftBuild, setLocalDraftBuild] = useState<Poe2BuildArtifact>();
  const [draftError, setDraftError] = useState('');
  const builds = catalogue.builds;
  const selected = builds.find((build) => build.id === route.buildId) ??
    (route.buildId === localDraftBuildId
      ? localDraftBuild
      : undefined);
  useEffect(() => {
    if (!import.meta.env.DEV || route.buildId !== localDraftBuildId) {
      setLocalDraftBuild(undefined);
      return;
    }
    let active = true;
    setDraftError('');
    void Promise.all([
      import('../../poe2/builds/seeds/spark-sorceress-chronomancer-draft.json'),
      import('../../poe2/builds/verification/spark-sorceress-chronomancer-draft.json'),
      import('../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json'),
      import('../../poe2/builds/seeds/spark-sorceress-chronomancer-draft.json?raw'),
      import('../../poe2/builds/verification/spark-sorceress-chronomancer-draft.json?raw'),
      import('../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json?raw'),
    ]).then(async ([seed, report, input, rawSeed, rawReport, rawInput]) => {
      const result = await validateDraftGuideEvidence(
        seed.default, report.default, input.default,
        rawSeed.default, rawReport.default, rawInput.default, buildIndex.patchHash,
      );
      if (!active) return;
      if (result.ok) setLocalDraftBuild(result.build);
      else setDraftError(result.reason);
    }).catch(() => {
      if (active) setDraftError('Local draft evidence could not be loaded. The draft guide is hidden.');
    });
    return () => { active = false; };
  }, [route.buildId]);
  useEffect(() => {
    let active = true;
    void selectVerifiedPoe2Builds(buildIndex as unknown as Poe2BuildIndex, files)
      .then((result) => { if (active) setCatalogue(result); });
    const update = () => setRoute(parsePoe2GuideHash(window.location.hash));
    window.addEventListener('hashchange', update);
    return () => {
      active = false;
      window.removeEventListener('hashchange', update);
    };
  }, []);
  useEffect(() => {
    if (selected && route.anchorId) {
      document.getElementById(route.anchorId)?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selected, route.anchorId]);

  return (
    <>
      <SiteHeader active="poe2builds" game="poe2" />
      {selected ? <BuildGuide key={selected.id} build={selected} /> : (
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <PageHeading
            eyebrow="Scoped verified catalogue"
            title="Path of Exile 2 Guides"
            description={`Measurements use PoB2 v0.23.1 for PoE 2 ${POE2_PRODUCTION_VERSION}. Guides are limited to the eight classes and supported mechanics in that pinned data set.`}
          />
          {draftError && route.buildId === localDraftBuildId && (
            <p role="alert" className="mt-5 rounded border border-rose-700/50 p-3 text-sm text-rose-200">
              {draftError}
            </p>
          )}
          {catalogue.rejected.length > 0 && (
            <p role="alert" className="mt-5 rounded border border-rose-700/50 p-3 text-sm text-rose-200">
              Some catalogue entries were excluded because their evidence or pin did not match.
            </p>
          )}
          {builds.length === 0 ? (
            <section className="mt-8 rounded-xl border border-ink-700 bg-ink-900/40 p-6">
              <h2 className="text-lg font-semibold text-white">No verified PoE 2 guides are published yet.</h2>
              <p className="mt-2 text-sm text-zinc-400">
                Drafts stay hidden until every checkpoint passes, the exported PoB2 code reloads,
                and independent review and rating evidence are recorded.
              </p>
            </section>
          ) : (
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {builds.map((build) => (
                <li key={build.id} className="rounded-xl border border-ink-700 bg-ink-900/40 p-5">
                  <p className="text-xs text-zinc-500">{build.class}{build.ascendancy ? ` / ${build.ascendancy}` : ''}</p>
                  <a href={`#build=${encodeURIComponent(build.id)}`}
                    className="mt-1 block text-xl font-semibold text-white underline-offset-4 hover:underline">
                    {build.name}
                  </a>
                  <p className="mt-2 text-sm text-zinc-400">
                    {build.skills.map((skill) => skill.name).join(' · ')}
                  </p>
                  <p className="mt-3 text-xs text-emerald-300">
                    {build.evidence.checkpoints.length} measured checkpoints passed
                  </p>
                </li>
              ))}
            </ul>
          )}
        </main>
      )}
      <SiteFooter />
    </>
  );
}
