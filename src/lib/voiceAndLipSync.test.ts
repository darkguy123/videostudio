import { describe, expect, it } from 'vitest';
import {
  estimateDialogueDuration,
  generateMouthFrames,
  getCharacterMouthAtTime,
  sampleMouthAtTime,
} from './voiceAndLipSync';
import type { DialogueLine } from './editorTypes';

describe('voiceAndLipSync', () => {
  it('estimates duration proportionally to word count and rate', () => {
    const normal = estimateDialogueDuration('Hello world welcome to our studio today', 1);
    const fast = estimateDialogueDuration('Hello world welcome to our studio today', 2);
    expect(normal).toBeGreaterThan(fast);
    expect(estimateDialogueDuration('Hi', 1)).toBeGreaterThanOrEqual(1.2);
  });

  it('generates deterministic mouth frames starting and ending closed', () => {
    const frames = generateMouthFrames('Welcome everyone!', 3);
    expect(frames.length).toBeGreaterThan(4);
    expect(['rest', 'closed']).toContain(frames[0].shape);
    expect(frames[frames.length - 1].shape).toBe('closed');
    expect(frames[frames.length - 1].timeOffset).toBe(3);
  });

  it('samples mouth openness only within dialogue active window', () => {
    const line: DialogueLine = {
      id: 'd1',
      speaker: 'Presenter',
      characterId: 'c1',
      text: 'Awesome cartoon video!',
      startTime: 2,
      duration: 3,
      mouthFrames: generateMouthFrames('Awesome cartoon video!', 3),
    };

    expect(sampleMouthAtTime(line, 1).openness).toBe(0);
    expect(sampleMouthAtTime(line, 6).openness).toBe(0);

    const mid = getCharacterMouthAtTime([line], 'c1', 'Presenter', 3.2);
    expect(mid.speaking).toBe(true);
    expect(mid.openness).toBeGreaterThanOrEqual(0);
  });
});
