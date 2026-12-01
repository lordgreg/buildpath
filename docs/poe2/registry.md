# PoE 2 filter registry review

The initial registry is for development. It contains only exact `Class` and
`BaseType` values with recorded client evidence. The browser does not import it.
This initial registry is enough to seed compiler development; it does not
cover the names needed by the full PoE 2 presets.
Production publication still requires the source conditions in
[`game-data-sources.md`](game-data-sources.md) and target validation in
[#64](https://github.com/lordgreg/buildpath/issues/64).

## Regenerate

Run this from the repository root with network access to the pinned RePoE
snapshot:

```sh
npm run --silent extract:repoe:poe2 > .poe2-registry.local
diff -u docs/poe2/filter-registry.json .poe2-registry.local
```

After reviewing an intentional difference, copy the output to
[`filter-registry.json`](filter-registry.json). For source investigation, run
`npm run --silent extract:repoe:poe2 -- --maintenance` and redirect the result to
an ignored `*.local` file. Normal tests and builds use no RePoE network calls.

## What to review

- The maintenance catalogue describes the pinned RePoE PoE 2 export. Keep it
  local. Its class, category, drop-level, tag and release-state fields are
  source metadata. A `released` row or a numeric drop level does not establish
  that an item drops or that the filter accepts its name.
- [`registry-review.json`](registry-review.json) records exact, case-sensitive
  names from the [client probe observations](filter-syntax.md#target-client-observations-build-26744644).
  Link each observed spelling to its source identifier where one exists.
  An explicit supplement can account for a name missing from the source if a
  recorded client probe establishes the exact value.
- The pinned export labels class ID `Map` as `Waystones` and the base ID
  `Metadata/Items/Currency/GoldCoin` as `Gold`. The positive client probes
  independently establish those two spellings for the target build. This
  spot-check does not establish equivalence between the client and the export.
- Record a removed value when the client rejects it or a reviewed decision
  excludes it. Rerun extraction after changing the pin or the review. Do not
  derive accepted names by pluralizing item classes or by copying PoE 1 names.
- Record positive drop observations separately. A parser pass can establish
  that the client accepts a spelling without proving that the item drops.
  Persist only the names the filter needs; add tags only when a consumer needs
  them and they have been reviewed.

## Attribution and removal

Source: [RePoE's PoE 2 export](https://repoe-fork.github.io/poe2/), derived from
Grinding Gear Games game data. BuildPath is not affiliated with or endorsed by
Grinding Gear Games. The owner decision covers a minimal derived registry.

If Grinding Gear Games objects to use of the data, disable affected PoE 2
filter generation and downloads, remove the reviewed data and affected
filters, and redeploy the site without them. Remove any affected release
attachments separately. The PoE 1 registries and outputs have their own paths.
