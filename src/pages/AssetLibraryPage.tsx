import { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Boxes, Copy, DownloadCloud, Eye, Globe, HardDrive, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import { useAuth } from '../lib/auth';
import {
  deleteAaPanelFile,
  getAaPanelConfig,
  listAaPanelFiles,
  listAaPanelLibraryFiles,
  uploadFileToAaPanel,
  type AaPanelFileEntry,
} from '../lib/aapanelStorage';
import {
  fetchGitHubRepoModels,
  GITHUB_3D_CATALOG,
  importCatalogToAaPanelLibrary,
  type GitHub3DAsset,
} from '../lib/githubAssetLibrary';
import type { CharacterPreset, EnvironmentPreset, MaterialKind, ObjectKind, PropPreset, SceneObject } from '../lib/editorTypes';
import { ImportErrorBoundary, ImportedGLBModel } from '../components/editor/ImportedGLBModel';
import { ProceduralCharacter, ProceduralEnvironment, ProceduralProp } from '../components/editor/ProceduralAssets';

import { inspectGLBFile } from '../components/editor/ImportedGLBModel';

type AssetCategory = 'All' | 'Characters' | 'Vehicles' | 'Plants' | 'Terrain' | 'Buildings' | 'Animals' | 'Objects' | 'Environments' | 'Materials';

interface CatalogAsset {
  id: string;
  name: string;
  category: Exclude<AssetCategory, 'All'>;
  kind: ObjectKind;
  preset?: CharacterPreset | EnvironmentPreset | PropPreset;
  color: string;
  materialKind?: MaterialKind;
  license: string;
  modelUrl?: string;
  rigged?: boolean;
  defaultScale?: [number, number, number];
}

function ghToCatalogAsset(a: GitHub3DAsset): CatalogAsset {
  return {
    id: a.id,
    name: a.name,
    category: a.category,
    kind: 'imported',
    color: '#38bdf8',
    license: `${a.license} (${a.repo})`,
    modelUrl: a.glbUrl,
    rigged: a.rigged,
    defaultScale: a.defaultScale,
  };
}

const BUILTIN_CATALOG: CatalogAsset[] = [
  // Characters
  { id: 'c-adult-m', name: 'Adult Male', category: 'Characters', kind: 'character', preset: 'male', color: '#3b82f6', license: 'CC0' },
  { id: 'c-adult-f', name: 'Adult Female', category: 'Characters', kind: 'character', preset: 'female', color: '#ec4899', license: 'CC0' },
  { id: 'c-child', name: 'Child', category: 'Characters', kind: 'character', preset: 'child', color: '#f59e0b', license: 'CC0' },
  { id: 'c-elder', name: 'Elderly Person', category: 'Characters', kind: 'character', preset: 'older', color: '#64748b', license: 'CC0' },
  { id: 'c-doctor', name: 'Doctor / Medical', category: 'Characters', kind: 'character', preset: 'medical', color: '#f8fafc', license: 'CC0' },
  // Vehicles
  { id: 'v-car', name: 'City Sedan Car', category: 'Vehicles', kind: 'prop', preset: 'car', color: '#ef4444', license: 'CC0' },
  { id: 'v-bus', name: 'City Bus', category: 'Vehicles', kind: 'prop', preset: 'car', color: '#eab308', license: 'CC0' },
  { id: 'v-truck', name: 'Delivery Truck', category: 'Vehicles', kind: 'prop', preset: 'crate', color: '#0ea5e9', license: 'CC0' },
  // Buildings
  { id: 'b-hospital', name: 'Hospital Building', category: 'Buildings', kind: 'environment', preset: 'hospital', color: '#f8fafc', license: 'CC0' },
  { id: 'b-house', name: 'Residential House', category: 'Buildings', kind: 'environment', preset: 'house', color: '#fb923c', license: 'CC0' },
  { id: 'b-school', name: 'School Building', category: 'Buildings', kind: 'environment', preset: 'school', color: '#eab308', license: 'CC0' },
  { id: 'b-office', name: 'Office Tower', category: 'Buildings', kind: 'environment', preset: 'corporate_building', color: '#6366f1', license: 'CC0' },
  { id: 'b-shop', name: 'Retail Shop', category: 'Buildings', kind: 'environment', preset: 'shop', color: '#f43f5e', license: 'CC0' },
  { id: 'b-restaurant', name: 'Restaurant', category: 'Buildings', kind: 'environment', preset: 'restaurant', color: '#f97316', license: 'CC0' },
  { id: 'b-warehouse', name: 'Warehouse', category: 'Buildings', kind: 'environment', preset: 'warehouse', color: '#78716c', license: 'CC0' },
  // Animals (procedural placeholder props ready for GLB swap)
  { id: 'a-dog', name: 'Dog (Low-Poly)', category: 'Animals', kind: 'prop', preset: 'crate', color: '#b45309', license: 'CC0' },
  { id: 'a-cat', name: 'Cat (Low-Poly)', category: 'Animals', kind: 'prop', preset: 'crate', color: '#94a3b8', license: 'CC0' },
  { id: 'a-bird', name: 'Bird (Low-Poly)', category: 'Animals', kind: 'prop', preset: 'crate', color: '#38bdf8', license: 'CC0' },
  // Objects
  { id: 'o-desk', name: 'Office Desk', category: 'Objects', kind: 'prop', preset: 'desk', color: '#b45309', license: 'CC0' },
  { id: 'o-chair', name: 'Chair', category: 'Objects', kind: 'prop', preset: 'chair', color: '#3b82f6', license: 'CC0' },
  { id: 'o-computer', name: 'Computer / Monitor', category: 'Objects', kind: 'prop', preset: 'monitor', color: '#38bdf8', license: 'CC0' },
  { id: 'o-lamp', name: 'Street Lamp', category: 'Objects', kind: 'prop', preset: 'streetlamp', color: '#fde047', license: 'CC0' },
  { id: 'o-bed', name: 'Hospital Bed / Crate', category: 'Objects', kind: 'prop', preset: 'crate', color: '#cbd5e1', license: 'CC0' },
  // Environments
  { id: 'e-office', name: 'Modern Office', category: 'Environments', kind: 'environment', preset: 'modern_office', color: '#38bdf8', license: 'CC0' },
  { id: 'e-street', name: 'City Street', category: 'Environments', kind: 'environment', preset: 'street', color: '#64748b', license: 'CC0' },
  { id: 'e-road', name: 'Highway Road', category: 'Environments', kind: 'environment', preset: 'road', color: '#475569', license: 'CC0' },
  { id: 'e-park', name: 'Public Park', category: 'Environments', kind: 'environment', preset: 'park', color: '#22c55e', license: 'CC0' },
  // Materials
  { id: 'm-wood', name: 'Wood Material', category: 'Materials', kind: 'prop', preset: 'crate', color: '#92400e', materialKind: 'wood', license: 'CC0' },
  { id: 'm-metal', name: 'Brushed Metal', category: 'Materials', kind: 'prop', preset: 'crate', color: '#94a3b8', materialKind: 'metal', license: 'CC0' },
  { id: 'm-glass', name: 'Glass', category: 'Materials', kind: 'prop', preset: 'monitor', color: '#bae6fd', materialKind: 'glass', license: 'CC0' },
  { id: 'm-fabric', name: 'Fabric', category: 'Materials', kind: 'prop', preset: 'chair', color: '#818cf8', materialKind: 'fabric', license: 'CC0' },
  { id: 'm-grass', name: 'Grass', category: 'Materials', kind: 'prop', preset: 'tree', color: '#16a34a', materialKind: 'grass', license: 'CC0' },
  { id: 'm-water', name: 'Water', category: 'Materials', kind: 'prop', preset: 'crate', color: '#0284c7', materialKind: 'water', license: 'CC0' },
];

const CATEGORIES: AssetCategory[] = ['All', 'Characters', 'Vehicles', 'Plants', 'Terrain', 'Buildings', 'Animals', 'Objects', 'Environments', 'Materials'];

export default function AssetLibraryPage() {
  const { user } = useAuth();
  const { projectId, addObject } = useEditorStore();
  const [ghAssets, setGhAssets] = useState<GitHub3DAsset[]>(GITHUB_3D_CATALOG);
  const [assets, setAssets] = useState<CatalogAsset[]>(() => [
    ...GITHUB_3D_CATALOG.map(ghToCatalogAsset),
    ...BUILTIN_CATALOG,
  ]);
  const [category, setCategory] = useState<AssetCategory>('All');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<(CatalogAsset & { modelUrl?: string }) | null>(null);
  const [aaFiles, setAaFiles] = useState<AaPanelFileEntry[]>([]);
  const [aaLibFiles, setAaLibFiles] = useState<AaPanelFileEntry[]>([]);
  const [repoInput, setRepoInput] = useState('KhronosGroup/glTF-Sample-Assets');
  const [importingGh, setImportingGh] = useState(false);
  const aaConfigured = getAaPanelConfig().configured;

  const refreshAaFiles = () => {
    if (!aaConfigured) return;
    listAaPanelFiles(user?.id ?? 'anonymous').then(setAaFiles).catch(() => {});
    listAaPanelLibraryFiles().then(setAaLibFiles).catch(() => {});
  };

  const handleScanGitHub = async () => {
    setImportingGh(true);
    setNotice(null);
    try {
      const found = await fetchGitHubRepoModels(repoInput);
      setGhAssets((prev) => {
        const seen = new Set(prev.map((p) => p.glbUrl));
        const unique = found.filter((f) => !seen.has(f.glbUrl));
        setAssets((curr) => [...unique.map(ghToCatalogAsset), ...curr]);
        return [...unique, ...prev];
      });
      setNotice(`Scanned ${found.length} 3D GLB model(s) from ${repoInput}.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'GitHub scan failed.');
    } finally {
      setImportingGh(false);
    }
  };

  const handleSaveAllToAaPanelLibrary = async () => {
    setImportingGh(true);
    setNotice('Importing GitHub 3D assets into aaPanel /library…');
    try {
      const res = await importCatalogToAaPanelLibrary(ghAssets, (done, total, name) => {
        setNotice(`Saving to aaPanel /library (${done}/${total}): ${name}`);
      });
      refreshAaFiles();
      setNotice(
        res.imported > 0
          ? `Saved ${res.imported} 3D asset(s) to aaPanel /library folder.`
          : 'aaPanel Storage not configured — assets remain ready via GitHub CDN.',
      );
    } finally {
      setImportingGh(false);
    }
  };

  useEffect(() => {
    refreshAaFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aaConfigured, user?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (category !== 'All' && a.category !== category) return false;
      if (q && !a.name.toLowerCase().includes(q) && !a.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [assets, category, query]);

  const handleImportGLB = async (file: File) => {
    const info = await inspectGLBFile(file);
    const uploaded = await uploadFileToAaPanel(file, 'models', user?.id ?? 'anonymous', file.name);
    const custom: CatalogAsset & { modelUrl?: string; rigged?: boolean; clipNames?: string[] } = {
      id: crypto.randomUUID(),
      name: file.name.replace(/\.(glb|gltf)$/i, ''),
      category: 'Objects',
      kind: 'imported',
      color: '#ffffff',
      license: uploaded.storedOn === 'aapanel' ? 'aaPanel Stored' : 'User Imported',
      modelUrl: uploaded.storedOn === 'aapanel' ? uploaded.url : info.objectUrl,
      rigged: info.rigged,
      clipNames: info.clipNames,
    };
    setAssets((prev) => [custom, ...prev]);
    setNotice(`Imported "${custom.name}" (${info.rigged ? 'Rigged' : 'Static'}, stored on ${uploaded.storedOn}).`);
    refreshAaFiles();
  };

  const addToScene = (a: CatalogAsset & { modelUrl?: string; rigged?: boolean; clipNames?: string[] }) => {
    const obj: Omit<SceneObject, 'id'> = {
      name: a.name,
      kind: a.kind,
      preset: a.preset,
      position: a.kind === 'environment' ? [0, 0, -4.5] : [0, 0, 0],
      rotation: [0, 0, 0],
      scale: a.defaultScale ?? [1, 1, 1],
      color: a.color,
      metalness: a.materialKind === 'metal' ? 0.85 : 0.1,
      roughness: a.materialKind === 'glass' ? 0.1 : 0.6,
      visible: true,
      locked: false,
      rigged: Boolean(a.rigged),
      clipNames: a.clipNames,
      modelUrl: a.modelUrl,
      materialKind: a.materialKind,
      parentId: null,
    };
    addObject(obj);
    setNotice(`Added "${a.name}" to active project scene.`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Asset Library</h1>
          <p className="text-sm text-slate-400">
            Browse self-hosted CC0 3D characters, vehicles, buildings, animals, props, environments, and materials.
          </p>
        </div>
        <label className="btn-primary cursor-pointer text-xs">
          <Upload size={14} /> Import GLB / GLTF
          <input
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportGLB(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <Globe size={16} className="text-accent-soft" />
          <span>Import 3D GLB assets from any GitHub repo &amp; save to aaPanel <code className="text-accent-mint">/library</code></span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo or https://github.com/..."
            className="input w-64 !py-1.5 text-xs"
          />
          <button type="button" disabled={importingGh} onClick={handleScanGitHub} className="btn-secondary !py-1.5 text-xs">
            Scan GitHub Repo
          </button>
          <button type="button" disabled={importingGh} onClick={handleSaveAllToAaPanelLibrary} className="btn-primary !py-1.5 text-xs">
            <DownloadCloud size={14} /> Save All to aaPanel /library
          </button>
        </div>
      </div>

      {aaLibFiles.length > 0 && (
        <div className="card p-4 space-y-2">
          <h2 className="text-sm font-semibold text-accent-mint">Saved in aaPanel /library ({aaLibFiles.length})</h2>
          <div className="flex flex-wrap gap-2">
            {aaLibFiles.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => addToScene({ id: f.path, name: f.name.replace(/\.(glb|gltf)$/i, ''), category: 'Objects', kind: 'imported', color: '#38bdf8', license: 'aaPanel', modelUrl: f.url })}
                className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200 hover:border-emerald-400"
              >
                + {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${category === cat ? 'bg-accent text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="search"
            placeholder="Search assets…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input !py-1.5 !pl-8 text-xs"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {filtered.map((a) => (
          <div key={a.id} className="card flex flex-col justify-between p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">{a.category}</span>
                <span className="text-[10px] text-emerald-300">{a.license}</span>
              </div>
              <div className="my-3 flex items-center gap-2.5">
                <span className="h-8 w-8 shrink-0 rounded-lg border border-white/15" style={{ backgroundColor: a.color }} />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white text-sm">{a.name}</p>
                  <p className="text-[11px] text-slate-400">{a.kind}</p>
                </div>
              </div>
            </div>
            <div className="flex gap-1.5 pt-2">
              <button
                type="button"
                disabled={!projectId}
                onClick={() => addToScene(a)}
                className="btn-primary flex-1 !py-1.5 text-xs disabled:opacity-40"
                title={projectId ? 'Add to active scene' : 'Open a project first'}
              >
                <Plus size={13} /> Add
              </button>
              <button
                type="button"
                onClick={() => setPreviewAsset(a)}
                className="btn-secondary !px-2 !py-1.5"
                title="Preview 3D"
              >
                <Eye size={13} />
              </button>
              <button
                type="button"
                onClick={() => setAssets((prev) => [{ ...a, id: crypto.randomUUID(), name: `${a.name} (Copy)` }, ...prev])}
                className="btn-secondary !px-2 !py-1.5"
                title="Duplicate"
              >
                <Copy size={13} />
              </button>
              <button
                type="button"
                onClick={() => setAssets((prev) => prev.filter((x) => x.id !== a.id))}
                className="btn-secondary !px-2 !py-1.5 hover:!bg-red-500/20"
                title="Remove"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full py-12 text-center text-sm text-slate-400">
            <Boxes className="mx-auto mb-2 text-slate-500" />
            No assets matched your filter.
          </div>
        )}
      </div>

      {/* aaPanel Stored Files Browser */}
      <section className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive size={18} className="text-accent-mint" />
            <h2 className="text-base font-semibold text-white">aaPanel Stored Files</h2>
          </div>
          {aaConfigured && (
            <button type="button" onClick={refreshAaFiles} className="btn-secondary !px-2.5 !py-1 text-xs">
              <RefreshCw size={12} /> Refresh
            </button>
          )}
        </div>
        {!aaConfigured ? (
          <p className="text-xs text-slate-400">
            Configure your aaPanel Storage server in Admin to browse and manage permanently stored models, audio, thumbnails, and exported videos here.
          </p>
        ) : aaFiles.length === 0 ? (
          <p className="text-xs text-slate-400">No files uploaded to aaPanel yet for your account.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {aaFiles.map((f) => (
              <div key={f.path} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-navy-800 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{f.name}</p>
                  <p className="text-[10px] text-slate-400">{f.folder} · {(f.size / 1024).toFixed(1)} KB</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <a href={f.url} target="_blank" rel="noreferrer" className="btn-secondary !px-2 !py-1 text-[10px]">
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAaPanelFile(f.path);
                      refreshAaFiles();
                    }}
                    className="btn-secondary !px-2 !py-1 hover:!bg-red-500/20"
                    title="Delete from aaPanel"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setPreviewAsset(null)}
        >
          <div className="card w-full max-w-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="font-semibold text-white">{previewAsset.name}</h3>
                <p className="text-xs text-slate-400">{previewAsset.category} · {previewAsset.license}</p>
              </div>
              <button type="button" onClick={() => setPreviewAsset(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="h-80 bg-navy-950">
              <Canvas shadows camera={{ position: [3.2, 2.4, 4.2], fov: 42 }}>
                <ambientLight intensity={0.85} />
                <directionalLight position={[4, 6, 4]} intensity={1.4} />
                {(() => {
                  const tempObj: SceneObject = {
                    id: previewAsset.id,
                    name: previewAsset.name,
                    kind: previewAsset.kind,
                    preset: previewAsset.preset,
                    position: [0, 0, 0],
                    rotation: [0, 0, 0],
                    scale: previewAsset.defaultScale ?? [1, 1, 1],
                    color: previewAsset.color,
                    metalness: previewAsset.materialKind === 'metal' ? 0.85 : 0.1,
                    roughness: previewAsset.materialKind === 'glass' ? 0.1 : 0.6,
                    visible: true,
                    locked: false,
                    rigged: false,
                    modelUrl: previewAsset.modelUrl,
                    parentId: null,
                  };
                  if (tempObj.kind === 'character') return <ProceduralCharacter obj={tempObj} />;
                  if (tempObj.kind === 'environment') return <ProceduralEnvironment obj={tempObj} />;
                  if (tempObj.kind === 'imported' && tempObj.modelUrl) {
                    return (
                      <ImportErrorBoundary>
                        <Suspense fallback={null}>
                          <ImportedGLBModel url={tempObj.modelUrl} currentTime={0} />
                        </Suspense>
                      </ImportErrorBoundary>
                    );
                  }
                  return <ProceduralProp obj={tempObj} />;
                })()}
                <OrbitControls autoRotate />
              </Canvas>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
