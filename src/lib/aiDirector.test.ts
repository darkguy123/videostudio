import { describe, expect, it } from 'vitest';
import { generateStoryboardFromScript, storyboardToScenes } from './aiDirector';

describe('aiDirector deterministic script-to-scene engine', () => {
  it('splits multi-paragraph scripts into scenes with environments, characters, and cameras', () => {
    const script = [
      'Doctor: Welcome to our modern clinic! Let me explain how the new check-in works.',
      '',
      'Customer: I walk into the office and wave at the team.',
    ].join('\n');

    const sb = generateStoryboardFromScript(script);
    expect(sb).toHaveLength(2);
    expect(sb[0].environment).toBe('hospital');
    expect(sb[0].characters[0].preset).toBe('medical');
    expect(sb[0].speaker).toBe('Doctor');

    expect(sb[1].environment).toBe('modern_office');
    expect(sb[1].characters[0].preset).toBe('customer');
    expect(sb[1].characters[0].walksIn).toBe(true);
    expect(sb[1].characters[0].pose).toBe('wave');
  });

  it('converts storyboard into SceneData[] with objects, camera keyframes, and dialogueLines', () => {
    const sb = generateStoryboardFromScript('Teacher: Today we learn about 3D animation in the classroom.');
    const scenes = storyboardToScenes(sb);
    expect(scenes).toHaveLength(1);
    expect(scenes[0].objects.some((o) => o.kind === 'environment' && o.preset === 'school')).toBe(true);
    expect(scenes[0].objects.some((o) => o.kind === 'character' && o.preset === 'teacher')).toBe(true);
    expect(scenes[0].cameraKeyframes).toHaveLength(2);
    expect(scenes[0].dialogueLines?.[0].speaker).toBe('Teacher');
  });
});
