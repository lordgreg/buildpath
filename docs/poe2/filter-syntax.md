# PoE 2 filter syntax feasibility (Phase 0, #48)

Status: **documentary evidence only; live validation not run**. This is not a
PoE 1 compatibility claim or an implementation specification. Target release
was not specified. Installed client reports Steam app 2694490, build 26744644;
that build cannot establish support in an unspecified target release.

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

### Capability matrix

Confidence labels apply to the claim: **High** = present in the official
PoE2-explicit documentation or exact pinned PoE2 filter; **Unknown** = no
PoE2-specific evidence. All are live and target-release unverified.

| Probe area | Current documentary result | Confidence |
|---|---|---|
| WaystoneTier | Official page explicitly identifies condition as PoE2-only, with `WaystoneTier >= 15`. | High |
| Class | Pinned PoE2 file uses `Class == "Waystones"`; not a full registry. | High (this value) |
| BaseType | Pinned PoE2 filter has `BaseType == "Gold"`; exact acceptance/matching still unverified in live client. | High (this value) |
| Sockets | Pinned file uses `Sockets >= 3` and `Sockets >= 2`. | High |
| LinkedSockets / SocketGroup | Generic official condition listings are not PoE2-specific proof; absent from evidence assessed here. | Unknown |
| Quality | Pinned file uses `Quality 0`. | High |
| StackSize | Pinned file uses StackSize conditions. | High |
| Operators | Pinned file proves `>=` in StackSize/Sockets and WaystoneTier, `<=` in WaystoneTier, and `==` in Class. `=`, `!`, `!=`, `<`, `>` not established by that evidence. | High (`>=`, `<=`, `==`); Unknown (others) |
| Show / Hide / Minimal | Show and Hide appear in pinned PoE2 filter. Minimal is documented Ruthless-only, not established for PoE2. | High (Show/Hide); unsupported for BuildPath until proven (Minimal) |
| Continue | Appears in pinned PoE2 filter; behavior itself remains live unverified. | High |
| Styling | Pinned filter uses SetFontSize, SetTextColor, SetBorderColor, SetBackgroundColor, PlayAlertSound, PlayEffect, MinimapIcon. | High |
| Unknown Class/BaseType names | No live rejection evidence; unknown names are unsupported for BuildPath until proven, not classified as runtime-rejected. | Unknown |

No runtime rejection is claimed. "Unsupported for BuildPath until proven" is a
conservative implementation gate, not a claim that the game rejects syntax.

## Reproducible probes

The files in `filter-probes/` are standalone, one-variable fixtures with
explicit control blocks. They are intentionally **not labeled as accepted**.
Load each separately and record client build, exact file, load result, and
whether the uniquely named control item matches. Never combine unknown-name
tests with other candidates: one invalid name may invalidate the whole filter.

See [`filter-probes/README.md`](filter-probes/README.md) for standalone probes,
paired controls, and runbook. Do not replace or edit an existing filter.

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
- NeverSink pinned PoE2 Regular filter, version 0.10.4, blob
  `df4856a50fed7d6b259b7c9d49e8cb452601129f` at the commit above.
