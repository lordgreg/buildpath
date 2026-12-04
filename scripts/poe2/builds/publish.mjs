#!/usr/bin/env node
// PoE 2 publication means only the committed generated artifact/code/report;
// it must not create remote pastes or invoke the PoE 1 publisher. Until a
// publication command can validate and round-trip current evidence against
// isolated output, fail closed rather than implying publication occurred.
console.error(
  'PoE 2 publication is unavailable: current production patch facts, seed and verification-input hashes, passing report, complete human review/ratings, and a successful PoB2 code round-trip are required. Run the PoE 2 build and check pipeline first; no remote publisher is supported.',
);
process.exitCode = 1;
