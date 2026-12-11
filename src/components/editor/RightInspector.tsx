import { useState } from 'react';
import { Camera, Copy, Mic, Plus, Sliders, Trash2 } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import { CAMERA_PRESETS, computePresetCamera } from '../../lib/animation';
import type { CameraShotPreset, EasingKind, LightingPreset, ProceduralPose, Vec3 } from '../../lib/editorTypes';
import { VoiceAudioPanel } from './VoiceAudioPanel';

function Vec3Inputs({
  label,
  value,
  step = 0.1,
  onChange,
}: {
  label: string;
  value: Vec3;
  step?: number;
  onChange: (next: Vec3) => void;
}) {
  const axes = ['X', 'Y', 'Z'] as const;
  return (
    <div>
      <span className="mb-1 block text-xs font-medium text-slate-400">{label}</span>
      <div className="grid grid-cols-3 gap-1.5">
        {axes.map((axis, idx) => (
          <label key={axis} className="flex items-center gap-1 rounded border border-white/10 bg-navy-800 px-2 py-1 text-xs">
            <span className="text-slate-500">{axis}</span>
            <input
              type="number"
              step={step}
              value={value[idx]}
              onChange={(e) => {
                const next: Vec3 = [...value];
                next[idx] = Number(e.target.value) || 0;
                onChange(next);
              }}
              className="w-full bg-transparent text-white focus:outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function RightInspector() {
  const {
    doc, selectedId, currentTime, useCameraTrack,
    setCurrentTime, setUseCameraTrack,
    updateObject, duplicateObject, deleteObject, updateActiveScene,
    addObjectKeyframe, deleteObjectKeyframe,
    addCameraKeyframe, deleteCameraKeyframe,
    addClipSegment, updateClipSegment, deleteClipSegment,
  } = useEditorStore();

  const [tab, setTab] = useState<'inspector' | 'voice'>('inspector');
  const [easing, setEasing] = useState<EasingKind>('easeInOut');
  const [camPreset, setCamPreset] = useState<CameraShotPreset>('establishing');

  const scene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const selected = scene.objects.find((o) => o.id === selectedId) ?? null;

  const addPresetCamera = () => {
    const focus = selected ? selected.position : ([0, 0, 0] as Vec3);
    const cam = computePresetCamera(camPreset, focus);
    addCameraKeyframe({
      time: currentTime,
      position: cam.position,
      target: cam.target,
      fov: cam.fov,
      preset: camPreset,
      easing,
    });
    setUseCameraTrack(true);
  };

  return (
    <aside className="glass-bar flex h-full w-full shrink-0 flex-col space-y-5 overflow-y-auto border-l border-white/15 p-4 lg:w-72">
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-navy-950/60 p-1">
        <button
          type="button"
          onClick={() => setTab('inspector')}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium ${tab === 'inspector' ? 'bg-accent text-white' : 'text-slate-400 hover:text-white'}`}
        >
          <Sliders size={12} /> Inspector
        </button>
        <button
          type="button"
          onClick={() => setTab('voice')}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium ${tab === 'voice' ? 'bg-accent text-white' : 'text-slate-400 hover:text-white'}`}
        >
          <Mic size={12} /> Voice &amp; Audio
        </button>
      </div>

      {tab === 'voice' ? (
        <VoiceAudioPanel />
      ) : selected ? (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Object Properties</h2>
            <div className="flex gap-1">
              <button type="button" onClick={() => duplicateObject(selected.id)} className="btn-secondary !p-1.5" title="Duplicate">
                <Copy size={14} />
              </button>
              <button type="button" onClick={() => deleteObject(selected.id)} className="btn-secondary !p-1.5 hover:!bg-red-500/20" title="Delete">
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Name</label>
            <input
              className="input !py-1.5 text-xs"
              value={selected.name}
              onChange={(e) => updateObject(selected.id, { name: e.target.value })}
            />
          </div>

          <Vec3Inputs label="Position" value={selected.position} onChange={(position) => updateObject(selected.id, { position })} />
          <Vec3Inputs label="Rotation (rad)" value={selected.rotation} step={0.05} onChange={(rotation) => updateObject(selected.id, { rotation })} />
          <Vec3Inputs label="Scale" value={selected.scale} step={0.05} onChange={(scale) => updateObject(selected.id, { scale })} />

          {/* Transform Keyframes */}
          <div className="space-y-2 border-t border-white/10 pt-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold uppercase tracking-wider text-slate-400">Keyframes</h3>
              <select
                aria-label="Keyframe easing"
                className="rounded border border-white/10 bg-navy-800 px-1.5 py-0.5 text-[11px] text-slate-200"
                value={easing}
                onChange={(e) => setEasing(e.target.value as EasingKind)}
              >
                <option value="linear">Linear</option>
                <option value="easeIn">Ease In</option>
                <option value="easeOut">Ease Out</option>
                <option value="easeInOut">Ease In-Out</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => addObjectKeyframe(selected.id, currentTime, easing)}
              className="btn-primary w-full !py-1.5 text-xs"
            >
              <Plus size={13} /> Keyframe at {currentTime.toFixed(2)}s
            </button>
            {selected.keyframes && selected.keyframes.length > 0 && (
              <ul className="space-y-1 max-h-28 overflow-y-auto">
                {selected.keyframes.map((k) => (
                  <li key={k.id} className="flex items-center justify-between rounded bg-navy-800 px-2 py-1">
                    <button type="button" onClick={() => setCurrentTime(k.time)} className="text-slate-200 hover:text-accent-soft">
                      {k.time.toFixed(2)}s · {k.easing}
                    </button>
                    <button type="button" onClick={() => deleteObjectKeyframe(selected.id, k.id)} className="text-slate-500 hover:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Material */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Material &amp; Colour</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Primary Colour</span>
              <input type="color" value={selected.color} onChange={(e) => updateObject(selected.id, { color: e.target.value })} />
            </div>
            {selected.secondaryColor && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Secondary / Skin</span>
                <input type="color" value={selected.secondaryColor} onChange={(e) => updateObject(selected.id, { secondaryColor: e.target.value })} />
              </div>
            )}
            <label className="block text-xs text-slate-400">
              Roughness ({selected.roughness.toFixed(2)})
              <input
                type="range" min={0} max={1} step={0.05} value={selected.roughness}
                onChange={(e) => updateObject(selected.id, { roughness: Number(e.target.value) })}
                className="mt-1 w-full accent-indigo-500"
              />
            </label>
            <label className="block text-xs text-slate-400">
              Metalness ({selected.metalness.toFixed(2)})
              <input
                type="range" min={0} max={1} step={0.05} value={selected.metalness}
                onChange={(e) => updateObject(selected.id, { metalness: Number(e.target.value) })}
                className="mt-1 w-full accent-indigo-500"
              />
            </label>
          </div>

          {/* Character / Rigged Animation */}
          {(selected.kind === 'character' || selected.kind === 'imported' || (selected.kind === 'prop' && selected.preset === 'car')) && (
            <div className="space-y-2 border-t border-white/10 pt-4 text-xs">
              <h3 className="font-semibold uppercase tracking-wider text-slate-400">Character Animation</h3>
              {selected.rigged ? (
                <div className="space-y-2">
                  <div className="rounded bg-emerald-500/10 p-2 text-emerald-300">
                    Rigged GLB ({selected.clipNames?.length ?? 0} skeletal clips)
                  </div>
                  {selected.clipNames && selected.clipNames.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selected.clipNames.map((cn) => (
                        <button
                          key={cn}
                          type="button"
                          onClick={() => addClipSegment(selected.id, cn)}
                          className="btn-secondary !px-2 !py-1 text-[11px]"
                        >
                          + {cn}
                        </button>
                      ))}
                    </div>
                  )}
                  {selected.clipSegments?.map((seg) => (
                    <div key={seg.id} className="rounded border border-white/10 bg-navy-800 p-2 space-y-1">
                      <div className="flex items-center justify-between font-medium text-white">
                        <span className="truncate">{seg.clipName}</span>
                        <button type="button" onClick={() => deleteClipSegment(selected.id, seg.id)} className="text-slate-400 hover:text-red-400">
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px]">
                        <label className="text-slate-400">
                          Start (s)
                          <input type="number" step={0.1} value={seg.startTime} onChange={(e) => updateClipSegment(selected.id, seg.id, { startTime: Number(e.target.value) })} className="input !py-0.5 text-[11px]" />
                        </label>
                        <label className="text-slate-400">
                          End (s)
                          <input type="number" step={0.1} value={seg.endTime} onChange={(e) => updateClipSegment(selected.id, seg.id, { endTime: Number(e.target.value) })} className="input !py-0.5 text-[11px]" />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="rounded bg-white/5 p-2 text-slate-400">
                    Procedural / Unrigged — no skeletal rig. Use Transform Keyframes or a procedural pose:
                  </div>
                  {selected.kind === 'character' && (
                    <select
                      aria-label="Procedural pose"
                      className="input !py-1.5 text-xs"
                      value={selected.proceduralPose ?? 'none'}
                      onChange={(e) => updateObject(selected.id, { proceduralPose: e.target.value as ProceduralPose })}
                    >
                      <option value="none">None (Static)</option>
                      <option value="idle">Procedural Idle Bob</option>
                      <option value="walk_bob">Procedural Walk Bob</option>
                      <option value="wave">Procedural Wave</option>
                      <option value="talk_bounce">Procedural Talk Bounce</option>
                    </select>
                  )}
                  {selected.kind === 'prop' && selected.preset === 'car' && (
                    <select
                      aria-label="Vehicle animation"
                      className="input !py-1.5 text-xs"
                      value={selected.proceduralPose ?? 'none'}
                      onChange={(e) => updateObject(selected.id, { proceduralPose: e.target.value as ProceduralPose })}
                    >
                      <option value="none">Parked (Static)</option>
                      <option value="drive">Drive (Rolling Wheels &amp; Motion)</option>
                    </select>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Focus Camera Preset on Selected Object */}
          <div className="space-y-2 border-t border-white/10 pt-4 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-slate-400">Camera Shot on Object</h3>
            <div className="flex gap-1.5">
              <select
                className="input !py-1.5 text-xs flex-1"
                value={camPreset}
                onChange={(e) => setCamPreset(e.target.value as CameraShotPreset)}
              >
                {Object.entries(CAMERA_PRESETS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
              <button type="button" onClick={addPresetCamera} className="btn-secondary !px-2.5 !py-1.5" title="Add Camera Keyframe">
                <Camera size={14} />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-white">Scene, Lighting &amp; Camera</h2>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Scene Name</label>
            <input
              className="input !py-1.5 text-xs"
              value={scene.name}
              onChange={(e) => updateActiveScene({ name: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Lighting Preset</label>
            <select
              className="input !py-1.5 text-xs"
              value={scene.lightingPreset}
              onChange={(e) => updateActiveScene({ lightingPreset: e.target.value as LightingPreset })}
            >
              <option value="studio">Studio</option>
              <option value="daylight">Daylight</option>
              <option value="sunset">Sunset</option>
              <option value="night">Night</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">Background Colour</span>
            <input type="color" value={scene.backgroundColor} onChange={(e) => updateActiveScene({ backgroundColor: e.target.value })} />
          </div>
          <label className="flex items-center justify-between text-xs text-slate-300">
            <span>Cast Shadows</span>
            <input type="checkbox" checked={scene.shadows} onChange={(e) => updateActiveScene({ shadows: e.target.checked })} />
          </label>

          {/* Camera Track Controls */}
          <div className="space-y-2.5 border-t border-white/10 pt-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold uppercase tracking-wider text-slate-400">Cinematic Camera Track</h3>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input type="checkbox" checked={useCameraTrack} onChange={(e) => setUseCameraTrack(e.target.checked)} />
                Active
              </label>
            </div>
            <div className="flex gap-1.5">
              <select
                className="input !py-1.5 text-xs flex-1"
                value={camPreset}
                onChange={(e) => setCamPreset(e.target.value as CameraShotPreset)}
              >
                {Object.entries(CAMERA_PRESETS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
              <button type="button" onClick={addPresetCamera} className="btn-primary !px-2.5 !py-1.5 text-xs">
                + Shot
              </button>
            </div>
            {scene.cameraKeyframes && scene.cameraKeyframes.length > 0 ? (
              <ul className="space-y-1 max-h-36 overflow-y-auto">
                {scene.cameraKeyframes.map((ck) => (
                  <li key={ck.id} className="flex items-center justify-between rounded bg-navy-800 px-2 py-1">
                    <button type="button" onClick={() => setCurrentTime(ck.time)} className="truncate text-slate-200 hover:text-accent-soft">
                      {ck.time.toFixed(2)}s · {ck.preset ? CAMERA_PRESETS[ck.preset]?.label : 'Custom'}
                    </button>
                    <button type="button" onClick={() => deleteCameraKeyframe(ck.id)} className="text-slate-500 hover:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">No camera keyframes yet. Choose a shot preset and click + Shot.</p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
