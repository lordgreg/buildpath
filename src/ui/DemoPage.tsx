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
import { GameUnavailable, gameFromHash } from './gameRoute.tsx';

function latestBuilderHash(): string | null {
  try {
    return sessionStorage.getItem('filterpath:hash');
  } catch {
    return null;
  }
}

function Poe1DemoPage() {
  const [state, setState] = useState<WizardState>(() => {
    if (!window.location.hash) {
      const latest = latestBuilderHash();
      if (latest) return parseWizardHash(`#${latest}`);
    }
    return parseWizardHash(window.location.hash);
  });

  useEffect(() => {
    const apply = (hash: string) => {
      if (!hash) return;
      setState(parseWizardHash(`#${hash}`));
      if (window.location.hash.slice(1) !== hash) {
        window.history.replaceState(null, '', `#${hash}`);
      }
    };

    const channel =
      'BroadcastChannel' in window
        ? new BroadcastChannel('filterpath')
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
  }, []);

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

export default function DemoPage() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const game = gameFromHash(hash);
  if (game !== 'poe1') return <GameUnavailable game={game} />;
  return <Poe1DemoPage />;
}
