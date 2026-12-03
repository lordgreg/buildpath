# PoE 2 passive-tree topology validation

Status: **implemented offline validation slice** for issue
[#67](https://github.com/lordgreg/exilefoundry/issues/67) (partial; #67 remains
blocked downstream).

This slice adds a bounded, offline passive-tree topology validator. It validates
the exact tree embedded in the pinned production PoB2 source and a proposed
allocation against it. This keeps tree inputs aligned with the measurement
oracle. A separate authored progression helper validates checkpoint topology,
weapon-set assignment coverage, and explicit reviewed evidence for removals.

## Pinned source contract

[`scripts/poe2/tree/contract.json`](../scripts/poe2/tree/contract.json) pins the
PoB2 embedded PoE 2 passive-tree source:

| Field | Value |
|---|---|
| Repository | `PathOfBuildingCommunity/PathOfBuilding-PoE2` |
| Commit | `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41` |
| Path | `src/TreeData/0_5/tree.json` |
| Git blob SHA-1 | `61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c` |
| Byte length | `1910409` |
| Expected classes / nodes / shared class-start nodes | `8` / `4914` / `6` |

The validator computes Git's blob object hash (`blob <byteLength>\0<sha1>`)
over the source bytes and compares it with the pinned value. It normalizes PoB's
`classesStart` and per-node `connections` to a graph for structural checks. Six
start nodes are shared by pairs of class labels. Structure validation fails
closed on malformed sources.

## What is validated

Source (`scripts/poe2/tree/validate.mjs`):

- The pinned PoB tree is a JSON object with class, node and group tables.
- Class table shape (array, count, unique names).
- Node table shape (object, pinned node count).
- Edge endpoint integrity: every endpoint is `root` or an existing `nodes` key;
  the number of root edges matches the pin.
- Class start resolution: every class array index maps through exactly one
  node's `classStartIndex` array to a single start node; indices outside the
  class range are rejected; ambiguous or missing mappings fail closed.
- Root connectivity of every resolved start.

Allocation (against a validated source):

- The proposal is an object with a non-empty `nodes` array of known node keys.
- Allocated node keys are unique and known (the canonical ID is the `nodes`
  object key, not `node.id` or `node.skill`).
- The selected class exists uniquely and resolves to exactly one root-connected
  class start.
- Every allocated node is connected to that start through allocated nodes plus
  the start (undirected edges).

Ascendancy:

- The selected ascendancy belongs to the selected class; it is matched by
  ascendancy `id` or display `name`, and the resolved class entry's canonical
  ascendancy `id` is used for pick lookup and owner comparison.
- Allocated ascendancy nodes match the selected ascendancy.
- Allocated ascendancy-owned nodes are rejected when no ascendancy was selected.

Progression (`scripts/poe2/tree/progression.mjs`):

- Validates every authored checkpoint allocation with `validateAllocation`,
  including known IDs, connectivity and ascendancy ownership.
- Requires exactly one assignment for each weapon set. Assignment arrays cannot
  contain duplicate/overlapping node IDs, and each assigned ID must also occur
  in `allocatedNodeIds`. Global allocations may be absent from both assignments;
  assignment IDs are not required to cover the full allocation.
- Preserves authored order. A node removed between adjacent checkpoints needs
  corresponding `respecEvidence` on the later checkpoint with `nodeId` and
  `reviewed: true`.
- Reports point budget as `unknown` and makes no global-optimality claim.

## Explicit offline and scope limits

This slice performs **no network requests**, invokes **no PoB2 oracle**, and
downloads **no data**. The validator and the test suite are offline-only: the
tests run the algorithm against synthetic fixtures and do not touch the live
game or the pinned snapshot.

The pinned-source smoke check in [Usage](#usage) is the single deliberate
exception and is **manual** (maintainer-run, explicit download to a temp path).
No test, script default or library entry point performs network access.

The following are explicitly **not** validated by this slice and must not be
claimed from its output:

- Available point budgets (reported as unknown).
- Exact pinned-source evidence is limited: `QuestRewards` defines weapon-set
  passive points, but it does not establish an ordinary passive-point budget.
- Whether quests, respec points, or other in-game resources make a cited respec
  available. Reviewed evidence is an explicit input, not proof of game legality.
- Optimality or a globally best tree path (no global-optimality claim).
- Whether a progression was measured by the oracle or matches gameplay/
  calibration evidence.
- Measured-vs-published equivalence.
- Representative external builds.
- Verifier/oracle integration and representative external route comparisons.
- Global optimality (related issue: #39).

## Usage

```sh
node scripts/poe2/tree/validate.mjs <source.json> <allocation.json>
```

### Pinned-source smoke check (manual)

The pinned PoB tree (`contract.json`) was verified during development: Git blob
SHA-1 `61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c`, byte length `1910409`, and a
clean structural validation.

To re-run the check against a freshly downloaded pinned snapshot (maintainer
only; the validator itself stays offline):

```sh
curl -sSL -o /tmp/opencode/poe2-tree.json \
  "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/TreeData/0_5/tree.json"
cat > /tmp/opencode/allocation-pinned-smoke.json <<'JSON'
{ "class": "Ranger", "nodes": ["50459"] }
JSON
node scripts/poe2/tree/validate.mjs /tmp/opencode/poe2-tree.json /tmp/opencode/allocation-pinned-smoke.json
```

Expected output:

```text
PoE 2 tree source and allocation are topology-valid (offline validation only).
```

The minimal smoke allocation `{"class": "Ranger", "nodes": ["50459"]}` is the
shared Ranger/Huntress start node in the pinned PoB tree.

Normal tests remain offline and synthetic-only; this check is manual and
downloads the pinned snapshot to a temp path before validating.

Library entry points live in `scripts/poe2/tree/validate.mjs`
(`validateSourceStructure`, `validateSourceFile`, `validateAllocation`,
`validatePair`) and are exercised offline.

The verifier should pass its already validated `source` view plus explicit
authored data to `validateProgression({ class, ascendancy, orderedCheckpoints },
source)`. Each checkpoint has `id`, `kind`, `allocatedNodeIds`,
`weaponSetAssignments: [{ weaponSet, nodeIds }]`, and optional
`respecEvidence: [{ nodeId, reviewed: true, ... }]`. Node IDs may be strings or
safe integers; numeric IDs normalize to strings at the validation boundary.
Other ID types fail validation rather than being coerced. This helper is not wired
into the build verifier and does not establish oracle measurement or gameplay/
calibration evidence.

## Tests and fixtures

- Tests: `node --test scripts/poe2/tree/validate.test.mjs` (18 tests, all passing).
- Progression tests: `node --test scripts/poe2/tree/progression.test.mjs`.
- Rendering evidence: `node --test scripts/poe2/tree/render-evidence.test.mjs`
  includes a bounded 2,000-node synthetic topology fixture; it does not measure
  or establish algorithmic complexity.
- Fixtures: `scripts/poe2/tree/fixtures/` (minimal synthetic graph and allocation
  files: valid source, bad edge endpoint, malformed source, valid/disconnected/
  empty/unknown-node/ascendancy-mismatch allocations).

## Known limitations

- Validation fixtures use small class/node/root-edge counts and inject
  expectations instead of relying on pinned production counts. The separate
  geometry test covers a bounded 2,000-node synthetic topology, not production
  performance or algorithmic complexity.
- The pinned PoB source itself was verified offline (hash and structure)
  during development; no live-game or client validation is claimed here. The
  maintainer-run pinned-source smoke check (see [Usage](#usage)) re-verifies a
  downloaded pinned snapshot on demand; normal tests stay offline and
  synthetic-only.
- #67 remains partially blocked; this slice unblocks only the offline topology
  prerequisite.
