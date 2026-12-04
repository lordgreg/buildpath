#!/usr/bin/env node
// PoE 2 human evidence is bound to the exact seed, verification input and
// oracle report in verification-inputs/<id>.json. There is no separate
// signature document or guide-rating authoring contract yet. Never reuse
// PoE 1's YAML stamping command: it would create evidence PoE 2 cannot verify.
console.error(
  'PoE 2 signing is unavailable: provide reviewed humanEvidence (reviewer, HTTPS evidence URL, and all five ratings) in the verification input, then rerun current PoB2 verification. This command will not create or alter evidence.',
);
process.exitCode = 1;
