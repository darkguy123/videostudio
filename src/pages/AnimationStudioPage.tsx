import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Plus, Trash2 } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import type { EasingKind, FacialExpression, ProceduralPose } from '../lib/editorTypes';
import { Viewport3D } from '../components/editor/Viewport3D';
import { BottomTimelineBar } from '../components/editor/BottomTimelineBar';

const ANIMATION_CLIPS: { pose: ProceduralPose; label: string }[] = [
  { pose: 'idle', label: 'Idle' },
  { pose: 'walking', label: 'Walking' },
  { pose: 'running', label: 'Running' },
  { pose: 'jumping', label: 'Jumping' },
  { pose: 'sitting', label: 'Sitting' },
  { pose: 'standing', label: 'Standing' },
  { pose: 'talking', label: 'Talking' },
  { pose: 'pointing', label: 'Pointing' },
  { pose: 'waving', label: 'Waving' },
  { pose: 'dancing', label: 'Dancing' },
  { pose: 'laughing', label: 'Laughing' },
  { pose: 'crying', label: 'Crying' },
  { pose: 'thinking', label: 'Thinking' },
  { pose: 'fighting', label: 'Fighting' },
  { pose: 'falling', label: 'Falling' },
  { pose: 'getting_up', label: 'Getting Up' },
];

const EASINGS: EasingKind[] = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'step'];
const EXPRESSIONS: FacialExpression[] = ['neutral', 'happy', 'sad', 'surprised', 'angry', 'thinking'];

export default function AnimationStudioPage() {
  const {
    projectId,
    doc,
    selectedId,
    currentTime,
    selectObject,
    updateObject,
    addObjectKeyframe,
    deleteObjectKeyframe,
    addClipSegment,
    updateClipSegment,
    deleteClipSegment,
    setCurrentTime,
  } = useEditorStore();

  const [easing, setEasing] = useState<EasingKind>('easeInOut');
  const active = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const characters = active.objects.filter((o) => o.kind === 'character' || o.kind === 'imported');
  const selected = active.objects.find((o) => o.id === selectedId) ?? characters[0] ?? null;

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <Activity className="mx-auto mb-3 text-accent-soft" size={36} />
        <h1 className="text-2xl font-bold text-white">Character Animation Studio</h1>
        <p className="mt-2 text-sm text-slate-400">Open a project first to animate characters and add keyframes.</p>
        <Link to="/app/projects" className="btn-primary mt-5 inline-flex">Go to My Projects</Link>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-white">Character Animation Studio</h1>
          <p className="text-xs text-slate-400">Assign 16 character animations, blend rigged clips, and keyframe transforms &amp; expressions.</p>
        </div>
        <Link to={`/app/project/${projectId}`} className="btn-primary !py-1.5 text-xs">
          Open in Video Editor
        </Link>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        {/* Left: Character & Clip Selector */}
        <aside className="card w-72 shrink-0 space-y-4 overflow-y-auto p-3 text-xs">
          <div>
            <span className="font-semibold uppercase tracking-wider text-slate-400">Scene Characters</span>
            <div className="mt-2 space-y-1">
              {characters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectObject(c.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left ${selected?.id === c.id ? 'border-accent bg-accent/20 text-white' : 'border-white/10 bg-navy-800 text-slate-300'}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {selected && (
            <>
              <div className="border-t border-white/10 pt-3">
                <span className="font-semibold uppercase tracking-wider text-slate-400">Animation State (16 Clips)</span>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {ANIMATION_CLIPS.map((clip) => (
                    <button
                      key={clip.pose}
                      type="button"
                      onClick={() => updateObject(selected.id, { proceduralPose: clip.pose })}
                      className={`rounded border px-2 py-1.5 text-left text-[11px] ${selected.proceduralPose === clip.pose ? 'border-accent bg-accent/25 text-white' : 'border-white/10 bg-navy-800 text-slate-300 hover:border-white/25'}`}
                    >
                      {clip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <label className="label">Facial Expression</label>
                <select
                  value={selected.expression ?? 'neutral'}
                  onChange={(e) => updateObject(selected.id, { expression: e.target.value as FacialExpression })}
                  className="input !py-1.5 text-xs"
                >
                  {EXPRESSIONS.map((ex) => (
                    <option key={ex} value={ex}>{ex}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <span className="font-semibold uppercase tracking-wider text-slate-400">Keyframes &amp; Interpolation</span>
                <div className="flex gap-1.5">
                  <select
                    value={easing}
                    onChange={(e) => setEasing(e.target.value as EasingKind)}
                    className="input !py-1 text-xs flex-1"
                  >
                    {EASINGS.map((e) => (
                      <option key={e} value={e}>{e}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => addObjectKeyframe(selected.id, currentTime, easing)}
                    className="btn-primary !px-2.5 !py-1 text-xs"
                  >
                    <Plus size={12} /> Key @ {currentTime.toFixed(1)}s
                  </button>
                </div>

                {selected.keyframes?.map((kf) => (
                  <div key={kf.id} className="flex items-center justify-between rounded bg-navy-800 px-2 py-1">
                    <button type="button" onClick={() => setCurrentTime(kf.time)} className="text-slate-200 hover:text-accent-soft">
                      {kf.time.toFixed(2)}s · {kf.easing}
                    </button>
                    <button type="button" onClick={() => deleteObjectKeyframe(selected.id, kf.id)} className="text-slate-400 hover:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>

              {selected.rigged && selected.clipNames && selected.clipNames.length > 0 && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">Skeletal AnimationMixer Clips</span>
                  <div className="flex flex-wrap gap-1">
                    {selected.clipNames.map((cn) => (
                      <button key={cn} type="button" onClick={() => addClipSegment(selected.id, cn)} className="btn-secondary !px-2 !py-1 text-[11px]">
                        + {cn}
                      </button>
                    ))}
                  </div>
                  {selected.clipSegments?.map((seg) => (
                    <div key={seg.id} className="rounded bg-navy-800 p-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="truncate font-medium text-white">{seg.clipName}</span>
                        <button type="button" onClick={() => deleteClipSegment(selected.id, seg.id)} className="text-slate-400 hover:text-red-400">
                          <Trash2 size={11} />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <input type="number" step={0.1} value={seg.startTime} onChange={(e) => updateClipSegment(selected.id, seg.id, { startTime: Number(e.target.value) })} className="input !py-0.5 text-[10px]" title="Start (s)" />
                        <input type="number" step={0.1} value={seg.endTime} onChange={(e) => updateClipSegment(selected.id, seg.id, { endTime: Number(e.target.value) })} className="input !py-0.5 text-[10px]" title="End (s)" />
                        <input type="number" step={0.1} value={seg.speed} onChange={(e) => updateClipSegment(selected.id, seg.id, { speed: Number(e.target.value) || 1 })} className="input !py-0.5 text-[10px]" title="Speed" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </aside>

        {/* Center 3D Viewport */}
        <div className="card min-w-0 flex-1 overflow-hidden">
          <Viewport3D />
        </div>
      </div>

      <BottomTimelineBar />
    </div>
  );
}
