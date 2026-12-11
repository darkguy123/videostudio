import { describe, expect, it } from 'vitest';
import { useEditorStore } from './editorStore';
import {
  buildProjectFromPromptScript,
  executeNaturalCommand,
  generateScriptFromPrompt,
} from './promptToVideo';

describe('promptToVideo & natural commands', () => {
  it('generates a multi-scene script and builds rigged 3D scenes with lip-sync and subtitles', () => {
    const script = generateScriptFromPrompt(
      'A Nigerian doctor explains malaria prevention to a patient in a hospital',
      { sceneCount: 2 },
    );
    expect(script).toContain('Scene 1: Hospital');
    expect(script).toContain('Scene 2: Hospital');

    const doc = buildProjectFromPromptScript(script, { aspectRatio: '9:16', resolution: '1080p', fps: 30 });
    expect(doc.scenes.length).toBe(2);
    expect(doc.settings?.aspectRatio).toBe('9:16');
    expect(doc.characters?.length).toBeGreaterThanOrEqual(2);
    expect(doc.characters?.every((c) => c.rigged)).toBe(true);
    expect(doc.scenes[0].dialogueLines?.[0].mouthFrames?.length).toBeGreaterThan(4);
    expect(doc.scenes[0].subtitles?.length).toBeGreaterThan(0);
  });

  it('executes plain-English commands inside the 3D editor', () => {
    const script = generateScriptFromPrompt('Hospital checkup', { sceneCount: 1 });
    const doc = buildProjectFromPromptScript(script);
    useEditorStore.getState().initProject('p-cmd', 'Cmd Test', doc);

    const run = (cmd: string) => {
      const s = useEditorStore.getState();
      const activeScene = s.doc.scenes.find((sc) => sc.id === s.doc.activeSceneId)!;
      return executeNaturalCommand(cmd, {
        activeScene,
        currentTime: s.currentTime,
        selectedId: s.selectedId,
        addObject: s.addObject,
        updateObject: s.updateObject,
        updateActiveScene: s.updateActiveScene,
        addDialogueLine: s.addDialogueLine,
        addSubtitle: s.addSubtitle,
        addCameraKeyframe: s.addCameraKeyframe,
        setUseCameraTrack: s.setUseCameraTrack,
      });
    };

    expect(run('Add a female doctor').ok).toBe(true);
    expect(run('Make Dr. Ngozi wave').ok).toBe(true);
    expect(
      useEditorStore.getState().doc.scenes[0].objects.some((o) => o.name === 'Dr. Ngozi' && o.proceduralPose === 'waving'),
    ).toBe(true);
    expect(run('Dr. Ngozi says: Stay healthy everyone!').ok).toBe(true);
    expect(run('Zoom camera close up').ok).toBe(true);
    expect(run('Change lighting to sunset').ok).toBe(true);

    const updated = useEditorStore.getState().doc.scenes[0];
    expect(updated.lightingPreset).toBe('sunset');
    expect(updated.objects.some((o) => o.name === 'Dr. Ngozi' && o.proceduralPose === 'talking')).toBe(true);
    expect(updated.dialogueLines?.some((d) => d.text === 'Stay healthy everyone!')).toBe(true);
    expect(updated.cameraKeyframes?.some((k) => k.preset === 'closeup')).toBe(true);
  });

  it('auto-adds driving cars, plants, and terrain from prompts and natural commands', () => {
    const script = generateScriptFromPrompt('A city street with a driving car and park trees on a hill', { sceneCount: 1 });
    const doc = buildProjectFromPromptScript(script);
    const objs = doc.scenes[0].objects;
    expect(objs.some((o) => o.preset === 'car' && o.proceduralPose === 'drive')).toBe(true);
    expect(objs.some((o) => o.preset === 'tree')).toBe(true);
    expect(objs.some((o) => o.preset === 'hill')).toBe(true);

    useEditorStore.getState().initProject('p-veh', 'Vehicle Test', doc);
    const s = useEditorStore.getState();
    const res = executeNaturalCommand('Add a palm tree', {
      activeScene: s.doc.scenes[0],
      currentTime: 0,
      selectedId: null,
      addObject: s.addObject,
      updateObject: s.updateObject,
      updateActiveScene: s.updateActiveScene,
      addDialogueLine: s.addDialogueLine,
      addSubtitle: s.addSubtitle,
      addCameraKeyframe: s.addCameraKeyframe,
      setUseCameraTrack: s.setUseCameraTrack,
    });
    expect(res.ok).toBe(true);
    expect(useEditorStore.getState().doc.scenes[0].objects.some((o) => o.preset === 'palm')).toBe(true);
  });
});
