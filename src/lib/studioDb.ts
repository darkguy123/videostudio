import type { HumanParams } from './ara3d/core/params';
import type { CharacterConfig, ProjectDocument } from './editorTypes';

const DB_NAME = 'ces_studio_db';
const DB_VERSION = 1;

export interface ProjectVersionEntry {
  id: string;
  projectId: string;
  title: string;
  savedAt: string;
  doc: ProjectDocument;
}

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('characters')) {
        db.createObjectStore('characters', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('versions')) {
        const vs = db.createObjectStore('versions', { keyPath: 'id' });
        vs.createIndex('by_project', 'projectId', { unique: false });
      }
      if (!db.objectStoreNames.contains('blobs')) {
        db.createObjectStore('blobs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveCharacterLocal(char: CharacterConfig): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('characters', 'readwrite');
      tx.objectStore('characters').put(char);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to localStorage if IndexedDB is blocked
    const raw = window.localStorage.getItem('ces_characters_fallback');
    const list: CharacterConfig[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((c) => c.id === char.id);
    if (idx >= 0) list[idx] = char;
    else list.push(char);
    window.localStorage.setItem('ces_characters_fallback', JSON.stringify(list));
  }
}

export async function listCharactersLocal(): Promise<CharacterConfig[]> {
  try {
    const db = await openStudioDb();
    return await new Promise<CharacterConfig[]>((resolve, reject) => {
      const tx = db.transaction('characters', 'readonly');
      const req = tx.objectStore('characters').getAll();
      req.onsuccess = () => resolve((req.result as CharacterConfig[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = window.localStorage.getItem('ces_characters_fallback');
      return raw ? (JSON.parse(raw) as CharacterConfig[]) : [];
    } catch {
      return [];
    }
  }
}

export async function deleteCharacterLocal(id: string): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('characters', 'readwrite');
      tx.objectStore('characters').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const raw = window.localStorage.getItem('ces_characters_fallback');
    const list: CharacterConfig[] = raw ? JSON.parse(raw) : [];
    window.localStorage.setItem('ces_characters_fallback', JSON.stringify(list.filter((c) => c.id !== id)));
  }
}

export async function saveProjectVersion(projectId: string, title: string, doc: ProjectDocument): Promise<void> {
  try {
    const db = await openStudioDb();
    const entry: ProjectVersionEntry = {
      id: `${projectId}:${Date.now()}`,
      projectId,
      title,
      savedAt: new Date().toISOString(),
      doc,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('versions', 'readwrite');
      tx.objectStore('versions').put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal cache miss
  }
}

export async function listProjectVersions(projectId: string): Promise<ProjectVersionEntry[]> {
  try {
    const db = await openStudioDb();
    return await new Promise<ProjectVersionEntry[]>((resolve, reject) => {
      const tx = db.transaction('versions', 'readonly');
      const idx = tx.objectStore('versions').index('by_project');
      const req = idx.getAll(projectId);
      req.onsuccess = () => {
        const rows = ((req.result as ProjectVersionEntry[]) ?? []).sort((a, b) =>
          b.savedAt.localeCompare(a.savedAt),
        );
        resolve(rows.slice(0, 15));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function setProjectFolderLocal(projectId: string, folder: string): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('folders', 'readwrite');
      tx.objectStore('folders').put({ projectId, folder });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    window.localStorage.setItem(`ces_folder_${projectId}`, folder);
  }
}

export async function getAllProjectFoldersLocal(): Promise<Record<string, string>> {
  try {
    const db = await openStudioDb();
    const rows = await new Promise<{ projectId: string; folder: string }[]>((resolve, reject) => {
      const tx = db.transaction('folders', 'readonly');
      const req = tx.objectStore('folders').getAll();
      req.onsuccess = () => resolve((req.result as { projectId: string; folder: string }[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    const map: Record<string, string> = {};
    for (const r of rows) map[r.projectId] = r.folder;
    return map;
  } catch {
    return {};
  }
}

export interface LocalDraftEntry {
  projectId: string;
  title: string;
  savedAt: string;
  doc: ProjectDocument;
}

const DRAFT_PREFIX = 'ces_local_draft_';

export function saveLocalDraft(projectId: string, title: string, doc: ProjectDocument): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const entry: LocalDraftEntry = {
      projectId,
      title,
      savedAt: new Date().toISOString(),
      doc,
    };
    window.localStorage.setItem(`${DRAFT_PREFIX}${projectId}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadLocalDraft(projectId: string): LocalDraftEntry | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalDraftEntry;
    if (!parsed || parsed.projectId !== projectId || !parsed.doc || !Array.isArray(parsed.doc.scenes)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearLocalDraft(projectId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${projectId}`);
  } catch {
    // Ignore storage errors
  }
}

export async function saveBlobLocal(id: string, data: Uint8Array): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').put({ id, data });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal cache miss
  }
}

export async function loadBlobLocal(id: string): Promise<Uint8Array | null> {
  try {
    const db = await openStudioDb();
    return await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = db.transaction('blobs', 'readonly');
      const req = tx.objectStore('blobs').get(id);
      req.onsuccess = () => {
        const res = req.result as { id: string; data: Uint8Array } | undefined;
        resolve(res?.data ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export interface Ara3dCharacterEntry {
  id: string;
  name: string;
  params: HumanParams;
  clipIds: string[];
  updatedAt: string;
}

const ARA3D_CHARS_KEY = 'ces_ara3d_characters';

export function listAra3dCharactersLocal(): Ara3dCharacterEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(ARA3D_CHARS_KEY);
    return raw ? (JSON.parse(raw) as Ara3dCharacterEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveAra3dCharacterLocal(entry: Ara3dCharacterEntry): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const list = listAra3dCharactersLocal().filter((c) => c.id !== entry.id);
    list.unshift(entry);
    window.localStorage.setItem(ARA3D_CHARS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteAra3dCharacterLocal(id: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const list = listAra3dCharactersLocal().filter((c) => c.id !== id);
    window.localStorage.setItem(ARA3D_CHARS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}
