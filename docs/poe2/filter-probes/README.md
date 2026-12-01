# PoE 2 filter probes

These are reproducible fixtures, not confirmed valid filters. The target
release is unspecified. Do not treat successful loading on another release as
target-release validation.

## Safety and runbook

1. Use a disposable test account/character and a quiet session. Do not proceed
   if the desktop is active or the client would need to be updated.
2. Record the client version, platform, date, and test environment. Keep the
   existing filter files untouched. Copy one fixture at a time into a separate
   temporary filter folder, then use the game's supported filter selection
   flow. Do not replace an existing filter or modify saves/settings.
3. If loading fails, stop that file's test and capture only the visible parser
   error text. Do not collect account identifiers, credentials, or personal
   logs. A failed file gives no matching result.
4. If loading succeeds, test only its named item against the file's marked
   positive and negative control. Report filter load and matching as separate
   outcomes. Restore the original selection and remove only the temporary
   test copy.
5. Repeat the full set on the explicitly named target release. Until then,
   mark target release unverified.

The harness used for this commit cannot carry out those GUI steps. All actual
results are therefore **not run**, not inferred from documentation.

## Fixtures and expected outcomes

Each fixture has one candidate condition and a catch-all visual control. A
successful load is expected to leave the catch-all control active for the
negative control; the candidate block should activate only for its positive
item. These expected outcomes are hypotheses for live testing, not asserted
facts. For numeric probes, use two otherwise equivalent items bracketing the
threshold. For waystone probes, use an ordinary waystone and a non-waystone
control item.

| File | Variable | Source / patch | Expected |
|---|---|---|---|
| `operators.filter` | Comparison operator on Rarity | Official operators section | Load; Rare matches `>= Rare`, Normal does not. |
| `class-known.filter` | `Class` condition with one documented class name | Official Class condition reference | Load; the chosen matching item activates candidate block. |
| `class-unknown.filter` | Unknown Class value only | Deliberately invalid candidate; no source claims acceptance | Must be tested alone; record load/rejection and message. |
| `basetype-known.filter` | Known BaseType | Official BaseType section | Load; exact base activates candidate block. |
| `basetype-unknown.filter` | Invented BaseType value only | Deliberately invalid candidate; no source claims acceptance | Must be tested alone; record load/rejection and message. |
| `sockets.filter` | Sockets count | Official Sockets condition section | Load; item with threshold sockets matches, lower count does not. |
| `quality.filter` | Quality threshold | Official Quality condition section | Load; item above threshold matches, below does not. |
| `stack-size.filter` | StackSize threshold | Official StackSize condition section | Load; stack above threshold matches, below does not. |
| `waystone.filter` | Waystone BaseType and Class identity, tested separately | No special Waystone behavior source | Load; record exact item/name and distinguish class/base behavior. |
| `continue.filter` | Continue between two blocks | Official Continue section | Item matching first block gets first style and later block's distinct style; control that misses first block gets only later style. |
| `styling.filter` | One style directive per fixture | Official styling-action reference | Load; record each directive's rendering separately; no color/action assumed from PoE 1. |

For truly single-variable results, split the two conditions in the Waystone row
and every styling directive into distinct runs; the fixture names are an
inventory, not permission to combine candidate variables. Keep the matching
control constant across paired runs.

## Probe limitations

The official docs and pinned upstream evidence are cited in
[`../filter-syntax.md`](../filter-syntax.md). The upstream README establishes
PoE 2 filter use, not acceptance of these individual lines. No unsupported
condition can be named from the available evidence. If a target client rejects
a candidate, repeat once with the paired control and exact build before
classifying it unsupported.
