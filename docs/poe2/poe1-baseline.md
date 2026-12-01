# PoE 1 compatibility baseline

Phase 0 records the bytes shipped before multi-game integration. The committed
`src/compatibility/poe1-baseline.json` pins the app version, compiled presets,
all filter and audit goldens, and every committed generated build JSON artifact.
The test compares exact SHA-256 values and the complete artifact path set, so
new, removed, and modified files fail CI. Existing tests continue to exercise
URL parsing, share-code decoding, saved builds, selection-keyed My rules,
folder snapshots and ownership checks, and filter filenames.

## Intentional refresh

Do not refresh this manifest as a side effect of `npm test` or a generated-data
build. For a deliberate PoE 1 release/preset change:

1. Review the corresponding generated-data and golden diffs and run the normal
   subsystem tests.
2. Update only the affected hashes and the pinned app version, if applicable,
   in `poe1-baseline.json`. Hash bytes directly; do not normalize JSON, line
   endings, or filter output.
3. Run the compatibility test and the full CI commands. Include the reviewed
   manifest change with the intentional PoE 1 change.

The manifest is an immutable guard, not a second copy of the golden/build data.
It intentionally freezes the pre-integration baseline; routine PoE 1 changes
must make an explicit, reviewed update.
