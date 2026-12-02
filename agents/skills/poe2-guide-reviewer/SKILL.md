---
name: poe2-guide-reviewer
description: Independently review ExileFoundry Path of Exile 2 guides for the scoped 0.5.0 / PoB2 v0.23.1 production target. Check artifact consistency and evidence boundaries; do not certify unsupported patches or mechanics.
---

# PoE 2 Guide Reviewer

## Review scope

- Accept only PoE 2 **0.5.0** artifacts measured by PoB2 **v0.23.1** at
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`.
- Supported classes are Ranger, Huntress, Warrior, Mercenary, Druid, Witch,
  Sorceress and Monk. Confirm that each skill, support, allocation, item and
  modifier belongs to the pinned-data scope.
- Treat later patches (including 0.5.5h) and arbitrary imported PoB codes as
  unsupported until explicitly approved.

## Review checklist

1. Confirm build identity, patch, PoB pin and input hashes match the report.
2. Confirm every advertised checkpoint has a passing gate report and that the
   exact published PoB code reloads to the measured configuration.
3. Check attributes, Spirit reservation, class, skills, supports, equipment and
   authored tree against the measured artifact. Unsupported or unresolved
   required content blocks that build.
4. Keep gate outcome, deterministic grade and editorial ratings separate.
   Follow `docs/RATINGS.md`; ratings need their own evidence and human sign-off.
5. Mark quest availability, stage-obtainable gear, drops, gameplay quality and
   current-patch behavior as unknown unless separately evidenced. Do not infer
   them from PoB.
6. Reject unsupported mechanics or stale/mismatched evidence. Delist the
   affected build; do not block unrelated supported builds.

## Limits

PoB2 is the numerical oracle, not a game client. This review does not
independently reimplement or certify every PoB calculation. It verifies
provenance, supported scope, artifact agreement and the recorded evidence.
