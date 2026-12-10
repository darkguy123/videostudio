import { beforeEach, describe, expect, it } from 'vitest';
import { useEditorStore } from './editorStore';

describe('editorStore', () => {
  beforeEach(() => {
    useEditorStore.getState().initProject('p1', 'Test Project', null);
  });

  it('initializes with a default scene containing presenter and modern office', () => {
    const { doc } = useEditorStore.getState();
    expect(doc.scenes).toHaveLength(1);
    expect(doc.scenes[0].objects.length).toBeGreaterThanOrEqual(2);
  });

  it('adds, updates, duplicates, deletes, and undoes/redoes objects', () => {
    const store = useEditorStore.getState();
    const initialCount = store.doc.scenes[0].objects.length;

    const id = store.addObject({
      name: 'Crate',
      kind: 'prop',
      preset: 'crate',
      position: [1, 0, 1],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#ff0000',
      metalness: 0.1,
      roughness: 0.5,
      visible: true,
      locked: false,
      rigged: false,
      parentId: null,
    });

    expect(useEditorStore.getState().doc.scenes[0].objects).toHaveLength(initialCount + 1);
    expect(useEditorStore.getState().selectedId).toBe(id);

    useEditorStore.getState().updateObject(id, { position: [3, 2, 1] });
    expect(useEditorStore.getState().doc.scenes[0].objects.find((o) => o.id === id)?.position).toEqual([3, 2, 1]);

    useEditorStore.getState().duplicateObject(id);
    expect(useEditorStore.getState().doc.scenes[0].objects).toHaveLength(initialCount + 2);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().doc.scenes[0].objects).toHaveLength(initialCount + 1);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().doc.scenes[0].objects).toHaveLength(initialCount + 2);

    useEditorStore.getState().deleteObject(id);
    expect(useEditorStore.getState().doc.scenes[0].objects).toHaveLength(initialCount + 1);
  });

  it('adds, switches, and deletes scenes while keeping at least one scene', () => {
    const firstId = useEditorStore.getState().doc.activeSceneId;
    useEditorStore.getState().addScene();
    const { doc } = useEditorStore.getState();
    expect(doc.scenes).toHaveLength(2);
    expect(doc.activeSceneId).not.toBe(firstId);

    useEditorStore.getState().deleteScene(doc.activeSceneId);
    expect(useEditorStore.getState().doc.scenes).toHaveLength(1);

    // Should not delete the last remaining scene
    useEditorStore.getState().deleteScene(firstId);
    expect(useEditorStore.getState().doc.scenes).toHaveLength(1);
  });
});
