# PoE 2 readiness decisions and gates

Status: Phase 1 readiness. PoE 2 filters are not production-enabled. The
assumed capabilities are beta-only and unverified.

Tracking issue: [#91](https://github.com/lordgreg/exilefoundry/issues/91). This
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
| Data commit | `4eb0262760c83dde068921479bfa689bb9d576cd` |
| Data export | `0.5.5.10` |

The client tag and the RePoE export are paired validation inputs, **not a
proven release equivalence**. `releaseEquivalenceProven` is `false` for that
reason. This is a validation reference, not a runtime client-version gate, and
it does not retroactively verify the #48 assumptions.

## A02 — capability contract

`src/core/games/capabilities.ts` is the only machine-readable source of
evidence and enablement states. The prose in
[`filter-syntax.md`](filter-syntax.md) records observations; it is not a second
copy of the states.

Two axes are separate on purpose:

- **Evidence** — `unverified`, `documented`, `parser-accepted`,
  `matching-verified`, `target-verified`. This is what was observed.
- **Effective state** — `beta-enabled` or `production-enabled` on top of the
  evidence states. This is what may be used.

Rules the contract enforces, in the type and in the tests:

- Nothing is enabled by default; a missing observation is `unverified`, not
  support.
- `beta-enabled` requires an assumption string and is typed to reject
  `target-verified` evidence, because beta is never a verification claim.
- `production-enabled` requires `target-verified` evidence and no assumption.
- A capability whose state is an evidence state has that state as its evidence.
- `isCapabilityEnabled(state, channel)` is the only enablement check. The beta
  channel accepts `beta-enabled` and `production-enabled`; the production
  channel accepts only `production-enabled`.
- Each game has its own frozen contract. An unknown game throws; there is no
  PoE 1 fallback.

Current PoE 2 assignments: eight capabilities are `beta-enabled` (assumed
only), four are `target-verified` but deliberately left disabled, and
`socket-group` is `unverified`. The exact sets are pinned by test, so enabling
anything is a visible edit.

Any beta surface that emits an assumed capability must state that it is
assumed, not verified. `LinkedSockets` loaded but never matched a positive item,
and the PoE 2 socket model differs from PoE 1, so it must not reach stable
without a real match test.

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
`isEmitSafeBaseType` and `isEmitSafeClass` require the game argument, so a
forgotten one cannot fall back to PoE 1. The PoE 1 module-level exports are
unchanged, so emitted bytes stay identical.

Still PoE 1-bound on the emit path, and therefore #58 work rather than done
here: `src/core/filter/junk.ts` and `src/core/rules/sanitize.ts` use the PoE 1
constant sets directly. They are correct today because PoE 2 emission does not
exist yet; #58 must route them through the game-scoped accessors as part of
making the compiler game-selectable.

## A07 — compatibility gate

`npm run test:compat:poe2` runs three passes: the PoE 1 artifact baseline, the
cross-game saved-build/share isolation test, and the baseline again.

- The baseline comparison lives in `src/compatibility/baseline.ts` so it can be
  driven with injected inputs.
- `scripts/compat/baseline-negative-control.test.ts` first asserts the real
  baseline passes, then fails on contaminated bytes and on an unowned artifact
  path. Both contamination cases also run against a temporary fixture root with
  the default filesystem IO, so the hash and directory enumeration are
  exercised, not just the comparator.
- A real appended line in a golden was verified to fail the gate locally and
  then restored; the committed artifacts are unchanged.
- `.github/workflows/ci.yml` runs the gate on every PR, not path-filtered, and
  typechecks `scripts/compat/tsconfig.json`, which `tsc -b` does not cover. It
  is offline, sub-second, and needs no PoB2 or PoE 2 download.

## Verification

| Command | Result |
|---|---|
| `npm test` | 105 files, 1076 tests passed |
| `npm run typecheck` | passed |
| `npm run build` | passed |
| `npm run test:compat:poe2` | passed (3 passes, 4 negative-control cases) |

## Review verdict

An independent review of the capability contract, the registry rerouting and the
gate requested changes on two blocking items — a PoE 1 default on the emit-safe
name predicates and a duplicated informal matrix — plus several non-blocking
findings. All were addressed, and the re-review verdict was **APPROVE** with no
blocking issues remaining. The reviewer re-ran `npm test`,
`npm run typecheck`, `npm run build` and `npm run test:compat:poe2` on the
branch.

## Remaining blockers

- Production PoE 2 enablement: #64 must validate each capability on the A01
  target before its state changes to `production-enabled`.
- PoE 2 data publication: the #57 [development registry](registry.md) covers
  the names accepted in the recorded probes. Preset expansion needs evidence
  for any additional names and the #64 publication checks.
- Beta emission: the compiler does not consume the contract yet. That is #58's
  scope, and it must call `isCapabilityEnabled` rather than read states
  directly.
