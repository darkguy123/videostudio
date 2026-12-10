import { useState } from 'react';
import { Sparkles, Wand2, X } from 'lucide-react';
import { deterministicDirector, storyboardToScenes, type StoryboardScene } from '../../lib/aiDirector';
import { CAMERA_PRESETS } from '../../lib/animation';
import { useEditorStore } from '../../lib/editorStore';
import type { CameraShotPreset, EnvironmentPreset } from '../../lib/editorTypes';

const EXAMPLE_SCRIPT = `Executive: Welcome to Cartoon Explainer Studio! In our modern office, teams turn ideas into 3D stories.

Customer: I walk into the shop and wave hello. How does the product work?

Teacher: In the classroom, everyone can animate characters, control cinematic cameras, and export videos in the browser.`;

const ENVS: EnvironmentPreset[] = [
  'modern_office', 'corporate_building', 'house', 'school', 'hospital', 'bank',
  'shop', 'street', 'road', 'park', 'restaurant', 'airport', 'warehouse', 'interior_room',
];

export function AIDirectorModal({ onClose }: { onClose: () => void }) {
  const { applyGeneratedScenes, setUseCameraTrack } = useEditorStore();
  const [script, setScript] = useState(EXAMPLE_SCRIPT);
  const [storyboard, setStoryboard] = useState<StoryboardScene[]>([]);

  const handleGenerate = async () => {
    const res = await deterministicDirector.generate(script);
    setStoryboard(res);
  };

  const updateRow = (id: string, patch: Partial<StoryboardScene>) => {
    setStoryboard((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleApply = () => {
    if (storyboard.length === 0) return;
    const scenes = storyboardToScenes(storyboard);
    applyGeneratedScenes(scenes);
    setUseCameraTrack(true);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Director"
      className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/15 px-6 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="text-accent-soft" size={20} />
            <div>
              <h2 className="text-lg font-semibold text-white">AI Director — Script to 3D Storyboard</h2>
              <p className="text-xs text-slate-300">
                Free deterministic template engine (keyword &amp; rule-based, not an external paid LLM). Every scene is editable below.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-secondary !p-1.5" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="label !mb-0" htmlFor="director-script">Your Script (separate scenes with blank lines; prefix speakers like <code>Doctor: ...</code>)</label>
              <button type="button" className="text-xs text-accent-soft hover:underline" onClick={() => setScript(EXAMPLE_SCRIPT)}>
                Reset example
              </button>
            </div>
            <textarea
              id="director-script"
              rows={5}
              className="input font-sans"
              value={script}
              onChange={(e) => setScript(e.target.value)}
            />
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={handleGenerate} className="btn-primary">
                <Wand2 size={15} /> Generate Storyboard
              </button>
            </div>
          </div>

          {storyboard.length > 0 && (
            <div className="space-y-3 border-t border-white/15 pt-4">
              <h3 className="text-sm font-semibold text-white">
                Generated Storyboard ({storyboard.length} {storyboard.length === 1 ? 'scene' : 'scenes'})
              </h3>
              <div className="space-y-3">
                {storyboard.map((sb) => (
                  <div key={sb.id} className="rounded-xl border border-white/15 bg-navy-950/55 p-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Scene Title</label>
                        <input
                          className="input !py-1.5 text-xs"
                          value={sb.title}
                          onChange={(e) => updateRow(sb.id, { title: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Environment</label>
                        <select
                          className="input !py-1.5 text-xs"
                          value={sb.environment}
                          onChange={(e) => updateRow(sb.id, { environment: e.target.value as EnvironmentPreset })}
                        >
                          {ENVS.map((env) => (
                            <option key={env} value={env}>{env.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Camera Shot</label>
                        <select
                          className="input !py-1.5 text-xs"
                          value={sb.cameraShot}
                          onChange={(e) => updateRow(sb.id, { cameraShot: e.target.value as CameraShotPreset })}
                        >
                          {Object.entries(CAMERA_PRESETS).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Duration (s)</label>
                        <input
                          type="number"
                          min={2}
                          max={60}
                          className="input !py-1.5 text-xs"
                          value={sb.duration}
                          onChange={(e) => updateRow(sb.id, { duration: Math.max(2, Number(e.target.value) || 6) })}
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Speaker</label>
                        <input
                          className="input !py-1.5 text-xs"
                          value={sb.speaker}
                          onChange={(e) => updateRow(sb.id, { speaker: e.target.value })}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] text-slate-400">Dialogue / Narration</label>
                        <input
                          className="input !py-1.5 text-xs"
                          value={sb.dialogue}
                          onChange={(e) => updateRow(sb.id, { dialogue: e.target.value })}
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400">
                      Cast: {sb.characters.map((c) => `${c.name} (${c.preset}, pose: ${c.pose}${c.walksIn ? ', walks in' : ''})`).join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/15 px-6 py-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button
            type="button"
            disabled={storyboard.length === 0}
            onClick={handleApply}
            className="btn-primary"
          >
            Apply Storyboard to 3D Studio
          </button>
        </div>
      </div>
    </div>
  );
}
