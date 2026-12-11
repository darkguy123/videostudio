export type AaPanelFolder = 'models' | 'audio' | 'videos' | 'exported' | 'thumbnails' | 'library' | 'misc';

const LS_URL_KEY = 'ces_aapanel_url';
const SS_TOKEN_KEY = 'ces_aapanel_token';

export interface AaPanelConfig {
  url: string;
  token: string;
  configured: boolean;
}

export interface AaPanelUploadResult {
  url: string;
  path: string;
  size: number;
  storedOn: 'aapanel' | 'local';
}

export interface AaPanelFileEntry {
  path: string;
  folder: string;
  name: string;
  size: number;
  updatedAt: string;
  url: string;
}

export function getAaPanelConfig(): AaPanelConfig {
  const envUrl = import.meta.env.VITE_AAPANEL_STORAGE_URL as string | undefined;
  const lsUrl = typeof window !== 'undefined' ? window.localStorage.getItem(LS_URL_KEY) ?? '' : '';
  const token = typeof window !== 'undefined' ? window.sessionStorage.getItem(SS_TOKEN_KEY) ?? '' : '';
  const url = (envUrl && !envUrl.includes('YOUR_') ? envUrl : lsUrl).trim().replace(/\/+$/, '');
  return {
    url,
    token: token.trim(),
    configured: Boolean(url.startsWith('http')),
  };
}

export function saveAaPanelConfig(url: string, token: string): void {
  if (typeof window === 'undefined') return;
  const cleanUrl = url.trim().replace(/\/+$/, '');
  if (cleanUrl) {
    window.localStorage.setItem(LS_URL_KEY, cleanUrl);
  } else {
    window.localStorage.removeItem(LS_URL_KEY);
  }
  if (token.trim()) {
    window.sessionStorage.setItem(SS_TOKEN_KEY, token.trim());
  } else {
    window.sessionStorage.removeItem(SS_TOKEN_KEY);
  }
}

export async function testAaPanelHealth(url: string): Promise<{ ok: boolean; msg: string }> {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean.startsWith('http')) {
    return { ok: false, msg: 'Enter a valid http:// or https:// aaPanel Storage URL.' };
  }
  const res = await fetch(`${clean}/health`);
  const data = (await res.json()) as { ok?: boolean; storageRoot?: string };
  if (!res.ok || !data.ok) {
    return { ok: false, msg: `aaPanel health check failed (HTTP ${res.status})` };
  }
  return { ok: true, msg: `Connected to aaPanel Storage (${data.storageRoot ?? 'ready'})` };
}

/**
 * Uploads a File or Blob to the configured aaPanel Storage server.
 * Falls back cleanly to a local browser object URL if aaPanel is not configured or unreachable.
 */
export async function uploadFileToAaPanel(
  fileOrBlob: Blob,
  folder: AaPanelFolder,
  userId = 'anonymous',
  filename = `asset-${Date.now()}.bin`,
): Promise<AaPanelUploadResult> {
  const cfg = getAaPanelConfig();
  if (!cfg.configured) {
    return {
      url: URL.createObjectURL(fileOrBlob),
      path: `local/${folder}/${filename}`,
      size: fileOrBlob.size,
      storedOn: 'local',
    };
  }

  try {
    const headers: Record<string, string> = {
      'X-User-Id': userId,
      'X-Folder': folder,
      'X-Filename': filename,
    };
    if (cfg.token) headers['X-Storage-Token'] = cfg.token;

    const res = await fetch(`${cfg.url}/api/upload`, {
      method: 'POST',
      headers,
      body: fileOrBlob,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { url: string; path: string; size: number };
    return {
      url: data.url,
      path: data.path,
      size: data.size ?? fileOrBlob.size,
      storedOn: 'aapanel',
    };
  } catch {
    return {
      url: URL.createObjectURL(fileOrBlob),
      path: `local/${folder}/${filename}`,
      size: fileOrBlob.size,
      storedOn: 'local',
    };
  }
}

export async function listAaPanelFiles(userId = 'anonymous'): Promise<AaPanelFileEntry[]> {
  const cfg = getAaPanelConfig();
  if (!cfg.configured) return [];
  const headers: Record<string, string> = {};
  if (cfg.token) headers['X-Storage-Token'] = cfg.token;
  const res = await fetch(`${cfg.url}/api/files?userId=${encodeURIComponent(userId)}`, { headers });
  if (!res.ok) return [];
  const data = (await res.json()) as { files?: AaPanelFileEntry[] };
  return data.files ?? [];
}

export async function listUserExportedMedia(userId = 'anonymous'): Promise<AaPanelFileEntry[]> {
  const all = await listAaPanelFiles(userId);
  return all.filter((f) => f.folder === 'exported');
}

export async function listAaPanelLibraryFiles(): Promise<AaPanelFileEntry[]> {
  const cfg = getAaPanelConfig();
  if (!cfg.configured) return [];
  const headers: Record<string, string> = {};
  if (cfg.token) headers['X-Storage-Token'] = cfg.token;
  try {
    const res = await fetch(`${cfg.url}/api/library`, { headers });
    if (!res.ok) return [];
    const data = (await res.json()) as { files?: AaPanelFileEntry[] };
    return data.files ?? [];
  } catch {
    return [];
  }
}

/**
 * Downloads a remote 3D model (.glb/.gltf) from GitHub/CDN and saves it into the aaPanel `/library` folder.
 * Falls back gracefully to the remote URL if aaPanel is unconfigured or fetch fails.
 */
export async function importRemoteAssetToAaPanelLibrary(
  sourceUrl: string,
  filename: string,
  userId = 'library',
): Promise<AaPanelUploadResult & { sourceUrl: string }> {
  const cfg = getAaPanelConfig();
  if (!cfg.configured) {
    return {
      url: sourceUrl,
      path: `remote/${filename}`,
      size: 0,
      storedOn: 'local',
      sourceUrl,
    };
  }
  try {
    const resp = await fetch(sourceUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    const uploaded = await uploadFileToAaPanel(blob, 'library', userId, filename);
    return { ...uploaded, sourceUrl };
  } catch {
    return {
      url: sourceUrl,
      path: `remote/${filename}`,
      size: 0,
      storedOn: 'local',
      sourceUrl,
    };
  }
}

export async function deleteAaPanelFile(relPath: string): Promise<boolean> {
  const cfg = getAaPanelConfig();
  if (!cfg.configured) return false;
  const headers: Record<string, string> = {};
  if (cfg.token) headers['X-Storage-Token'] = cfg.token;
  const res = await fetch(`${cfg.url}/api/files/${relPath}`, { method: 'DELETE', headers });
  return res.ok;
}
