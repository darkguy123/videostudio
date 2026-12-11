import { describe, expect, it } from 'vitest';
import { buildExportAudioPlan } from './exportAudio';
import type { SceneData } from './editorTypes';

function makeScene(id: string, duration: number, overrides?: Partial<SceneData>): SceneData {
  return {
    id,
    name: id,
    duration,
    lightingPreset: 'studio',
    backgroundColor: '#0b1226',
    shadows: true,
    objects: [],
    ...overrides,
  };
}

describe('buildExportAudioPlan', () => {
  it('schedules audio tracks and recorded dialogue across multiple scenes with cumulative offsets', () => {
    const s1 = makeScene('s1', 5, {
      audioTracks: [
        { id: 't1', name: 'BGM', kind: 'music', url: 'https://cdn.example/bgm.mp3', startTime: 0, duration: 5, volume: 0.4, loop: true },
      ],
      dialogueLines: [
        { id: 'd1', speaker: 'Doctor', text: 'Hello!', startTime: 1, duration: 2.5, audioUrl: 'blob:voice-1' },
      ],
    });
    const s2 = makeScene('s2', 6, {
      audioTracks: [
        { id: 't2', name: 'SFX', kind: 'sfx', url: 'https://cdn.example/chime.wav', startTime: 1.5, duration: 2, volume: 1.5, loop: false },
      ],
      dialogueLines: [
        { id: 'd2', speaker: 'Amara', text: 'Thanks!', startTime: 0.5, duration: 2 },
      ],
    });

    const plan = buildExportAudioPlan([s1, s2]);
    expect(plan.unrecordedDialogueCount).toBe(1);
    expect(plan.cues).toHaveLength(3);

    expect(plan.cues[0]).toMatchObject({ id: 's1:track:t1', startAt: 0, endAt: 5, volume: 0.4, loop: true });
    expect(plan.cues[1]).toMatchObject({ id: 's1:dialogue:d1', startAt: 1, endAt: 3.5, volume: 1, loop: false });
    expect(plan.cues[2]).toMatchObject({ id: 's2:track:t2', startAt: 6.5, endAt: 8.5, volume: 1, loop: false });
  });

  it('clamps track endAt to scene duration and ignores empty dialogue', () => {
    const s1 = makeScene('s1', 4, {
      audioTracks: [
        { id: 't1', name: 'Long', kind: 'music', url: 'https://cdn.example/long.mp3', startTime: 2, duration: 10, volume: -0.2, loop: false },
      ],
      dialogueLines: [
        { id: 'd1', speaker: 'A', text: '   ', startTime: 0, duration: 2 },
      ],
    });

    const plan = buildExportAudioPlan([s1]);
    expect(plan.unrecordedDialogueCount).toBe(0);
    expect(plan.cues).toHaveLength(1);
    expect(plan.cues[0]).toMatchObject({ startAt: 2, endAt: 4, volume: 0 });
  });
});
