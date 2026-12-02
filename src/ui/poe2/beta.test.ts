import { describe, expect, it } from 'vitest';
import { getPoe2BetaNotice } from './beta.ts';

describe('PoE 2 beta notice', () => {
  it('derives the assumptions from the capability contract', () => {
    const notice = getPoe2BetaNotice();
    expect(notice.title).toBe('Path of Exile 2 beta');
    expect(notice.assumptions).toHaveLength(8);
    expect(notice.assumptions.map((entry) => entry.id)).toEqual(
      expect.arrayContaining([
        'linked-sockets',
        'map-tier',
        'operators',
        'quality',
        'show-hide',
        'sockets',
        'stack-size',
        'continue',
      ]),
    );
    for (const assumption of notice.assumptions) {
      expect(assumption.assumption.trim()).not.toBe('');
      expect(assumption.note.trim()).not.toBe('');
    }
    expect(notice.summary).toContain('assumed rather than verified');
    expect(notice.summary).toContain('not production-enabled');
  });

  it('names disabled capabilities and keeps the guide state honest', () => {
    const notice = getPoe2BetaNotice();
    expect(notice.disabled).toContain('socket-group');
    expect(notice.assumptions.map((entry) => entry.id)).not.toContain('class');
    expect(notice.target).toEqual({
      clientTag: '0.5.5h',
      steamBuildId: '26744644',
      dataExport: '0.5.5.10',
      releaseEquivalenceProven: false,
    });
    expect(notice.guide.available).toBe(false);
    expect(notice.guide.message).toContain('guides are not available');
  });
});
