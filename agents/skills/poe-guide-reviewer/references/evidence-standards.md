# Evidence and confidence standards

Every material finding names where its support comes from. The reviewer may
describe evidence in prose, but the machine-readable review keeps three
independent fields:

- **status** - the generator's validation vocabulary;
- **evidence type** - the nature of the support;
- **confidence** - how strongly the support justifies the claim.

They are not interchangeable. A `VERIFIED` repository fact can still have low
confidence for a gameplay claim; a gameplay observation can be direct evidence
with medium confidence and no gate status at all.

## 1. Status vocabulary

Use exactly these values. Do not redefine them.

| Status | Meaning |
|---|---|
| `VERIFIED` | Directly confirmed by a reliable source, reproducible calculation or repository artifact |
| `PROPOSED` | A recommendation or design choice not yet validated |
| `UNMEASURED` | No relevant measurement is available |
| `UNCALIBRATED` | A measurement exists but its interpretation or calibration is not established |
| `FAILED` | A defined requirement or validation has failed |

These mirror `poe-build-generator/SKILL.md` §2. A reviewer must not turn a
passing gate into `VERIFIED` for a different claim, and must not use `FAILED`
for a preference.

## 2. Evidence type

| Type | Use for |
|---|---|
| `PoB-measured` | A number produced by the pinned PoB oracle or an existing committed measurement |
| `Script-validated` | A deterministic repository script check (bridge, schema, decode, calibration) |
| `Mechanically-researched` | Game mechanics established from authoritative game data or documented skill text |
| `Repository-derived` | A value read directly from a seed, compiled JSON, index or config file |
| `Gameplay-observed` | A direct observation with level, gear, content and revision stated |
| `Community-reported` | A credible third-party report with source, date and scope |
| `Estimated` | Reasoned inference where direct evidence is unavailable; never presented as measurement |
| `Unknown` | The evidence is missing; use with `UNMEASURED` |

## 3. Confidence

| Value | Meaning |
|---|---|
| `high` | The evidence directly supports the claim at the stated scope; another reviewer would reach the same conclusion |
| `medium` | The evidence supports the direction but leaves a material assumption or scope gap |
| `low` | The claim is plausible but depends on unmeasured behaviour, a proxy metric or a single unverified source |

Confidence is about the claim, not the reviewer's mood. A `VERIFIED` static fact
can be high confidence; a clear-speed judgment from DPS alone is low confidence
and should normally be left unmeasured.

## 4. Evidence hierarchy

Prefer evidence in this order, while weighing relevance to the specific claim:

1. Reproducible calculations from the project's PoB tooling.
2. BuildPath source data and deterministic validation output.
3. Current, authoritative game data and documented mechanics.
4. Direct gameplay observations with setup and scope recorded.
5. Credible community testing and reports.
6. Reasoned estimates where direct evidence is unavailable.

The hierarchy is not absolute. PoB cannot establish practical clear speed; a
scoped gameplay observation can be better evidence for that question. State the
scope.

## 5. Mandatory rules

- Never invent PoB numbers, prices, gameplay results or mechanics.
- Never claim in-game testing that did not occur.
- Never infer clear speed solely from DPS.
- Never infer survivability solely from EHP.
- Never treat a passing gate as proof of overall quality.
- Never treat the generator's six-category grade as a substitute for the five
  player-facing ratings.
- Record configuration assumptions and conditional effects.
- State when evidence is missing, stale or from a different revision.
- Separate facts, interpretations and recommendations.
- Scope observations to the exact setup and content tested.
- Do not write "excellent clear" or "very tanky" without the reason.

## 6. Repository evidence map

| Evidence | Path / field |
|---|---|
| Catalogue snapshot | `src/generated/builds/index.json` `version` |
| Published status | `index.json` and build JSON `status` |
| Ratings and medal | `index.json` `ratings`, `medal`; `src/core/builds/ratings.ts` |
| Gate pass and failures | build JSON `gates.<checkpoint>.pass`, `.failures` |
| Measured metrics | build JSON `gates.<checkpoint>.metrics` |
| Gate floors | `scripts/builds/gates.yaml` and the seed's `gateProfile` |
| Calibration | `src/generated/builds/calibration.json` `verified`, `gatesHash`, `mustPass`, `mustFail` |
| Flasks-off | `src/generated/builds/validation/no-flasks.json` |
| Gem attribute debt | `src/builds/config/gem-attribute-exceptions.yaml` |
| Leveling steps | build JSON `steps`, seed `steps` |
| Gem acquisition | `src/generated/gem-levels.json`, `src/builds/config/gem-sources.yaml` |
| Gear and budgets | `src/builds/gear/*.yaml`, `gates.<checkpoint>.gear` |
| Patch identity | `src/generated/patch-facts.json`, build JSON `pipeline` |
| PoB code | `public/builds/<id>.pob`, build JSON `pob.byStep` |
| Guide claim | build JSON `guide.<section>.text` |
| Review protocol | `docs/BUILD-REVIEW.md` E0-E4 tiers |

## 7. Provenance

Every `review.json` records:

- `catalogueRevision` - the catalogue snapshot reviewed;
- `provenance.repositoryRevision` - `git rev-parse HEAD`;
- `provenance.reviewedFiles` - the artifacts actually read;
- `provenance.tooling` - the commands or tool versions used, including "none"
  when the review was document-only.

A regression review additionally records both revisions in `regression` and
names the compared artifact path for each.

## 8. Limitations

`limitations` is mandatory and may be empty only when the review genuinely
verified everything in scope. Typical entries:

- no in-game playtest;
- no campaign rating in the repository;
- no dated economy snapshot;
- clear speed inferred from mechanics, not measured;
- a build excluded from a live PoB check because the pinned toolchain was not
  available;
- a rating kept because the replacement would itself be unsupported.

## 9. What not to do

- Do not cite a guide sentence as proof of its own number.
- Do not compare a red-map number with a pinnacle floor.
- Do not mix profiles (`standard`, `dad`, `league-start`) without naming it.
- Do not quote a private chat, video timestamp or screenshot as the only source
  for a required number.
- Do not fill a missing value with a plausible estimate and omit the label.
