import { describe, expect, it } from 'vitest';
import {
  buildPoe1AscendancyPortrait,
  buildPoe1TreeArtMap,
  buildPoe2TreeArtMap,
} from './officialTreeArtwork.ts';

const rect = { x: 2, y: 3, w: 12, h: 13 };

function poe1Sheet(filename: string, coords: Record<string, typeof rect>) {
  return { filename, w: 64, h: 64, coords };
}

function poe2Sheet(image: string, keys: readonly string[]) {
  return {
    frames: Object.fromEntries(keys.map((key) => [key, { frame: rect }])),
    meta: { image, size: { w: 64, h: 64 } },
  };
}

describe('official tree-art metadata adapters', () => {
  it('resolves a class portrait by its exact exported key and never by a display name', () => {
    const data = {
      nodes: {},
      sprites: {
        ascendancy: {
          '0.5': poe1Sheet('https://web.poecdn.com/image/ascendancy-4.webp', {
            ClassesElementalist: rect,
            ClassesSlayer: { x: 30, y: 30, w: 12, h: 13 },
          }),
        },
      },
    } as unknown as Parameters<typeof buildPoe1AscendancyPortrait>[0];

    expect(buildPoe1AscendancyPortrait(data, 'elementalist')).toMatchObject({
      href: '/__official-assets/poe1-passive/assets/ascendancy-4.webp',
      x: 2,
      y: 3,
      width: 12,
      height: 13,
    });
    expect(buildPoe1AscendancyPortrait(data, 'unknown-name')).toBeUndefined();
  });

  it('maps PoE 1 active, inactive and mastery frames only to local file routes', () => {
    const icon = 'Art/Skill.png';
    const activeMastery = 'Art/MasteryActive.png';
    const inactiveMastery = 'Art/MasteryInactive.png';
    const sheet = (name: string, icons: string[]) =>
      poe1Sheet(`https://web.poecdn.com/image/passive-skill/${name}.jpg?digest=ignored`,
        Object.fromEntries(icons.map((key) => [key, rect])));
    const data = {
      nodes: {
        '10': { icon, isNotable: true },
        '11': {
          icon: 'Art/Mastery.png',
          isMastery: true,
          activeIcon: activeMastery,
          inactiveIcon: inactiveMastery,
        },
      },
      sprites: {
        notableActive: { '0.5': sheet('skills-4', [icon]) },
        notableInactive: { '0.5': sheet('skills-disabled-4', [icon]) },
        masteryActiveSelected: { '0.5': sheet('mastery-active-selected-4', [activeMastery]) },
        masteryInactive: { '0.5': sheet('mastery-disabled-4', [inactiveMastery]) },
      },
    } as unknown as Parameters<typeof buildPoe1TreeArtMap>[0];

    const frames = buildPoe1TreeArtMap(data);
    expect(frames.get('10')?.active).toMatchObject({
      href: '/__official-assets/poe1-passive/assets/skills-4.jpg',
      x: 2,
      y: 3,
      width: 12,
      height: 13,
    });
    expect(frames.get('10')?.inactive?.href)
      .toBe('/__official-assets/poe1-passive/assets/skills-disabled-4.jpg');
    expect(frames.get('11')?.active?.href)
      .toBe('/__official-assets/poe1-passive/assets/mastery-active-selected-4.jpg');
    expect([...frames.values()].flatMap((node) => [node.active?.href, node.inactive?.href])
      .filter(Boolean).join(' ')).not.toContain('web.poecdn.com');
  });

  it('maps PoE 2 regular and mastery states by exact icon key', () => {
    const skill = 'Art/skill.png';
    const mastery = 'Art/mastery.png';
    const data = {
      nodes: {
        '20': { icon: skill, isNotable: true },
        '21': { isMastery: true, activeEffectImage: mastery },
        '22': { icon: 'Art/not-exported.png' },
      },
    } as unknown as Parameters<typeof buildPoe2TreeArtMap>[0];
    const activeSkills = poe2Sheet('skills.webp', [`notableActive:${skill}`]);
    const inactiveSkills = poe2Sheet('skills-disabled.webp', [`notableInactive:${skill}`]);
    const activeMasteries = poe2Sheet('mastery-effect-active.webp', [`masteryEffectActive:${mastery}`]);
    const inactiveMasteries = poe2Sheet('mastery-effect-disabled.webp', [`masteryEffectInactive:${mastery}`]);

    const frames = buildPoe2TreeArtMap(
      data,
      activeSkills,
      inactiveSkills,
      activeMasteries,
      inactiveMasteries,
    );
    expect(frames.get('20')?.active?.href)
      .toBe('/__official-assets/poe2-passive/assets/skills.webp');
    expect(frames.get('20')?.inactive?.href)
      .toBe('/__official-assets/poe2-passive/assets/skills-disabled.webp');
    expect(frames.get('21')?.active?.href)
      .toBe('/__official-assets/poe2-passive/assets/mastery-effect-active.webp');
    expect(frames.has('22')).toBe(false);
  });
});
