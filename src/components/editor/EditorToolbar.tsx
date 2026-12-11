import { Link } from 'react-router-dom';
import {
  ArrowLeft, Check, Eye, Film, Grid3X3, HelpCircle, History, Loader2, Move, Redo2, RotateCw, Save, Scale, Sparkles, Undo2, AlertTriangle,
} from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';

export function EditorToolbar({
  onSave,
  onOpenModal,
}: {
  onSave: () => void;
  onOpenModal: (which: 'ai' | 'export' | 'history' | 'shortcuts') => void;
}) {
  const {
    projectTitle, setProjectTitle, saveStatus, dirty, undo, redo, past, future,
    transformMode, setTransformMode, showGrid, setShowGrid, isPreview, setIsPreview,
  } = useEditorStore();

  return (
    <header className="glass-bar flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-3 py-2">
      <div className="flex items-center gap-2">
        <Link to="/app" className="btn-secondary !px-2.5 !py-1.5" title="Back to Dashboard">
          <ArrowLeft size={16} />
        </Link>
        <input
          aria-label="Project title"
          value={projectTitle}
          maxLength={120}
          onChange={(e) => setProjectTitle(e.target.value)}
          className="w-44 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-white hover:border-white/10 focus:border-accent focus:bg-navy-800 focus:outline-none sm:w-56"
        />
        <span className="hidden items-center gap-1 rounded bg-white/5 px-2 py-1 text-xs text-slate-400 sm:inline-flex">
          {saveStatus === 'saving' && <><Loader2 size={12} className="animate-spin" />Saving…</>}
          {saveStatus === 'saved' && !dirty && <><Check size={12} className="text-accent-mint" />Saved</>}
          {saveStatus === 'error' && <><AlertTriangle size={12} className="text-red-400" />Save error</>}
          {dirty && saveStatus !== 'saving' && saveStatus !== 'error' && 'Unsaved changes'}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button type="button" onClick={onSave} className="btn-primary !px-3 !py-1.5 text-xs" title="Save (Ctrl/Cmd+S)">
          <Save size={14} /> Save
        </button>
        <button type="button" onClick={undo} disabled={past.length === 0} className="btn-secondary !px-2.5 !py-1.5" title="Undo (Ctrl/Cmd+Z)">
          <Undo2 size={14} />
        </button>
        <button type="button" onClick={redo} disabled={future.length === 0} className="btn-secondary !px-2.5 !py-1.5" title="Redo (Ctrl/Cmd+Shift+Z)">
          <Redo2 size={14} />
        </button>

        <div className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />

        <button
          type="button"
          onClick={() => setTransformMode('translate')}
          className={`btn !px-2.5 !py-1.5 text-xs ${transformMode === 'translate' ? 'bg-accent text-white' : 'border border-white/10 text-slate-300 hover:bg-white/10'}`}
          title="Move (W)"
        >
          <Move size={14} />
        </button>
        <button
          type="button"
          onClick={() => setTransformMode('rotate')}
          className={`btn !px-2.5 !py-1.5 text-xs ${transformMode === 'rotate' ? 'bg-accent text-white' : 'border border-white/10 text-slate-300 hover:bg-white/10'}`}
          title="Rotate (E)"
        >
          <RotateCw size={14} />
        </button>
        <button
          type="button"
          onClick={() => setTransformMode('scale')}
          className={`btn !px-2.5 !py-1.5 text-xs ${transformMode === 'scale' ? 'bg-accent text-white' : 'border border-white/10 text-slate-300 hover:bg-white/10'}`}
          title="Scale (R)"
        >
          <Scale size={14} />
        </button>
        <button
          type="button"
          onClick={() => setShowGrid(!showGrid)}
          className={`btn !px-2.5 !py-1.5 text-xs ${showGrid ? 'bg-white/15 text-white' : 'border border-white/10 text-slate-400'}`}
          title="Toggle Grid"
        >
          <Grid3X3 size={14} />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setIsPreview(!isPreview)}
          className={`btn !px-3 !py-1.5 text-xs ${isPreview ? 'bg-accent-mint text-navy-950' : 'border border-white/15 text-white hover:bg-white/10'}`}
        >
          <Eye size={14} /> {isPreview ? 'Exit Preview' : 'Preview'}
        </button>
        <button type="button" onClick={() => onOpenModal('history')} className="btn-secondary !px-2.5 !py-1.5 text-xs" title="Local Version History">
          <History size={14} />
        </button>
        <button type="button" onClick={() => onOpenModal('shortcuts')} className="btn-secondary !px-2.5 !py-1.5 text-xs" title="Keyboard Shortcuts (?)" aria-label="Keyboard Shortcuts">
          <HelpCircle size={14} />
        </button>
        <button type="button" onClick={() => onOpenModal('ai')} className="btn-secondary !px-3 !py-1.5 text-xs">
          <Sparkles size={14} className="text-accent-soft" /> AI Director
        </button>
        <button type="button" onClick={() => onOpenModal('export')} className="btn-secondary !px-3 !py-1.5 text-xs">
          <Film size={14} /> Export
        </button>
      </div>
    </header>
  );
}
