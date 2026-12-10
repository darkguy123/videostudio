import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, FolderPlus, Layers, Lock, Plus, Trash2, Unlock, Ungroup } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import type { SceneTransitionKind } from '../lib/editorTypes';
import { Viewport3D } from '../components/editor/Viewport3D';
import { RightInspector } from '../components/editor/RightInspector';
import { Link } from 'react-router-dom';

const TRANSITIONS: SceneTransitionKind[] = ['cut', 'fade', 'dissolve', 'crossfade', 'camera'];

export default function SceneManagerPage() {
  const {
    projectId,
    doc,
    selectedId,
    selectObject,
    addScene,
    duplicateScene,
    deleteScene,
    switchScene,
    reorderScenes,
    updateActiveScene,
    updateObject,
    groupObjects,
    ungroupObject,
    deleteObject,
  } = useEditorStore();

  const [groupSelection, setGroupSelection] = useState<string[]>([]);
  const active = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <Layers className="mx-auto mb-3 text-accent-soft" size={36} />
        <h1 className="text-2xl font-bold text-white">Scene Manager</h1>
        <p className="mt-2 text-sm text-slate-400">Open or create a project first to manage its 3D scenes and hierarchy.</p>
        <Link to="/app/projects" className="btn-primary mt-5 inline-flex">Go to My Projects</Link>
      </div>
    );
  }

  const toggleGroupCheck = (id: string) => {
    setGroupSelection((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-white">Scene Manager</h1>
          <p className="text-xs text-slate-400">Manage scenes, transitions, 3D hierarchy, grouping, and lighting.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to={`/app/project/${projectId}`} className="btn-primary !py-1.5 text-xs">
            Open in Video Editor
          </Link>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        {/* Left Panel: Scene List + Object Hierarchy Tree */}
        <aside className="card flex w-72 shrink-0 flex-col overflow-y-auto p-3 text-xs space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold uppercase tracking-wider text-slate-400">Scenes ({doc.scenes.length})</span>
              <button type="button" onClick={addScene} className="btn-primary !px-2 !py-1 text-[11px]">
                <Plus size={12} /> Add
              </button>
            </div>
            <div className="space-y-1.5">
              {doc.scenes.map((sc, idx) => (
                <div
                  key={sc.id}
                  className={`rounded-lg border p-2 ${sc.id === active.id ? 'border-accent bg-accent/15' : 'border-white/10 bg-navy-800/70'}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => switchScene(sc.id)}
                      className="truncate font-medium text-white text-left flex-1"
                    >
                      {idx + 1}. {sc.name} ({sc.duration}s)
                    </button>
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => reorderScenes(idx, idx - 1)} disabled={idx === 0} className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30" title="Move up">
                        <ArrowUp size={11} />
                      </button>
                      <button type="button" onClick={() => reorderScenes(idx, idx + 1)} disabled={idx === doc.scenes.length - 1} className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30" title="Move down">
                        <ArrowDown size={11} />
                      </button>
                      <button type="button" onClick={() => duplicateScene(sc.id)} className="p-0.5 text-slate-400 hover:text-white" title="Duplicate scene">
                        <Copy size={11} />
                      </button>
                      {doc.scenes.length > 1 && (
                        <button type="button" onClick={() => deleteScene(sc.id)} className="p-0.5 text-slate-400 hover:text-red-400" title="Delete scene">
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Scene Transition */}
          <div className="space-y-2 border-t border-white/10 pt-3">
            <span className="font-semibold uppercase tracking-wider text-slate-400">Scene Transition</span>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Scene transition"
                value={active.transition ?? 'cut'}
                onChange={(e) => updateActiveScene({ transition: e.target.value as SceneTransitionKind })}
                className="input !py-1 text-xs"
              >
                {TRANSITIONS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="number"
                step={0.1}
                min={0}
                max={5}
                value={active.transitionDuration ?? 0.5}
                onChange={(e) => updateActiveScene({ transitionDuration: Number(e.target.value) || 0.5 })}
                className="input !py-1 text-xs"
                title="Transition duration (s)"
              />
            </div>
          </div>

          {/* Object Hierarchy Tree */}
          <div className="space-y-2 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold uppercase tracking-wider text-slate-400">Hierarchy</span>
              {groupSelection.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    groupObjects(groupSelection, 'Group');
                    setGroupSelection([]);
                  }}
                  className="btn-secondary !px-2 !py-0.5 text-[10px]"
                >
                  <FolderPlus size={11} /> Group ({groupSelection.length})
                </button>
              )}
            </div>
            <div className="space-y-1">
              {active.objects.map((o) => (
                <div
                  key={o.id}
                  className={`flex items-center gap-1.5 rounded border px-2 py-1 ${o.parentId ? 'ml-4' : ''} ${selectedId === o.id ? 'border-accent bg-accent/15 text-white' : 'border-white/10 bg-navy-800/60 text-slate-300'}`}
                >
                  <input
                    type="checkbox"
                    checked={groupSelection.includes(o.id)}
                    onChange={() => toggleGroupCheck(o.id)}
                    aria-label={`Select ${o.name} for grouping`}
                  />
                  <button type="button" onClick={() => selectObject(o.id)} className="flex-1 truncate text-left">
                    {o.name}
                  </button>
                  {o.kind === 'group' && (
                    <button type="button" onClick={() => ungroupObject(o.id)} title="Ungroup" className="text-slate-400 hover:text-white">
                      <Ungroup size={11} />
                    </button>
                  )}
                  <button type="button" onClick={() => updateObject(o.id, { visible: !o.visible })} title="Toggle visibility" className="text-slate-400 hover:text-white">
                    {o.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                  </button>
                  <button type="button" onClick={() => updateObject(o.id, { locked: !o.locked })} title="Toggle lock" className="text-slate-400 hover:text-white">
                    {o.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                  <button type="button" onClick={() => deleteObject(o.id)} title="Delete" className="text-slate-400 hover:text-red-400">
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Center 3D Viewport */}
        <div className="card min-w-0 flex-1 overflow-hidden">
          <Viewport3D />
        </div>

        {/* Right Inspector */}
        <RightInspector />
      </div>
    </div>
  );
}
