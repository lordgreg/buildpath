import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TreeSprite from './TreeSprite.tsx';
import type { TreeSpriteFrame } from './TreeSprite.tsx';

const fixture: TreeSpriteFrame = {
  href: '/__official-assets/poe1-passive/assets/fixture.webp',
  sheetWidth: 16,
  sheetHeight: 16,
  x: 4,
  y: 4,
  width: 8,
  height: 8,
};

describe('TreeSprite', () => {
  it('renders a local spritesheet crop without intercepting tree interaction', () => {
    const markup = renderToStaticMarkup(createElement(TreeSprite, {
      frame: fixture,
      centerX: 20,
      centerY: 30,
    }));

    expect(markup).toContain('viewBox="4 4 8 8"');
    expect(markup).toContain('href="/__official-assets/poe1-passive/assets/fixture.webp"');
    expect(markup).toContain('pointer-events="none"');
    expect(markup).toContain('aria-hidden="true"');
  });

  it('rejects remote URLs and out-of-sheet coordinates', () => {
    const remote = renderToStaticMarkup(createElement(TreeSprite, {
      frame: { ...fixture, href: 'https://example.invalid/icon.png' },
      centerX: 20,
      centerY: 30,
    }));
    const outsideSheet = renderToStaticMarkup(createElement(TreeSprite, {
      frame: { ...fixture, x: 12 },
      centerX: 20,
      centerY: 30,
    }));

    expect(remote).toBe('');
    expect(outsideSheet).toBe('');
  });
});
