# Overview

ExileFoundry publishes verified Path of Exile 1 build guides and build-specific loot filters. **Forged by AI. Validated by data.** Every verified guide starts from a reviewed build seed, is measured by a pinned Path of Building oracle at its declared checkpoints, publishes its Path of Building code and gate report, and generates a matching `.filter` file from the same build object.

The site is static, account-free, and runs entirely in your browser with no runtime network calls or analytics.

## Who ExileFoundry is for

- **Players looking for a proven build** — browse the catalogue, inspect measured numbers against published checkpoint gates, copy a Path of Building code (or open the one-click `pobb.in` link), and launch a build-specific loot filter at the right progression phase.
- **Players who only want a fast loot filter** — pick a skill family, ascendancy, or meta build, choose Leveling or Endgame and a strictness tier, and download or write a `.filter` in a few clicks without logging in or importing a character.
- **Reviewers and contributors** — every gate threshold, calibration report, rating evidence record, and compiled build JSON is committed in the repository for independent inspection.

## What "verified" means

Verification in ExileFoundry is a reproducible machine check, not a gameplay endorsement:

1. **Seed compilation** — a hand-curated YAML seed defines the build's skills, passive tree, gear budget, and ordered step plan.
2. **Pinned oracle measurement** — the headless Path of Building engine measures life, effective hit pool (EHP), maximum physical hit, resistances, and DPS at each measured checkpoint under an honest-config whitelist.
3. **Gate validation** — every measured checkpoint must meet the floors in [`scripts/builds/gates.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/scripts/builds/gates.yaml), and every enabled gem must meet its attribute requirements.
4. **Reproducible PoB code** — the published Path of Building code is read back through the oracle to confirm matching passive, gear, and gem counts.

Passing the gates proves the build meets the published floors under the pinned configuration. It does not prove a build is the strongest, fastest, or most enjoyable option; those questions are answered separately by editorial [build ratings](./ratings.html).

## How editorial ratings work

Alongside machine gates, ExileFoundry publishes five independent 1–10 editorial ratings: **tankiness**, **single target**, **map clear**, **cost** (10 = cheapest), and **campaign leveling** (nullable). The four endgame axes derive a `C/B/A/S/S+` medal; campaign leveling is rated separately and never moves the medal.

Each rating is backed by a `ratingEvidence` record (`VERIFIED`, `REVIEWED`, `ESTIMATED`, or `UNMEASURED`) with rationale, evidence, and limitations. Scores of 9 or 10 require dimension-specific evidence, a same-stage comparator, and a named human sign-off. See [Methodology](./methodology.html) and [Validation](./validation.html) for the full details.

## Supported games

- **Path of Exile 1** is live for both verified build guides and build-specific loot filters.
- **Path of Exile 2** filter work exists as an explicitly gated local beta candidate using marked assumed capabilities; it is not enabled on the public site. Verified PoE 2 build guides are gated on the Path of Building 2 feasibility check and a dedicated PoE 2 verification pipeline.

See [Supported games](./games.html) for how game data, capabilities, and compatibility are isolated.

## Navigation and tools

ExileFoundry ships as a static multi-page site with a shared header across:

- **Build catalogue** (`index.html`, `builds.html`) — browse verified builds, chips, and medals.
- **Build guides** (`build.html`) — inspect step plans, passive trees, inventory sheets, and gate reports.
- **Filter builder** (`filter.html`) — generate, customise, and sync `.filter` files.
- **Loot simulator** (`demo.html`) — test drops and `Ctrl+V` clipboard items against the active filter.
- **Behaviour audit** (`tests.html`) — inspect recorded drop-matching outcomes across builds.
- **Changelog** (`changelog.html`) — browse versioned release history.

## What ExileFoundry does not do

- **No accounts or cloud sync** — there is no login, database, or OAuth integration. Saving filters directly to your game folder uses the browser's File System Access API.
- **No runtime network calls** — economy tiers and base item registries are compiled at build time and committed; the browser never calls poe.ninja or Path of Exile APIs.
- **No general-purpose filter editor** — you can add custom rules on top of a locked preset or start from scratch, but ExileFoundry does not import and round-trip arbitrary external `.filter` files.
- **No ladder scraping or popularity claims** — builds are curated by hand and verified against the oracle rather than scraped from character ladders.
- **No monetisation or telemetry** — there are no ads, trackers, or analytics scripts.

## Next steps

- Learn how to use the catalogue, filter builder, and simulator in [Usage](./usage.html).
- Read how builds are measured and rated in [Methodology](./methodology.html).
- Explore the technical layout in [Architecture](./architecture.html).
