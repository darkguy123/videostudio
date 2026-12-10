import { useState, type FormEvent } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import { executeNaturalCommand } from '../../lib/promptToVideo';

const QUICK_HINTS = [
  'Add a female doctor',
  'Make Dr. Adeyemi wave',
  'Dr. Adeyemi says: Welcome to our clinic!',
  'Zoom camera close up',
  'Change lighting to sunset',
];

export function PromptCommandBar() {
  const {
    doc,
    currentTime,
    selectedId,
    addObject,
    updateObject,
    updateActiveScene,
    addDialogueLine,
    addSubtitle,
    addCameraKeyframe,
    setUseCameraTrack,
  } = useEditorStore();

  const [cmd, setCmd] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const activeScene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];

  const runCommand = (text: string) => {
    const res = executeNaturalCommand(text, {
      activeScene,
      currentTime,
      selectedId,
      addObject,
      updateObject,
      updateActiveScene,
      addDialogueLine,
      addSubtitle,
      addCameraKeyframe,
      setUseCameraTrack,
    });
    setFeedback({ ok: res.ok, msg: res.summary });
    if (res.ok) setCmd('');
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    runCommand(cmd);
  };

  return (
    <div className="border-b border-white/10 bg-navy-900/80 px-3 py-1.5 text-xs">
      <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center gap-2 min-w-[240px]">
          <Sparkles size={14} className="shrink-0 text-accent-soft" />
          <input
            type="text"
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder='Command your 3D scene: e.g. "Add a female doctor", "Make Doctor wave", "Doctor says: Hello!"'
            className="w-full rounded-lg border border-white/10 bg-navy-950 px-3 py-1 text-xs text-white placeholder:text-slate-500 focus:border-accent focus:outline-none"
          />
          <button type="submit" className="btn-primary !px-3 !py-1 text-xs">
            <Send size={12} /> Apply
          </button>
        </div>

        <div className="hidden items-center gap-1 xl:flex">
          {QUICK_HINTS.slice(0, 3).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => runCommand(h)}
              className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300 hover:border-accent hover:text-white"
            >
              {h}
            </button>
          ))}
        </div>
      </form>
      {feedback && (
        <p className={`mt-1 text-[11px] ${feedback.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
          {feedback.msg}
        </p>
      )}
    </div>
  );
}
