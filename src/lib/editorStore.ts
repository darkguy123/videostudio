import { create } from 'zustand';
import {
  createDefaultDocument,
  type CameraKeyframe,
  type ClipSegment,
  type EasingKind,
  type LightingPreset,
  type ProjectDocument,
  type SceneData,
  type SceneObject,
  type TransformMode,
} from './editorTypes';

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

  updateActiveScene: (patch: Partial<Pick<SceneData, 'name' | 'backgroundColor' | 'lightingPreset' | 'shadows' | 'duration'>>) => void;
  addScene: () => void;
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
          backgroundColor: '#0b1226',
          lightingPreset: 'studio' as LightingPreset,
          shadows: true,
          objects: [],
        });
        d.activeSceneId = id;
      });
      set({ selectedId: null });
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
