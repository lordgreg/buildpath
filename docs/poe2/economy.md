# PoE 2 economy refresh: source and verification draft

## Source and coverage

The bootstrap reads only poe.ninja's public PoE 2 economy surface:

- `GET https://poe.ninja/poe2/api/economy/leagues`
- `GET https://poe.ninja/poe2/api/economy/exchange/current/overview?league=<encoded league>&type=Currency`

The league is selected by exact configured ID (`POE2_LEAGUE`, required) and
must be present in the returned registry. It is never selected by array order.
The overview's `core.primary` is the primary currency ID; its matching line has
`primaryValue: 1`, establishing the unit for all `lines[].primaryValue`
valuations. `core.rates` is validated exchange-rate metadata and is not
substituted for an item valuation. A source probe observed `primary: divine`
and a Divine Orb primary line of `1` for the tested league. The pipeline does
not assume the primary currency based on a fixed value.

Current scope is currency exchange values only. Live requests to the guessed
`/poe2/api/economy/stash/current/...` route returned 404 during investigation,
so no fragments, cards, uniques, or other category coverage is claimed. No
builds API or GGG API is used.

## Safety and verification

The standalone script writes only `src/generated/poe2/economy.json`. Its
optional ETag/body cache is isolated at `.cache/poe2-economy`, keyed by the
exact endpoint path (including the selected league query); it never reads the
PoE 1 cache. On Dec 2, 2026, live checks observed ETags from the league and
Forbidden Rites Currency overview endpoints, then HTTP 304 when each was
re-requested with `If-None-Match`. A 304 is accepted only with a matching,
well-formed, revalidated cache body; corrupt/missing cache cannot be used, and
other HTTP errors do not fall back to stale data. Response batches are
validated before cache persistence and again before snapshot publication. The
output uses a temporary sibling followed by rename, so failures leave the last
good artifact intact.

Run directly with `POE2_LEAGUE='Forbidden Rites' npm run economy:refresh:poe2`;
select another league by setting its exact ID. Focused offline synthetic-fixture
tests: `node --test scripts/refresh-economy-poe2.test.mjs`; these are also run
by the repository `npm test` command.

The fixtures are synthetic test data, not market observations. Artifact
publication is proposed by `.github/workflows/economy-poe2.yml`, independently
of the PoE 1 economy workflow. Its daily schedule reads the repository variable
`POE2_LEAGUE`; when unset, the scheduled run reports a skip rather than guessing
a league. A manual dispatch may provide an exact league ID to override that
variable. The script confirms the ID against the returned league registry.

The workflow keeps its ETag/body cache in `.cache/poe2-economy`, writes only
`src/generated/poe2/economy.json`, and uses the rolling branch
`chore/economy-poe2` for a single review PR. To roll back, disable the PoE 2
workflow or unset `POE2_LEAGUE`, then close its bot PR; the PoE 1 cache,
snapshot and workflow are separate and unaffected.

## Public UI documentation gap

The public league list and API responses were verified live, but this draft
does not yet cite an official poe.ninja UI page or provider documentation
establishing the endpoint-to-UI relationship. Website page requests returned
HTTP 403 challenge responses during investigation; no bypass was attempted.
Treat this as an observed public third-party economy endpoint, not a documented
stability guarantee; obtain and record a verifiable UI route or provider
documentation before representing it as documented support. The automated
refresh does not imply provider-formal documentation or a stability guarantee.
