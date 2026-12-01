# PoE 2 filter probes

These are reproducible fixtures, not confirmed valid filters. The target
release is unspecified. Do not treat successful loading on another release as
target-release validation.

## Safety and runbook

1. Use a disposable test account/character and a quiet session. Do not proceed
   if the desktop is active or the client would need to be updated. Do not
   launch a client, update it, or alter user state as part of this runbook.
2. Record client version, platform, date, target release, and test environment.
   On Linux Steam, the supported local filter folder documented by the
   upstream filter project is
   `steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/My Documents/My Games/Path of Exile 2`
   under the Steam library. In this environment the library root is
   `/mnt/Secondary/SteamLibrary`; do not access it unless the desktop owner
   explicitly confirms a safe test window. Create one uniquely named temporary
   copy per fixture (for example `bp48-waystone-tier.filter`) in that folder.
   Leave every existing filter untouched; never overwrite a file. Select the
   temporary copy via the game's filter selector.
3. If loading fails, stop that file's test and capture only the visible parser
   error text. Do not collect account identifiers, credentials, or personal
   logs. A failed file gives no matching result.
4. If loading succeeds, test only the positive and negative item described in
   the table. Record load acceptance separately from which style appears.
   Restore the previously selected filter, then remove only the uniquely named
   temporary copy. If the previous selection is unknown or restoration is
   unsafe, stop and leave the temporary file in place for the owner.
5. Repeat the full set on the explicitly named target release. Until then,
   mark target release unverified.

The harness used for this commit cannot carry out those GUI steps. All actual
results are therefore **not run**, not inferred from documentation.

## Fixtures and expected outcomes

Fixtures are individual candidate tests. Expected results are hypotheses, not
assertions. Control styles use magenta borders on candidate misses. For an
item property probe, use a Waystone item with the stated property and another
Waystone item that does not meet it; do not use a different class as the
negative control unless the probe specifically tests Class.

| File | Variable | Source / patch | Expected |
|---|---|---|---|
| `operators.filter` | `StackSize >= 2` | Pinned blob uses `StackSize >=` | Same-base stack of 2+ gets green; stack of 1 gets magenta. |
| `class-known.filter` | `Class "Waystones"` | Pinned blob uses `Class == "Waystones"` | Waystone gets green border; non-Waystone control gets magenta. |
| `class-unknown.filter` | Unknown Class value | Synthetic `BuildPath Definitely Not A Class` | Record load/rejection only; runtime rejection is not presumed. |
| `basetype-known.filter` | `BaseType == "Gold"` | Exact BaseType appears in pinned PoE2 blob | Gold currency item gets green; non-Gold control gets magenta. Confirm item tooltip base name exactly `Gold`; do not test an item merely named/unique Gold. |
| `basetype-unknown.filter` | Unknown BaseType | Synthetic invalid value | Record load/rejection only; runtime rejection is not presumed. |
| `waystone-tier.filter` | `WaystoneTier >= 15` plus Class control | Official PoE2-only docs; pinned blob | Tier 15+ gets green; lower-tier Waystone gets magenta. |
| `sockets.filter` | `Sockets >= 1` | Pinned blob uses `Sockets >= 2/3` | Compare same-class Waystones with zero vs one+ sockets if obtainable; do not infer actual match without an item. |
| `linked-sockets.filter` | `LinkedSockets >= 2` | Generic docs only; test gap | Load outcome and matching separately; use paired same-class item with differing linked count. |
| `socket-group.filter` | `SocketGroup RGB` | Generic docs only; test gap | Load outcome and matching separately; test an item with RGB group and a same-class non-RGB control. |
| `quality.filter` | `Quality >= 1` | Pinned blob contains `Quality 0` | Compare same-class quality 0 and positive-quality items. |
| `stack-size.filter` | `StackSize >= 2` | Pinned blob uses StackSize | Compare same-base stack sizes 1 and 2+. |
| `operator-equal.filter` | `Class ==` | Pinned blob uses `Class == "Waystones"` | Waystone green; non-Waystone control magenta. |
| `continue.filter` | Continue on first matching Waystone rule | Pinned blob uses Continue | Tier 15+ Waystone should retain green border and get blue background from second rule; lower-tier Waystone gets blue background only. Compare styles independently. |
| `set-font-size.filter` | SetFontSize 42 | Pinned blob uses 42 | Waystone label appears larger than baseline control; visual rendering only. |
| `set-text-color.filter` | SetTextColor | Pinned blob uses this action | Waystone text teal; control unchanged. |
| `set-border-color.filter` | SetBorderColor | Pinned blob uses this action | Waystone border teal; control magenta. |
| `set-background-color.filter` | SetBackgroundColor | Pinned blob uses this action | Waystone background green; control unchanged. |
| `play-alert-sound.filter` | PlayAlertSound | Pinned blob uses `PlayAlertSound 3 300` | Audible alert on matching Waystone; sound depends on game settings. |
| `play-effect.filter` | PlayEffect Blue | Pinned blob uses PlayEffect | Blue effect on matching Waystone; record whether visible. |
| `minimap-icon.filter` | MinimapIcon | Pinned blob uses MinimapIcon | Blue diamond on matching Waystone minimap marker. |

Use the game's actual dropped items as inputs. Do not invent item names:
Waystones must be confirmed by in-game class/tier, and the BaseType probe's
positive item must have exact displayed base `Gold`. The unknown-name probes
have no matching item; their only result is whether the entire filter loads.
The pinned filter's `Class == "Waystones"` and `WaystoneTier >= 15` example is
at blob lines 2918-2923; the explicit `Sockets >= 2/3` examples are at lines
4453-4468; `Quality 0` and `StackSize` occur in the same pinned blob.

The comparator fixtures test only `>=` and `==`; do not claim coverage for
`!`, `!=`, `<`, `<=`, `=`, or `>` from them. Avoid editing fixtures: create
new copies only for separately approved test cases.

## Probe limitations

The official docs and exact pinned filter blob are cited in
[`../filter-syntax.md`](../filter-syntax.md). Do not label a candidate
runtime-rejected based on missing evidence. Until successful target-release
load and matching are recorded, it is unsupported for BuildPath emission.
