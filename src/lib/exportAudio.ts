import type { SceneData } from './editorTypes';

export interface ScheduledAudioCue {
  id: string;
  url: string;
  startAt: number;
  endAt: number;
  volume: number;
  loop: boolean;
}

export interface ExportAudioPlan {
  cues: ScheduledAudioCue[];
  unrecordedDialogueCount: number;
}

/**
 * Builds a timeline-accurate audio schedule across one or more scenes,
 * combining scene audio tracks and dialogue lines that have an audioUrl.
 */
export function buildExportAudioPlan(scenes: SceneData[]): ExportAudioPlan {
  const cues: ScheduledAudioCue[] = [];
  let unrecordedDialogueCount = 0;
  let sceneOffset = 0;

  for (const scene of scenes) {
    const sceneDur = Math.max(0, scene.duration);

    for (const track of scene.audioTracks ?? []) {
      if (!track.url) continue;
      const startAt = sceneOffset + Math.max(0, track.startTime);
      const endAt = sceneOffset + Math.min(sceneDur, Math.max(track.startTime, track.startTime + track.duration));
      if (endAt > startAt) {
        cues.push({
          id: `${scene.id}:track:${track.id}`,
          url: track.url,
          startAt,
          endAt,
          volume: Math.max(0, Math.min(1, track.volume)),
          loop: Boolean(track.loop),
        });
      }
    }

    for (const line of scene.dialogueLines ?? []) {
      if (line.audioUrl) {
        const startAt = sceneOffset + Math.max(0, line.startTime);
        const endAt = sceneOffset + Math.min(sceneDur, Math.max(line.startTime, line.startTime + line.duration));
        if (endAt > startAt) {
          cues.push({
            id: `${scene.id}:dialogue:${line.id}`,
            url: line.audioUrl,
            startAt,
            endAt,
            volume: Math.max(0, Math.min(1, line.volume ?? 1)),
            loop: false,
          });
        }
      } else if (line.text.trim()) {
        unrecordedDialogueCount += 1;
      }
    }

    sceneOffset += sceneDur;
  }

  return { cues, unrecordedDialogueCount };
}
