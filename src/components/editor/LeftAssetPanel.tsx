import { useEffect, useRef, useState } from 'react';
import { Boxes, Building2, Eye, EyeOff, Layers, Lock, Trash2, Unlock, Upload, User } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import type { CharacterConfig, CharacterPreset, EnvironmentPreset, PropPreset } from '../../lib/editorTypes';
import { listCharactersLocal } from '../../lib/studioDb';
import { CHARACTER_LIBRARY } from '../../lib/characterLibrary';
import { uploadFileToAaPanel } from '../../lib/aapanelStorage';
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

const PROPS: { preset: PropPreset; label: string; color: string }[] = [
  { preset: 'desk', label: 'Office Desk', color: '#b45309' },
  { preset: 'chair', label: 'Office Chair', color: '#3b82f6' },
  { preset: 'car', label: 'Cartoon Car', color: '#ef4444' },
  { preset: 'tree', label: 'Park Tree', color: '#16a34a' },
  { preset: 'streetlamp', label: 'Street Lamp', color: '#fde047' },
  { preset: 'monitor', label: 'Display Screen', color: '#38bdf8' },
  { preset: 'crate', label: 'Parcel / Crate', color: '#d97706' },
];

type Tab = 'characters' | 'environments' | 'props' | 'scene';

export function LeftAssetPanel() {
  const [tab, setTab] = useState<Tab>('characters');
  const [importErr, setImportErr] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [customChars, setCustomChars] = useState<CharacterConfig[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const { user } = useAuth();
  const { doc, selectedId, selectObject, addObject, updateObject, deleteObject } = useEditorStore();
  const scene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];

  useEffect(() => {
    listCharactersLocal().then(setCustomChars);
  }, []);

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
    { id: 'environments', label: 'World', icon: Building2 },
    { id: 'props', label: 'Props', icon: Boxes },
    { id: 'scene', label: 'Layers', icon: Layers },
  ];

  return (
    <aside className="glass-bar flex h-full w-64 shrink-0 flex-col border-r border-white/15">
      <div className="grid grid-cols-4 border-b border-white/10">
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
              {CHARACTER_LIBRARY.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    addObject({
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
                    })
                  }
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-2.5 py-2 text-left text-xs text-slate-200 hover:border-accent"
                >
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.config.outfitColor }} />
                  <span className="truncate">{item.config.name}</span>
                </button>
              ))}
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

        {tab === 'environments' && (
          <div className="grid grid-cols-1 gap-1.5">
            {ENVIRONMENTS.map((env) => (
              <button
                key={env.preset}
                type="button"
                onClick={() =>
                  addObject({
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
                  })
                }
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent/60 hover:bg-navy-800"
              >
                <span className="h-3 w-3 rounded shrink-0" style={{ backgroundColor: env.color }} />
                {env.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'props' && (
          <div className="grid grid-cols-1 gap-1.5">
            {PROPS.map((p) => (
              <button
                key={p.preset}
                type="button"
                onClick={() =>
                  addObject({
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
                    parentId: null,
                  })
                }
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent/60 hover:bg-navy-800"
              >
                <span className="h-3 w-3 rounded shrink-0" style={{ backgroundColor: p.color }} />
                {p.label}
              </button>
            ))}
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
