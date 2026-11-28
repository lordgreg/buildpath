import { describe, expect, it } from 'vitest';
import {
  alertCue,
  alertSoundName,
  playAlertCue,
  speakAlert,
  spokenAlertLabel,
} from './alertSound.ts';
import type { NamedAlertSound } from '../../core/filter/types.ts';

const NAMED: readonly NamedAlertSound[] = [
  'ShAlchemy',
  'ShBlessed',
  'ShChaos',
  'ShDivine',
  'ShExalted',
  'ShFusing',
  'ShGeneral',
  'ShMirror',
  'ShRegal',
  'ShVaal',
];

describe('demo alert cues', () => {
  it('has no cue for silence or an unknown id', () => {
    expect(alertCue(undefined)).toBeNull();
    expect(alertCue('None')).toBeNull();
    expect(alertCue(0)).toBeNull();
    expect(alertCue(17)).toBeNull();
    expect(alertCue(2.5)).toBeNull();
  });

  it('has an original motif for every filter id', () => {
    for (let id = 1; id <= 16; id += 1) {
      const cue = alertCue(id);
      expect(cue?.notes.length, `alert ${id}`).toBeGreaterThan(0);
      for (const entry of cue!.notes) {
        expect(entry.frequency).toBeGreaterThan(0);
        expect(entry.duration).toBeGreaterThan(0);
        expect(entry.start).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('has a motif for every named alert', () => {
    for (const sound of NAMED) {
      expect(alertCue(sound)?.notes.length, sound).toBeGreaterThan(0);
    }
  });

  it('gives the signature orbs distinct motifs', () => {
    const motifs = new Set(
      [7, 8, 'ShMirror', 'ShDivine', 'ShExalted', 'ShChaos'].map((sound) =>
        JSON.stringify(alertCue(sound as number | NamedAlertSound)!.notes),
      ),
    );
    expect(motifs.size).toBe(6);
  });

  it('labels alerts for the filter and for the voice', () => {
    expect(alertSoundName(8)).toBe('Alert 8');
    expect(alertSoundName('ShMirror')).toBe('ShMirror');
    expect(spokenAlertLabel(8)).toBe('Alert 8');
    expect(spokenAlertLabel('ShMirror')).toBe('Mirror');
    expect(spokenAlertLabel('ShDivine')).toBe('Divine');
    expect(spokenAlertLabel('ShExalted')).toBe('Exalted');
    expect(spokenAlertLabel('ShChaos')).toBe('Chaos');
  });

  it('does not throw without an audio context or speech engine', () => {
    expect(() => playAlertCue(6)).not.toThrow();
    expect(() => playAlertCue('ShMirror')).not.toThrow();
    expect(() => speakAlert(6)).not.toThrow();
  });
});
