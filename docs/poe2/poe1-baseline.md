# PoE 1 compatibility checks

Run `npm run test:compat:poe2` to check the cross-game saved-build/share
boundary and the fixed PoE 1 artifact baseline. The fixture uses opaque PoE 2
state and rules, not a PoE 2 dataset. This command is opt-in; regular
`npm test`, `npm run build` and CI remain unchanged.

The artifact check pins current PoE 1 generated outputs and representative
filter/audit goldens. Economy refreshes may update filter-related outputs when
`src/generated/economy.json` changes; PoB build artifacts remain pinned. Review
and explicitly refresh the baseline for intentional PoE 1 changes. New
game-specific generated namespaces are not prohibited.
