import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Check, Dices, Download, Film, Loader2, Save, Sparkles, Trash2, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  ALL_ARA3D_CLIPS,
  ARA3D_PRESETS,
  buildAra3dSceneObject,
  createRandomHumanParams,
  DEFAULT_ARA3D_CLIPS,
  DEFAULT_HUMAN_PARAMS,
  generateAra3dCharacterGLB,
  type HumanParams,
} from '../../lib/ara3dService';
import { FACIAL_HAIR, type FacialHairId } from '../../lib/ara3d/core/looks';
import { WEAPONS, WEAPON_LABELS, type WeaponId } from '../../lib/ara3d/core/props/weapons';
import { RIG_LABELS, type RigType } from '../../lib/ara3d/core/rig/skeletons';
import { DETAILS, type Detail } from '../../lib/ara3d/core/params';
import { useEditorStore } from '../../lib/editorStore';
import {
  deleteAra3dCharacterLocal,
  listAra3dCharactersLocal,
  saveAra3dCharacterLocal,
  type Ara3dCharacterEntry,
} from '../../lib/studioDb';
import { ImportErrorBoundary, ImportedGLBModel } from '../editor/ImportedGLBModel';

const PRESET_ENTRIES = Object.entries(ARA3D_PRESETS);

export function Ara3dCharacterStudio() {
  const navigate = useNavigate();
  const { addObject, projectId } = useEditorStore();

  const [params, setParams] = useState<HumanParams>(() => ({
    ...DEFAULT_HUMAN_PARAMS,
    ...ARA3D_PRESETS['Athletic man'],
    name: 'Athletic Man',
  }));
  const [selectedClips, setSelectedClips] = useState<string[]>(DEFAULT_ARA3D_CLIPS);
  const [savedList, setSavedList] = useState<Ara3dCharacterEntry[]>(() => listAra3dCharactersLocal());

  const [modelUrl, setModelUrl] = useState<string | null>(null);
  const [clipNames, setClipNames] = useState<string[]>([]);
  const [lastGlb, setLastGlb] = useState<Uint8Array | null>(null);
  const [previewClip, setPreviewClip] = useState<string>('Idle');
  const [time, setTime] = useState(0);

  const [generating, setGenerating] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setTime((t) => t + 0.04), 40);
    return () => clearInterval(id);
  }, []);

  const runGenerate = useCallback(
    async (targetParams: HumanParams, clips: string[]) => {
      setGenerating(true);
      setError(null);
      setProgressText('Initializing Ara 3D Gen…');
      try {
        const res = await generateAra3dCharacterGLB(targetParams, {
          clipIds: clips,
          onProgress: (stage) => setProgressText(stage),
        });
        setModelUrl(res.objectUrl);
        setClipNames(res.clipNames);
        setLastGlb(res.glb);
        if (res.clipNames.length > 0) {
          setPreviewClip((prev) => (res.clipNames.includes(prev) ? prev : res.clipNames[0]));
        }
        setStatus(`Generated "${targetParams.name}" (${res.clipNames.length} rigged animations).`);
        setTimeout(() => setStatus(null), 3000);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate Ara 3D character.');
      } finally {
        setGenerating(false);
        setProgressText(null);
      }
    },
    [],
  );

  useEffect(() => {
    runGenerate(params, selectedClips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewSegments = useMemo(() => {
    if (!previewClip || clipNames.length === 0) return [];
    return [
      {
        id: 'preview',
        clipName: previewClip,
        startTime: 0,
        endTime: 9999,
        speed: 1,
        loop: true,
      },
    ];
  }, [previewClip, clipNames]);

  const applyPreset = (label: string, preset: Partial<HumanParams>) => {
    const next: HumanParams = {
      ...DEFAULT_HUMAN_PARAMS,
      ...preset,
      name: label,
      rig: params.rig,
      restPose: params.restPose,
      faceBones: params.faceBones,
      detail: params.detail,
    };
    setParams(next);
    runGenerate(next, selectedClips);
  };

  const handleRandomize = async () => {
    setGenerating(true);
    setError(null);
    setProgressText('Loading Ara 3D catalog…');
    try {
      const next = await createRandomHumanParams();
      setParams(next);
      await runGenerate(next, selectedClips);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to randomize Ara 3D character.');
      setGenerating(false);
      setProgressText(null);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!modelUrl) {
      await runGenerate(params, selectedClips);
    }
    const entry: Ara3dCharacterEntry = {
      id: crypto.randomUUID(),
      name: params.name || 'Ara 3D Character',
      params,
      clipIds: selectedClips,
      updatedAt: new Date().toISOString(),
    };
    saveAra3dCharacterLocal(entry);
    setSavedList(listAra3dCharactersLocal());
    setStatus(`Saved "${entry.name}" to Ara 3D Library.`);
    setTimeout(() => setStatus(null), 2500);
  };

  const handleAddToVideoCreator = async () => {
    let url = modelUrl;
    let clips = clipNames;
    if (!url) {
      setGenerating(true);
      try {
        const res = await generateAra3dCharacterGLB(params, {
          clipIds: selectedClips,
          onProgress: (s) => setProgressText(s),
        });
        url = res.objectUrl;
        clips = res.clipNames;
        setModelUrl(url);
        setClipNames(clips);
        setLastGlb(res.glb);
      } finally {
        setGenerating(false);
        setProgressText(null);
      }
    }
    if (!url) return;

    const payload = buildAra3dSceneObject(params, selectedClips, url, clips);
    addObject(payload);
    setStatus(`Added "${params.name}" to active video scene!`);
    setTimeout(() => setStatus(null), 3000);
  };

  const handleExportGLB = () => {
    if (!lastGlb) return;
    const blob = new Blob([lastGlb as BlobPart], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(params.name || 'character').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.glb`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleClip = (id: string) => {
    setSelectedClips((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const update = <K extends keyof HumanParams>(key: K, value: HumanParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={() => runGenerate(params, selectedClips)}
            className="btn-primary text-xs"
          >
            {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {generating ? 'Generating…' : 'Generate 3D & Rig'}
          </button>
          <button type="button" disabled={generating} onClick={handleRandomize} className="btn-secondary text-xs">
            <Dices size={14} /> Randomize
          </button>
          <button type="button" disabled={generating} onClick={handleSaveToLibrary} className="btn-secondary text-xs">
            <Save size={14} /> Save to Library
          </button>
          {projectId ? (
            <button type="button" disabled={generating} onClick={handleAddToVideoCreator} className="btn-primary text-xs">
              <User size={14} /> Add to Video Creator
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="btn-secondary text-xs"
              title="Open a project in Dashboard to add directly to a scene"
            >
              <Film size={14} /> Open Project to Add
            </button>
          )}
          <button type="button" disabled={!lastGlb} onClick={handleExportGLB} className="btn-secondary text-xs">
            <Download size={14} /> Export GLB
          </button>
        </div>
      </div>

      {progressText && (
        <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/15 px-4 py-2 text-xs text-accent-soft">
          <Loader2 size={14} className="animate-spin" /> {progressText}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {status && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-xs text-emerald-200">
          <Check size={14} /> {status}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Presets & Saved Ara 3D Characters */}
        <div className="card space-y-4 p-4 lg:col-span-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ara 3D Presets ({PRESET_ENTRIES.length})
            </h2>
            <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {PRESET_ENTRIES.map(([label, preset]) => (
                <button
                  key={label}
                  type="button"
                  disabled={generating}
                  onClick={() => applyPreset(label, preset)}
                  className={`w-full rounded-lg border px-3 py-1.5 text-left text-xs transition ${
                    params.name === label
                      ? 'border-accent bg-accent/20 text-white'
                      : 'border-white/10 bg-navy-800 text-slate-200 hover:border-accent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Ara 3D Characters ({savedList.length})
            </h2>
            <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {savedList.length === 0 ? (
                <p className="text-[11px] text-slate-500">Save any generated character to reuse it in the Video Creator.</p>
              ) : (
                savedList.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-navy-800 px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setParams(entry.params);
                        setSelectedClips(entry.clipIds);
                        runGenerate(entry.params, entry.clipIds);
                      }}
                      className="truncate text-left font-medium text-white hover:text-accent-soft"
                    >
                      {entry.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteAra3dCharacterLocal(entry.id);
                        setSavedList(listAra3dCharactersLocal());
                      }}
                      className="text-slate-400 hover:text-red-400"
                      title="Delete saved character"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Center: Live Rigged GLB 3D Viewport */}
        <div className="card flex flex-col overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs">
            <span className="font-semibold text-white">
              {params.name} · {params.rig === 'none' ? 'Static' : `Rigged (${params.rig})`}
            </span>
            <select
              aria-label="Preview skeletal animation"
              value={previewClip}
              onChange={(e) => setPreviewClip(e.target.value)}
              disabled={clipNames.length === 0}
              className="rounded border border-white/10 bg-navy-800 px-2 py-1 text-white"
            >
              {clipNames.length === 0 ? (
                <option value="">No animations</option>
              ) : (
                clipNames.map((cn) => (
                  <option key={cn} value={cn}>
                    Clip: {cn}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="relative h-[460px] w-full bg-navy-950">
            <Canvas shadows camera={{ position: [0, 1.35, 2.7], fov: 40 }}>
              <ambientLight intensity={0.85} />
              <directionalLight position={[3, 6, 4]} intensity={1.7} castShadow />
              <directionalLight position={[-3, 3, -3]} intensity={0.6} />
              {modelUrl && (
                <ImportErrorBoundary>
                  <Suspense fallback={null}>
                    <ImportedGLBModel url={modelUrl} clipSegments={previewSegments} currentTime={time} />
                  </Suspense>
                </ImportErrorBoundary>
              )}
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <circleGeometry args={[3.5, 32]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <OrbitControls target={[0, 0.95, 0]} />
            </Canvas>
          </div>
        </div>

        {/* Right: Body, Rigging & Animation Controls */}
        <div className="card max-h-[540px] space-y-4 overflow-y-auto p-4 text-xs lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Body &amp; Identity</h2>
          <div>
            <label className="mb-1 block text-slate-400">Character Name</label>
            <input className="input !py-1.5 text-xs" value={params.name} onChange={(e) => update('name', e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SliderField label="Gender (F → M)" value={params.gender} onChange={(v) => update('gender', v)} />
            <SliderField label="Age" value={params.age} onChange={(v) => update('age', v)} />
            <SliderField label="Muscle" value={params.muscle} onChange={(v) => update('muscle', v)} />
            <SliderField label="Weight" value={params.weight} onChange={(v) => update('weight', v)} />
            <SliderField label="Height" value={params.height} onChange={(v) => update('height', v)} />
            <SliderField label="Proportions" value={params.proportions} onChange={(v) => update('proportions', v)} />
            <SliderField label="African" value={params.african} onChange={(v) => update('african', v)} />
            <SliderField label="Asian" value={params.asian} onChange={(v) => update('asian', v)} />
            <SliderField label="Caucasian" value={params.caucasian} onChange={(v) => update('caucasian', v)} />
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Look &amp; Gear</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-slate-400">Mesh Detail</label>
                <select
                  value={params.detail}
                  onChange={(e) => update('detail', e.target.value as Detail)}
                  className="input !py-1.5 text-xs"
                >
                  {DETAILS.map((d) => (
                    <option key={d} value={d}>
                      {d.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Weapon Socket</label>
                <select
                  value={params.weapon}
                  onChange={(e) => update('weapon', e.target.value as WeaponId)}
                  className="input !py-1.5 text-xs"
                >
                  {WEAPONS.map((w) => (
                    <option key={w} value={w}>
                      {WEAPON_LABELS[w]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Facial Hair</label>
                <select
                  value={params.facialHair}
                  onChange={(e) => update('facialHair', e.target.value as FacialHairId)}
                  className="input !py-1.5 text-xs"
                >
                  {FACIAL_HAIR.map((f) => (
                    <option key={f} value={f}>
                      {f.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end gap-2">
                <label className="flex-1 text-slate-400">
                  Hair
                  <input
                    type="color"
                    value={params.hairColor}
                    onChange={(e) => update('hairColor', e.target.value)}
                    className="mt-1 block h-8 w-full cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                </label>
                <label className="flex-1 text-slate-400">
                  Beard
                  <input
                    type="color"
                    value={params.beardColor}
                    onChange={(e) => update('beardColor', e.target.value)}
                    className="mt-1 block h-8 w-full cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Rigging &amp; Animations</h2>
            <div>
              <label className="mb-1 block text-slate-400">Skeleton Rig</label>
              <select
                value={params.rig}
                onChange={(e) => update('rig', e.target.value as RigType)}
                className="input !py-1.5 text-xs"
              >
                {(Object.keys(RIG_LABELS) as RigType[]).map((r) => (
                  <option key={r} value={r}>
                    {RIG_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {(['A', 'T'] as const).map((pose) => (
                  <button
                    key={pose}
                    type="button"
                    onClick={() => update('restPose', pose)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                      params.restPose === pose
                        ? 'border-accent bg-accent/20 text-white'
                        : 'border-white/10 bg-navy-800 text-slate-300'
                    }`}
                  >
                    {pose}-Pose
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={params.faceBones}
                  onChange={(e) => update('faceBones', e.target.checked)}
                />
                Face bones
              </label>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">
                Baked Animations ({selectedClips.length} selected)
              </label>
              <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-white/10 bg-navy-900/60 p-2">
                {ALL_ARA3D_CLIPS.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-1.5 truncate text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={selectedClips.includes(c.id)}
                      onChange={() => toggleClip(c.id)}
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block text-[11px] text-slate-400">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="text-slate-300">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </label>
  );
}
