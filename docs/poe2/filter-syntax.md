# PoE 2 filter syntax feasibility (Phase 0, #48)

Status: **documentary evidence only; live validation not run**. This is not a
PoE 1 compatibility claim or an implementation specification. Target release
was not specified. Installed client reports Steam app 2694490, build 26744644;
that build cannot establish support in an unspecified target release.

## What the sources establish

The official [About Item Filters](https://www.pathofexile.com/item-filter/about)
page describes Show/Hide/Minimal blocks, conditions joined conjunctively,
Continue, imports, and the operators `=`, `!`, `!=`, `<=`, `>=`, `<`, `>`,
`==`. It documents BaseType as item name and lists condition-specific syntax
and examples (see page sections referenced in the matrix). This is high
confidence for the official documented language, not proof that each feature
loads and matches in any particular live client.

As independent PoE 2-specific evidence, NeverSink's
[NeverSink-Filter-for-PoE2](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2)
README at commit
[`1fc5b3ab99644388263fc991f832d9fac24a1f5d`](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/tree/1fc5b3ab99644388263fc991f832d9fac24a1f5d)
identifies itself as a PoE 2 filter using the official filter language,
describes area-level progression and the inability to distinguish uniques
sharing a base. This corroborates real-world PoE 2 filter usage, but does not
prove acceptance of every condition below. No PoE 1 syntax has been imported
by analogy.

### Capability matrix

Confidence labels apply to the stated evidence: **High** = official docs
explicitly document it; **Medium** = PoE 2 upstream evidence, incomplete
language-specific proof; **Unknown** = no live test and insufficient source
evidence. Every row remains **live unverified** and **target-release
unverified**.

| Probe area | Current documentary result | Confidence |
|---|---|---|
| Comparators / equality | Operators listed above; `==` is documented as exact match. | High |
| Class | Official docs list Class and provide examples/values in their condition reference. Exact accepted runtime name set requires client tests. | High (condition); Unknown (all names) |
| BaseType | Official docs define BaseType as item name. Unknown/invalid-name rejection behavior and the complete accepted name set are not established here. | High (condition); Unknown (registry/rejection) |
| Sockets / links / colours | Official docs include Sockets, LinkedSockets, SocketGroup and their syntax; presence does not imply PoE 1 equivalence. | High (documented condition) |
| Quality | Official docs list Quality and syntax. | High (documented condition) |
| Stack size | Official docs list StackSize and syntax. | High (documented condition) |
| Continue | Official docs explicitly describe continued matching after a matching block. | High |
| Waystones | No special condition behavior established. Probe BaseType and Class as ordinary item properties; accepted exact names are unknown. | Unknown |
| Styling | Official docs describe style actions and their syntax. Runtime rendering of each action in target release is unverified. | High (documentation); Unknown (target rendering) |
| Unknown Class/BaseType names | No live rejection test performed; fail-closed expectation must not be inferred from PoE 1. | Unknown |

No condition is classified unsupported: absence of evidence is not evidence of
unsupported behavior. Do not emit a condition until its acceptance is tested
on the target release.

## Reproducible probes

The files in `filter-probes/` are standalone, one-variable fixtures with
explicit control blocks. They are intentionally **not labeled as accepted**.
Load each separately and record client build, exact file, load result, and
whether the uniquely named control item matches. Never combine unknown-name
tests with other candidates: one invalid name may invalidate the whole filter.

See [`filter-probes/README.md`](filter-probes/README.md) for the probe corpus
and runbook. Do not replace or edit an existing filter; use a temporary copy
and preserve the existing filter directory contents.

## Environment and validation boundary

The supplied environment has an installed Steam client (app 2694490, build
26744644) and Wayland display `:0`, but this harness has no GUI interaction or
screen-observation tools. Opening the client or altering its filter directory
could disturb an active desktop or existing state. Therefore no client was
launched and no files were written to its directories. Live load acceptance,
matching behavior, and target-release behavior are three distinct unresolved
checks; all are unverified.

## Sources

- GGG, [About Item Filters](https://www.pathofexile.com/item-filter/about),
  accessed 2026-12-01.
- NeverSink, PoE2 filter README at pinned commit
  [`1fc5b3ab99644388263fc991f832d9fac24a1f5d`](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/tree/1fc5b3ab99644388263fc991f832d9fac24a1f5d),
  accessed 2026-12-01.
