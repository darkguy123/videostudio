import { CLIPS, clipById } from './ara3d/core/anim/clips';
import { Animator, type BakedClip } from './ara3d/core/anim/evaluate';
import { AssetLibrary, fetchSource } from './ara3d/core/assets';
import { buildHuman, textureFiles, type Character } from './ara3d/core/human';
import { DEFAULT_PARAMS, PRESETS, randomParams, type HumanParams } from './ara3d/core/params';
import { exportGLB } from './ara3d/export/glb';
import type { SceneObject } from './editorTypes';
import { loadBlobLocal, saveBlobLocal } from './studioDb';

export { CLIPS as ALL_ARA3D_CLIPS, DEFAULT_PARAMS as DEFAULT_HUMAN_PARAMS, PRESETS as ARA3D_PRESETS };
export type { HumanParams };

export async function createRandomHumanParams(seed = Math.floor(Math.random() * 100000)): Promise<HumanParams> {
  const lib = await getAra3dLibrary();
  const next = randomParams(seed, lib.catalog);
  return { ...next, name: `Ara #${seed}` };
}

export const DEFAULT_ARA3D_CLIPS = [
  'idle',
  'walk',
  'run',
  'wave',
  'cheer',
  'jump',
  'crouch',
  'sit_passenger',
  'punch',
  'fall',
];

const ASSETS_BASE = (import.meta.env.VITE_ARA3D_ASSETS_URL as string | undefined) || '/assets/ara3d/';

let libPromise: Promise<AssetLibrary> | null = null;
const memoryUrlCache = new Map<string, { objectUrl: string; clipNames: string[] }>();
const inflightBuilds = new Map<string, Promise<{ objectUrl: string; clipNames: string[] }>>();

export function getAra3dLibrary(): Promise<AssetLibrary> {
  if (!libPromise) {
    const lib = new AssetLibrary(fetchSource(ASSETS_BASE));
    libPromise = lib.init().catch((err) => {
      libPromise = null;
      throw err;
    });
  }
  return libPromise;
}

function fnv1a(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function computeAra3dCacheKey(params: HumanParams, clipIds: string[]): string {
  const payload = JSON.stringify({ params, clipIds: [...clipIds].sort() });
  return `ara3d_${fnv1a(payload)}_${payload.length}`;
}

export function resolveClipNames(clipIds: string[], rigged: boolean): string[] {
  if (!rigged) return [];
  return clipIds
    .map((id) => clipById.get(id)?.name ?? id)
    .filter(Boolean);
}

export interface GeneratedAra3dResult {
  glb: Uint8Array;
  objectUrl: string;
  clipNames: string[];
  height: number;
  character: Character;
}

export async function generateAra3dCharacterGLB(
  params: HumanParams,
  options: {
    clipIds?: string[];
    onProgress?: (stage: string) => void;
  } = {},
): Promise<GeneratedAra3dResult> {
  const clipIds = options.clipIds ?? DEFAULT_ARA3D_CLIPS;
  const onProgress = options.onProgress;

  onProgress?.('Loading Ara 3D assets…');
  const lib = await getAra3dLibrary();

  const ch = await buildHuman(lib, params, {
    onStage: (stage) => onProgress?.(stage),
  });

  onProgress?.('Loading textures…');
  const files = textureFiles(ch.mesh);
  const texData = await Promise.all(files.map((f) => lib.texture(f)));
  const textures = new Map<string, Uint8Array>(files.map((f, i) => [f, texData[i]]));

  const bakedClips: BakedClip[] = [];
  if (ch.rig && params.animations && clipIds.length > 0) {
    const animator = new Animator(ch.rig);
    for (const id of clipIds) {
      const clip = clipById.get(id);
      if (!clip) continue;
      onProgress?.(`Baking animation: ${clip.name}…`);
      bakedClips.push({
        name: clip.name,
        loop: clip.loop,
        ...animator.bake(clip, 30, { rootMotion: false }),
      });
    }
  }

  onProgress?.('Packaging rigged GLB…');
  const glb = exportGLB(ch.mesh, params.name || 'character', textures, ch.rig, bakedClips);
  const clipNames = bakedClips.map((c) => c.name);

  const cacheKey = computeAra3dCacheKey(params, clipIds);
  await saveBlobLocal(cacheKey, glb);

  const blob = new Blob([glb as BlobPart], { type: 'model/gltf-binary' });
  const objectUrl = URL.createObjectURL(blob);
  memoryUrlCache.set(cacheKey, { objectUrl, clipNames });

  return {
    glb,
    objectUrl,
    clipNames,
    height: ch.height,
    character: ch,
  };
}

export async function ensureAra3dModelUrl(
  params: HumanParams,
  clipIds: string[] = DEFAULT_ARA3D_CLIPS,
  onProgress?: (stage: string) => void,
): Promise<{ objectUrl: string; clipNames: string[] }> {
  const cacheKey = computeAra3dCacheKey(params, clipIds);
  const mem = memoryUrlCache.get(cacheKey);
  if (mem) return mem;

  const existing = inflightBuilds.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    const cachedBytes = await loadBlobLocal(cacheKey);
    if (cachedBytes) {
      const blob = new Blob([cachedBytes as BlobPart], { type: 'model/gltf-binary' });
      const objectUrl = URL.createObjectURL(blob);
      const clipNames = resolveClipNames(clipIds, params.rig !== 'none' && params.animations);
      const result = { objectUrl, clipNames };
      memoryUrlCache.set(cacheKey, result);
      return result;
    }
    const generated = await generateAra3dCharacterGLB(params, { clipIds, onProgress });
    return { objectUrl: generated.objectUrl, clipNames: generated.clipNames };
  })().finally(() => {
    inflightBuilds.delete(cacheKey);
  });

  inflightBuilds.set(cacheKey, task);
  return task;
}

export function buildAra3dSceneObject(
  params: HumanParams,
  clipIds: string[],
  modelUrl: string,
  clipNames: string[],
): Omit<SceneObject, 'id'> {
  const rigged = params.rig !== 'none';
  const defaultClip = clipNames.find((n) => n.toLowerCase() === 'idle') ?? clipNames[0];
  return {
    name: params.name || 'Ara 3D Character',
    kind: 'imported',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: '#ffffff',
    metalness: 0.05,
    roughness: 0.65,
    visible: true,
    locked: false,
    rigged,
    modelUrl,
    clipNames,
    clipSegments: defaultClip
      ? [
          {
            id: crypto.randomUUID(),
            clipName: defaultClip,
            startTime: 0,
            endTime: 10,
            speed: 1,
            loop: true,
          },
        ]
      : [],
    ara3dParams: params,
    ara3dClipIds: clipIds,
    parentId: null,
  };
}
