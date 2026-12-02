import { useEffect, useMemo, useState } from 'react';
import { poe1 } from '../core/games/poe1.ts';
import { configKey } from '../core/rules/key.ts';
import { APP_VERSION } from '../version.ts';
import { loadCustomRules } from './rules/storage.ts';
import {
  asSelected,
  parseWizardHash,
  wizardHash,
  type WizardState,
} from './wizardState.ts';
import LootSimulator from './demo/LootSimulator.tsx';
import Poe2ClipboardView from './demo/poe2/Poe2ClipboardView.tsx';
import { POE2_LOCAL_CANDIDATE } from './poe2/availability.ts';
import {
  POE2_LOCAL_CATALOGUE,
  POE2_LOCAL_CATALOGUE_IDS,
  compileLocalPoe2Filter,
} from './poe2/localCandidate.ts';
import { defaultPoe2State } from './poe2/catalogue.ts';
import type { Poe2CandidateState } from './poe2/candidateState.ts';
import {
  classifyHashRoute,
  GameUnavailable,
  gameFromHash,
  useHashRoute,
  type HashRoute,
} from './gameRoute.tsx';
import { buildSessionChannel, liveHashStorageKey } from './sessionKeys.ts';

function latestBuilderHash(): string | null {
  try {
    return sessionStorage.getItem(liveHashStorageKey('poe1'));
  } catch {
    return null;
  }
}

function Poe1DemoPage({ route }: { route: Extract<HashRoute, { status: 'ready' }> }) {
  const [state, setState] = useState<WizardState>(() => {
    return parseWizardHash(window.location.hash);
  });

  useEffect(() => {
    const apply = async (hash: string) => {
      if (!hash || gameFromHash(`#${hash}`) !== 'poe1') return;
      const currentHash = window.location.hash;
      const target = await classifyHashRoute(`#${hash}`);
      if (
        target.status !== 'ready' ||
        new URLSearchParams(hash).has('code') ||
        window.location.hash !== currentHash
      ) return;
      const current = await classifyHashRoute(currentHash);
      if (current.status !== 'ready' || window.location.hash !== currentHash) return;
      setState(parseWizardHash(`#${hash}`));
      if (window.location.hash.slice(1) !== hash) {
        window.history.replaceState(null, '', `#${hash}`);
      }
    };
    if (!route.hash && !window.location.hash) {
      const latest = latestBuilderHash();
      if (latest) void apply(latest);
    }

    const channel =
      'BroadcastChannel' in window
        ? new BroadcastChannel(buildSessionChannel('poe1'))
        : null;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; hash?: string };
      if (data?.type === 'state' && typeof data.hash === 'string') {
        apply(data.hash);
      }
    };
    channel?.addEventListener('message', onMessage);

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const latest = latestBuilderHash();
      if (latest) apply(latest);
    };

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const latest = latestBuilderHash();
      if (latest && window.location.hash.slice(1) !== latest) apply(latest);
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      channel?.removeEventListener('message', onMessage);
      channel?.close();
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [route.hash]);

  const customRules = useMemo(() => {
    if (state.mode === 'start') return [];
    return loadCustomRules(configKey(asSelected(state)));
  }, [state]);

  const filter = useMemo(
    () =>
      state.mode === 'start'
        ? null
        : poe1.generate({
            selection: asSelected(state),
            phase: state.phase,
            strictness: state.strictness,
            theme: state.theme,
            sections: state.sections,
            version: APP_VERSION,
            customRules,
            buildName: state.name,
          }),
    [state, customRules],
  );

  if (!filter) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-4 px-6">
        <h1 className="text-2xl font-semibold text-white">
          No filter selected
        </h1>
        <p className="text-sm text-zinc-400">
          Pick how you want to build a filter first, then the loot simulator
          shows what it would label.
        </p>
        <a
          href="./filter.html"
          className="rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950"
        >
          Open the builder
        </a>
      </main>
    );
  }

  return (
    <LootSimulator
      rules={filter.rules}
      label={`${filter.archetype.name} - ${filter.archetype.verifiedFor}`}
      fileName={filter.fileName}
      builderHash={wizardHash(state)}
    />
  );
}

function Poe2DemoPage({
  state,
  rules = [],
}: {
  state?: Poe2CandidateState;
  rules?: readonly Record<string, unknown>[];
}) {
  if (!POE2_LOCAL_CATALOGUE) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl items-center px-6">
        <p className="text-sm text-red-300">
          The local PoE 2 starter catalogue is unavailable.
        </p>
      </main>
    );
  }
  const compiled = compileLocalPoe2Filter({
    state: state ?? defaultPoe2State(POE2_LOCAL_CATALOGUE),
    rules,
  });
  if (compiled.ok === false) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl items-center px-6">
        <p className="text-sm text-red-300">
          The local PoE 2 preview could not compile: {compiled.diagnostics[0]?.message}
        </p>
      </main>
    );
  }
  return <Poe2ClipboardView evaluator={compiled.evaluate} />;
}

export default function DemoPage() {
  const route = useHashRoute(
    POE2_LOCAL_CANDIDATE
      ? { enabled: true, catalogue: POE2_LOCAL_CATALOGUE_IDS }
      : undefined,
  );
  if (route.status === 'pending') {
    return <main className="min-h-dvh bg-ink-950" aria-busy="true" />;
  }
  if (route.status === 'candidate') {
    return (
      <Poe2DemoPage
        state={route.state}
        rules={route.payload?.customRules ?? route.payload?.rules}
      />
    );
  }
  if (route.status === 'unavailable') {
    return <GameUnavailable game={route.game} />;
  }
  return <Poe1DemoPage key={route.hash} route={route} />;
}
