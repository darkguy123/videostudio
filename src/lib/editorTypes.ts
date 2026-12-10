export type TransformMode = 'translate' | 'rotate' | 'scale';

export type LightingPreset = 'studio' | 'daylight' | 'sunset' | 'night';

export type EasingKind = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';

export type CameraShotPreset =
  | 'establishing'
  | 'wide'
  | 'medium'
  | 'closeup'
  | 'over_shoulder'
  | 'dolly_in'
  | 'dolly_out'
  | 'pan'
  | 'tilt'
  | 'orbit'
  | 'crane'
  | 'tracking'
  | 'follow';

export type ProceduralPose = 'none' | 'idle' | 'walk_bob' | 'wave' | 'talk_bounce';

export interface TransformKeyframe {
  id: string;
  time: number;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  easing: EasingKind;
}

export interface CameraKeyframe {
  id: string;
  time: number;
  position: Vec3;
  target: Vec3;
  fov: number;
  preset?: CameraShotPreset;
  easing: EasingKind;
}

export interface ClipSegment {
  id: string;
  clipName: string;
  startTime: number;
  endTime: number;
  speed: number;
  loop: boolean;
}

export type CharacterPreset =
  | 'male'
  | 'female'
  | 'child'
  | 'older'
  | 'corporate'
  | 'office'
  | 'customer'
  | 'teacher'
  | 'student'
  | 'medical';

export type EnvironmentPreset =
  | 'modern_office'
  | 'corporate_building'
  | 'house'
  | 'school'
  | 'hospital'
  | 'bank'
  | 'shop'
  | 'street'
  | 'road'
  | 'park'
  | 'restaurant'
  | 'airport'
  | 'warehouse'
  | 'interior_room';

export type PropPreset =
  | 'desk'
  | 'chair'
  | 'car'
  | 'tree'
  | 'streetlamp'
  | 'monitor'
  | 'crate';

export type ObjectKind = 'character' | 'environment' | 'prop' | 'light' | 'imported';

export type Vec3 = [number, number, number];

export interface SceneObject {
  id: string;
  name: string;
  kind: ObjectKind;
  preset?: CharacterPreset | EnvironmentPreset | PropPreset;
  lightKind?: 'directional' | 'point';
  intensity?: number;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  color: string;
  secondaryColor?: string;
  metalness: number;
  roughness: number;
  visible: boolean;
  locked: boolean;
  /** True only when a GLB/GLTF contains actual bones/SkinnedMesh or animation clips. */
  rigged: boolean;
  clipNames?: string[];
  clipSegments?: ClipSegment[];
  proceduralPose?: ProceduralPose;
  keyframes?: TransformKeyframe[];
  modelUrl?: string;
  parentId: string | null;
}

export type MouthShape = 'closed' | 'open' | 'wide' | 'round';

export interface MouthFrame {
  timeOffset: number;
  openness: number; // 0..1
  shape: MouthShape;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  characterId?: string;
  text: string;
  startTime: number;
  duration: number;
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  mouthFrames?: MouthFrame[];
}

export interface AudioTrackItem {
  id: string;
  name: string;
  kind: 'music' | 'sfx' | 'voice';
  startTime: number;
  duration: number;
  volume: number;
  url: string;
}

export interface SceneData {
  id: string;
  name: string;
  duration: number;
  backgroundColor: string;
  lightingPreset: LightingPreset;
  shadows: boolean;
  objects: SceneObject[];
  cameraKeyframes?: CameraKeyframe[];
  dialogueLines?: DialogueLine[];
  audioTracks?: AudioTrackItem[];
}

export interface ProjectDocument {
  schemaVersion: 1;
  activeSceneId: string;
  scenes: SceneData[];
}

export function createDefaultDocument(): ProjectDocument {
  const sceneId = crypto.randomUUID();
  return {
    schemaVersion: 1,
    activeSceneId: sceneId,
    scenes: [
      {
        id: sceneId,
        name: 'Scene 1',
        duration: 10,
        backgroundColor: '#0b1226',
        lightingPreset: 'studio',
        shadows: true,
        objects: [
          {
            id: crypto.randomUUID(),
            name: 'Presenter',
            kind: 'character',
            preset: 'corporate',
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            color: '#6366f1',
            secondaryColor: '#fcd5b0',
            metalness: 0.05,
            roughness: 0.65,
            visible: true,
            locked: false,
            rigged: false,
            parentId: null,
          },
          {
            id: crypto.randomUUID(),
            name: 'Modern Office',
            kind: 'environment',
            preset: 'modern_office',
            position: [0, 0, -4.5],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            color: '#38bdf8',
            secondaryColor: '#1e293b',
            metalness: 0.1,
            roughness: 0.55,
            visible: true,
            locked: false,
            rigged: false,
            parentId: null,
          },
        ],
      },
    ],
  };
}
