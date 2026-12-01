# PoE 1 compatibility baseline

Phase 0 records the bytes shipped before multi-game integration. The committed
`src/compatibility/poe1-baseline.json` records the app version as provenance,
the raw generated economy input hash, and hashes for compiled presets, filter
and audit goldens, and generated build artifacts. The app version is not a
release blocker.

The current pinned baseline was refreshed against release `0.93.3` at
`1ddd3c670369a22a36ee00dbbf2175205efd89cf`. This is a fixed reference for the
compatibility artifacts, not a requirement that future builds use that commit.
The original historical pin was `0.93.1` at `860815b`; its manifest and hashes
remain in the original #51 history (`8f62fc6` and `028130b`). The refresh only
updates artifacts changed by upstream `fix(presets): keep minion wands out of
caster filters` (`376bffd`) and `fix(builds): give the Repulsion Hierophant
wands and a Heavy Belt` (`c426f93`), plus the recorded version and exact base.

Exact hashes for non-build artifacts are checked while the raw
`src/generated/economy.json` hash matches the recorded input. This keeps the
byte-for-byte guard meaningful for fixed inputs without blocking the existing
economy refresh workflow. Generated build artifacts remain hash-checked
independently when economy changes; they are not economy-driven. When the
economy input moves, existing golden, generated-data, preset, audit, and build
validations still apply, and intentional outputs must be reviewed in the PR.
The test also checks the complete artifact path set.

Existing tests exercise URL parsing (including legacy selection forms), share
code decoding, saved builds, selection-keyed My rules, folder snapshots and
ownership checks, and filter filenames. The landing-page test executes the
inline script in `index.html` to verify legacy selection hashes forward
unchanged and no-hash visits stay on the catalogue.

Run `npm run test:compat:poe2` to check the fixed-input PoE 1 artifact baseline,
exercise the cross-game saved-build/share boundary, and check the baseline
again. The PoE 2 fixture is opaque test state and rules, not a PoE 2 dataset;
normal `npm test`, build and CI behavior stay unchanged. New game-specific
generated namespaces are not prohibited.

## Intentional refresh

Do not refresh this manifest as a side effect of `npm test` or a generated-data
build. For a deliberate PoE 1 release/preset change:

1. Review the corresponding generated-data and golden diffs and run the normal
   subsystem tests.
2. Update affected artifact hashes and, when economy input changes, record the
   SHA-256 of raw `src/generated/economy.json` in `inputs.economy`. Update
   `appVersion` only to preserve accurate provenance. Hash bytes directly; do
   not normalize JSON, line endings, or filter output.
3. Run the compatibility test and full CI commands. Include the reviewed
   manifest change with the intentional PoE 1 change.

The manifest is an immutable guard, not a second copy of the golden/build data.
It preserves fixed-input compatibility while allowing reviewed economy-driven
updates through the existing validations.
