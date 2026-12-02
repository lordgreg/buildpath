# Development

This page covers local setup, common scripts, build-pipeline prerequisites, and repository conventions.

## Local setup

```bash
npm install
npm run dev        # http://localhost:5173/
npm test           # compile presets + builds and run unit + audit tests
npm run typecheck  # tsc -b
npm run build      # presets:build + builds:build + tsc -b + vite build
```

All tests and site builds run offline against committed generated data.

## Data and preset scripts

```bash
npm run presets:build        # compile PoE 1 YAML presets -> src/generated/presets.json
npm run presets:build:poe2   # compile PoE 2 YAML presets
npm run extract:repoe        # refresh PoE 1 base types from pinned RePoE export
npm run extract:repoe:poe2   # refresh PoE 2 base types
npm run economy:refresh      # refresh PoE 1 poe.ninja economy tiers
npm run economy:refresh:poe2 # refresh PoE 2 economy tiers
npm run meta:add             # append or edit a league meta snapshot manually
```

## Build verification pipeline

Compiling build YAML (`npm run builds:build`) runs offline in Node. Running PoB measurements additionally requires a pinned Path of Building checkout at `.cache/pob/src`, LuaJIT, and `lua-utf8`:

```bash
npm run builds:build          # validate src/builds/*.yaml -> src/generated/builds/
npm run builds:patch-facts    # hash pinned tree and gem data
npm run builds:calibrate:pool # must-pass + must-fail gate calibration
npm run builds:verify:pool    # measure checkpoints against PoB gates
npm run builds:no-flasks:pool # measure same trees with all flasks disabled
npm run builds:check:pool     # confirm published PoB codes load with matching counts
npm run builds:sign -- --build <id> --section summary --by "name"
```

Every pipeline script takes `.cache/builds/pipeline.lock` (a PID lock file) so `src/generated/builds/` has only one writer at a time. A pooled run holds the lock once across all child workers.

## Coding conventions

- **Framework boundary** — `src/core/` must not import React.
- **ASCII-only deterministic filters** — LF line endings, stable ordering, and no unique item names in `BaseType` conditions.
- **Stable guide step IDs** — authored step IDs are never generated from triggers; no step-id aliases or URL fallbacks.
- **Gem attribute legality** — every enabled gem must meet Str/Dex/Int requirements; [`src/builds/config/gem-attribute-exceptions.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/src/builds/config/gem-attribute-exceptions.yaml) can only shrink.
- **Conventional Commits** — use `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`; keep unrelated changes in separate commits.

## Where to look

| Task | Starting path |
|---|---|
| Presets, families, ascendancies | [`src/presets/`](https://github.com/lordgreg/exilefoundry/tree/master/src/presets) |
| Build seeds and gear/gate configs | [`src/builds/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds), [`scripts/builds/gates.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/scripts/builds/gates.yaml) |
| Guide steps and tree routing | [`src/core/builds/steps.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/builds/steps.ts), [`src/core/builds/tree-route.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/builds/tree-route.ts) |
| Filter emission and matching | [`src/core/filter/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/filter), [`src/core/preview/match.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/preview/match.ts) |
| Custom rules and share codes | [`src/core/rules/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/rules), [`src/core/share/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/share) |
| Game capability contracts | [`src/core/games/capabilities.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/games/capabilities.ts) |
| Behaviour audit | [`src/core/audit/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/audit) |
| UI pages and folder sync | [`src/ui/`](https://github.com/lordgreg/exilefoundry/tree/master/src/ui), [`src/sync/`](https://github.com/lordgreg/exilefoundry/tree/master/src/sync) |
