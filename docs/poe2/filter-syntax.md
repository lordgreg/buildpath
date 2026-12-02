# PoE 2 filter syntax and capability evidence

Status: **documentary evidence plus probe observations on the named target
client; untested capabilities remain unverified**. This is not a PoE 1
compatibility claim or an implementation specification. Target validation
reference: Steam app 2694490, build `26744644`, client tag `0.5.5h`, engine
revision `329201`, paired with RePoE export `0.5.5.10`. The client/data pairing
is not a proven release equivalence. Assumed capabilities may be beta-enabled
under #91 but must not be labeled verified or production-enabled.

## What the sources establish

The official [About Item Filters](https://www.pathofexile.com/item-filter/about)
page is mixed-game documentation: it explicitly labels some features PoE2-only
(including `WaystoneTier >= 15`), while other sections are generic or PoE1
specific. Do not treat its generic mention of a condition as PoE2 evidence.
Hide is documented for normal filters; Minimal is explicitly Ruthless-only and
is not evidence for PoE2.

PoE 2-specific evidence comes from NeverSink's actual Regular filter, not its
README:
[NeverSink-Filter-for-PoE2](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2)
at commit
[`1fc5b3ab99644388263fc991f832d9fac24a1f5d`](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/tree/1fc5b3ab99644388263fc991f832d9fac24a1f5d)
contains `NeverSink's filter 2 - 1-REGULAR.filter` (header version 0.10.4),
blob
[`df4856a50fed7d6b259b7c9d49e8cb452601129f`](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/blob/1fc5b3ab99644388263fc991f832d9fac24a1f5d/NeverSink%27s%20filter%202%20-%201-REGULAR.filter).
Its body uses `Class == "Waystones"`, `WaystoneTier >= 15`, `Sockets >= 3`,
`Sockets >= 2`, `Quality 0`, `StackSize` (with comparisons), and visual/audio
actions including SetFontSize, colors, PlayAlertSound, PlayEffect and
MinimapIcon. This establishes that those lines were used in a real PoE2 filter,
not that the live client accepted or matched each one.

### Observed evidence

This table records what was observed. The authoritative evidence and enablement
states live in `src/core/games/capabilities.ts`; when the two disagree, the
contract wins and this table is stale.

Confidence labels apply to the claim: **High** = present in the official
PoE2-explicit documentation or exact pinned PoE2 filter; **Unknown** = no
PoE2-specific evidence. Some capabilities were probed on the target client;
those results are in the observations table. Any capability without a recorded
load and match test remains unverified.

| Probe area | Current evidence | Confidence |
|---|---|---|
| WaystoneTier | Official page explicitly identifies condition as PoE2-only, with `WaystoneTier >= 15`. Target client matched `<= 14`; `>= 15` untested. | High |
| Class | Pinned PoE2 file uses `Class == "Waystones"`; not a full registry. Target client matched a Tier 1 Waystone. | High (this value) |
| BaseType | Pinned PoE2 filter has `BaseType == "Gold"`. Target client matched a dropped Gold item. | High (this value) |
| Sockets | Pinned file uses `Sockets >= 3` and `Sockets >= 2`. | High |
| LinkedSockets / SocketGroup | Generic official condition listings are not PoE2-specific proof; absent from evidence assessed here. | Unknown |
| Quality | Pinned file uses `Quality 0`. | High |
| StackSize | Pinned file uses StackSize conditions. | High |
| Operators | Pinned file proves `>=` in StackSize/Sockets and WaystoneTier, `<=` in WaystoneTier, and `==` in Class. Target client matched `==` and `<= 14`; `>=` untested. `=`, `!`, `!=`, `<`, `>` not established by that evidence. | High (`>=`, `<=`, `==`); Unknown (others) |
| Show / Hide / Minimal | Show and Hide appear in pinned PoE2 filter. Target client hid a Tier 1 Waystone; the tier 15+ Show rule was untested. Minimal is documented Ruthless-only, not established for PoE2. | High (Show/Hide); unsupported for ExileFoundry until proven (Minimal) |
| Continue | Appears in pinned PoE2 filter. Target client confirmed the following rule's style on a Tier 1 Waystone; the `Continue` path itself needs tier 15+ and is untested. | High |
| Styling | Pinned filter uses SetFontSize, SetTextColor, SetBorderColor, SetBackgroundColor, PlayAlertSound, PlayEffect, MinimapIcon. All seven actions were observed on a Tier 1 Waystone on the target client. | High |
| Unknown Class/BaseType names | The target client rejected both unknown-name probes at load with parser errors. Whether other releases behave the same remains unverified. | High (target client) |

Unknown-name load rejection is now observed on build 26744644, so it is no
longer only a conservative implementation gate. It is target-client evidence
for that build.

### Beta and production status (2026-12-01)

[#91](https://github.com/lordgreg/exilefoundry/issues/91) records that #48's
assumed capabilities may be **beta-enabled** with an explicit assumption
notice. They are not verified and not production-enabled. Production
enablement requires target-build validation of that capability, per #64.

The machine-readable form of this rule is
`src/core/games/capabilities.ts`, described in
[`readiness.md`](readiness.md). Do not add a capability to a doc table without
changing the contract.

### Isolated offline candidate compiler

`src/core/filter/poe2/candidate.ts` provides development/test entry points
separate from the public game adapter. It does not change `resolveGame()` or
the capability contract and has no production channel.

The candidate policy is variant-based rather than capability-bucket based. It
permits only reviewed probe forms: exact `Class`/`BaseType` registry names,
`WaystoneTier <= 14` and `WaystoneTier >= 15` forms, the observed Show/Hide and
Continue fixtures, and exact action arguments from the named style probes.
Unmatched forms fail; no condition or style is dropped or widened. The result
always carries an offline-beta notice and explicit assumptions.

The registry contains 13 loaded Class names and four loaded BaseType names.
Only `Waystones` and `Gold` have target match evidence; the other 12 classes and
three bases are load-accepted only. Candidate notices preserve that distinction.
`WaystoneTier <= 14` was matched; `>= 15`, its Show branch, and Continue remain
assumptions.
This candidate path does not promote those observations or assumptions in the
shared capability contract and cannot enable production publication.

The starter candidate accepts only Show rules with one exact reviewed name,
the reviewed teal style arguments, and a single final magenta Show fallback.
The composed rules still need target-client tests; this is a separate policy
from exact probe replay and from the public capability contract.

## Target-client observations (build 26744644)

On 2026-12-01 the desktop owner manually loaded the probes in the Steam/Proton
client (build 26744644, client tag 0.5.5h), which is now the target validation
reference. Filter selection was checked in the client's
`poe2_production_Config.ini` after each switch. The paired RePoE export is not a
proven release equivalence, and untested paths remain unverified.

| Probe | Observed |
|---|---|
| `basetype-known` | PASS. A dropped Gold item had a green border. |
| `basetype-unknown` | REJECTED at load. Parser reported no base types matching the synthetic value. |
| `class-known` | PASS. A Tier 1 Waystone had a green border. |
| `class-unknown` | REJECTED at load with the class-rule parser error. |
| `operators` | PASS for `Class == "Waystones"` + `WaystoneTier <= 14` on a Tier 1 Waystone. The `>= 15` branch is untested. |
| `waystone-tier` | PARTIAL. Tier 1 produced the expected lower-tier magenta fallback; `>= 15` is untested. |
| `continue` | PARTIAL. Tier 1 received the following rule's blue background; the `Continue` path needs tier 15+ and is untested. |
| `set-font-size` | PASS. Label rendered larger. |
| `set-border-color` | PASS. Green border. |
| `set-text-color` | PASS. Green text. |
| `set-background-color` | PASS. Green background. |
| `play-alert-sound` | PASS. Audible alert. |
| `play-effect` | PASS. Visible effect. |
| `minimap-icon` | PASS. Visible icon. |
| `show-hide` | PARTIAL. The `Hide` rule hid a Tier 1 Waystone; the tier 15+ `Show` rule is untested. |
| `linked-sockets`, `quality`, `stack-size`, `sockets` | Loaded successfully; matching was not tested because the required items were unavailable. |

Eighteen of the twenty probes loaded. The two unknown-name probes were the
only load rejections. One early `class-known` run appeared to fail because
`waystone-tier` was still selected; re-selecting `class-known` produced the
expected green border. Do not treat that selection error as a class failure.

## Reproducible probes

The files in `filter-probes/` are standalone, one-variable fixtures with
explicit control blocks. A fixture is labeled accepted only where a recorded
probe covers both load and matching. Load each separately and record client
build, exact file, load result, and whether the uniquely named control item
matches. Never combine unknown-name tests with other candidates: one invalid
name may invalidate the whole filter.

See [`filter-probes/README.md`](filter-probes/README.md) for standalone probes,
paired controls, and runbook. Do not replace or edit an existing filter.

## Environment and validation boundary

The supplied environment has an installed Steam client (app 2694490, build
26744644) and Wayland display `:0`. This harness has no GUI interaction or
screen-observation tools, so it did not launch the client or write filter
files. The desktop owner ran the probes manually on 2026-12-01 and reported
the observations above. Load acceptance and selected matching/effect behavior
were observed for that target build only. Capabilities not covered by a
recorded test remain unverified, and the paired RePoE export is not proven
equivalent. Load acceptance, matching behavior and target-build evidence remain
distinct checks.

## Sources

- GGG, [About Item Filters](https://www.pathofexile.com/item-filter/about),
  accessed 2026-12-01.
- NeverSink, PoE2 filter README at pinned commit
  [`1fc5b3ab99644388263fc991f832d9fac24a1f5d`](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/tree/1fc5b3ab99644388263fc991f832d9fac24a1f5d),
  accessed 2026-12-01.
- NeverSink pinned PoE2 Regular filter, version 0.10.4, blob
  `df4856a50fed7d6b259b7c9d49e8cb452601129f` at the commit above.
