import { describe, expect, it } from 'vitest';
import { useEditorStore } from './editorStore';
import { createDefaultDocument, type CharacterConfig } from './editorTypes';
import { getCharacterMouthAtTime, synthesizeFallbackWavBlob } from './voiceAndLipSync';

describe('Final Acceptance Test: Hospital Doctor & Patient 2-Scene Video', () => {
  it('creates, animates, voices, lip-syncs, subtitles, and edits a 2-scene project', () => {
    const store = useEditorStore.getState();
    store.initProject('proj-hospital-1', 'Hospital Consultation', createDefaultDocument());

    const doctorCfg: CharacterConfig = {
      id: 'char-doc',
      name: 'Dr. Adeyemi',
      gender: 'male',
      height: 1.04,
      build: 1,
      headScale: 1,
      skinTone: '#8d5524',
      hairStyle: 'fade',
      hairColor: '#1c1917',
      facialHair: 'stubble',
      outfitStyle: 'medical',
      outfitColor: '#f8fafc',
      secondaryColor: '#0f172a',
      shoeColor: '#1e293b',
      accessory: 'stethoscope',
      expression: 'happy',
      rigged: true,
    };

    const patientCfg: CharacterConfig = {
      id: 'char-pat',
      name: 'Amara',
      gender: 'female',
      height: 0.96,
      build: 0.95,
      headScale: 1,
      skinTone: '#c68642',
      hairStyle: 'bun',
      hairColor: '#1c1917',
      facialHair: 'none',
      outfitStyle: 'casual',
      outfitColor: '#ec4899',
      secondaryColor: '#334155',
      shoeColor: '#475569',
      accessory: 'none',
      expression: 'neutral',
      rigged: true,
    };

    useEditorStore.getState().saveCharacterConfig(doctorCfg);
    useEditorStore.getState().saveCharacterConfig(patientCfg);

    // Add Hospital environment + Doctor + Patient
    useEditorStore.getState().addObject({
      name: 'Hospital',
      kind: 'environment',
      preset: 'hospital',
      position: [0, 0, -4.5],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#f8fafc',
      metalness: 0.1,
      roughness: 0.5,
      visible: true,
      locked: false,
      rigged: false,
      parentId: null,
    });

    const docId = useEditorStore.getState().addObject({
      name: doctorCfg.name,
      kind: 'character',
      preset: 'medical',
      position: [-1.2, 0, 0],
      rotation: [0, 0.3, 0],
      scale: [1, 1, 1],
      color: doctorCfg.outfitColor,
      secondaryColor: doctorCfg.skinTone,
      metalness: 0.05,
      roughness: 0.65,
      visible: true,
      locked: false,
      rigged: true,
      proceduralPose: 'talking',
      characterConfigId: doctorCfg.id,
      characterConfig: doctorCfg,
      parentId: null,
    });

    const patId = useEditorStore.getState().addObject({
      name: patientCfg.name,
      kind: 'character',
      preset: 'female',
      position: [1.2, 0, 0],
      rotation: [0, -0.3, 0],
      scale: [1, 1, 1],
      color: patientCfg.outfitColor,
      secondaryColor: patientCfg.skinTone,
      metalness: 0.05,
      roughness: 0.65,
      visible: true,
      locked: false,
      rigged: true,
      proceduralPose: 'waving',
      expression: 'happy',
      characterConfigId: patientCfg.id,
      characterConfig: patientCfg,
      parentId: null,
    });

    // Add Doctor dialogue + WAV + automatic phoneme lip-sync
    const lineId = useEditorStore.getState().addDialogueLine({
      speaker: doctorCfg.name,
      characterId: docId,
      text: 'Hello Amara! Welcome to the clinic today.',
      startTime: 0.5,
      duration: 3.2,
    });

    const wav = synthesizeFallbackWavBlob('Hello Amara! Welcome to the clinic today.', 3.2, 1);
    expect(wav.size).toBeGreaterThan(44);

    // Verify Doctor mouth moves during speech
    const activeScene1 = useEditorStore.getState().doc.scenes[0];
    const mouthMid = getCharacterMouthAtTime(activeScene1.dialogueLines, docId, doctorCfg.name, 1.5);
    expect(mouthMid.speaking).toBe(true);
    expect(mouthMid.openness).toBeGreaterThan(0);

    // Add hospital ambience + subtitle
    useEditorStore.getState().addAudioTrack({
      name: 'Hospital Ambience',
      kind: 'ambient',
      startTime: 0,
      duration: 10,
      volume: 0.3,
      loop: true,
      url: 'blob:hospital-ambience',
    });
    useEditorStore.getState().addSubtitle({
      text: 'Dr. Adeyemi: Hello Amara! Welcome to the clinic today.',
      startTime: 0.5,
      endTime: 3.7,
    });

    // Trim dialogue duration
    useEditorStore.getState().updateDialogueLine(lineId, { duration: 2.8 });
    expect(useEditorStore.getState().doc.scenes[0].dialogueLines?.[0].duration).toBe(2.8);

    // Add second scene
    useEditorStore.getState().addScene();
    const state = useEditorStore.getState();
    expect(state.doc.scenes.length).toBe(2);
    expect(state.doc.characters?.length).toBe(2);
    expect(patId).toBeTruthy();
  });
});
