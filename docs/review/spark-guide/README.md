# Spark guide browser review

Run from the repository root after installing Chromium:

```sh
npm ci
npm run build
npm run poe2:builds:drafts
node scripts/browser/install.mjs
node scripts/browser/spark-guide.mjs
```

For manual review, compile the local draft bundle, start Vite, then open the
local-only route:

```sh
npm run poe2:builds:drafts
npm run dev -- --host 127.0.0.1
```

Open
[`http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft`](http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft).
The local draft is shown only in Vite development mode. Production JavaScript
remains checked for the absence of the draft ID and its checkpoint content.

The browser regression reads expected checkpoint gems, equipment, requirements,
and measurements from the compiled draft, authored seed, PoB2 inputs and
matching draft report. It waits for the guide and validated draft badge rather
than taking a screenshot at the initial loading state. It then switches through
all eight checkpoints and checks gem roles/levels, equipment, requirement and
measurement values, exact highlighted passive/ascendancy node IDs, level-based
ordinary-point accounting, trial-award instructions, item rarity and any
source-supplied requirements, and matching PoB2 code. It records the actual
network responses, fails on request/console/page errors or horizontal overflow, checks the tree
comparison controls, and verifies that production JavaScript excludes the draft.

The initial Firefox CLI screenshot that showed “Loading draft evidence...” was
captured before the app's asynchronous imports and evidence hash validation had
settled. Chromium confirms all three committed evidence JSON files load without
network or console errors. Browser inspection also exposed a real decoder defect:
PoB2 emits an active self-closing empty `<ItemSet/>` for the unequipped level-1
scenario, which the decoder rejected. The decoder and regression test now accept
that valid empty item set without synthesizing equipment.

The runner captures a full-page screenshot for each checkpoint at both required
viewports. The viewport sizes are **1365×900** (desktop) and **375×812** (mobile);
the full-page images include the selected passive tree, measurements, skills,
and equipment for owner review.

Screenshots are retained here as review evidence, not used as site artwork.
