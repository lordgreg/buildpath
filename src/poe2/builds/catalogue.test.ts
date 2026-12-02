import { describe, expect, it } from 'vitest';
import {
  POE2_POB_COMMIT,
  selectVerifiedPoe2Builds,
  type Poe2BuildArtifact,
  type Poe2BuildIndex,
} from './catalogue.ts';

const artifact = (patch = '0.5.0', className = 'Ranger'): Poe2BuildArtifact => ({
  game: 'poe2',
  gameVersion: patch,
  id: 'example',
  name: 'Example',
  class: className,
  ascendancy: null,
  skills: [{ name: 'Spark', supports: [], weaponSet: 1 }],
  equipment: [],
  progression: [{ id: 'campaign', order: 1, kind: 'campaign', trigger: 'level', description: 'Step' }],
  evidence: {
    gameVersion: '0.5.0',
    pobVersion: 'v0.23.1',
    pobCommit: POE2_POB_COMMIT,
    seedSha256: 'abc',
    status: 'verified',
    checkpoints: [{ id: 'campaign', passed: true, nodes: ['1'], pobCode: 'code' }],
  },
});

const index: Poe2BuildIndex = {
  game: 'poe2',
  gameVersion: '0.5.0',
  pobVersion: 'v0.23.1',
  pobCommit: POE2_POB_COMMIT,
  builds: [{ id: 'example', file: 'example.json', seedSha256: 'abc' }],
};

describe('selectVerifiedPoe2Builds', () => {
  it('lists only artifacts matching the scoped pin and passing evidence', () => {
    expect(selectVerifiedPoe2Builds(index, { 'example.json': artifact() }).builds).toHaveLength(1);
  });

  it.each([
    ['newer patch', artifact('0.5.5h')],
    ['unsupported class', artifact('0.5.0', 'Marauder')],
    ['draft state', { ...artifact(), evidence: { ...artifact().evidence, status: 'draft' } }],
    ['failed checkpoint', { ...artifact(), evidence: { ...artifact().evidence, checkpoints: [{ id: 'campaign', passed: false }] } }],
  ])('delists %s', (_label, value) => {
    const result = selectVerifiedPoe2Builds(index, { 'example.json': value });
    expect(result.builds).toHaveLength(0);
    expect(result.rejected).toHaveLength(1);
  });

  it('rejects a catalogue pinned to another PoB tree', () => {
    expect(selectVerifiedPoe2Builds({ ...index, pobCommit: 'other' }, {}).builds).toHaveLength(0);
  });
});
