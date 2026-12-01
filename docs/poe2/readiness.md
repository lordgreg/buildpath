# PoE 2 readiness decisions and gates

Status: Phase 1 readiness. PoE 2 filters are not production-enabled. The
assumed capabilities are beta-only and unverified.

Tracking issue: [#91](https://github.com/lordgreg/buildpath/issues/91). This
file records the decisions and the gates that implement them; it does not grant
production approval.

## A01 — target release

The beta validation reference is:

| Field | Value |
|---|---|
| Steam app | `2694490` |
| Steam buildid | `26744644` |
| Client tag | `0.5.5h` |
| Engine revision | `329201` |
| Data source | `repoe-fork/poe2` |
| Data export | `0.5.5.10` |

The client tag and the RePoE export are paired validation inputs, **not a
proven release equivalence**. `releaseEquivalenceProven` is `false` in the
capability contract for that reason. This is a validation reference, not a
runtime client-version gate, and it does not retroactively verify the #48
assumptions.

## A02 — capability contract

`src/core/games/capabilities.ts` is the machine-readable contract. It replaces
the informal matrix in `docs/poe2/filter-syntax.md`, which now records
observations only.

Two axes are separate on purpose:

- **Evidence** — `unverified`, `documented`, `parser-accepted`,
  `matching-verified`, `target-verified`. This is what was observed.
- **Effective state** — `beta-enabled` or `production-enabled` on top of the
  evidence states. This is what may be used.

Rules the contract enforces:

- Nothing is enabled by default; a missing observation is `unverified`, not
  support.
- `beta-enabled` requires an assumption string that reads as an assumption.
  A `target-verified` capability may not be `beta-enabled`, because beta is
  never a verification claim.
- `production-enabled` requires `target-verified` evidence.
- `isCapabilityEnabled(state, channel)` is the only enablement check. The
  beta channel accepts `beta-enabled` and `production-enabled`; the production
  channel accepts only `production-enabled`.
- There is no PoE 1 fallback. Each game has its own contract, and PoE 2
  contracts are never filled from PoE 1's.

PoE 2 state after this change:

| Capability | Evidence | State |
|---|---|---|
| `class` | target-verified | not enabled |
| `basetype` | target-verified | not enabled |
| `styling` | target-verified | not enabled |
| `unknown-name-rejection` | target-verified | not enabled |
| `map-tier` | matching-verified | beta-enabled (assumed) |
| `operators` | matching-verified | beta-enabled (assumed) |
| `show-hide` | matching-verified | beta-enabled (assumed) |
| `continue` | parser-accepted | beta-enabled (assumed) |
| `sockets` | parser-accepted | beta-enabled (assumed) |
| `linked-sockets` | parser-accepted | beta-enabled (assumed, highest risk) |
| `quality` | parser-accepted | beta-enabled (assumed) |
| `stack-size` | parser-accepted | beta-enabled (assumed) |
| `socket-group` | unverified | not enabled |

`target-verified` alone does not enable anything: a capability becomes usable
only when a later change sets `beta-enabled` or `production-enabled`, and the
test suite pins the current assignments.

Any beta surface that emits an assumed capability must state that the
capability is assumed, not verified. `LinkedSockets` loaded but never matched a
positive item, and the PoE 2 socket model differs from PoE 1, so it must not
reach stable without a real match test.

## A03 — data source

Owner risk acceptance, recorded in
[`game-data-sources.md`](game-data-sources.md). Not legal clearance and not GGG
approval. Conditions:

- Publish only the minimal derived registry needed to emit filters: reviewed,
  client-validated base names, class names and tags actually used.
- No vendored or published raw RePoE/GGG tables, and no general data API.
- Keep RePoE attribution and the GGG non-affiliation disclaimer.
- Keep a removal path if GGG objects.
- Production publication stays off until the conditions and #64 validation are
  met.

## A04 — registry access

Game-scoped accessors are the only way to reach a dataset. Every direct
consumer of a dataset file now goes through one:

| Consumer | Owner |
|---|---|
| `src/core/data/base-types.ts` | `getGameBaseTypes` |
| `src/core/data/classes.ts` | `getGameClassRegistry` |
| `src/core/data/economy.ts` | `getGameEconomy` |
| `src/core/data/game-presets.ts` | `getGamePresets` |
| `src/core/data/emit-safe.ts` | `getGameEmitSafeBaseTypes` / `getGameEmitSafeClasses` |
| `src/core/filter/classes.ts` | `getGameEquipmentClasses` / `getGameFlaskClasses` |
| `src/ui/rules/AdvancedRules.tsx` | `getGameEquipmentClasses`, `getGameBaseTypeNames` |

All of them throw for a game without its own data instead of returning PoE 1's.
The PoE 1 module-level exports are unchanged, so emitted bytes stay identical.

## A07 — compatibility gate

`npm run test:compat:poe2` runs three passes: the PoE 1 artifact baseline, the
cross-game saved-build/share isolation test, and the baseline again.

- The baseline comparison lives in `src/compatibility/baseline.ts` so it can be
  driven with injected inputs.
- `scripts/compat/baseline-negative-control.test.ts` proves the gate is not
  vacuous: it first confirms the unmodified baseline passes, then fails on
  contaminated bytes in a PoE 1 golden, then fails on a new untracked artifact
  path.
- A real appended line in a golden was verified to fail the gate locally and
  then restored; the committed artifacts are unchanged.
- `.github/workflows/ci.yml` runs the gate on every PR, not path-filtered. It is
  offline, sub-second, and does not need PoB2 or any PoE 2 download.

## Verification

| Command | Result |
|---|---|
| `npm test` | 105 files, 1074 tests passed |
| `npm run typecheck` | passed |
| `npm run build` | passed |
| `npm run test:compat:poe2` | passed (3 passes) |

## Remaining blockers

- Production PoE 2 enablement: #64 must validate each capability on the A01
  target before its state changes to `production-enabled`.
- PoE 2 data publication: the #57 minimal-registry extraction is not
  implemented, so no PoE 2 name registry exists to emit against.
- Beta emission: the compiler does not yet consume the contract. That is #58's
  scope, and it must call `isCapabilityEnabled` rather than read states
  directly.
