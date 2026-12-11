import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultDocument } from './editorTypes';
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from './studioDb';

describe('studioDb local draft recovery', () => {
  const store = new Map<string, string>();
  const originalWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    store.clear();
    (globalThis as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    };
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = originalWindow;
    }
  });

  it('saves, loads, and clears a local draft', () => {
    const doc = createDefaultDocument();
    saveLocalDraft('proj-1', 'My Draft', doc);

    const loaded = loadLocalDraft('proj-1');
    expect(loaded).not.toBeNull();
    expect(loaded?.title).toBe('My Draft');
    expect(loaded?.doc.scenes.length).toBe(doc.scenes.length);

    clearLocalDraft('proj-1');
    expect(loadLocalDraft('proj-1')).toBeNull();
  });

  it('returns null for corrupted or mismatched draft data', () => {
    store.set('ces_local_draft_proj-2', '{invalid-json');
    expect(loadLocalDraft('proj-2')).toBeNull();

    store.set('ces_local_draft_proj-3', JSON.stringify({ projectId: 'other', doc: { scenes: [] } }));
    expect(loadLocalDraft('proj-3')).toBeNull();
  });
});
