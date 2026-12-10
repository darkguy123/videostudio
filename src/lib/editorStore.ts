import { create } from 'zustand';
import {
  createDefaultDocument,
  type AudioTrackItem,
  type CameraKeyframe,
  type CharacterConfig,
  type ClipSegment,
  type DialogueLine,
  type EasingKind,
  type LightingPreset,
  type ProjectDocument,
  type ProjectSettings,
  type SceneData,
  type SceneObject,
  type SubtitleItem,
  type TimelineTrackMeta,
  type TransformMode,
} from './editorTypes';
import { estimateDialogueDuration, generateMouthFrames } from './voiceAndLipSync';

const MAX_HISTORY = 50;

interface EditorState {
  projectId: string | null;
  projectTitle: string;
  doc: ProjectDocument;
  selectedId: string | null;
  transformMode: TransformMode;
  showGrid: boolean;
  isPreview: boolean;
  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  useCameraTrack: boolean;
  dirty: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  saveError: string | null;
  past: ProjectDocument[];
  future: ProjectDocument[];

  initProject: (projectId: string, title: string, rawDoc: unknown) => void;
  setProjectTitle: (title: string) => void;
  setSaveStatus: (status: EditorState['saveStatus'], error?: string | null) => void;
  markSaved: () => void;

  selectObject: (id: string | null) => void;
  setTransformMode: (mode: TransformMode) => void;
  setShowGrid: (show: boolean) => void;
  setIsPreview: (preview: boolean) => void;
  setCurrentTime: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setLoop: (loop: boolean) => void;
  setUseCameraTrack: (use: boolean) => void;
  stepTime: (dt: number) => void;

  addObject: (obj: Omit<SceneObject, 'id'>) => string;
  updateObject: (id: string, patch: Partial<SceneObject>, recordHistory?: boolean) => void;
  duplicateObject: (id: string) => void;
  deleteObject: (id: string) => void;

  addObjectKeyframe: (objId: string, time?: number, easing?: EasingKind) => void;
  deleteObjectKeyframe: (objId: string, kfId: string) => void;
  addCameraKeyframe: (kf: Omit<CameraKeyframe, 'id'>) => void;
  deleteCameraKeyframe: (kfId: string) => void;
  addClipSegment: (objId: string, clipName: string) => void;
  updateClipSegment: (objId: string, segId: string, patch: Partial<ClipSegment>) => void;
  deleteClipSegment: (objId: string, segId: string) => void;

  addDialogueLine: (line: Omit<DialogueLine, 'id' | 'mouthFrames'>) => string;
  updateDialogueLine: (id: string, patch: Partial<DialogueLine>) => void;
  deleteDialogueLine: (id: string) => void;
  regenerateDialogueMouth: (id: string) => void;

  addAudioTrack: (track: Omit<AudioTrackItem, 'id'>) => string;
  updateAudioTrack: (id: string, patch: Partial<AudioTrackItem>) => void;
  deleteAudioTrack: (id: string) => void;

  addSubtitle: (sub: Omit<SubtitleItem, 'id'>) => string;
  updateSubtitle: (id: string, patch: Partial<SubtitleItem>) => void;
  deleteSubtitle: (id: string) => void;

  updateProjectSettings: (patch: Partial<ProjectSettings>) => void;
  saveCharacterConfig: (char: CharacterConfig) => void;
  groupObjects: (ids: string[], groupName?: string) => string | null;
  ungroupObject: (groupId: string) => void;
  updateTrackMeta: (trackId: string, patch: Partial<TimelineTrackMeta>) => void;
  addCustomTrack: (name: string, kind: TimelineTrackMeta['kind']) => void;
  deleteTrackMeta: (trackId: string) => void;

  updateActiveScene: (patch: Partial<Pick<SceneData, 'name' | 'backgroundColor' | 'lightingPreset' | 'shadows' | 'duration' | 'transition' | 'transitionDuration'>>) => void;
  addScene: () => void;
  duplicateScene: (sceneId: string) => void;
  reorderScenes: (fromIndex: number, toIndex: number) => void;
  switchScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  applyGeneratedScenes: (scenes: SceneData[]) => void;

  undo: () => void;
  redo: () => void;
}

function normalizeDocument(raw: unknown): ProjectDocument {
  if (
    raw &&
    typeof raw === 'object' &&
    'schemaVersion' in raw &&
    Array.isArray((raw as ProjectDocument).scenes) &&
    (raw as ProjectDocument).scenes.length > 0
  ) {
    return raw as ProjectDocument;
  }
  return createDefaultDocument();
}

function cloneDoc(doc: ProjectDocument): ProjectDocument {
  return structuredClone(doc);
}

export const useEditorStore = create<EditorState>((set, get) => {
  const commit = (mutator: (draft: ProjectDocument) => void, recordHistory = true) => {
    const { doc, past } = get();
    const next = cloneDoc(doc);
    mutator(next);
    set({
      doc: next,
      dirty: true,
      saveStatus: 'idle',
      past: recordHistory ? [...past.slice(-(MAX_HISTORY - 1)), doc] : past,
      future: recordHistory ? [] : get().future,
    });
  };

  const getActiveScene = (d: ProjectDocument) =>
    d.scenes.find((s) => s.id === d.activeSceneId) ?? d.scenes[0];

  return {
    projectId: null,
    projectTitle: 'Untitled project',
    doc: createDefaultDocument(),
    selectedId: null,
    transformMode: 'translate',
    showGrid: true,
    isPreview: false,
    currentTime: 0,
    isPlaying: false,
    loop: true,
    useCameraTrack: false,
    dirty: false,
    saveStatus: 'idle',
    saveError: null,
    past: [],
    future: [],

    initProject: (projectId, title, rawDoc) =>
      set({
        projectId,
        projectTitle: title,
        doc: normalizeDocument(rawDoc),
        selectedId: null,
        dirty: false,
        saveStatus: 'saved',
        saveError: null,
        past: [],
        future: [],
      }),

    setProjectTitle: (projectTitle) => set({ projectTitle, dirty: true, saveStatus: 'idle' }),
    setSaveStatus: (saveStatus, saveError = null) => set({ saveStatus, saveError }),
    markSaved: () => set({ dirty: false, saveStatus: 'saved', saveError: null }),

    selectObject: (selectedId) => set({ selectedId }),
    setTransformMode: (transformMode) => set({ transformMode }),
    setShowGrid: (showGrid) => set({ showGrid }),
    setIsPreview: (isPreview) => set({ isPreview, selectedId: isPreview ? null : get().selectedId, useCameraTrack: isPreview ? true : get().useCameraTrack }),
    setCurrentTime: (time) => {
      const scene = getActiveScene(get().doc);
      set({ currentTime: Math.max(0, Math.min(scene.duration, Number(time.toFixed(3)))) });
    },
    setIsPlaying: (isPlaying) => set({ isPlaying }),
    setLoop: (loop) => set({ loop }),
    setUseCameraTrack: (useCameraTrack) => set({ useCameraTrack }),
    stepTime: (dt) => {
      const { currentTime, loop, doc } = get();
      const dur = getActiveScene(doc).duration;
      const next = currentTime + dt;
      if (next >= dur) {
        if (loop) set({ currentTime: 0 });
        else set({ currentTime: dur, isPlaying: false });
      } else {
        set({ currentTime: next });
      }
    },

    addObject: (obj) => {
      const id = crypto.randomUUID();
      commit((d) => {
        getActiveScene(d).objects.push({ ...obj, id });
      });
      set({ selectedId: id });
      return id;
    },

    updateObject: (id, patch, recordHistory = true) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const idx = scene.objects.findIndex((o) => o.id === id);
        if (idx >= 0) scene.objects[idx] = { ...scene.objects[idx], ...patch };
      }, recordHistory);
    },

    duplicateObject: (id) => {
      const scene = getActiveScene(get().doc);
      const src = scene.objects.find((o) => o.id === id);
      if (!src) return;
      const newId = crypto.randomUUID();
      commit((d) => {
        getActiveScene(d).objects.push({
          ...structuredClone(src),
          id: newId,
          name: `${src.name} (copy)`,
          position: [src.position[0] + 1.2, src.position[1], src.position[2]],
        });
      });
      set({ selectedId: newId });
    },

    deleteObject: (id) => {
      commit((d) => {
        const scene = getActiveScene(d);
        scene.objects = scene.objects.filter((o) => o.id !== id);
      });
      if (get().selectedId === id) set({ selectedId: null });
    },

    addObjectKeyframe: (objId, time, easing = 'easeInOut') => {
      const t = Number((time ?? get().currentTime).toFixed(2));
      commit((d) => {
        const obj = getActiveScene(d).objects.find((o) => o.id === objId);
        if (!obj) return;
        const kfs = obj.keyframes ?? [];
        const existingIdx = kfs.findIndex((k) => Math.abs(k.time - t) < 0.05);
        const kf = {
          id: existingIdx >= 0 ? kfs[existingIdx].id : crypto.randomUUID(),
          time: t,
          position: [...obj.position] as [number, number, number],
          rotation: [...obj.rotation] as [number, number, number],
          scale: [...obj.scale] as [number, number, number],
          easing,
        };
        if (existingIdx >= 0) kfs[existingIdx] = kf;
        else kfs.push(kf);
        obj.keyframes = kfs.sort((a, b) => a.time - b.time);
      });
    },

    deleteObjectKeyframe: (objId, kfId) => {
      commit((d) => {
        const obj = getActiveScene(d).objects.find((o) => o.id === objId);
        if (!obj || !obj.keyframes) return;
        obj.keyframes = obj.keyframes.filter((k) => k.id !== kfId);
      });
    },

    addCameraKeyframe: (kf) => {
      const t = Number(kf.time.toFixed(2));
      commit((d) => {
        const scene = getActiveScene(d);
        const kfs = scene.cameraKeyframes ?? [];
        const existingIdx = kfs.findIndex((k) => Math.abs(k.time - t) < 0.05);
        const item: CameraKeyframe = {
          ...kf,
          id: existingIdx >= 0 ? kfs[existingIdx].id : crypto.randomUUID(),
          time: t,
        };
        if (existingIdx >= 0) kfs[existingIdx] = item;
        else kfs.push(item);
        scene.cameraKeyframes = kfs.sort((a, b) => a.time - b.time);
      });
    },

    deleteCameraKeyframe: (kfId) => {
      commit((d) => {
        const scene = getActiveScene(d);
        if (!scene.cameraKeyframes) return;
        scene.cameraKeyframes = scene.cameraKeyframes.filter((k) => k.id !== kfId);
      });
    },

    addClipSegment: (objId, clipName) => {
      const start = Number(get().currentTime.toFixed(2));
      commit((d) => {
        const scene = getActiveScene(d);
        const obj = scene.objects.find((o) => o.id === objId);
        if (!obj || !obj.rigged) return;
        const segs = obj.clipSegments ?? [];
        segs.push({
          id: crypto.randomUUID(),
          clipName,
          startTime: start,
          endTime: Math.min(scene.duration, Number((start + 3).toFixed(2))),
          speed: 1,
          loop: true,
        });
        obj.clipSegments = segs;
      });
    },

    updateClipSegment: (objId, segId, patch) => {
      commit((d) => {
        const obj = getActiveScene(d).objects.find((o) => o.id === objId);
        if (!obj || !obj.clipSegments) return;
        const idx = obj.clipSegments.findIndex((s) => s.id === segId);
        if (idx >= 0) obj.clipSegments[idx] = { ...obj.clipSegments[idx], ...patch };
      });
    },

    deleteClipSegment: (objId, segId) => {
      commit((d) => {
        const obj = getActiveScene(d).objects.find((o) => o.id === objId);
        if (!obj || !obj.clipSegments) return;
        obj.clipSegments = obj.clipSegments.filter((s) => s.id !== segId);
      });
    },

    addDialogueLine: (line) => {
      const id = crypto.randomUUID();
      const duration = line.duration || estimateDialogueDuration(line.text, line.rate);
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.dialogueLines ?? [];
        list.push({
          ...line,
          id,
          duration,
          mouthFrames: generateMouthFrames(line.text, duration),
        });
        list.sort((a, b) => a.startTime - b.startTime);
        scene.dialogueLines = list;
      });
      return id;
    },

    updateDialogueLine: (id, patch) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.dialogueLines ?? [];
        const idx = list.findIndex((l) => l.id === id);
        if (idx < 0) return;
        const next = { ...list[idx], ...patch };
        if ((patch.text !== undefined || patch.duration !== undefined) && !patch.mouthFrames) {
          next.mouthFrames = generateMouthFrames(next.text, next.duration);
        }
        list[idx] = next;
        list.sort((a, b) => a.startTime - b.startTime);
        scene.dialogueLines = list;
      });
    },

    deleteDialogueLine: (id) => {
      commit((d) => {
        const scene = getActiveScene(d);
        scene.dialogueLines = (scene.dialogueLines ?? []).filter((l) => l.id !== id);
      });
    },

    regenerateDialogueMouth: (id) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.dialogueLines ?? [];
        const idx = list.findIndex((l) => l.id === id);
        if (idx >= 0) {
          list[idx] = {
            ...list[idx],
            mouthFrames: generateMouthFrames(list[idx].text, list[idx].duration),
          };
          scene.dialogueLines = list;
        }
      });
    },

    addAudioTrack: (track) => {
      const id = crypto.randomUUID();
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.audioTracks ?? [];
        list.push({ ...track, id });
        scene.audioTracks = list;
      });
      return id;
    },

    updateAudioTrack: (id, patch) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.audioTracks ?? [];
        const idx = list.findIndex((t) => t.id === id);
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...patch };
          scene.audioTracks = list;
        }
      });
    },

    deleteAudioTrack: (id) => {
      commit((d) => {
        const scene = getActiveScene(d);
        scene.audioTracks = (scene.audioTracks ?? []).filter((t) => t.id !== id);
      });
    },

    addSubtitle: (sub) => {
      const id = crypto.randomUUID();
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.subtitles ?? [];
        list.push({ ...sub, id });
        list.sort((a, b) => a.startTime - b.startTime);
        scene.subtitles = list;
      });
      return id;
    },

    updateSubtitle: (id, patch) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.subtitles ?? [];
        const idx = list.findIndex((s) => s.id === id);
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...patch };
          list.sort((a, b) => a.startTime - b.startTime);
          scene.subtitles = list;
        }
      });
    },

    deleteSubtitle: (id) => {
      commit((d) => {
        const scene = getActiveScene(d);
        scene.subtitles = (scene.subtitles ?? []).filter((s) => s.id !== id);
      });
    },

    updateProjectSettings: (patch) => {
      commit((d) => {
        d.settings = {
          resolution: d.settings?.resolution ?? '1080p',
          aspectRatio: d.settings?.aspectRatio ?? '16:9',
          fps: d.settings?.fps ?? 30,
          quality: d.settings?.quality ?? 'high',
          ...d.settings,
          ...patch,
        };
      });
    },

    saveCharacterConfig: (char) => {
      commit((d) => {
        const list = d.characters ?? [];
        const idx = list.findIndex((c) => c.id === char.id);
        if (idx >= 0) list[idx] = char;
        else list.push(char);
        d.characters = list;
      });
    },

    groupObjects: (ids, groupName = 'Group') => {
      if (ids.length === 0) return null;
      const groupId = crypto.randomUUID();
      commit((d) => {
        const scene = getActiveScene(d);
        scene.objects.push({
          id: groupId,
          name: groupName,
          kind: 'group',
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          color: '#6366f1',
          metalness: 0,
          roughness: 1,
          visible: true,
          locked: false,
          rigged: false,
          parentId: null,
        });
        for (const o of scene.objects) {
          if (ids.includes(o.id)) o.parentId = groupId;
        }
      });
      return groupId;
    },

    ungroupObject: (groupId) => {
      commit((d) => {
        const scene = getActiveScene(d);
        for (const o of scene.objects) {
          if (o.parentId === groupId) o.parentId = null;
        }
        scene.objects = scene.objects.filter((o) => o.id !== groupId);
      });
    },

    updateTrackMeta: (trackId, patch) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.tracks ?? [];
        const idx = list.findIndex((t) => t.id === trackId);
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...patch };
          scene.tracks = list;
        }
      });
    },

    addCustomTrack: (name, kind) => {
      commit((d) => {
        const scene = getActiveScene(d);
        const list = scene.tracks ?? [];
        list.push({
          id: crypto.randomUUID(),
          name,
          kind,
          locked: false,
          muted: false,
          hidden: false,
          order: list.length,
        });
        scene.tracks = list;
      });
    },

    deleteTrackMeta: (trackId) => {
      commit((d) => {
        const scene = getActiveScene(d);
        scene.tracks = (scene.tracks ?? []).filter((t) => t.id !== trackId);
      });
    },

    updateActiveScene: (patch) => {
      commit((d) => {
        const scene = getActiveScene(d);
        Object.assign(scene, patch);
      });
    },

    addScene: () => {
      const id = crypto.randomUUID();
      commit((d) => {
        d.scenes.push({
          id,
          name: `Scene ${d.scenes.length + 1}`,
          duration: 10,
          transition: 'cut',
          transitionDuration: 0.5,
          backgroundColor: '#0b1226',
          lightingPreset: 'studio' as LightingPreset,
          shadows: true,
          objects: [],
        });
        d.activeSceneId = id;
      });
      set({ selectedId: null });
    },

    duplicateScene: (sceneId) => {
      const src = get().doc.scenes.find((s) => s.id === sceneId);
      if (!src) return;
      const copy: SceneData = structuredClone(src);
      copy.id = crypto.randomUUID();
      copy.name = `${src.name} (Copy)`;
      commit((d) => {
        d.scenes.push(copy);
        d.activeSceneId = copy.id;
      });
      set({ selectedId: null });
    },

    reorderScenes: (fromIndex, toIndex) => {
      commit((d) => {
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= d.scenes.length ||
          toIndex >= d.scenes.length
        ) {
          return;
        }
        const [moved] = d.scenes.splice(fromIndex, 1);
        d.scenes.splice(toIndex, 0, moved);
      });
    },

    switchScene: (sceneId) => {
      const { doc } = get();
      if (doc.scenes.some((s) => s.id === sceneId)) {
        set({ doc: { ...doc, activeSceneId: sceneId }, selectedId: null });
      }
    },

    deleteScene: (sceneId) => {
      if (get().doc.scenes.length <= 1) return;
      commit((d) => {
        d.scenes = d.scenes.filter((s) => s.id !== sceneId);
        if (d.activeSceneId === sceneId) d.activeSceneId = d.scenes[0].id;
      });
      set({ selectedId: null });
    },

    applyGeneratedScenes: (scenes) => {
      if (!scenes.length) return;
      commit((d) => {
        d.scenes = scenes;
        d.activeSceneId = scenes[0].id;
      });
      set({ selectedId: null, currentTime: 0, isPlaying: false });
    },

    undo: () => {
      const { past, doc, future } = get();
      if (past.length === 0) return;
      const prev = past[past.length - 1];
      set({
        doc: prev,
        past: past.slice(0, -1),
        future: [doc, ...future].slice(0, MAX_HISTORY),
        dirty: true,
        saveStatus: 'idle',
        selectedId: null,
      });
    },

    redo: () => {
      const { past, doc, future } = get();
      if (future.length === 0) return;
      const next = future[0];
      set({
        doc: next,
        past: [...past, doc].slice(-MAX_HISTORY),
        future: future.slice(1),
        dirty: true,
        saveStatus: 'idle',
        selectedId: null,
      });
    },
  };
});
