#!/usr/bin/env node
// Deliberately isolated synthetic-only CLI. It reads no external files or data.
const criticalFixture = process.argv.includes('--critical-fixture');
const report = {
  schemaVersion: 1,
  notice: 'Synthetic fixture only; not a production asset audit.',
  coverage: [
    { game: 'poe1', patch: 'synthetic-1', category: 'equipment', references: 1, resolved: 1, missingArtwork: 0 },
    { game: 'poe2', patch: 'synthetic-1', category: 'equipment', references: 0, resolved: 0, missingArtwork: 0 },
  ],
  findings: criticalFixture
    ? [{ severity: 'critical', code: 'SYNTHETIC_CRITICAL_FIXTURE', game: 'poe1', patch: 'synthetic-1', category: 'equipment', id: 'fixture-invalid' }]
    : [],
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exitCode = report.findings.some(({ severity }) => severity === 'critical') ? 1 : 0;
