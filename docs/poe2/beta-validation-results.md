# PoE 2 beta validation results

Session: 2026-12-02, one bundled owner-run Steam/Proton session. This is not
Windows validation and not production approval.

## Target

- Steam app `2694490`, build `26744644`, client tag `0.5.5h` (reference pairing;
  a separately observed client version was not recorded in this session).
- Platform: Steam/Proton on Linux.
- Windows: not available, not tested.

## Pinned filters

| Stage | File | SHA-256 | Load |
|---|---|---|---|
| Campaign | `exilefoundry2-validation-campaign.filter` | `fdca1bb2a521287c937ec6b6c3285fd692833060c9a16d1650c89c780f94bf9d` | PASS |
| Endgame | `exilefoundry2-validation-endgame.filter` | `5d948b7dac2e4ec86e30d4914576fcdb6a48cbbdca926ef0c883ef7eb7f3bae9` | PASS |

Both files loaded without a parser error. No `Hide` or `Continue` rules were
present; unlisted drops reached the magenta Show-all fallback.

The session ran on the pre-rebrand bytes, recorded then under the legacy names
`buildpath2-validation-campaign.filter` (`5563436f…`) and
`buildpath2-validation-endgame.filter` (`a4a94c89…`). The rebrand changed only
the brand header and file name
([`../REBRANDING.md`](../REBRANDING.md)), so the recorded loads and matches
still describe the pinned files above.

## Campaign observations

| Drop | Parsed | Expected | Observed |
|---|---|---|---|
| Orb of Transmutation | `Stackable Currency` / `Orb of Transmutation` | exact BaseType rule, teal border | PASS, teal |
| Uncut Skill Gem (Level 6) | `Uncut Skill Gems` / uncut name | class rule, teal border | PASS, teal |
| Honour Shroud / Sacramental Robe | `Body Armours` / `Sacramental Robe` | Show-all fallback, magenta border | PASS, magenta |
| Waystone (Tier 1) | `Waystones` / tier 1 | class rule, default border | PASS, white default border |

Clipboard parsing and rule selection for these four blocks are pinned in
`src/core/demo/poe2/target-samples.test.ts`.

## Limitations and untested items

- Endgame filter matching was **not tested**; only its load was verified.
- The observed client version/build was not separately recorded.
- The prior selected filter's restoration was not reported. The pinned files
  were added under new names, so no existing filter file was overwritten.
- Unknown and unsupported fields still produce diagnostics. No base name or
  tier is inferred for unsupported layouts.
- Public production use remains disabled. No capability was promoted to
  `beta-enabled` or `production-enabled` by this session.
