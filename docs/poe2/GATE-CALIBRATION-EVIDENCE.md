# PoE 2 gate calibration evidence and acceptance matrix

**Status: candidate evidence only. #68 is not accepted.**

This page separates what the committed calibration artifacts actually prove from
what remains missing. It does not change production gates, verification,
catalogue eligibility or publication state, and it does not approve a numerical
performance threshold.

Inputs (pinned to PoE 2 `0.5.0` / PoB2 `v0.23.1`):

| Artifact | Role |
|---|---|
| [`src/poe2/builds/calibration/proposal.json`](../../src/poe2/builds/calibration/proposal.json) | Candidate rules; `status: candidate-not-approved` |
| [`src/poe2/builds/calibration/candidate-report.json`](../../src/poe2/builds/calibration/candidate-report.json) | Candidate outcomes; `status: candidate-only-not-calibrated` |
| [`src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json`](../../src/poe2/builds/experiments/poe2-calibration-cross-archetype-probes.json) | Six pinned-oracle probe records used as the report's source evidence |
| [`scripts/poe2/builds/candidate-gates.mjs`](../../scripts/poe2/builds/candidate-gates.mjs) | Candidate evaluator, used only by the calibration command |
| [`scripts/poe2/builds/calibrate-candidate.mjs`](../../scripts/poe2/builds/calibrate-candidate.mjs) | The only writer of the candidate report |

The report binds `proposalSha256` and `sourceEvidenceSha256` to the committed
bytes, and the source evidence binds each record's exported code and measurement
XML. All three artifacts are also checked against the pinned oracle contract in
[`scripts/poe2/pob/oracle.mjs`](../../scripts/poe2/pob/oracle.mjs) and
[`contract.json`](../../scripts/poe2/pob/contract.json): game `0.5.0`, PoB2
`v0.23.1` and the approved PoB commit.

[`scripts/poe2/builds/calibration-evidence.test.mjs`](../../scripts/poe2/builds/calibration-evidence.test.mjs)
recomputes those digests, checks the contract pin with
`assertProductionApproval()`, candidate/publication flags,
the evidence split and ID uniqueness, and asserts that the checked production
build paths do not statically import or name the candidate evaluator, report or
proposal. It also re-evaluates 78
committed outcomes through `evaluatePoe2CandidateGates` and the proposal's
threshold: the six positive references, the 54 evaluator-only mutations and the
18 resistance ablations. The 12 attribute-removal and unknown-modifier cases
remain writer-recorded oracle fail-closed assertions; they cannot be recomputed
offline without PoB2. The guard does not re-run PoB2 and does not prove the
measurements are current; only
`npm run builds:calibrate:poe2:candidate` re-measures them.

## Enforcement classes

| Class | Meaning | Counts as calibration? |
|---|---|---|
| Pinned-oracle fail-closed | PoB2 rejects the exact generated input before candidate gate evaluation | No. It proves the parser/validity contract for these inputs only |
| Candidate-gate evaluation | A real PoB2 measurement is evaluated against a candidate rule | Only for the rule exercised; still not gameplay calibration |
| Evaluator-only wiring | A synthetic result object is mutated and passed to `evaluatePoe2CandidateGates`; no oracle call | No. It proves the evaluator rejects the mutation at the intended gate |
| Gameplay-outcome evidence | Independently judged must-pass/must-fail gameplay or performance outcomes | Required for a performance threshold; none exists |
| Availability/acquisition evidence | Game-source evidence for point budget, progression, quest/vendor and stage-obtainable gear | Required for progression claims; none exists |
| Independent review | A reviewer outside the authoring change approves the evidence and rules | Required before acceptance; not performed |

## Evidence matrix

Rows overlap and restate subsets of the same report. The **Count** column is the
cardinality for that row, not an additive total; do not sum the column.

| Evidence area | What the artifacts contain | Count | Enforcement class | What it supports | What it does not prove | Status |
|---|---|---:|---|---|---|---|
| Positive reference probes | Six spell/attack/minion × campaign-42/endgame-90 configurations, each re-measured by pinned PoB2 and hash-bound to the saved evidence | 6 references (`referenceCases` / `mustPass`) | Pinned-oracle measurement of fixture configurations | Code identity, XML identity, metric reproducibility and deterministic candidate pass under the pinned oracle | These are harness fixtures, not independently reviewed gameplay must-pass builds. They are not a representative sample and do not justify a performance floor | Present; not acceptance evidence |
| Elemental resistance threshold | Each reference has its Fire, Cold and Lightning resistance modifiers removed independently; only the targeted resistance moves below the candidate minimum; other resistances, Life, damage, Spirit and attributes are preserved and the remaining gate checks pass | 18 (3 ablations × 6 references) | Candidate-gate evaluation after real oracle remeasurement | The 75% proposal is exercised against real measured inputs; the candidate resistance boundary is sensitive to the targeted modifier family | 75% is a provisional candidate, not statistically calibrated. The sample is six fixture configurations. No gameplay outcome links 75% to survivability. Chaos resistance is not covered | Candidate-gate evidence only |
| Enabled-gem attribute removal | The +50 Intelligence or Dexterity amulet is removed; PoB2 raises an attribute shortfall before the candidate evaluator returns | 6 (1 per reference) | Pinned-oracle fail-closed | PoB2 reports and rejects the unmet enabled-gem requirement for these fixtures | Does not exercise the candidate attribute equality/shortfall path with a measured result that reaches the gate. Does not prove the amulet is obtainable or appropriate for either checkpoint | Oracle fail-closed only |
| Unknown equipped-item modifier | One unknown line is inserted into an equipped item; PoB2 reports an unparsed item modifier before the candidate evaluator returns | 6 (1 per reference) | Pinned-oracle fail-closed | PoB2 fails closed on the unknown line in these exact inputs | Does not prove universal modifier coverage. Does not exercise the candidate `item-modifiers-parsed` gate on a real measured success/failure path | Oracle fail-closed only |
| Evaluator-only negative mutations | Synthetic mutations of the measured result object: 6 zero-Life, 6 zero-damage, 6 negative unreserved Spirit, 18 resistance values just below the candidate boundary, 18 one-point attribute shortfalls | 54 (9 per reference) | Evaluator-only wiring | `evaluatePoe2CandidateGates` rejects each mutation at the intended gate and only that gate | They are not oracle measurements and do not represent builds. They prove wiring, not gameplay calibration or parser behavior | Wiring only |
| Positive validity rules (Life, damage, Spirit) | The six references pass; the evaluator-only mutations fail at zero Life, zero archetype damage and negative unreserved Spirit | 6 oracle passes + 18 evaluator-only mutations (a subset of the 54, not additional cases) | Mixed: pinned-oracle pass / evaluator wiring | The candidate accepts positive measured outputs and rejects non-positive outputs on the exercised paths | No Life, EHP, max-hit or damage floor is proposed. No mana-sustain rule is proposed. Positive output is not performance adequacy | Thresholds unresolved |
| Gameplay-outcome thresholds | Nothing beyond fixture measurements and synthetic boundaries | 0 independent judgments | Gameplay-outcome evidence | Nothing | No independently judged must-pass/must-fail builds; no evidence that the resistance proposal predicts gameplay outcomes; no chaos, Life, EHP, max-hit, damage or sustain threshold | Missing |
| Availability and acquisition | The proposal records synthetic gear assumptions and lists progression/availability as unresolved | 0 game-source records | Availability/acquisition evidence | Nothing beyond parsed and loaded content | Point-budget legality, respec legality, quest/vendor sources, stage-obtainable equipment, live-client behavior | Missing |
| Independent review | `publication.requiresExternalReview` is `true`; no review sign-off is committed | 0 reviews | Independent review | The artifacts explicitly remain review-only | Reviewer agreement, threshold approval, promotion decision | Missing |
| Production isolation | Candidate modules and artifacts are absent from the checked production static import graph and source strings; dispatch has no PoE 2 calibration route | Test-enforced static boundary | The report and candidate evaluator are not directly wired into production verification or the catalogue | It does not prove runtime unreachability, resolve computed dynamic imports or arbitrary subprocess commands, or validate the calibration evidence | Enforced within the scan's limits |

The evidence `fixture` fields (`spell.xml`, `minion.xml`, `attack.xml`) and
`sourceFixtureSha256` are measurement-harness labels and provenance. The fixture
XML files are not committed repository artifacts, so this guard does not verify
them against a repo file. The committed bytes it does verify are each record's
`pobCode`/`codeSha256` and `measurementXmlSha256`.

### Production isolation scope and limits

The string scan parses `src/**/*.{ts,tsx,mjs,js}` and
`scripts/**/*.{ts,tsx,mjs,js}` (excluding `*.test.*`) with the TypeScript
compiler AST. It checks actual string literals, template-literal text and static
import/export/require specifiers. Comments, regex literals and JSX text are not
treated as strings, so they cannot create false positives or desynchronize the
scan.

The transitive import graph starts from seven `scripts` entrypoints: dispatch,
the four PoE 2 build scripts it names (compile, verify, patch-facts, check),
`validate` and `gates`. It resolves only relative static imports. It reaches
`scripts` modules and does **not** traverse `src`; `src` is covered only by the
string scan. Dispatch is also pinned to the expected `build`, `verify`,
`patch-facts` and `check` targets, and PoE 2 is asserted to have no `calibrate`
or `publish` dispatch route.

The scan does **not** resolve computed dynamic imports, bundler aliases or other
non-relative specifiers, glob imports such as `import.meta.glob`,
`package.json` scripts, CI workflow YAML, application config, data files, shell
commands outside the checked dispatch map, or manual invocation. It therefore
proves the absence of direct wiring in the scanned static graph; it is not a
runtime sandbox or a proof of production correctness.

## Count reconciliation

`candidate-report.json` contains:

- **6 reference cases** — the same six IDs appear in `referenceCases` and as
  `{id, expected, matched}` projections in `mustPass`. They are fixture probes,
  not reviewed must-pass builds.
- **84 negative cases** in `mustFail`:
  - **30 pinned-oracle negatives**
    - 18 resistance ablations reach the candidate gate.
    - 6 attribute-gear removals fail closed in the oracle.
    - 6 unknown-item-modifier cases fail closed in the oracle.
  - **54 evaluator-only negatives**
    - 18 resistance boundary mutations (3 per reference).
    - 18 attribute one-point shortfalls (3 attributes × 6 references).
    - 6 zero-Life mutations.
    - 6 zero-damage mutations.
    - 6 negative-unreserved-Spirit mutations.

Per reference the split is 14 negatives: 3 resistance ablations, 1 attribute
removal, 1 unknown modifier and 9 evaluator-only mutations. Only the 18
resistance ablations both start from a real oracle remeasurement and reach a
candidate threshold; the 12 attribute/modifier oracle negatives stop at
fail-closed oracle validity or parser checks.

The gate labels in `mustFail` are not all candidate gates.
`enabled-gem-attributes` labels cover 6 oracle fail-closed removals plus 18
evaluator-only shortfalls. `item-modifiers-parsed` labels cover 6 oracle
fail-closed cases and no evaluator-only mutation in this report. The
`positive-life-output`, damage, Spirit and three `proposed-*Resist` labels are
evaluated by the candidate evaluator. Gate-label counts therefore must not be
read as oracle sample sizes.

### Stored assertions versus offline re-evaluation

The offline guard recomputes 78 committed outcomes from the evidence
measurements and the proposal threshold through
`evaluatePoe2CandidateGates`:

- the 6 positive reference passes, including the stored `gateChecks` and
  `attributeChecks`;
- the 54 evaluator-only mutations, reproducing the writer's mutation recipe and
  comparing the stored failure messages;
- the 18 resistance ablations, reproducing the single-resistance change and
  recomputing `matched` and `unrelatedGateChecksPassed`.

The remaining 12 oracle fail-closed cases (6 attribute-gear removals, 6 unknown
modifiers) keep writer-recorded `matched`, `oracleError` and `diagnostics`; they
cannot be independently re-evaluated without running PoB2.

These re-evaluations have explicit limits:

- They call the same `evaluatePoe2CandidateGates` implementation the writer used.
  They check stored outputs against the current evaluator, not against an
  independent implementation.
- Report metrics are trusted writer output. The guard checks their hash linkage
  and shape; it does not recompute Life, damage, resistance or other metrics
  from the exported code or XML.
- The source evidence does not persist each oracle record's `tree` or
  `unsupportedMechanics` fields. The guard reconstructs them as `0_5` and `[]`,
  so it cannot detect if the writer discarded different oracle-returned values.
- For the 18 ablations, the guard substitutes the recorded `after` resistance
  into the reference measurement. It does not recreate the code-level item
  change or remeasure the modified item.
- The writer records `before` and the "other checks preserved" claim. The guard
  checks their internal consistency against the committed reference measurement;
  it does not observe the oracle's actual post-edit values.

None of these offline re-evaluations is an oracle rerun, and none makes the
fixtures gameplay evidence.

## Issue #68 acceptance-criteria crosswalk

| AC | Criterion | Current evidence | Status |
|---|---|---|---|
| 1 | Must-pass and must-fail evidence supports each production gate; wiring fixtures are not presented as gameplay calibration | 6 fixture probes, 30 oracle negatives and 54 evaluator mutations; this page labels fixtures and wiring explicitly. No production gate is changed | **Partially evidenced.** Representative must-pass/must-fail builds are still absent |
| 2 | No copied PoE 1 floors or invented thresholds; unresolved performance criteria stay non-production | No PoE 1 floor is imported into production. The 75% resistance value is candidate-only and provisional. It equals the PoE 1 production floor (`RESIST_FLOOR = 75`) and the game's resistance cap, and the fixtures were constructed at that assumption; the guard cannot prove the value was independently derived. Life, damage, sustain, chaos and progression remain unresolved in the proposal. Production gates are unchanged | **Partially evidenced.** The 75% candidate still lacks statistical or gameplay justification and has no threshold approval |
| 3 | Spirit/attribute shortfalls fail; unsupported material mechanics block publication | 6 oracle attribute removals fail closed; 18 evaluator attribute shortfalls; 6 evaluator Spirit negatives; 6 oracle unknown-modifier parser failures. Publication flags remain blocked | **Partially evidenced.** Spirit has only evaluator-only negatives, unsupported mechanics cover one parser failure shape, and no publication-blocking workflow is exercised |
| 4 | Ratings remain independent of gate outcomes | [`PLAN-BUILDS.md` §4.1](../../PLAN-BUILDS.md#41-poe-2-guide-verification) and [`docs/RATINGS.md`](../RATINGS.md) separate editorial gameplay ratings from machine gates and grades; `PLAN-BUILDS.md` D3 is a secondary summary. The candidate artifacts introduce no ratings and no gate consumes a rating | **Policy holds; candidate introduces no coupling.** No automated ratings/gate independence test is added here |
| 5 | Gear/skill availability assumptions have patch-compatible evidence and realistic acquisition support | The proposal lists progression/availability as unresolved; gear assumptions are synthetic scenario fixtures | **Missing** |

## Acceptance gaps

#68 acceptance still requires, at minimum:

- [ ] Replace fixture probes with representative, independently reviewed
  candidate builds at both checkpoints for all supported archetypes.
- [ ] Collect independently judged gameplay must-pass/must-fail outcomes before
  approving any survivability, damage, sustain or resistance threshold.
- [ ] Statistically justify the 75% elemental resistance proposal or retain it
  as review-only; do not treat six fixtures as calibration.
- [ ] Decide and evidence chaos resistance, Life/EHP/physical max hit, damage and
  mana sustain thresholds, or explicitly keep them out of scope.
- [ ] Evidence AC#3 beyond evaluator wiring: a measured Spirit-shortfall path and
  broader unsupported-mechanics coverage that demonstrably blocks publication,
  not only one unknown-modifier parser failure shape.
- [ ] Keep ratings independent of gate outcomes; do not add rating fields to gate
  inputs or derive ratings from candidate outcomes.
- [ ] Provide point-budget, progression, quest/vendor and stage-availability
  evidence; PoB2 import alone does not establish them.
- [ ] Record independent review sign-off and then decide whether any rule may
  change production gates.
- [ ] Keep `productionGatesChanged`, `cataloguePromotionAllowed` and the
  candidate statuses unchanged until those gates pass.

## Reproduction and guards

The candidate report can only be regenerated with the pinned PoB2 checkout and
Lua runtime:

```sh
POB2_SOURCE=/path/to/pob2 \
POB2_LUA_UTF8_DIR=/path/to/lua-utf8 \
npm run builds:calibrate:poe2:candidate
```

Artifact integrity, the oracle contract pin, candidate flags, ID uniqueness, the
6/30/54 split, the 78 offline candidate-gate re-evaluations and the static
production isolation scan are checked offline:

```sh
node --test scripts/poe2/builds/calibration-evidence.test.mjs
npm test
```

`npm test` runs the same guard. A failure means the committed artifacts drifted
from their source bytes, lost a candidate/publication or contract pin, changed
the evidence split or IDs, changed an offline candidate outcome, or introduced a
static reference from the checked production paths; it never means the
calibration was accepted.
