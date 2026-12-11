import { useEffect, useState } from 'react';
import { History, RotateCcw, X } from 'lucide-react';
import { listProjectVersions, type ProjectVersionEntry } from '../../lib/studioDb';
import { useEditorStore } from '../../lib/editorStore';

export function VersionHistoryModal({ onClose }: { onClose: () => void }) {
  const { projectId, initProject } = useEditorStore();
  const [versions, setVersions] = useState<ProjectVersionEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    listProjectVersions(projectId)
      .then(setVersions)
      .finally(() => setLoading(false));
  }, [projectId]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Local Version History"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="card w-full max-w-md space-y-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History size={18} className="text-accent-soft" />
            <h2 className="text-base font-semibold text-white">Local Version History</h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Restore any of the last 15 local IndexedDB snapshots saved on this device.
        </p>

        {loading ? (
          <p className="text-xs text-slate-400">Loading snapshots…</p>
        ) : versions.length === 0 ? (
          <p className="rounded-lg border border-white/10 bg-navy-900/60 p-4 text-xs text-slate-400">
            No local snapshots yet. Save your project to create a recovery point.
          </p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
            {versions.map((v) => (
              <li
                key={v.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-navy-900/70 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{v.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(v.savedAt).toLocaleString()} · {v.doc.scenes.length} scene{v.doc.scenes.length === 1 ? '' : 's'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!projectId) return;
                    initProject(projectId, v.title, v.doc);
                    onClose();
                  }}
                  className="btn-secondary shrink-0 !px-2.5 !py-1 text-[11px]"
                >
                  <RotateCcw size={12} /> Restore
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
