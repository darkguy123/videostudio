import { computePresetCamera } from './animation';
import type {
  CameraShotPreset,
  CharacterPreset,
  EnvironmentPreset,
  LightingPreset,
  ProceduralPose,
  SceneData,
  SceneObject,
} from './editorTypes';

export interface StoryboardScene {
  id: string;
  title: string;
  environment: EnvironmentPreset;
  lighting: LightingPreset;
  characters: { name: string; preset: CharacterPreset; pose: ProceduralPose; walksIn: boolean }[];
  cameraShot: CameraShotPreset;
  dialogue: string;
  speaker: string;
  duration: number;
}

export interface DirectorEngine {
  id: string;
  label: string;
  generate: (script: string) => Promise<StoryboardScene[]> | StoryboardScene[];
}

const ENV_KEYWORDS: [RegExp, EnvironmentPreset, LightingPreset][] = [
  [/\b(hospital|clinic|doctor|patient|medical)\b/i, 'hospital', 'daylight'],
  [/\b(school|classroom|teacher|student|university|lecture)\b/i, 'school', 'daylight'],
  [/\b(bank|finance|vault|loan)\b/i, 'bank', 'studio'],
  [/\b(shop|store|retail|mall|buy|checkout)\b/i, 'shop', 'daylight'],
  [/\b(restaurant|cafe|coffee|dinner|menu)\b/i, 'restaurant', 'sunset'],
  [/\b(airport|flight|terminal|plane|travel)\b/i, 'airport', 'daylight'],
  [/\b(warehouse|factory|shipping|logistics|boxes)\b/i, 'warehouse', 'studio'],
  [/\b(park|garden|trees|outdoor|bench)\b/i, 'park', 'daylight'],
  [/\b(street|sidewalk|city|town|downtown)\b/i, 'street', 'daylight'],
  [/\b(road|highway|car|drive|traffic|taxi)\b/i, 'road', 'daylight'],
  [/\b(house|home|family|neighborhood)\b/i, 'house', 'sunset'],
  [/\b(room|living room|bedroom|kitchen|interior)\b/i, 'interior_room', 'studio'],
  [/\b(corporate|headquarters|skyscraper|tower)\b/i, 'corporate_building', 'studio'],
  [/\b(office|desk|meeting|startup|presentation|business)\b/i, 'modern_office', 'studio'],
];

const CHAR_KEYWORDS: [RegExp, CharacterPreset, string][] = [
  [/\b(doctor|nurse|medic|surgeon)\b/i, 'medical', 'Doctor'],
  [/\b(teacher|professor|instructor)\b/i, 'teacher', 'Teacher'],
  [/\b(student|pupil|learner)\b/i, 'student', 'Student'],
  [/\b(ceo|exec|executive|founder|director)\b/i, 'corporate', 'Executive'],
  [/\b(office|worker|employee|manager|developer)\b/i, 'office', 'Team Member'],
  [/\b(customer|client|shopper|buyer)\b/i, 'customer', 'Customer'],
  [/\b(child|kid|boy|girl)\b/i, 'child', 'Kid'],
  [/\b(older|senior|grandma|grandpa|elder)\b/i, 'older', 'Senior'],
  [/\b(woman|she|her|lady)\b/i, 'female', 'Presenter'],
  [/\b(man|he|him|guy)\b/i, 'male', 'Presenter'],
];

function detectEnvironment(text: string): { environment: EnvironmentPreset; lighting: LightingPreset } {
  for (const [re, env, light] of ENV_KEYWORDS) {
    if (re.test(text)) return { environment: env, lighting: light };
  }
  return { environment: 'modern_office', lighting: 'studio' };
}

function detectCharacters(text: string, speakerHint?: string) {
  const found: StoryboardScene['characters'] = [];
  const walksIn = /\b(walk|walks|enter|enters|arrive|arrives|cross|crosses)\b/i.test(text);
  const waves = /\b(wave|waves|greet|greets|hello|hi|welcome)\b/i.test(text);
  const talks = /\b(say|says|explain|explains|present|presents|ask|asks|tell|tells)\b/i.test(text) || Boolean(speakerHint);

  const pose: ProceduralPose = waves ? 'wave' : walksIn ? 'walk_bob' : talks ? 'talk_bounce' : 'idle';

  if (speakerHint) {
    for (const [re, preset] of CHAR_KEYWORDS) {
      if (re.test(speakerHint)) {
        found.push({ name: speakerHint, preset, pose, walksIn });
        break;
      }
    }
  }

  for (const [re, preset, defaultName] of CHAR_KEYWORDS) {
    if (re.test(text) && !found.some((c) => c.preset === preset)) {
      found.push({
        name: found.length === 0 && speakerHint ? speakerHint : defaultName,
        preset,
        pose,
        walksIn,
      });
      if (found.length >= 2) break;
    }
  }

  if (found.length === 0) {
    found.push({
      name: speakerHint || 'Presenter',
      preset: 'corporate',
      pose,
      walksIn,
    });
  }
  return found;
}

function detectCamera(text: string, index: number, walksIn: boolean): CameraShotPreset {
  if (/\b(close[\s-]?up|face|smile|emotion)\b/i.test(text)) return 'closeup';
  if (/\b(wide|city|building|outside|overview)\b/i.test(text)) return 'wide';
  if (/\b(follow|track|walk|chase)\b/i.test(text) || walksIn) return 'tracking';
  if (/\b(zoom|focus|highlight)\b/i.test(text)) return 'dolly_in';
  if (index === 0) return 'establishing';
  return index % 2 === 1 ? 'medium' : 'dolly_in';
}

export function generateStoryboardFromScript(script: string): StoryboardScene[] {
  const trimmed = script.trim();
  if (!trimmed) return [];

  // Split by explicit SCENE markers or blank lines; fallback to single lines if needed
  let blocks = trimmed
    .split(/\n\s*(?=SCENE\b|\d+\.)|\n{2,}/i)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 1 && blocks[0].split('\n').length > 1) {
    blocks = blocks[0]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  }

  return blocks.map((block, idx) => {
    const speakerMatch = block.match(/^([A-Z][a-zA-Z0-9 _-]{1,24}):\s*(.+)$/s);
    const speaker = speakerMatch ? speakerMatch[1].trim() : 'Narrator';
    const dialogue = speakerMatch ? speakerMatch[2].trim() : block.replace(/^SCENE\s*\d*[:-]?\s*/i, '').trim();

    const { environment, lighting } = detectEnvironment(block);
    const characters = detectCharacters(block, speaker !== 'Narrator' ? speaker : undefined);
    const cameraShot = detectCamera(block, idx, characters.some((c) => c.walksIn));
    const words = dialogue.split(/\s+/).filter(Boolean).length;
    const duration = Math.max(5, Math.min(20, Math.ceil(words / 2.2) + 2));

    return {
      id: crypto.randomUUID(),
      title: `Scene ${idx + 1}`,
      environment,
      lighting,
      characters,
      cameraShot,
      dialogue,
      speaker,
      duration,
    };
  });
}

const CHAR_COLORS: Record<CharacterPreset, string> = {
  male: '#3b82f6',
  female: '#ec4899',
  child: '#f59e0b',
  older: '#64748b',
  corporate: '#6366f1',
  office: '#0ea5e9',
  customer: '#10b981',
  teacher: '#8b5cf6',
  student: '#f97316',
  medical: '#14b8a6',
};

export function storyboardToScenes(storyboard: StoryboardScene[]): SceneData[] {
  return storyboard.map((sb) => {
    const objects: SceneObject[] = [];

    // Environment backdrop
    objects.push({
      id: crypto.randomUUID(),
      name: sb.environment.replace(/_/g, ' '),
      kind: 'environment',
      preset: sb.environment,
      position: [0, 0, -4.5],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#38bdf8',
      secondaryColor: '#1e293b',
      metalness: 0.1,
      roughness: 0.6,
      visible: true,
      locked: false,
      rigged: false,
      parentId: null,
    });

    // Characters
    sb.characters.forEach((ch, idx) => {
      const targetX = sb.characters.length === 1 ? 0 : idx === 0 ? -1.1 : 1.1;
      const startX = ch.walksIn ? targetX - 2.6 : targetX;
      const charId = crypto.randomUUID();
      objects.push({
        id: charId,
        name: ch.name,
        kind: 'character',
        preset: ch.preset,
        proceduralPose: ch.pose,
        position: [startX, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: CHAR_COLORS[ch.preset] ?? '#6366f1',
        secondaryColor: '#fcd5b0',
        metalness: 0.05,
        roughness: 0.65,
        visible: true,
        locked: false,
        rigged: false,
        parentId: null,
        keyframes: ch.walksIn
          ? [
              { id: crypto.randomUUID(), time: 0, position: [startX, 0, 0], rotation: [0, 0.35, 0], scale: [1, 1, 1], easing: 'easeOut' },
              { id: crypto.randomUUID(), time: Math.min(3, sb.duration * 0.5), position: [targetX, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], easing: 'easeInOut' },
            ]
          : undefined,
      });
    });

    const startCam = computePresetCamera(sb.cameraShot, [0, 0, 0]);
    const endCam = computePresetCamera(sb.cameraShot === 'establishing' ? 'medium' : 'dolly_in', [0, 0, 0]);

    return {
      id: crypto.randomUUID(),
      name: sb.title,
      duration: sb.duration,
      backgroundColor: sb.lighting === 'night' ? '#020617' : '#0b1226',
      lightingPreset: sb.lighting,
      shadows: true,
      objects,
      cameraKeyframes: [
        {
          id: crypto.randomUUID(),
          time: 0,
          position: startCam.position,
          target: startCam.target,
          fov: startCam.fov,
          preset: sb.cameraShot,
          easing: 'easeInOut',
        },
        {
          id: crypto.randomUUID(),
          time: sb.duration,
          position: endCam.position,
          target: endCam.target,
          fov: endCam.fov,
          preset: sb.cameraShot === 'establishing' ? 'medium' : 'dolly_in',
          easing: 'easeInOut',
        },
      ],
      dialogueLines: sb.dialogue
        ? [
            {
              id: crypto.randomUUID(),
              speaker: sb.speaker,
              text: sb.dialogue,
              startTime: 0.3,
              duration: Math.max(2, sb.duration - 0.6),
            },
          ]
        : [],
    };
  });
}

export const deterministicDirector: DirectorEngine = {
  id: 'deterministic-template-v1',
  label: 'Deterministic Template Director (Free, Offline-Safe)',
  generate: generateStoryboardFromScript,
};
