import { useEffect, useMemo, useRef, useState } from 'react';
import { Boxes, Building2, Dices, DownloadCloud, Eye, EyeOff, Globe, Layers, Loader2, Lock, Sparkles, Trash2, Unlock, Upload, User } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import type { CharacterConfig, CharacterPreset, EnvironmentPreset, PropPreset, SceneObject } from '../../lib/editorTypes';
import { listAra3dCharactersLocal, listCharactersLocal, type Ara3dCharacterEntry } from '../../lib/studioDb';
import {
  ARA3D_PRESETS,
  buildAra3dSceneObject,
  createRandomHumanParams,
  DEFAULT_ARA3D_CLIPS,
  DEFAULT_HUMAN_PARAMS,
  ensureAra3dModelUrl,
  type HumanParams,
} from '../../lib/ara3dService';
import { CHARACTER_LIBRARY } from '../../lib/characterLibrary';
import {
  getAaPanelConfig,
  listAaPanelLibraryFiles,
  uploadFileToAaPanel,
  type AaPanelFileEntry,
} from '../../lib/aapanelStorage';
import {
  fetchGitHubRepoModels,
  GITHUB_3D_CATALOG,
  importCatalogToAaPanelLibrary,
  type GitHub3DAsset,
  type LibraryCategory,
} from '../../lib/githubAssetLibrary';
import { useAuth } from '../../lib/auth';
import { inspectGLBFile } from './ImportedGLBModel';

const CHARACTERS: { preset: CharacterPreset; label: string; color: string }[] = [
  { preset: 'male', label: 'Male Character', color: '#3b82f6' },
  { preset: 'female', label: 'Female Character', color: '#ec4899' },
  { preset: 'child', label: 'Child', color: '#f59e0b' },
  { preset: 'older', label: 'Older Adult', color: '#64748b' },
  { preset: 'corporate', label: 'Corporate Exec', color: '#6366f1' },
  { preset: 'office', label: 'Office Worker', color: '#0ea5e9' },
  { preset: 'customer', label: 'Customer', color: '#10b981' },
  { preset: 'teacher', label: 'Teacher', color: '#8b5cf6' },
  { preset: 'student', label: 'Student', color: '#f97316' },
  { preset: 'medical', label: 'Medical Worker', color: '#14b8a6' },
];

const ENVIRONMENTS: { preset: EnvironmentPreset; label: string; color: string }[] = [
  { preset: 'modern_office', label: 'Modern Office', color: '#38bdf8' },
  { preset: 'corporate_building', label: 'Corporate Building', color: '#6366f1' },
  { preset: 'house', label: 'House', color: '#fb923c' },
  { preset: 'school', label: 'School', color: '#eab308' },
  { preset: 'hospital', label: 'Hospital', color: '#f8fafc' },
  { preset: 'bank', label: 'Bank', color: '#94a3b8' },
  { preset: 'shop', label: 'Shop', color: '#f43f5e' },
  { preset: 'street', label: 'Street', color: '#64748b' },
  { preset: 'road', label: 'Road', color: '#475569' },
  { preset: 'park', label: 'Park', color: '#22c55e' },
  { preset: 'restaurant', label: 'Restaurant', color: '#f97316' },
  { preset: 'airport', label: 'Airport', color: '#0284c7' },
  { preset: 'warehouse', label: 'Warehouse', color: '#78716c' },
  { preset: 'interior_room', label: 'Interior Room', color: '#cbd5e1' },
];

const PROPS: { preset: PropPreset; label: string; color: string; drive?: boolean }[] = [
  { preset: 'car', label: 'Driving Car (Animated)', color: '#ef4444', drive: true },
  { preset: 'car', label: 'Parked Car', color: '#3b82f6' },
  { preset: 'tree', label: 'Park Tree', color: '#16a34a' },
  { preset: 'palm', label: 'Palm Tree', color: '#22c55e' },
  { preset: 'bush', label: 'Garden Bush', color: '#15803d' },
  { preset: 'hill', label: 'Terrain Hill', color: '#4d7c0f' },
  { preset: 'road_segment', label: 'Road Segment', color: '#475569' },
  { preset: 'desk', label: 'Office Desk', color: '#b45309' },
  { preset: 'chair', label: 'Office Chair', color: '#3b82f6' },
  { preset: 'streetlamp', label: 'Street Lamp', color: '#fde047' },
  { preset: 'monitor', label: 'Display Screen', color: '#38bdf8' },
  { preset: 'crate', label: 'Parcel / Crate', color: '#d97706' },
];

type Tab = 'characters' | 'library' | 'environments' | 'props' | 'scene';

const LIB_CATEGORIES: ('All' | LibraryCategory)[] = ['All', 'Characters', 'Vehicles', 'Plants', 'Terrain', 'Buildings', 'Objects'];

function makeDragProps(payload: Omit<SceneObject, 'id'>) {
  return {
    draggable: true as const,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData('application/x-videostudio-asset', JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'copy';
    },
    title: 'Click to add or drag & drop anywhere onto 3D scene',
  };
}

export function LeftAssetPanel() {
  const [tab, setTab] = useState<Tab>('characters');
  const [importErr, setImportErr] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [customChars, setCustomChars] = useState<CharacterConfig[]>([]);
  const [ara3dChars, setAra3dChars] = useState<Ara3dCharacterEntry[]>([]);
  const [ara3dPreset, setAra3dPreset] = useState<string>(Object.keys(ARA3D_PRESETS)[0]);
  const [ara3dBusy, setAra3dBusy] = useState<string | null>(null);
  const [libCategory, setLibCategory] = useState<'All' | LibraryCategory>('All');
  const [libAssets, setLibAssets] = useState<GitHub3DAsset[]>(GITHUB_3D_CATALOG);
  const [aaLibFiles, setAaLibFiles] = useState<AaPanelFileEntry[]>([]);
  const [repoInput, setRepoInput] = useState('KhronosGroup/glTF-Sample-Assets');
  const [libStatus, setLibStatus] = useState<string | null>(null);
  const [libBusy, setLibBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { user } = useAuth();
  const { doc, selectedId, selectObject, addObject, updateObject, deleteObject } = useEditorStore();
  const scene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];

  useEffect(() => {
    listCharactersLocal().then(setCustomChars);
    setAra3dChars(listAra3dCharactersLocal());
    if (getAaPanelConfig().configured) {
      listAaPanelLibraryFiles().then(setAaLibFiles).catch(() => {});
    }
  }, []);

  const handleAddAra3d = async (params: HumanParams, clipIds: string[] = DEFAULT_ARA3D_CLIPS) => {
    setImportErr(null);
    setAra3dBusy(`Generating ${params.name}…`);
    try {
      const { objectUrl, clipNames } = await ensureAra3dModelUrl(params, clipIds, (stage) => {
        setAra3dBusy(stage);
      });
      addObject(buildAra3dSceneObject(params, clipIds, objectUrl, clipNames));
    } catch (err) {
      setImportErr(err instanceof Error ? err.message : 'Ara 3D character generation failed.');
    } finally {
      setAra3dBusy(null);
    }
  };

  const filteredLib = useMemo(
    () => libAssets.filter((a) => libCategory === 'All' || a.category === libCategory),
    [libAssets, libCategory],
  );

  const handleScanRepo = async () => {
    setLibBusy(true);
    setLibStatus(null);
    try {
      const found = await fetchGitHubRepoModels(repoInput);
      setLibAssets((prev) => {
        const seen = new Set(prev.map((p) => p.glbUrl));
        return [...found.filter((f) => !seen.has(f.glbUrl)), ...prev];
      });
      setLibStatus(`Found ${found.length} GLB model(s) from ${repoInput}.`);
    } catch (e) {
      setLibStatus(e instanceof Error ? e.message : 'GitHub repo scan failed.');
    } finally {
      setLibBusy(false);
    }
  };

  const handleImportAllToAaPanel = async () => {
    setLibBusy(true);
    setLibStatus('Importing 3D assets to aaPanel /library…');
    try {
      const res = await importCatalogToAaPanelLibrary(filteredLib, (done, total, name) => {
        setLibStatus(`Saving ${done}/${total}: ${name}`);
      });
      setLibAssets((prev) =>
        prev.map((a) => (res.urls[a.id] ? { ...a, glbUrl: res.urls[a.id] } : a)),
      );
      if (getAaPanelConfig().configured) {
        listAaPanelLibraryFiles().then(setAaLibFiles).catch(() => {});
      }
      setLibStatus(
        res.imported > 0
          ? `Saved ${res.imported} asset(s) to aaPanel /library folder.`
          : 'aaPanel not configured — using direct GitHub CDN URLs.',
      );
    } finally {
      setLibBusy(false);
    }
  };

  const handleGLB = async (file: File) => {
    setImportErr(null);
    setImporting(true);
    try {
      const info = await inspectGLBFile(file);
      const uploaded = await uploadFileToAaPanel(file, 'models', user?.id ?? 'anonymous', file.name);
      addObject({
        name: file.name.replace(/\.(glb|gltf)$/i, ''),
        kind: 'imported',
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: '#ffffff',
        metalness: 0.1,
        roughness: 0.6,
        visible: true,
        locked: false,
        rigged: info.rigged,
        clipNames: info.clipNames,
        modelUrl: uploaded.storedOn === 'aapanel' ? uploaded.url : info.objectUrl,
        parentId: null,
      });
    } catch (e) {
      setImportErr(e instanceof Error ? e.message : 'Failed to parse GLB/GLTF file.');
    } finally {
      setImporting(false);
    }
  };

  const tabs: { id: Tab; label: string; icon: typeof User }[] = [
    { id: 'characters', label: 'Chars', icon: User },
    { id: 'library', label: '3D Lib', icon: Globe },
    { id: 'environments', label: 'World', icon: Building2 },
    { id: 'props', label: 'Props', icon: Boxes },
    { id: 'scene', label: 'Layers', icon: Layers },
  ];

  return (
    <aside className="glass-bar flex h-full w-full shrink-0 flex-col border-r border-white/15 lg:w-64">
      <div className="grid grid-cols-5 border-b border-white/10">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${tab === id ? 'border-b-2 border-accent bg-white/5 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {tab === 'characters' && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleGLB(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="btn-secondary w-full !py-2 text-xs"
            >
              <Upload size={14} /> {importing ? 'Inspecting GLB…' : 'Import GLB / GLTF'}
            </button>
            {importErr && <p className="rounded bg-red-500/10 p-2 text-xs text-red-300">{importErr}</p>}
            <div className="space-y-2 rounded-lg border border-accent/30 bg-accent/10 p-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-accent-soft">
                  <Sparkles size={12} /> Ara 3D Realistic Rig
                </span>
                <span className="text-[10px] text-slate-400">Mixamo GLB</span>
              </div>
              <select
                aria-label="Ara 3D Preset"
                value={ara3dPreset}
                onChange={(e) => setAra3dPreset(e.target.value)}
                disabled={!!ara3dBusy}
                className="input !py-1 text-xs"
              >
                {Object.keys(ARA3D_PRESETS).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={!!ara3dBusy}
                  onClick={() =>
                    handleAddAra3d({
                      ...DEFAULT_HUMAN_PARAMS,
                      ...ARA3D_PRESETS[ara3dPreset],
                      name: ara3dPreset,
                    })
                  }
                  className="btn-primary flex-1 !py-1.5 text-[11px]"
                >
                  {ara3dBusy ? <Loader2 size={12} className="animate-spin" /> : <User size={12} />}
                  {ara3dBusy ? 'Building…' : 'Add to Scene'}
                </button>
                <button
                  type="button"
                  disabled={!!ara3dBusy}
                  onClick={async () => {
                    setAra3dBusy('Randomizing Ara 3D character…');
                    try {
                      const rnd = await createRandomHumanParams();
                      await handleAddAra3d(rnd);
                    } catch (err) {
                      setImportErr(err instanceof Error ? err.message : 'Randomization failed.');
                      setAra3dBusy(null);
                    }
                  }}
                  className="btn-secondary !px-2 !py-1.5 text-[11px]"
                  title="Generate random realistic 3D character"
                >
                  <Dices size={12} />
                </button>
              </div>
              {ara3dBusy && <p className="text-[10px] text-accent-soft">{ara3dBusy}</p>}
            </div>

            {ara3dChars.length > 0 && (
              <>
                <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-accent-soft">My Ara 3D Characters</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {ara3dChars.map((ac) => (
                    <button
                      key={ac.id}
                      type="button"
                      disabled={!!ara3dBusy}
                      onClick={() => handleAddAra3d(ac.params, ac.clipIds)}
                      className="flex items-center justify-between gap-2 rounded-lg border border-accent/30 bg-navy-800/80 px-2.5 py-2 text-left text-xs text-white hover:border-accent"
                    >
                      <span className="truncate">{ac.name}</span>
                      <span className="shrink-0 text-[10px] text-emerald-300">Rigged</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {customChars.length > 0 && (
              <>
                <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-accent-soft">My Studio Characters</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {customChars.map((cc) => (
                    <button
                      key={cc.id}
                      type="button"
                      onClick={() =>
                        addObject({
                          name: cc.name,
                          kind: 'character',
                          preset: cc.gender === 'female' ? 'female' : 'male',
                          position: [0, 0, 0],
                          rotation: [0, 0, 0],
                          scale: [1, 1, 1],
                          color: cc.outfitColor,
                          secondaryColor: cc.skinTone,
                          metalness: 0.05,
                          roughness: 0.65,
                          visible: true,
                          locked: false,
                          rigged: cc.rigged,
                          characterConfigId: cc.id,
                          characterConfig: cc,
                          expression: cc.expression,
                          parentId: null,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-2 text-left text-xs text-white hover:border-accent"
                    >
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: cc.outfitColor }} />
                      <span className="truncate">{cc.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Rigged 3D Character Library</p>
            <div className="grid grid-cols-1 gap-1.5">
              {CHARACTER_LIBRARY.map((item) => {
                const payload: Omit<SceneObject, 'id'> = {
                  name: item.config.name,
                  kind: 'character',
                  preset: item.config.gender === 'female' ? 'female' : 'male',
                  position: [0, 0, 0],
                  rotation: [0, 0, 0],
                  scale: [1, 1, 1],
                  color: item.config.outfitColor,
                  secondaryColor: item.config.skinTone,
                  metalness: 0.05,
                  roughness: 0.65,
                  visible: true,
                  locked: false,
                  rigged: true,
                  proceduralPose: 'idle',
                  characterConfig: { id: crypto.randomUUID(), ...item.config },
                  parentId: null,
                };
                return (
                  <button
                    key={item.key}
                    type="button"
                    {...makeDragProps(payload)}
                    onClick={() => addObject(payload)}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-2.5 py-2 text-left text-xs text-slate-200 hover:border-accent"
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.config.outfitColor }} />
                    <span className="truncate">{item.config.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Procedural Cartoon Characters</p>
            <div className="grid grid-cols-1 gap-1.5">
              {CHARACTERS.map((c) => (
                <button
                  key={c.preset}
                  type="button"
                  onClick={() =>
                    addObject({
                      name: c.label,
                      kind: 'character',
                      preset: c.preset,
                      position: [0, 0, 0],
                      rotation: [0, 0, 0],
                      scale: [1, 1, 1],
                      color: c.color,
                      secondaryColor: '#fcd5b0',
                      metalness: 0.05,
                      roughness: 0.65,
                      visible: true,
                      locked: false,
                      rigged: false,
                      parentId: null,
                    })
                  }
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent/60 hover:bg-navy-800"
                >
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                  {c.label}
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'library' && (
          <div className="space-y-2.5">
            <p className="text-[11px] text-slate-400">
              Drag &amp; drop any 3D asset onto the viewport or click to add.
            </p>
            <div className="flex gap-1">
              <input
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="owner/repo or GitHub URL"
                className="input !py-1 text-[11px]"
              />
              <button
                type="button"
                disabled={libBusy}
                onClick={handleScanRepo}
                className="btn-secondary shrink-0 !px-2 !py-1 text-[11px]"
              >
                Scan
              </button>
            </div>
            <button
              type="button"
              disabled={libBusy}
              onClick={handleImportAllToAaPanel}
              className="btn-primary w-full justify-center !py-1.5 text-[11px]"
            >
              <DownloadCloud size={13} /> Save Filtered to aaPanel /library
            </button>
            {libStatus && <p className="rounded bg-white/5 p-1.5 text-[11px] text-accent-mint">{libStatus}</p>}
            <div className="flex flex-wrap gap-1">
              {LIB_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLibCategory(cat)}
                  className={`rounded px-1.5 py-0.5 text-[10px] ${libCategory === cat ? 'bg-accent text-white' : 'bg-white/5 text-slate-400 hover:text-white'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {filteredLib.map((asset) => {
                const payload: Omit<SceneObject, 'id'> = {
                  name: asset.name,
                  kind: 'imported',
                  position: [0, 0, 0],
                  rotation: [0, 0, 0],
                  scale: asset.defaultScale ?? [1, 1, 1],
                  color: '#ffffff',
                  metalness: 0.1,
                  roughness: 0.6,
                  visible: true,
                  locked: false,
                  rigged: asset.rigged,
                  modelUrl: asset.glbUrl,
                  parentId: null,
                };
                return (
                  <button
                    key={asset.id}
                    type="button"
                    {...makeDragProps(payload)}
                    onClick={() => addObject(payload)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-2.5 py-1.5 text-left text-xs text-slate-200 hover:border-accent"
                  >
                    <span className="truncate">{asset.name}</span>
                    <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-400">
                      {asset.category}
                    </span>
                  </button>
                );
              })}
            </div>
            {aaLibFiles.length > 0 && (
              <>
                <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-accent-mint">
                  aaPanel /library ({aaLibFiles.length})
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {aaLibFiles.map((f) => {
                    const payload: Omit<SceneObject, 'id'> = {
                      name: f.name.replace(/\.(glb|gltf)$/i, ''),
                      kind: 'imported',
                      position: [0, 0, 0],
                      rotation: [0, 0, 0],
                      scale: [1, 1, 1],
                      color: '#ffffff',
                      metalness: 0.1,
                      roughness: 0.6,
                      visible: true,
                      locked: false,
                      rigged: false,
                      modelUrl: f.url,
                      parentId: null,
                    };
                    return (
                      <button
                        key={f.path}
                        type="button"
                        {...makeDragProps(payload)}
                        onClick={() => addObject(payload)}
                        className="truncate rounded border border-emerald-400/20 bg-emerald-500/10 px-2 py-1 text-left text-[11px] text-emerald-200 hover:border-emerald-400"
                      >
                        {f.name}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'environments' && (
          <div className="grid grid-cols-1 gap-1.5">
            {ENVIRONMENTS.map((env) => {
              const payload: Omit<SceneObject, 'id'> = {
                name: env.label,
                kind: 'environment',
                preset: env.preset,
                position: [0, 0, -4],
                rotation: [0, 0, 0],
                scale: [1, 1, 1],
                color: env.color,
                secondaryColor: '#1e293b',
                metalness: 0.1,
                roughness: 0.6,
                visible: true,
                locked: false,
                rigged: false,
                parentId: null,
              };
              return (
                <button
                  key={env.preset}
                  type="button"
                  {...makeDragProps(payload)}
                  onClick={() => addObject(payload)}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent/60 hover:bg-navy-800"
                >
                  <span className="h-3 w-3 rounded shrink-0" style={{ backgroundColor: env.color }} />
                  {env.label}
                </button>
              );
            })}
          </div>
        )}

        {tab === 'props' && (
          <div className="grid grid-cols-1 gap-1.5">
            {PROPS.map((p, idx) => {
              const payload: Omit<SceneObject, 'id'> = {
                name: p.label,
                kind: 'prop',
                preset: p.preset,
                position: [1.5, 0, 0],
                rotation: [0, 0, 0],
                scale: [1, 1, 1],
                color: p.color,
                metalness: 0.1,
                roughness: 0.6,
                visible: true,
                locked: false,
                rigged: false,
                proceduralPose: p.drive ? 'drive' : undefined,
                parentId: null,
              };
              return (
                <button
                  key={`${p.preset}-${idx}`}
                  type="button"
                  {...makeDragProps(payload)}
                  onClick={() => addObject(payload)}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent/60 hover:bg-navy-800"
                >
                  <span className="h-3 w-3 rounded shrink-0" style={{ backgroundColor: p.color }} />
                  {p.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                addObject({
                  name: 'Point Light',
                  kind: 'light',
                  lightKind: 'point',
                  intensity: 3,
                  position: [0, 3, 2],
                  rotation: [0, 0, 0],
                  scale: [1, 1, 1],
                  color: '#fde68a',
                  metalness: 0,
                  roughness: 0.5,
                  visible: true,
                  locked: false,
                  rigged: false,
                  parentId: null,
                })
              }
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent/60 hover:bg-navy-800"
            >
              <span className="h-3 w-3 rounded-full bg-amber-300 shrink-0" />
              Point Light
            </button>
          </div>
        )}

        {tab === 'scene' && (
          <div className="space-y-1.5">
            {scene.objects.length === 0 ? (
              <p className="text-xs text-slate-500">No objects in this scene yet.</p>
            ) : (
              scene.objects.map((o) => (
                <div
                  key={o.id}
                  onClick={() => selectObject(o.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-xs ${
                    selectedId === o.id ? 'border-accent bg-accent/15 text-white' : 'border-white/10 bg-navy-800/50 text-slate-300 hover:bg-navy-800'
                  }`}
                >
                  <span className="truncate">{o.name}</span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => updateObject(o.id, { visible: !o.visible })} className="p-1 text-slate-400 hover:text-white" title="Toggle visibility">
                      {o.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                    <button type="button" onClick={() => updateObject(o.id, { locked: !o.locked })} className="p-1 text-slate-400 hover:text-white" title="Toggle lock">
                      {o.locked ? <Lock size={13} /> : <Unlock size={13} />}
                    </button>
                    <button type="button" onClick={() => deleteObject(o.id)} className="p-1 text-slate-400 hover:text-red-400" title="Delete">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
