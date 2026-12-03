# Spark guide browser review

Run from the repository root after installing Chromium:

```sh
npm ci
npm run build
node scripts/browser/install.mjs
node scripts/browser/spark-guide.mjs
```

The browser regression reads expected checkpoint gems, equipment, requirements,
and measurements from the authored PoB2 inputs, seed, and matching draft report.
It opens the local-only guide in Chromium, switches the progression stage,
checks the selected tree and stage content, checks the independent tree
comparison controls, fails on browser errors or horizontal page overflow, and
verifies that production JavaScript contains no Spark draft identifiers.

The runner captures a full-page screenshot for each checkpoint at both required
viewports. The viewport sizes are **1365×900** (desktop) and **375×812** (mobile);
the full-page images include the selected passive tree, measurements, skills,
and equipment for owner review.

Screenshots are retained here as review evidence, not used as site artwork.
