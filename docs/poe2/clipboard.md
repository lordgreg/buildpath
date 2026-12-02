# PoE 2 clipboard parsing

`src/core/demo/poe2/parse-clipboard.ts` is an offline, fail-closed extraction
probe. It recognizes externally evidenced English headers and returns
`{ className?, baseType?, waystoneTier? }`:

- `Item Class: Waystones`, `Rarity: Normal` with one `Waystone (Tier N)` base
  line, or `Rarity: Rare` with a display-name line then that base line. Tier is
  taken from an explicit `Waystone Tier: N` property when present, otherwise
  from the evidenced `Waystone (Tier N)` base name.
- `Item Class: Stackable Currency`, `Rarity: Currency`, then one currency name
  line.
- Uncut Spirit/Support/Skill Gems with `Rarity: Currency` and one matching
  `Uncut ... Gem (Level N)` line; this line is retained as `baseType`.
- Augment/Currency, Crossbows/Rare, Spears/Magic or Rare, Bucklers/Magic and
  Body Armours/Rare headers. Crossbows/Spears/Bucklers only extract the class;
  a rare Body Armours header extracts the second line as `baseType`.

The parser preserves separator sections and only considers header names before
the first item-property separator. `usable` is false when a header is missing,
duplicated, non-adjacent, or outside the supported layouts; callers must not
match such results. Unsupported optional lines produce diagnostics without
invalidating an otherwise supported header. Conflicting or invalid tier fields
are omitted and diagnosed. The tier parser accepts only one safe positive
integer, and only for Waystones. The pinned examples show tiers 1, 13, and 15;
they do not establish the game's maximum, so the parser does not impose one.

Other classes/rarities, unique-item name/base conventions, malformed or
localized headers, embedded multiple items without a clear boundary, and
properties such as stack size or quality are unsupported. Unknown lines are
diagnosed; no base or property is inferred from them. CRLF/CR, separator lines,
and blank-line-separated items are handled.

Format evidence: Sidekick-Poe/Sidekick parser tests pinned at
[`79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7`](https://github.com/Sidekick-Poe/Sidekick/tree/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7),
specifically [WaystoneParsing.cs](https://github.com/Sidekick-Poe/Sidekick/blob/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7/tests/Sidekick.Game.Parser.Tests/Poe2/Parser/WaystoneParsing.cs)
and [CurrencyParsing.cs](https://github.com/Sidekick-Poe/Sidekick/blob/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7/tests/Sidekick.Game.Parser.Tests/Poe2/Parser/CurrencyParsing.cs),
[GemParsing.cs](https://github.com/Sidekick-Poe/Sidekick/blob/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7/tests/Sidekick.Game.Parser.Tests/Poe2/Parser/GemParsing.cs),
[AugmentParsing.cs](https://github.com/Sidekick-Poe/Sidekick/blob/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7/tests/Sidekick.Game.Parser.Tests/Poe2/Parser/AugmentParsing.cs),
[WeaponParsing.cs](https://github.com/Sidekick-Poe/Sidekick/blob/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7/tests/Sidekick.Game.Parser.Tests/Poe2/Parser/WeaponParsing.cs),
and [OffhandParsing.cs](https://github.com/Sidekick-Poe/Sidekick/blob/79a5f0ce6121ba3d17a408e3b5f1b7eb22d686e7/tests/Sidekick.Game.Parser.Tests/Poe2/Parser/OffhandParsing.cs).
The parser tests also include four owner clipboard samples captured from the
Steam/Proton target (`0.5.5h`): currency, an uncut skill gem, a rare
`Body Armours` item and a Normal Tier 1 Waystone. Those samples establish
these concrete layouts; they do not establish in-game visibility or every
property mapping. Matching and style application are outside this offline
parser slice and are covered by the candidate compiler tests.
