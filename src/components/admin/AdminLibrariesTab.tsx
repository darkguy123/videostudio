import { useEffect, useState } from 'react';
import {
  Boxes, CheckCircle2, Download, FolderGit2, Loader2, RefreshCw, Trash2, Upload, User,
} from 'lucide-react';
import {
  deleteAaPanelFile,
  getAaPanelConfig,
  importRemoteAssetToAaPanelLibrary,
  listAaPanelLibraryFiles,
  uploadFileToAaPanel,
  type AaPanelFileEntry,
} from '../../lib/aapanelStorage';
import {
  fetchGitHubRepoModels,
  GITHUB_3D_CATALOG,
  importCatalogToAaPanelLibrary,
  type GitHub3DAsset,
} from '../../lib/githubAssetLibrary';
import { CHARACTER_LIBRARY } from '../../lib/characterLibrary';
import { deleteCharacterLocal, listCharactersLocal } from '../../lib/studioDb';
import type { CharacterConfig } from '../../lib/editorTypes';

export function AdminLibrariesTab() {
  const aaConfigured = getAaPanelConfig().configured;
  const [libraryFiles, setLibraryFiles] = useState<AaPanelFileEntry[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [repoInput, setRepoInput] = useState('KhronosGroup/glTF-Sample-Assets');
  const [repoModels, setRepoModels] = useState<GitHub3DAsset[]>([]);
  const [scanningRepo, setScanningRepo] = useState(false);
  const [importingAll, setImportingAll] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [localChars, setLocalChars] = useState<CharacterConfig[]>([]);

  const refreshLibrary = async () => {
    setLoadingFiles(true);
    try {
      const files = await listAaPanelLibraryFiles();
      setLibraryFiles(files);
    } finally {
      setLoadingFiles(false);
    }
  };

  const refreshChars = async () => {
    const chars = await listCharactersLocal();
    setLocalChars(chars);
  };

  useEffect(() => {
    refreshLibrary();
    refreshChars();
  }, []);

  const handleLibraryUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setStatusMsg(null);
    let okCount = 0;
    for (const file of Array.from(files)) {
      const res = await uploadFileToAaPanel(file, 'library', 'shared', file.name);
      if (res.storedOn === 'aapanel') okCount += 1;
    }
    await refreshLibrary();
    setUploading(false);
    setStatusMsg(`Uploaded ${okCount}/${files.length} asset(s) to aaPanel /library.`);
  };

  const handleDeleteLibraryFile = async (relPath: string) => {
    const ok = await deleteAaPanelFile(relPath);
    if (ok) {
      setLibraryFiles((prev) => prev.filter((f) => f.path !== relPath));
      setStatusMsg(`Deleted ${relPath} from aaPanel /library.`);
    } else {
      setStatusMsg(`Could not delete ${relPath}. Verify aaPanel token & permissions.`);
    }
  };

  const handleScanGitHub = async () => {
    if (!repoInput.trim()) return;
    setScanningRepo(true);
    setStatusMsg(null);
    try {
      const found = await fetchGitHubRepoModels(repoInput.trim(), 30);
      setRepoModels(found);
      setStatusMsg(`Found ${found.length} GLB/GLTF model(s) in ${repoInput.trim()}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'GitHub scan failed.');
    } finally {
      setScanningRepo(false);
    }
  };

  const handleImportCatalog = async () => {
    setImportingAll(true);
    setStatusMsg(null);
    try {
      const res = await importCatalogToAaPanelLibrary(GITHUB_3D_CATALOG);
      await refreshLibrary();
      setStatusMsg(`Imported ${res.imported} of ${GITHUB_3D_CATALOG.length} curated 3D models to aaPanel /library.`);
    } finally {
      setImportingAll(false);
    }
  };

  const handleImportSingle = async (asset: GitHub3DAsset) => {
    setStatusMsg(null);
    const res = await importRemoteAssetToAaPanelLibrary(asset.glbUrl, asset.filename, asset.category);
    if (res.storedOn === 'aapanel') {
      await refreshLibrary();
      setStatusMsg(`Imported "${asset.name}" to aaPanel /library.`);
    } else {
      setStatusMsg(`Could not store "${asset.name}" on aaPanel /library (check aaPanel connection).`);
    }
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/15 px-4 py-2.5 text-xs text-indigo-100">
          <CheckCircle2 size={14} className="shrink-0 text-accent-mint" />
          {statusMsg}
        </p>
      )}

      {/* aaPanel Shared /library Manager */}
      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Boxes size={18} className="text-accent-mint" />
              <h2 className="text-lg font-semibold text-white">aaPanel Shared 3D &amp; Media Library (`/library`)</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {aaConfigured
                ? `Connected to aaPanel Storage (${libraryFiles.length} shared file${libraryFiles.length === 1 ? '' : 's'}).`
                : 'Configure aaPanel Storage in Infrastructure to manage remote /library files.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-primary cursor-pointer !py-1.5 text-xs">
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              Upload to /library
              <input
                type="file"
                multiple
                accept=".glb,.gltf,.mp3,.wav,.ogg,.webp,.png"
                className="hidden"
                onChange={(e) => handleLibraryUpload(e.target.files)}
              />
            </label>
            <button type="button" onClick={refreshLibrary} disabled={loadingFiles} className="btn-secondary !py-1.5 text-xs">
              <RefreshCw size={14} className={loadingFiles ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
        </div>

        {libraryFiles.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-navy-900/60 p-4 text-xs text-slate-400">
            No files found in `/library` yet. Upload `.glb` models or batch-import from the GitHub 3D Catalog below.
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-navy-900/80 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2">Path</th>
                  <th className="px-3 py-2">Size</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {libraryFiles.map((file) => (
                  <tr key={file.path} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-medium text-white">{file.name}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{file.path}</td>
                    <td className="px-3 py-2 text-slate-400">{(file.size / 1024).toFixed(1)} KB</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteLibraryFile(file.path)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-red-300 hover:bg-red-500/20"
                        title="Delete from /library"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* GitHub 3D Catalog & Repo Scanner */}
      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FolderGit2 size={18} className="text-indigo-400" />
              <h2 className="text-lg font-semibold text-white">GitHub 3D Asset Catalog &amp; Repo Importer</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Scan any public GitHub repository for `.glb`/`.gltf` models or batch-import all {GITHUB_3D_CATALOG.length} curated assets to aaPanel `/library`.
            </p>
          </div>
          <button
            type="button"
            onClick={handleImportCatalog}
            disabled={importingAll || !aaConfigured}
            className="btn-primary !py-1.5 text-xs"
          >
            {importingAll ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Import Curated Catalog ({GITHUB_3D_CATALOG.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            className="input flex-1 !py-1.5 text-xs"
          />
          <button type="button" onClick={handleScanGitHub} disabled={scanningRepo} className="btn-secondary !py-1.5 text-xs">
            {scanningRepo ? <Loader2 size={14} className="animate-spin" /> : <FolderGit2 size={14} />}
            Scan GitHub Repo
          </button>
        </div>

        <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {(repoModels.length > 0 ? repoModels : GITHUB_3D_CATALOG).map((asset) => (
            <div key={asset.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-navy-900/60 p-3 text-xs">
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{asset.name}</p>
                <p className="truncate text-[11px] text-slate-400">{asset.category} · {asset.repo}</p>
              </div>
              <button
                type="button"
                disabled={!aaConfigured}
                onClick={() => handleImportSingle(asset)}
                className="btn-secondary shrink-0 !px-2.5 !py-1 text-[11px]"
                title={aaConfigured ? 'Import to aaPanel /library' : 'Configure aaPanel Storage first'}
              >
                <Download size={12} /> Import
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Character Libraries (Built-in Rigged + Custom Local) */}
      <section className="card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User size={18} className="text-fuchsia-400" />
            <h2 className="text-lg font-semibold text-white">Character Libraries</h2>
          </div>
          <span className="text-xs text-slate-400">
            {CHARACTER_LIBRARY.length} built-in rigged · {localChars.length} custom local
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {CHARACTER_LIBRARY.map((ch) => (
            <div key={ch.key} className="rounded-xl border border-white/10 bg-navy-900/60 p-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full border border-white/20" style={{ backgroundColor: ch.config.outfitColor }} />
                <p className="truncate font-semibold text-white">{ch.config.name}</p>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{ch.roleTags[0] ?? ch.key} · {ch.config.outfitStyle}</p>
            </div>
          ))}
        </div>

        {localChars.length > 0 && (
          <div className="space-y-2 border-t border-white/10 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Custom Local Characters</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {localChars.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-navy-900/60 px-3 py-2 text-xs">
                  <span className="font-medium text-white">{c.name} ({c.outfitStyle})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCharacterLocal(c.id);
                      await refreshChars();
                    }}
                    className="text-red-300 hover:text-red-200"
                    title="Delete custom character"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
