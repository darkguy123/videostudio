import { generateStoryboardFromScript, storyboardToScenes } from './aiDirector';
import { findCharacterForRole } from './characterLibrary';
import { GITHUB_3D_CATALOG } from './githubAssetLibrary';
import type {
  AspectRatio,
  EnvironmentPreset,
  LightingPreset,
  ProceduralPose,
  ProjectDocument,
  ProjectFPS,
  ProjectResolution,
  SceneData,
  SceneObject,
} from './editorTypes';
import { estimateDialogueDuration, generateMouthFrames } from './voiceAndLipSync';

function inferSettingFromPrompt(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.includes('hospital') || p.includes('clinic') || p.includes('doctor') || p.includes('malaria') || p.includes('health')) {
    return 'Hospital';
  }
  if (p.includes('school') || p.includes('class') || p.includes('teacher') || p.includes('student') || p.includes('math')) {
    return 'School';
  }
  if (p.includes('street') || p.includes('city') || p.includes('market') || p.includes('road')) {
    return 'City Street';
  }
  if (p.includes('park') || p.includes('nature') || p.includes('outdoor')) {
    return 'Park';
  }
  if (p.includes('shop') || p.includes('store')) {
    return 'Shop';
  }
  if (p.includes('house') || p.includes('home') || p.includes('family')) {
    return 'House';
  }
  return 'Modern Office';
}

function inferSpeakersFromPrompt(prompt: string): [string, string] {
  const p = prompt.toLowerCase();
  if (p.includes('doctor') || p.includes('clinic') || p.includes('hospital') || p.includes('malaria')) {
    return ['Doctor', 'Patient'];
  }
  if (p.includes('teacher') || p.includes('student') || p.includes('school') || p.includes('class')) {
    return ['Teacher', 'Student'];
  }
  if (p.includes('chief') || p.includes('village') || p.includes('traditional')) {
    return ['Chief', 'Zainab'];
  }
  if (p.includes('shop') || p.includes('market') || p.includes('customer')) {
    return ['Shopkeeper', 'Customer'];
  }
  return ['Presenter', 'Sarah'];
}

/**
 * Generates a structured multi-scene script from a simple user prompt.
 * Deterministic and works 100% offline with zero paid LLM APIs.
 */
export function generateScriptFromPrompt(
  prompt: string,
  opts?: { sceneCount?: number; tone?: string },
): string {
  const clean = prompt.trim() || 'Welcome to our animated 3D explainer video.';
  const setting = inferSettingFromPrompt(clean);
  const [s1, s2] = inferSpeakersFromPrompt(clean);
  const count = Math.max(1, Math.min(4, opts?.sceneCount ?? 2));
  const topic = clean.replace(/^(make|create|generate|build)\s+(a|an)\s+\d*-?\s*(second|min|minute)?\s*(video|explainer|animation)?\s*(about|on|for)?\s*/i, '').trim() || clean;

  const lines: string[] = [];
  lines.push(`Scene 1: ${setting}`);
  lines.push(`${s1}: Welcome! Today let us talk about ${topic}.`);
  lines.push(`${s2}: That sounds really helpful. How does it work?`);

  if (count >= 2) {
    lines.push('');
    lines.push(`Scene 2: ${setting}`);
    lines.push(`${s1}: It starts with simple, practical steps anyone can follow every day.`);
    lines.push(`${s2}: Thank you! Now everything is clear and easy to remember.`);
  }

  if (count >= 3) {
    lines.push('');
    lines.push(`Scene 3: ${setting}`);
    lines.push(`${s1}: Remember to share this knowledge with your family and community.`);
  }

  if (count >= 4) {
    lines.push('');
    lines.push(`Scene 4: ${setting}`);
    lines.push(`${s2}: Let us get started right away!`);
  }

  return lines.join('\n');
}

/**
 * Converts a scene-by-scene script into a complete 3D ProjectDocument
 * with rigged library characters, animations, phoneme lip-sync, and subtitles.
 */
export function buildProjectFromPromptScript(
  script: string,
  opts?: { aspectRatio?: AspectRatio; resolution?: ProjectResolution; fps?: ProjectFPS },
): ProjectDocument {
  const storyboard = generateStoryboardFromScript(script);
  const baseScenes = storyboardToScenes(storyboard);
  const savedChars = new Map<string, ReturnType<typeof findCharacterForRole>>();

  const enrichedScenes: SceneData[] = baseScenes.map((sc) => {
    const objects: SceneObject[] = sc.objects.map((obj) => {
      if (obj.kind !== 'character') return obj;
      let cfg = savedChars.get(obj.name);
      if (!cfg) {
        cfg = findCharacterForRole(obj.name);
        savedChars.set(obj.name, cfg);
      }
      const isSpeaker = (sc.dialogueLines ?? []).some(
        (d) => d.speaker.toLowerCase() === obj.name.toLowerCase(),
      );
      return {
        ...obj,
        rigged: true,
        proceduralPose: isSpeaker ? 'talking' : 'idle',
        characterConfigId: cfg.id,
        characterConfig: cfg,
        color: cfg.outfitColor,
        secondaryColor: cfg.skinTone,
      };
    });

    const dialogueLines = (sc.dialogueLines ?? []).map((dl) => {
      const matchedChar = objects.find(
        (o) => o.kind === 'character' && o.name.toLowerCase() === dl.speaker.toLowerCase(),
      );
      return {
        ...dl,
        characterId: matchedChar?.id ?? dl.characterId,
        mouthFrames: generateMouthFrames(dl.text, dl.duration),
      };
    });

    const subtitles = dialogueLines.map((dl) => ({
      id: crypto.randomUUID(),
      text: `${dl.speaker}: ${dl.text}`,
      startTime: dl.startTime,
      endTime: Number((dl.startTime + dl.duration).toFixed(2)),
    }));

    const sceneText = `${sc.name} ${(sc.dialogueLines ?? []).map((d) => d.text).join(' ')} ${script}`.toLowerCase();
    const hasCarCue = /(car|drive|driving|traffic|road|street|taxi|bus|highway|city)/.test(sceneText);
    const hasPlantCue = /(tree|park|forest|nature|garden|outdoor|palm|bush|hospital|school)/.test(sceneText);
    const hasTerrainCue = /(hill|mountain|terrain|village|countryside|park)/.test(sceneText);

    const extraObjects: SceneObject[] = [];
    if (hasCarCue) {
      extraObjects.push(
        {
          id: crypto.randomUUID(),
          name: 'Road Segment',
          kind: 'prop',
          preset: 'road_segment',
          position: [0, 0, 2.8],
          rotation: [0, 0, 0],
          scale: [1.5, 1, 1],
          color: '#475569',
          metalness: 0.05,
          roughness: 0.9,
          visible: true,
          locked: false,
          rigged: false,
          parentId: null,
        },
        {
          id: crypto.randomUUID(),
          name: 'Driving Car',
          kind: 'prop',
          preset: 'car',
          position: [0, 0, 2.8],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          color: '#ef4444',
          metalness: 0.3,
          roughness: 0.35,
          visible: true,
          locked: false,
          rigged: false,
          proceduralPose: 'drive',
          parentId: null,
        },
      );
    }
    if (hasPlantCue) {
      extraObjects.push(
        {
          id: crypto.randomUUID(),
          name: sceneText.includes('palm') ? 'Palm Tree' : 'Park Tree',
          kind: 'prop',
          preset: sceneText.includes('palm') ? 'palm' : 'tree',
          position: [-3.5, 0, -2.2],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          color: '#22c55e',
          metalness: 0.05,
          roughness: 0.85,
          visible: true,
          locked: false,
          rigged: false,
          parentId: null,
        },
        {
          id: crypto.randomUUID(),
          name: 'Garden Bush',
          kind: 'prop',
          preset: 'bush',
          position: [3.4, 0, -1.8],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          color: '#15803d',
          metalness: 0.05,
          roughness: 0.9,
          visible: true,
          locked: false,
          rigged: false,
          parentId: null,
        },
      );
    }
    if (hasTerrainCue) {
      extraObjects.push({
        id: crypto.randomUUID(),
        name: 'Terrain Hill',
        kind: 'prop',
        preset: 'hill',
        position: [4.5, 0, -5.5],
        rotation: [0, 0, 0],
        scale: [1.2, 1, 1.2],
        color: '#4d7c0f',
        metalness: 0.02,
        roughness: 0.95,
        visible: true,
        locked: false,
        rigged: false,
        parentId: null,
      });
    }

    const poseFromPrompt = POSE_KEYWORDS.find(([kw]) => sceneText.includes(kw))?.[1];
    const finalObjects = objects.map((o) =>
      o.kind === 'character' && poseFromPrompt && o.proceduralPose === 'idle'
        ? { ...o, proceduralPose: poseFromPrompt }
        : o,
    );

    return {
      ...sc,
      transition: 'fade',
      transitionDuration: 0.4,
      objects: [...finalObjects, ...extraObjects],
      dialogueLines,
      subtitles,
    };
  });

  return {
    schemaVersion: 2,
    activeSceneId: enrichedScenes[0].id,
    settings: {
      resolution: opts?.resolution ?? '1080p',
      aspectRatio: opts?.aspectRatio ?? '16:9',
      fps: opts?.fps ?? 30,
      quality: 'high',
    },
    characters: Array.from(savedChars.values()),
    scenes: enrichedScenes,
  };
}

export interface NaturalCommandStore {
  activeScene: SceneData;
  currentTime: number;
  selectedId: string | null;
  addObject: (obj: Omit<SceneObject, 'id'>) => string;
  updateObject: (id: string, patch: Partial<SceneObject>) => void;
  updateActiveScene: (patch: Partial<Pick<SceneData, 'name' | 'backgroundColor' | 'lightingPreset' | 'shadows' | 'duration'>>) => void;
  addDialogueLine: (line: { speaker: string; characterId?: string; text: string; startTime: number; duration: number }) => string;
  addSubtitle: (sub: { text: string; startTime: number; endTime: number }) => string;
  addCameraKeyframe: (kf: { time: number; position: [number, number, number]; target: [number, number, number]; fov: number; preset?: 'closeup' | 'wide' | 'establishing'; easing: 'easeInOut' }) => void;
  setUseCameraTrack: (use: boolean) => void;
}

const POSE_KEYWORDS: [string, ProceduralPose][] = [
  ['wave', 'waving'],
  ['walk', 'walking'],
  ['run', 'running'],
  ['jump', 'jumping'],
  ['sit', 'sitting'],
  ['stand', 'standing'],
  ['talk', 'talking'],
  ['speak', 'talking'],
  ['point', 'pointing'],
  ['dance', 'dancing'],
  ['laugh', 'laughing'],
  ['cry', 'crying'],
  ['think', 'thinking'],
  ['fight', 'fighting'],
  ['fall', 'falling'],
  ['idle', 'idle'],
];

const ENV_KEYWORDS: [string, EnvironmentPreset, string][] = [
  ['hospital', 'hospital', '#f8fafc'],
  ['clinic', 'hospital', '#f8fafc'],
  ['school', 'school', '#eab308'],
  ['classroom', 'school', '#eab308'],
  ['office', 'modern_office', '#38bdf8'],
  ['street', 'street', '#64748b'],
  ['park', 'park', '#22c55e'],
  ['house', 'house', '#fb923c'],
  ['shop', 'shop', '#f43f5e'],
  ['airport', 'airport', '#0284c7'],
];

/**
 * Executes a plain-English user command inside the 3D Editor.
 * Examples:
 * - "Add a female doctor"
 * - "Make Dr. Adeyemi wave"
 * - "Doctor says: Welcome to our clinic!"
 * - "Change scene to hospital"
 * - "Change lighting to sunset"
 * - "Zoom camera close up"
 */
export function executeNaturalCommand(
  rawCommand: string,
  store: NaturalCommandStore,
): { ok: boolean; summary: string } {
  const cmd = rawCommand.trim();
  const lower = cmd.toLowerCase();
  if (!cmd) return { ok: false, summary: 'Type a command to update the scene.' };

  // 1. Dialogue: "<Speaker> says: <text>" or "say <text>"
  const saysMatch = cmd.match(/^([^:]+?)\s+says?\s*:\s*(.+)$/i);
  if (saysMatch) {
    const speakerRaw = saysMatch[1].trim();
    const text = saysMatch[2].trim();
    const char = store.activeScene.objects.find(
      (o) => o.kind === 'character' && o.name.toLowerCase().includes(speakerRaw.toLowerCase()),
    );
    const dur = estimateDialogueDuration(text, 1);
    store.addDialogueLine({
      speaker: char?.name ?? speakerRaw,
      characterId: char?.id,
      text,
      startTime: Number(store.currentTime.toFixed(2)),
      duration: dur,
    });
    store.addSubtitle({
      text: `${char?.name ?? speakerRaw}: ${text}`,
      startTime: Number(store.currentTime.toFixed(2)),
      endTime: Number((store.currentTime + dur).toFixed(2)),
    });
    if (char) store.updateObject(char.id, { proceduralPose: 'talking' });
    return { ok: true, summary: `Added dialogue + lip-sync for ${char?.name ?? speakerRaw}.` };
  }

  // 2. Add subtitle, vehicle, plant, terrain, GitHub 3D asset, or character: "add <item>"
  if (lower.startsWith('add ')) {
    const rest = cmd.slice(4).trim();
    if (lower.includes('subtitle')) {
      const text = rest.replace(/^subtitle\s*:?\s*/i, '').trim() || 'New subtitle';
      store.addSubtitle({
        text,
        startTime: Number(store.currentTime.toFixed(2)),
        endTime: Number((store.currentTime + 3).toFixed(2)),
      });
      return { ok: true, summary: `Added subtitle "${text}".` };
    }

    if (/(car|vehicle|sedan|taxi|bus)/.test(lower)) {
      const isDriving = /(driv|mov|roll|go)/.test(lower);
      store.addObject({
        name: isDriving ? 'Driving Car' : 'City Car',
        kind: 'prop',
        preset: 'car',
        position: [0, 0, 2],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: '#ef4444',
        metalness: 0.3,
        roughness: 0.35,
        visible: true,
        locked: false,
        rigged: false,
        proceduralPose: isDriving ? 'drive' : 'none',
        parentId: null,
      });
      return { ok: true, summary: `Added ${isDriving ? 'animated driving car' : 'car'} to the scene.` };
    }

    if (/(palm|tree|bush|plant|hill|terrain|road)/.test(lower)) {
      const preset = lower.includes('palm')
        ? 'palm'
        : lower.includes('bush') || lower.includes('plant')
          ? 'bush'
          : lower.includes('hill') || lower.includes('terrain')
            ? 'hill'
            : lower.includes('road')
              ? 'road_segment'
              : 'tree';
      const label = preset.replace('_', ' ');
      store.addObject({
        name: label.charAt(0).toUpperCase() + label.slice(1),
        kind: 'prop',
        preset,
        position: [2, 0, -1],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: preset === 'road_segment' ? '#475569' : '#22c55e',
        metalness: 0.05,
        roughness: 0.85,
        visible: true,
        locked: false,
        rigged: false,
        parentId: null,
      });
      return { ok: true, summary: `Added ${label} to the scene.` };
    }

    const ghMatch = GITHUB_3D_CATALOG.find(
      (a) =>
        lower.includes(a.name.toLowerCase()) ||
        a.tags.some((t) => t.length > 3 && lower.includes(t)),
    );
    if (ghMatch && ghMatch.category !== 'Characters') {
      store.addObject({
        name: ghMatch.name,
        kind: 'imported',
        position: [0, 0, 1],
        rotation: [0, 0, 0],
        scale: ghMatch.defaultScale ?? [1, 1, 1],
        color: '#ffffff',
        metalness: 0.1,
        roughness: 0.6,
        visible: true,
        locked: false,
        rigged: ghMatch.rigged,
        modelUrl: ghMatch.glbUrl,
        parentId: null,
      });
      return { ok: true, summary: `Added 3D Library asset "${ghMatch.name}" to the scene.` };
    }

    const cfg = findCharacterForRole(rest);
    const charCount = store.activeScene.objects.filter((o) => o.kind === 'character').length;
    const xPos = charCount === 0 ? 0 : charCount % 2 === 1 ? -1.4 : 1.4;
    store.addObject({
      name: cfg.name,
      kind: 'character',
      preset: cfg.gender === 'female' ? 'female' : 'male',
      position: [xPos, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: cfg.outfitColor,
      secondaryColor: cfg.skinTone,
      metalness: 0.05,
      roughness: 0.65,
      visible: true,
      locked: false,
      rigged: true,
      proceduralPose: 'idle',
      characterConfigId: cfg.id,
      characterConfig: cfg,
      parentId: null,
    });
    return { ok: true, summary: `Added rigged 3D character "${cfg.name}" to the scene.` };
  }

  // 3. Change lighting: "lighting sunset/night/daylight/studio"
  if (lower.includes('light') || lower.includes('sunset') || lower.includes('night') || lower.includes('daylight') || lower.includes('studio')) {
    const presets: LightingPreset[] = ['sunset', 'night', 'daylight', 'studio'];
    const found = presets.find((p) => lower.includes(p));
    if (found) {
      store.updateActiveScene({ lightingPreset: found });
      return { ok: true, summary: `Changed scene lighting to ${found}.` };
    }
  }

  // 4. Change environment / scene setting
  if (lower.includes('scene') || lower.includes('environment') || lower.includes('change to')) {
    const envMatch = ENV_KEYWORDS.find(([kw]) => lower.includes(kw));
    if (envMatch) {
      const existingEnv = store.activeScene.objects.find((o) => o.kind === 'environment');
      if (existingEnv) {
        store.updateObject(existingEnv.id, { preset: envMatch[1], name: envMatch[0], color: envMatch[2] });
      } else {
        store.addObject({
          name: envMatch[0],
          kind: 'environment',
          preset: envMatch[1],
          position: [0, 0, -4.5],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          color: envMatch[2],
          metalness: 0.1,
          roughness: 0.55,
          visible: true,
          locked: false,
          rigged: false,
          parentId: null,
        });
      }
      return { ok: true, summary: `Updated scene environment to ${envMatch[1].replace('_', ' ')}.` };
    }
  }

  // 5. Camera zoom / preset
  if (lower.includes('camera') || lower.includes('zoom') || lower.includes('close')) {
    const isClose = lower.includes('close');
    store.addCameraKeyframe({
      time: Number(store.currentTime.toFixed(2)),
      position: isClose ? [0, 1.5, 2.6] : [5.5, 4.2, 7.5],
      target: [0, 1.1, 0],
      fov: isClose ? 34 : 45,
      preset: isClose ? 'closeup' : 'wide',
      easing: 'easeInOut',
    });
    store.setUseCameraTrack(true);
    return { ok: true, summary: `Added ${isClose ? 'close-up' : 'wide'} camera shot at ${store.currentTime.toFixed(1)}s.` };
  }

  // 6. Scene duration: "make scene 15 seconds"
  const durMatch = lower.match(/(\d+)\s*(s|sec|seconds)/);
  if (durMatch && lower.includes('scene')) {
    const dur = Math.max(2, Math.min(120, Number(durMatch[1])));
    store.updateActiveScene({ duration: dur });
    return { ok: true, summary: `Set scene duration to ${dur}s.` };
  }

  // 7. Vehicle drive animation: "make car drive" / "drive car"
  if (lower.includes('drive') || lower.includes('driving')) {
    const car = store.activeScene.objects.find((o) => o.kind === 'prop' && o.preset === 'car');
    if (car) {
      store.updateObject(car.id, { proceduralPose: 'drive' });
      return { ok: true, summary: `Animated ${car.name} → drive (rolling wheels & motion).` };
    }
  }

  // 8. Character animation: "make <char> wave/walk/sit/dance/..."
  const poseMatch = POSE_KEYWORDS.find(([kw]) => lower.includes(kw));
  if (poseMatch) {
    const chars = store.activeScene.objects.filter((o) => o.kind === 'character');
    const target =
      chars.find((c) => lower.includes(c.name.toLowerCase())) ??
      chars.find((c) => c.id === store.selectedId) ??
      chars[0];
    if (target) {
      store.updateObject(target.id, { proceduralPose: poseMatch[1] });
      return { ok: true, summary: `Animated ${target.name} → ${poseMatch[1]}.` };
    }
  }

  return {
    ok: false,
    summary: 'Try: "Add a female doctor", "Make Dr. Adeyemi wave", "Dr. Adeyemi says: Hello!", "Change scene to hospital", or "Zoom camera close up".',
  };
}
