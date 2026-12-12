import type { HumanParams } from './ara3d/core/params';

export type TransformMode = 'translate' | 'rotate' | 'scale';

export type LightingPreset = 'studio' | 'daylight' | 'sunset' | 'night';

export type EasingKind = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'step';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5';
export type ProjectResolution = '720p' | '1080p';
export type ProjectFPS = 24 | 25 | 30 | 60;
export type PreviewQuality = 'high' | 'medium' | 'low';

export interface ProjectSettings {
  resolution: ProjectResolution;
  aspectRatio: AspectRatio;
  fps: ProjectFPS;
  quality: PreviewQuality;
  folder?: string;
}

export type SceneTransitionKind = 'cut' | 'fade' | 'dissolve' | 'crossfade' | 'camera';

export type MaterialKind = 'standard' | 'skin' | 'wood' | 'metal' | 'glass' | 'concrete' | 'fabric' | 'grass' | 'water';

export type OutfitStyle = 'business' | 'casual' | 'medical' | 'african_traditional' | 'uniform';
export type FacialExpression = 'neutral' | 'happy' | 'sad' | 'surprised' | 'angry' | 'thinking';
export type HairStyle = 'short' | 'long' | 'afro' | 'bald' | 'bun' | 'fade';
export type FacialHairStyle = 'none' | 'stubble' | 'beard' | 'mustache';
export type CharacterAccessory = 'none' | 'glasses' | 'stethoscope' | 'hat' | 'headwrap' | 'tie';

export interface CharacterConfig {
  id: string;
  name: string;
  gender: 'male' | 'female';
  height: number; // 0.7..1.25
  build: number;  // 0.75..1.3
  headScale: number; // 0.8..1.25
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  facialHair: FacialHairStyle;
  outfitStyle: OutfitStyle;
  outfitColor: string;
  secondaryColor: string;
  shoeColor: string;
  accessory: CharacterAccessory;
  expression: FacialExpression;
  rigged: boolean;
}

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

export type ProceduralPose =
  | 'none'
  | 'idle'
  | 'walking'
  | 'running'
  | 'jumping'
  | 'sitting'
  | 'standing'
  | 'talking'
  | 'pointing'
  | 'waving'
  | 'dancing'
  | 'laughing'
  | 'crying'
  | 'thinking'
  | 'fighting'
  | 'falling'
  | 'getting_up'
  | 'drive'
  | 'walk_bob'
  | 'wave'
  | 'talk_bounce';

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
  | 'palm'
  | 'bush'
  | 'hill'
  | 'road_segment'
  | 'streetlamp'
  | 'monitor'
  | 'crate';

export type ObjectKind = 'character' | 'environment' | 'prop' | 'light' | 'imported' | 'group';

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
  ara3dParams?: HumanParams;
  ara3dClipIds?: string[];
  characterConfigId?: string;
  characterConfig?: CharacterConfig;
  materialKind?: MaterialKind;
  expression?: FacialExpression;
  parentId: string | null;
}

export type MouthShape =
  | 'rest'
  | 'closed'
  | 'open'
  | 'wide'
  | 'round'
  | 'A_E'
  | 'O'
  | 'U'
  | 'F_V'
  | 'L'
  | 'M_B_P'
  | 'smile';

export interface MouthFrame {
  timeOffset: number;
  openness: number; // 0..1
  shape: MouthShape;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  characterId?: string;
  isNarration?: boolean;
  text: string;
  startTime: number;
  duration: number;
  voiceURI?: string;
  kokoroVoice?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  lipSyncIntensity?: number;
  timingOffset?: number;
  jawMovement?: number;
  linkedToAudio?: boolean;
  audioUrl?: string;
  audioAssetId?: string;
  mouthFrames?: MouthFrame[];
}

export type AudioTrackKind = 'dialogue' | 'narration' | 'sfx' | 'music' | 'ambient' | 'voice';

export interface AudioTrackItem {
  id: string;
  name: string;
  kind: AudioTrackKind;
  startTime: number;
  duration: number;
  volume: number;
  url: string;
  fadeIn?: number;
  fadeOut?: number;
  trimStart?: number;
  trimEnd?: number;
  loop?: boolean;
  pan?: number; // -1..1
  characterId?: string;
}

export interface SubtitleItem {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

export type TimelineTrackKind =
  | 'scene'
  | 'character'
  | 'animation'
  | 'expression'
  | 'dialogue'
  | 'voiceover'
  | 'sfx'
  | 'music'
  | 'subtitle'
  | 'camera'
  | 'object';

export interface TimelineTrackMeta {
  id: string;
  name: string;
  kind: TimelineTrackKind;
  locked: boolean;
  muted: boolean;
  hidden: boolean;
  order: number;
}

export interface SceneData {
  id: string;
  name: string;
  duration: number;
  transition?: SceneTransitionKind;
  transitionDuration?: number;
  backgroundColor: string;
  lightingPreset: LightingPreset;
  shadows: boolean;
  objects: SceneObject[];
  cameraKeyframes?: CameraKeyframe[];
  dialogueLines?: DialogueLine[];
  audioTracks?: AudioTrackItem[];
  subtitles?: SubtitleItem[];
  tracks?: TimelineTrackMeta[];
}

export interface ProjectDocument {
  schemaVersion: number;
  activeSceneId: string;
  settings?: ProjectSettings;
  characters?: CharacterConfig[];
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
