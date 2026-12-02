# Validation and evidence

ExileFoundry treats verification evidence as a committed, reproducible build artefact rather than a one-time claim. Every gate threshold, calibration run, patch hash, and drop-matching audit is recorded in the repository.

## Gate calibration in both directions

Gate thresholds in [`scripts/builds/gates.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/scripts/builds/gates.yaml) are regression-tested in both directions and committed in [`src/generated/builds/calibration.json`](https://github.com/lordgreg/exilefoundry/blob/master/src/generated/builds/calibration.json):

- **Must-pass observations** — every published build is measured across all six bands using the same gear synthesiser so trade-geared builds cannot trivially pass early SSF gates. A failure here indicates a gate is too strict or a build regressed.
- **Must-fail fixtures** — deliberate failure cases (such as uncapped resistances at `maps-red`, an `until-68` tree at T16, no sustain, a 4-link at T16, missing defensive layers, or zero-damage link swaps) must fail the gates. A pass here indicates a gate is too loose.

Numeric comparisons use explicit tolerances: integers must match exactly, and percentages allow a ±1% tolerance.

## Patch-fact delisting and 72-hour league gate

The `builds:patch-facts` step hashes the pinned Path of Building tree and gem data into `patch-facts.json`. When pinned game data moves, builds with stale patch hashes or stale signed prose facts are delisted from the verified catalogue (`src/generated/builds/index.json`) until re-verified and re-signed.

PoE 2 records its independent tree/gem hashes in `src/generated/poe2/builds/patch-facts.json`. Each PoE 2 verification report and catalogue index binds to that patch hash; changing PoE 2 facts rejects stale evidence without changing the PoE 1 catalogue. Run `npm run builds:patch-facts:poe2` against the clean pinned checkout in `POB2_SOURCE`.

The shared `builds:*` lifecycle dispatcher accepts `--game=poe2` for operations that have an approved PoE 2 implementation. Unsupported PoE 2 operations fail explicitly; they never fall through to PoE 1.

In addition, the publisher enforces a 72-hour age gate at the start of a new league so unverified early-league assumptions are not published prematurely.

## PoB code read-back, no-flasks, and ablation

- **PoB code check (`builds:check`)** — every published Path of Building code is loaded back into the pinned headless oracle to confirm that passive count, gear, gems, and measured values match the build JSON.
- **Gem attribute legality** — the oracle reports every enabled gem's Str/Dex/Int requirements against the character's attributes; `builds:verify` fails any checkpoint with an unwaived shortfall.
- **No-flask validation (`builds:no-flasks`)** — re-measures the same trees with all flasks disabled and commits the report, making flask-inflated defences visible.
- **Leave-one-out ablation** — core unique items are swapped one at a time for their rare equivalent to measure `ablationDrop` and show how dependent the build is on specific uniques.

## Behaviour audit

Filter quality is tested against a labelled drop catalogue in [`src/core/audit/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/audit). Every build's generated filter is run through the real rule matcher against representative items, and the compact summary is pinned by golden tests. Preset audit tests also check every family, ascendancy, and meta build across all phase and strictness combinations for unused-class, wrong-base, and 4-link leaks. The full report renders live at `tests.html`.

## Reproducible commands

All offline checks run without network access; PoB oracle commands require the pinned PoB checkout at `.cache/pob/src` with LuaJIT and `lua-utf8`:

```bash
npm test                  # compile presets + builds and run unit + audit tests
npm run builds:build      # validate YAML seeds -> src/generated/builds/
npm run builds:calibrate  # run must-pass + must-fail gate calibration
npm run builds:verify     # verify all checkpoints against the pinned PoB oracle
npm run builds:no-flasks  # measure all builds with flasks disabled
npm run builds:check      # round-trip every published PoB code through PoB
npm run builds:build:poe2 # compile PoE 2 seeds against its own patch facts
npm run builds:verify:poe2 # verify authored PoE 2 checkpoints with pinned PoB2
npm run builds:patch-facts:poe2 # hash pinned PoE 2 tree and gem data
```

Pooled variants (`:pool`, such as `npm run builds:verify:pool`) run one seed per child process and merge shards in deterministic order to produce byte-identical reports.

## Pipeline locking and single-writer guarantees

To prevent concurrent pipeline runs from corrupting generated artifacts, PoE 1 scripts acquire `.cache/builds/pipeline.lock` and PoE 2 build, verify, and patch-fact commands acquire `.cache/poe2-builds/pipeline.lock`. A second run exits with the holder's name instead of overwriting output. The games can run independently without sharing mutable artifacts or lock state.

## Further reading

- [Methodology](./methodology.html) — how gates, checkpoint grades, and editorial ratings relate.
- [Build review](./build-review.html) — the full human review and evidence checklist.
- [Architecture](./architecture.html) — where generated reports and audit data live.
- [Development](./development.html) — prerequisites and commands for running the local PoB oracle.
- [Deployment](./deployment.html) — how CI gates prevent unverified or stale builds from deploying.
- [Build guides plan](./plan-builds.html) — design rationale for two-way calibration and patch-fact delisting.
- [Supported games](./games.html) — compatibility and isolation gates for Path of Exile 1 and Path of Exile 2.
- [Usage](./usage.html) — how to inspect gate reports and the behaviour audit on the live site.
- [Contributing](./contributing.html) — validation checks required before opening a pull request.
