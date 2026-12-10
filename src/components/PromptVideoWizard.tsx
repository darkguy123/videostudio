import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles, Wand2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import type { AspectRatio } from '../lib/editorTypes';
import { createProject, saveProjectDocument } from '../lib/projects';
import { buildProjectFromPromptScript, generateScriptFromPrompt } from '../lib/promptToVideo';

const EXAMPLES = [
  'A Nigerian doctor explains malaria prevention to a patient in a hospital',
  'A teacher explains renewable solar energy to a student in a classroom',
  'A traditional chief welcomes visitors to the village market',
];

export function PromptVideoWizard() {
  const { user } = useAuth();
  const go = useNavigate();

  const [prompt, setPrompt] = useState('');
  const [sceneCount, setSceneCount] = useState(2);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [script, setScript] = useState('');
  const [building, setBuilding] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleGenerateScript = () => {
    setErr(null);
    const next = generateScriptFromPrompt(prompt, { sceneCount });
    setScript(next);
  };

  const handleBuildVideo = async () => {
    if (!user) return;
    const activeScript = script.trim() || generateScriptFromPrompt(prompt, { sceneCount });
    setBuilding(true);
    setErr(null);
    try {
      const title = (prompt.trim() || 'AI Prompt Video').slice(0, 80);
      const proj = await createProject(user.id, title, prompt.trim());
      const doc = buildProjectFromPromptScript(activeScript, { aspectRatio, resolution: '1080p', fps: 30 });
      await saveProjectDocument(proj.id, proj.title, doc);
      go(`/app/project/${proj.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to build 3D project');
      setBuilding(false);
    }
  };

  return (
    <section className="card mb-8 border-accent/30 bg-gradient-to-br from-navy-800/90 to-navy-900 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="text-accent-soft" size={20} />
          <div>
            <h2 className="text-lg font-bold text-white">Create a 3D Video from a Prompt</h2>
            <p className="text-xs text-slate-400">
              No 3D or editing skills needed — describe your video, edit the generated script scene-by-scene, and launch!
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setPrompt(ex);
              setScript(generateScriptFromPrompt(ex, { sceneCount }));
            }}
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:border-accent hover:text-white"
          >
            {ex}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <div className="md:col-span-2">
          <label className="label" htmlFor="wizard-prompt">What is your video about?</label>
          <input
            id="wizard-prompt"
            className="input"
            placeholder="e.g. A doctor explains healthy habits to a patient in a hospital"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="wizard-scenes">Scenes</label>
          <select
            id="wizard-scenes"
            className="input"
            value={sceneCount}
            onChange={(e) => setSceneCount(Number(e.target.value))}
          >
            <option value={1}>1 Scene (~10s)</option>
            <option value={2}>2 Scenes (~20s)</option>
            <option value={3}>3 Scenes (~30s)</option>
            <option value={4}>4 Scenes (~40s)</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="wizard-aspect">Aspect Ratio</label>
          <select
            id="wizard-aspect"
            className="input"
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
          >
            <option value="16:9">16:9 Landscape</option>
            <option value="9:16">9:16 Vertical</option>
            <option value="1:1">1:1 Square</option>
            <option value="4:5">4:5 Social</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleGenerateScript} className="btn-secondary text-xs">
          <Wand2 size={14} /> 1. Generate Script
        </button>
        <button
          type="button"
          disabled={building || (!prompt.trim() && !script.trim())}
          onClick={handleBuildVideo}
          className="btn-primary text-xs"
        >
          {building ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          2. Build 3D Scenes, Rig Characters &amp; Open Studio
        </button>
      </div>

      {script && (
        <div>
          <label className="label" htmlFor="wizard-script">Generated Scene-by-Scene Script (Editable)</label>
          <textarea
            id="wizard-script"
            rows={7}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="input font-mono text-xs"
          />
        </div>
      )}

      {err && <p role="alert" className="text-xs text-red-300">{err}</p>}
    </section>
  );
}
