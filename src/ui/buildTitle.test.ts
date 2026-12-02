import { describe, expect, it } from 'vitest';
import { SITE_NAME } from '../core/site.ts';
import { buildGuideTitle } from './buildTitle.ts';

describe('build guide title', () => {
  it('names the build in the browser tab', () => {
    expect(buildGuideTitle('Boneshatter Juggernaut')).toBe(
      `Boneshatter Juggernaut · ${SITE_NAME} build guide`,
    );
  });

  it('falls back to the page title when no build is selected', () => {
    expect(buildGuideTitle()).toBe(`${SITE_NAME} build guide`);
    expect(buildGuideTitle(null)).toBe(`${SITE_NAME} build guide`);
  });
});
