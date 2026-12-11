import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import { loadProjectDocument, saveProjectDocument, updateProject } from '../lib/projects';
import { saveProjectVersion } from '../lib/studioDb';
import { getAaPanelConfig, uploadFileToAaPanel } from '../lib/aapanelStorage';
import { useAuth } from '../lib/auth';
import { EditorToolbar } from '../components/editor/EditorToolbar';
import { LeftAssetPanel } from '../components/editor/LeftAssetPanel';
import { Viewport3D } from '../components/editor/Viewport3D';
import { RightInspector } from '../components/editor/RightInspector';
import { BottomTimelineBar } from '../components/editor/BottomTimelineBar';
import { PromptCommandBar } from '../components/editor/PromptCommandBar';

const AIDirectorModal = lazy(() =>
  import('../components/editor/AIDirectorModal').then((m) => ({ default: m.AIDirectorModal })),
);
const ExportModal = lazy(() =>
  import('../components/editor/ExportModal').then((m) => ({ default: m.ExportModal })),
);
const VersionHistoryModal = lazy(() =>
  import('../components/editor/VersionHistoryModal').then((m) => ({ default: m.VersionHistoryModal })),
);

export default function EditorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modal, setModal] = useState<'ai' | 'export' | 'history' | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'viewport' | 'assets' | 'inspector'>('viewport');

  const {
    initProject, projectId, projectTitle, doc, dirty, selectedId, isPreview, isPlaying,
    setSaveStatus, markSaved, undo, redo, deleteObject, setTransformMode, setIsPlaying,
  } = useEditorStore();

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setLoadError(null);
    loadProjectDocument(id)
      .then((p) => {
        if (!active) return;
        initProject(p.id, p.title, p.document);
        setLoading(false);
      })
      .catch((e) => {
        if (!active) return;
        setLoadError(e instanceof Error ? e.message : 'Project not found or access denied.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, initProject]);

  const handleSave = useCallback(async () => {
    if (!projectId) return;
    setSaveStatus('saving');
    try {
      // Strip transient blob: URLs before persisting to cloud JSON
      const cleanDoc = {
        ...doc,
        scenes: doc.scenes.map((s) => ({
          ...s,
          objects: s.objects.map((o) =>
            o.modelUrl?.startsWith('blob:') ? { ...o, modelUrl: undefined } : o,
          ),
        })),
      };
      await saveProjectDocument(projectId, projectTitle, cleanDoc);
      saveProjectVersion(projectId, projectTitle, cleanDoc).catch(() => {});
      if (getAaPanelConfig().configured) {
        const canvas = document.querySelector('canvas');
        if (canvas && typeof canvas.toBlob === 'function') {
          canvas.toBlob(async (blob) => {
            if (!blob) return;
            const res = await uploadFileToAaPanel(blob, 'thumbnails', user?.id ?? 'anonymous', `${projectId}.webp`);
            if (res.storedOn === 'aapanel') {
              updateProject(projectId, { thumbnail_path: res.url }).catch(() => {});
            }
          }, 'image/webp', 0.7);
        }
      }
      markSaved();
    } catch (e) {
      setSaveStatus('error', e instanceof Error ? e.message : 'Save failed');
    }
  }, [projectId, projectTitle, doc, setSaveStatus, markSaved]);

  // Debounced cloud autosave (2 seconds after last edit)
  useEffect(() => {
    if (!dirty || loading) return;
    const t = setTimeout(() => {
      handleSave();
    }, 2000);
    return () => clearTimeout(t);
  }, [dirty, loading, handleSave]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying(!isPlaying);
        return;
      }
      if (e.key.toLowerCase() === 'w') setTransformMode('translate');
      else if (e.key.toLowerCase() === 'e') setTransformMode('rotate');
      else if (e.key.toLowerCase() === 'r') setTransformMode('scale');
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        deleteObject(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, undo, redo, setTransformMode, deleteObject, selectedId, isPlaying, setIsPlaying]);

  if (loading) {
    return (
      <div className="grid h-screen place-items-center bg-navy-950 text-slate-300">
        <div className="flex items-center gap-2"><Loader2 className="animate-spin text-accent-soft" /> Loading 3D Studio…</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="grid h-screen place-items-center bg-navy-950 p-4">
        <div className="card max-w-md p-6 text-center">
          <AlertTriangle className="mx-auto text-amber-400" size={32} />
          <h1 className="mt-3 text-lg font-semibold text-white">Could not open project</h1>
          <p className="mt-1 text-sm text-slate-400">{loadError}</p>
          <Link to="/app" className="btn-primary mt-5">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-navy-950">
      <EditorToolbar onSave={handleSave} onOpenModal={setModal} />
      {!isPreview && <PromptCommandBar />}

      {!isPreview && (
        <div className="flex border-b border-white/10 bg-navy-900/90 px-2 py-1 lg:hidden">
          {([
            { id: 'viewport', label: '3D Viewport' },
            { id: 'assets', label: 'Assets & Chars' },
            { id: 'inspector', label: 'Inspector' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobilePanel(tab.id)}
              className={`flex-1 rounded-md py-1 text-xs font-medium transition ${
                mobilePanel === tab.id ? 'bg-accent text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {!isPreview && (
          <div className={`${mobilePanel === 'assets' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto`}>
            <LeftAssetPanel />
          </div>
        )}
        <main className={`${isPreview || mobilePanel === 'viewport' ? 'flex' : 'hidden'} min-w-0 flex-1 lg:flex`}>
          <Viewport3D />
        </main>
        {!isPreview && (
          <div className={`${mobilePanel === 'inspector' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto`}>
            <RightInspector />
          </div>
        )}
      </div>

      {!isPreview && <BottomTimelineBar />}

      {modal && (
        <Suspense fallback={null}>
          {modal === 'ai' && <AIDirectorModal onClose={() => setModal(null)} />}
          {modal === 'export' && <ExportModal onClose={() => setModal(null)} />}
          {modal === 'history' && <VersionHistoryModal onClose={() => setModal(null)} />}
        </Suspense>
      )}
    </div>
  );
}
