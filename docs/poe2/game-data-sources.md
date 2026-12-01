# PoE 2 game-data source feasibility

Status: Phase 0 research only. No PoE 2 data is added to BuildPath.
Research performed 2026-12-01. This is a technical/source-rights assessment,
not legal advice.

## Decision

- **Do not ingest or redistribute any candidate dataset yet.** The official
  developer documentation says GGG does not officially provide in-game data
  exports except the PoE 2 passive tree. Its public data-export surface does
  not cover item classes, base items, gems, or tags. It grants no data
  redistribution permission for those categories.
- **Best technical candidate for a future, narrowly scoped source probe:**
  inspect a community-produced, pinned data snapshot such as
  [`LocalIdentity/poe2-data`](https://github.com/LocalIdentity/poe2-data) or
  evaluate an extractor against a locally held, lawfully obtained game
  installation. Neither candidate is approved for committing derived data:
  the sampled snapshot has no data license and no traceable game-patch
  version; the extractor's code license does not license GGG's game data.
- **BuildPath PoE 1 RePoE must not be a PoE 2 fallback.** RePoE explicitly
  identifies its generated data as GGG-owned and conditions use/publication on
  GGG's terms. It is also a PoE 1 source, not a PoE 2 catalog. Missing,
  unverified, or unlicensed PoE 2 names must fail closed, not be filled from
  the PoE 1 registry.
- Phase 1 should remain blocked until both (1) coverage/freshness are measured
  against a known PoE 2 release and (2) publication rights for the exact data
  and transformations are established. Attribution or an open-source
  extractor license alone is not permission.

## Scope and terminology

“Character class” means the playable character archetype (for example,
Marauder); “item class” means a category assigned to an item (for example,
flask or weapon). They are separate tables and must not be counted together.
“Base item” means an individual base type, not a unique-item name.

The sample's `SiteVisibility` field is an undocumented game-data field here;
it is reported as raw values only. Neither it nor `DropLevel` is assumed to
mean “droppable.” Similarly, table presence, a localized display name, an
internal row, or an item's existence in a community dump does not establish
that a string is accepted by the `.filter` language's `Class` or `BaseType`
conditions. No authoritative PoE 2 filter-language registry was found in the
official documents reviewed. A future registry must validate those
names/semantics against the game, rather than copying all internal table rows.

## Candidate comparison

| Candidate | Classes, bases, gems, tags | Completeness and freshness evidence | Rights and suitability |
|---|---|---|---|
| [GGG developer data exports](https://www.pathofexile.com/developer/docs/data) and [file formats](https://www.pathofexile.com/developer/docs/game) | Official data exports page says it does **not** officially provide in-game data outside supported APIs, except PoE 2 passive trees. The listed PoE 2 export is [`grindinggear/poe2-skilltree-export`](https://github.com/grindinggear/poe2-skilltree-export/tree/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36); it does not supply the four target catalogs. File-format docs describe filters and the PoE 2 build planner, not an item/gem/tag export. | No official item-class, base-item, gem, or tag snapshot to count or pin. Therefore target-catalog coverage is unavailable, not “zero entries in the game.” Official data release cadence for these catalogs does not apply because no such export is listed. | Best authority for what GGG publishes and for any future official export. No redistribution grant for the missing categories was located. Do not query undocumented GGG endpoints or infer permission from public availability. |
| [LocalIdentity/poe2-data](https://github.com/LocalIdentity/poe2-data) static converted dump | Provides files named `baseitemtypes`, `itemclasses`, `characters`, `skillgems`, `tags`, and `gemtags`. Probe counts and structural caveats are below. Item classes and playable characters are distinct. | The pinned commit is dated 2025-01-21 and identifies itself as `0.1.1`; its README credits `poe2-datconverter` but records no game patch/build. In this assessment (2026-12-01), that is a 679-day-old repository snapshot, **not** a measured game-data lag. No upstream patch timestamp or per-table freshness metadata was found, so release freshness/update latency is unknown. | No license file or data-use grant was present in the pinned repository tree. Not suitable for redistributed/committed data absent permission. An attribution disclaimer is not a license. |
| [repoe-fork/RePoE](https://github.com/repoe-fork/repoe) | Its README describes base items, item classes, gems and tags for PoE 1; it also has character data. Those table names alone do not make it PoE 2 data. | Current observed repository HEAD at research time was `3cb0a0f56532dcf4392748d23343d81f7c65ae98`, authored 2026-11-19. This commit date reflects repository activity, not a verified PoE 2 game patch or release lag. | `LICENSE.md` licenses the software as MIT, but explicitly says generated `data` files are GGG-owned and shall not be used or published except in accordance with GGG terms. PoE 1 only: categorically unsuitable as a PoE 2 fallback. |
| [`poe2-toolkit`](https://github.com/rajtik76/poe2-toolkit/tree/b3999e517330eb3f4cbb7a6587b8fae7a00053a6) / extractor pipeline documented by [`exile2exile`](https://github.com/rajtik76/exile2exile/tree/5e0ce82741409cced9de2301d4b5cb585ac483a8) | Toolkit is code, not a committed data export. Its companion documents an extractor producing item/gem-related game data from the patch distribution. This may provide a repeatable acquisition path, not proof of complete filter-usable catalogs. | Toolkit HEAD observed at `b3999e517330eb3f4cbb7a6587b8fae7a00053a6`; companion HEAD at `5e0ce82741409cced9de2301d4b5cb585ac483a8`. The toolkit says it follows the patch server's current version and the CDN keeps only the current one, so there may be no immutable upstream release to pin. That is a limitation, not freshness evidence. Must capture local source/build identifiers and output hashes for each measurement. | Toolkit code is MIT-licensed at the pinned revision. Its `NOTICE.md` says the toolkit ships code only and that all game content/data/art remain GGG property. The code license therefore does not grant data rights. Evaluate only as a tool in a separately approved, local read-only experiment. Do not automate GGG API calls, scrape builds, or commit extracted data without established rights. The extractor was not run for this feasibility report. |

### Community snapshot probe (reproducible sample, not a full audit)

The companion script
[`data-source-probes/measure-community-snapshot.py`](./data-source-probes/measure-community-snapshot.py)
fetches only six JSON files from immutable commit
`6a49dbd72e745d338958525c4c570b4891719c72`, verifies each downloaded
SHA-256, parses counts, and keeps no downloaded data. Run with Python 3:

```sh
python3 docs/poe2/data-source-probes/measure-community-snapshot.py
```

Observed result on 2026-12-01:

| File | Rows | SHA-256 |
|---|---:|---|
| `baseitemtypes.json` | 3,209 | `31336e5591fdfbe7be380f6b3f581720d7a829d68c760a8c78d0bbed04dca0c4` |
| `itemclasses.json` | 108 | `073aed8e0f50ada36bacd42b365999c68821072a59e3c4ac2e3d0dfbb8ccdb34` |
| `characters.json` | 12 | `9dd816532ccf384c99047d52ce75593d2bdddf213f45f2ad22c032177f0e85f2` |
| `skillgems.json` | 579 | `b893718a63aa521f551de1e58ef15cfe93973a858a4a463daca63406dc5298ad` |
| `tags.json` | 1,119 | `32ad4a4f526307f2ee84ef243101461bf934c8c724dfad6fa6b929873aa9b3bb` |
| `gemtags.json` | 64 | `bf4b54d22585855f2dfd158f0802043ad707f2631475f90ef321f1fef28602f9` |

Further measured structure: 2,788 of 3,209 base rows have a `Name`; 421 do
not. All 3,209 have a non-null `DropLevel`, 1,294 have tags, and their
`SiteVisibility` values are 0: 1,546; 1: 1,655; 2: 8. There are 79 distinct
item-class references in the base rows; of 108 item-class rows, 84 have a
`Name`. The separate character table contains 12 named rows. The gem table
has 579 rows with no direct `Id` or `Name` field; its links refer to base item
IDs. All 579 references matched 579 distinct base IDs in this pinned sample.

These are structural coverage counts for one 2025 snapshot only. They are not
counts of in-game droppable items, filter-language classes, accessible
translations, or coverage of the current PoE 2 release. Table cardinality is
not completeness. In particular, placeholder/unnamed rows and
language-specific tables need classification before any registry can be
derived. The official source has no corresponding catalogs, so a meaningful
official-vs-community row-by-row coverage ratio cannot be calculated.

The content hashes make this sample reproducible; the pinned repository
revision and its commit date make the observation immutable. The script's
execution date is only the access/probe date. It must not be presented as a
game patch version or as evidence that the dump was current then.

## Recommendation by purpose

1. **Authority and permission:** use GGG's supported, explicitly published
   exports only. For the requested catalogs, none is currently documented.
   Recheck the official documentation manually before a later phase; do not
   substitute an undocumented endpoint.
2. **Technical schema discovery:** a commit-pinned community dump can inform
   field exploration after obtaining rights review, but cannot alone establish
   production completeness, current release alignment, or accepted filter
   names. A locally run extractor may help compare against a known installed
   patch, subject to GGG terms and separate data-rights approval.
3. **Published BuildPath registry:** require a reviewed, exact PoE 2 release
   identifier; repeatable extraction and hashes; explicit classification of
   character classes vs item classes; exclusions for internal, hidden,
   localized, non-droppable, and unsupported rows; in-game/filter validation
   of every emitted `Class`/`BaseType`; and documented permission for the
   derived data's intended publication. If any gate is unknown, do not publish
   the data and do not fall back to PoE 1.

## Research boundaries and limitations

- Official GGG developer pages were read manually on 2026-12-01. No GGG API
  requests were made. No build/profile pages were scraped.
- GitHub commit/tree metadata and raw community JSON were read at immutable
  revisions; no proprietary dataset was added to this repository. The sample
  script fetches, verifies, counts, and discards response bytes.
- This is a feasibility comparison, not a legal opinion, exhaustive format
  audit, in-game filter validation, or Phase 1 extractor. It does not establish
  the licensing or completeness of a community snapshot.
- Follow-up required before ingestion: confirm intended redistribution with
  the relevant rights holder or obtain a suitable explicit grant; pin and
  record a current PoE 2 patch/build; compare table counts and names to an
  authoritative in-game/filter oracle; and establish update latency from
  successive patch releases rather than repository access dates.
