import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FolderOpen, Film, User, Boxes, LayoutTemplate, Settings, LogOut,
  Plus, Loader2, Copy, Trash2, Pencil, Clapperboard, AlertTriangle, Check, ShieldCheck,
  Layers, Activity, Mic, Music, Video, Download, History, Coins,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { PromptVideoWizard } from '../components/PromptVideoWizard';
import { useAuth } from '../lib/auth';
import { useEditorStore } from '../lib/editorStore';
import { supabase } from '../lib/supabase';
import {
  createProject, deleteProject, duplicateProject, listProjects, saveProjectDocument, updateProject, type Project,
} from '../lib/projects';
import {
  getAllProjectFoldersLocal, listProjectVersions, setProjectFolderLocal, type ProjectVersionEntry,
} from '../lib/studioDb';
import { deleteAaPanelFile, listUserExportedMedia, type AaPanelFileEntry } from '../lib/aapanelStorage';
import { generateStoryboardFromScript, storyboardToScenes } from '../lib/aiDirector';
import { generateMouthFrames } from '../lib/voiceAndLipSync';
import { getSocialAccounts, saveSocialAccount, SOCIAL_PLATFORMS } from '../lib/socialPublish';
import {
  ADMIN_SESSION_KEY,
  CREDIT_TOPUP_PACK,
  fetchUserCredits,
  openPaystackCheckout,
  PRICING_PLANS,
} from '../lib/credits';

const nav = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/projects', label: 'My Projects', icon: FolderOpen },
  { to: '/app/characters', label: 'Character Studio', icon: User },
  { to: '/app/assets', label: 'Asset Library', icon: Boxes },
  { to: '/app/scenes', label: 'Scene Manager', icon: Layers },
  { to: '/app/animations', label: 'Animation Studio', icon: Activity },
  { to: '/app/voice', label: 'Voice Studio', icon: Mic },
  { to: '/app/sound', label: 'Sound Studio', icon: Music },
  { to: '/app/editor', label: 'Video Editor', icon: Video },
  { to: '/app/export', label: 'Export Manager', icon: Download },
  { to: '/app/templates', label: 'Templates', icon: LayoutTemplate },
  { to: '/app/videos', label: 'My Videos', icon: Film },
  { to: '/app/billing', label: 'Credits & Plans', icon: Coins },
  { to: '/app/settings', label: 'Settings', icon: Settings },
  { to: '/app/admin', label: 'Admin & Env', icon: ShieldCheck },
];

export function DashboardLayout() {
  const { user } = useAuth();
  const go = useNavigate();
  const [creditInfo, setCreditInfo] = useState<{ credits: number; unlimited: boolean }>({ credits: 100, unlimited: false });

  useEffect(() => {
    fetchUserCredits(user?.email, user?.id).then((res) => setCreditInfo({ credits: res.credits, unlimited: res.unlimited }));
  }, [user?.email, user?.id]);

  const logout = async () => {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    await supabase.auth.signOut().catch(() => {});
    go('/');
  };
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="glass-bar border-b border-white/15 p-4 md:w-64 md:border-b-0 md:border-r">
        <Logo to="/app" />
        <Link
          to="/app/billing"
          className="mt-4 flex items-center justify-between rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 hover:border-amber-400"
        >
          <span className="flex items-center gap-1.5 font-semibold">
            <Coins size={14} className="text-amber-300" />
            {creditInfo.unlimited ? 'Admin Unlimited' : `${creditInfo.credits.toLocaleString()} Credits`}
          </span>
          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
            {creditInfo.unlimited ? 'PRO' : '+ Top Up'}
          </span>
        </Link>
        <nav className="mt-4 flex gap-1 overflow-x-auto md:mt-8 md:flex-col" aria-label="Dashboard">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-accent/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
              <Icon size={16} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-6 hidden border-t border-white/10 pt-4 text-xs text-slate-500 md:block">
          <p className="truncate">{user?.email}</p>
          <button onClick={logout} className="mt-2 flex items-center gap-2 text-slate-400 hover:text-white"><LogOut size={14} />Log out</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 bg-navy-950 p-5 md:p-8"><Outlet /></main>
    </div>
  );
}

function StatusBadge({ s }: { s: Project['video_status'] }) {
  const map = { none: 'No video yet', rendering: 'Rendering', ready: 'Video ready', failed: 'Render failed' } as const;
  return <span className="rounded bg-white/5 px-2 py-0.5 text-xs text-slate-400">{map[s]}</span>;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="card w-full max-w-md bg-navy-800 p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-4 text-lg font-semibold text-white">{title}</h2>{children}
      </div>
    </div>
  );
}

function useProjects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string>();
  const reload = useCallback(async () => {
    try { setProjects(await listProjects()); setError(undefined); }
    catch (e) { setError(e instanceof Error ? e.message : 'Failed to load projects'); setProjects([]); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { projects, error, reload };
}

function ProjectCard({ p, folder, onFolderChange, onChanged }: { p: Project; folder?: string; onFolderChange?: (folder: string) => void; onChanged: () => void }) {
  const { user } = useAuth();
  const [modal, setModal] = useState<'rename' | 'delete' | 'versions' | null>(null);
  const [title, setTitle] = useState(p.title);
  const [versions, setVersions] = useState<ProjectVersionEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr(undefined);
    try { await fn(); setModal(null); onChanged(); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed'); }
    finally { setBusy(false); }
  };
  const openVersions = async () => {
    setVersions(await listProjectVersions(p.id));
    setModal('versions');
  };
  return (
    <div className="card overflow-hidden">
      <Link to={`/app/project/${p.id}`} className="grid aspect-video place-items-center overflow-hidden bg-gradient-to-br from-navy-700 to-navy-900 text-slate-500" aria-label={`Open ${p.title}`}>
        {p.thumbnail_path?.startsWith('http') ? (
          <img src={p.thumbnail_path} alt={p.title} className="h-full w-full object-cover" />
        ) : (
          <Clapperboard />
        )}
      </Link>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/app/project/${p.id}`} className="truncate font-semibold text-white hover:text-accent-soft">{p.title}</Link>
          <StatusBadge s={p.video_status} />
        </div>
        {p.description && <p className="mt-1 line-clamp-2 text-sm text-slate-400">{p.description}</p>}
        <dl className="mt-3 grid grid-cols-2 gap-1 text-xs text-slate-500">
          <dt>Scenes</dt><dd className="text-right text-slate-300">{p.scene_count}</dd>
          <dt>Created</dt><dd className="text-right text-slate-300">{new Date(p.created_at).toLocaleDateString()}</dd>
          <dt>Modified</dt><dd className="text-right text-slate-300">{new Date(p.updated_at).toLocaleString()}</dd>
        </dl>
        {err && !modal && <p role="alert" className="mt-2 text-xs text-red-300">{err}</p>}
        <div className="mt-4 flex gap-1.5">
          <Link to={`/app/project/${p.id}`} className="btn-primary flex-1 !py-1.5">Open</Link>
          <button title="Rename" aria-label="Rename" className="btn-secondary !px-2 !py-1.5" onClick={() => { setTitle(p.title); setModal('rename'); }}><Pencil size={14} /></button>
          <button title="Version History" aria-label="Version History" className="btn-secondary !px-2 !py-1.5" onClick={openVersions}><History size={14} /></button>
          <button title="Duplicate" aria-label="Duplicate" disabled={busy} className="btn-secondary !px-2 !py-1.5" onClick={() => run(() => duplicateProject(user!.id, p.id))}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />}</button>
          <button title="Delete" aria-label="Delete" className="btn-secondary !px-2 !py-1.5 hover:!bg-red-500/20" onClick={() => setModal('delete')}><Trash2 size={14} /></button>
        </div>
        {onFolderChange && (
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-400">
            <span>Folder:</span>
            <input
              type="text"
              placeholder="Unfiled"
              defaultValue={folder ?? ''}
              onBlur={(e) => onFolderChange(e.target.value.trim())}
              className="w-full rounded border border-white/10 bg-navy-900 px-2 py-0.5 text-slate-200 focus:border-accent focus:outline-none"
            />
          </div>
        )}
      </div>
      {modal === 'versions' && (
        <Modal title="Version History" onClose={() => setModal(null)}>
          {versions.length === 0 ? (
            <p className="text-sm text-slate-400">No local snapshots saved yet. Save the project in the editor to record snapshots.</p>
          ) : (
            <ul className="max-h-60 space-y-2 overflow-y-auto">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-navy-900 p-2.5 text-xs">
                  <div>
                    <p className="font-medium text-white">{v.title}</p>
                    <p className="text-slate-400">{new Date(v.savedAt).toLocaleString()} · {v.doc.scenes.length} scene(s)</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => saveProjectDocument(p.id, v.title, v.doc))}
                    className="btn-primary !px-2.5 !py-1 text-xs"
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex justify-end">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>Close</button>
          </div>
        </Modal>
      )}
      {modal === 'rename' && (
        <Modal title="Rename project" onClose={() => setModal(null)}>
          <form onSubmit={(e) => { e.preventDefault(); run(() => updateProject(p.id, { title: title.trim() || p.title })); }}>
            <input autoFocus className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} aria-label="Project title" />
            {err && <p role="alert" className="mt-2 text-sm text-red-300">{err}</p>}
            <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary" disabled={busy}>Save</button></div>
          </form>
        </Modal>
      )}
      {modal === 'delete' && (
        <Modal title="Delete project?" onClose={() => setModal(null)}>
          <p className="text-sm text-slate-400">“{p.title}” and its scenes will be permanently deleted. This cannot be undone.</p>
          {err && <p role="alert" className="mt-2 text-sm text-red-300">{err}</p>}
          <div className="mt-4 flex justify-end gap-2"><button className="btn-secondary" onClick={() => setModal(null)}>Cancel</button><button className="btn-danger" disabled={busy} onClick={() => run(() => deleteProject(p.id))}>Delete</button></div>
        </Modal>
      )}
    </div>
  );
}

function NewProjectButton({ onCreated }: { onCreated?: () => void }) {
  const { user } = useAuth();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  return (<>
    <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} />Create New Project</button>
    {open && (
      <Modal title="New project" onClose={() => setOpen(false)}>
        <form onSubmit={async (e) => {
          e.preventDefault(); const fd = new FormData(e.currentTarget); setBusy(true); setErr(undefined);
          try { const p = await createProject(user!.id, String(fd.get('title')), String(fd.get('desc'))); onCreated?.(); go(`/app/project/${p.id}`); }
          catch (er) { setErr(er instanceof Error ? er.message : 'Failed to create'); setBusy(false); }
        }} className="space-y-3">
          <div><label className="label" htmlFor="t">Title</label><input id="t" name="title" autoFocus required maxLength={120} className="input" /></div>
          <div><label className="label" htmlFor="d">Description (optional)</label><textarea id="d" name="desc" maxLength={1000} rows={3} className="input" /></div>
          {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}Create</button></div>
        </form>
      </Modal>
    )}
  </>);
}

function Grid({ projects, reload }: { projects: Project[]; reload: () => void }) {
  return <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{projects.map((p) => <ProjectCard key={p.id} p={p} onChanged={reload} />)}</div>;
}

function Empty({ icon: Icon, title, text, action }: { icon: typeof Film; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="card grid place-items-center p-12 text-center">
      <Icon className="text-slate-500" size={36} />
      <h3 className="mt-3 font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-400">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const ErrorBox = ({ msg }: { msg: string }) => (
  <p role="alert" className="mb-4 flex gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-300"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{msg} — did you run the database migration?</p>
);

export function DashboardHome() {
  const { user } = useAuth();
  const { projects, error, reload } = useProjects();
  const name = (user?.user_metadata?.display_name as string | undefined) ?? user?.email?.split('@')[0];
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold text-white">Welcome, {name} 👋</h1><p className="text-slate-400">Start with a simple prompt or pick up where you left off.</p></div>
        <NewProjectButton onCreated={reload} />
      </div>
      <PromptVideoWizard />
      <h2 className="mb-4 mt-4 font-semibold text-white">Recent Projects</h2>
      {error && <ErrorBox msg={error} />}
      {!projects ? <Loader2 className="animate-spin text-accent-soft" /> :
        projects.length === 0 && !error ? <Empty icon={FolderOpen} title="No projects yet" text="Create your first project to get started." /> :
        <Grid projects={projects.slice(0, 6)} reload={reload} />}
    </div>
  );
}

export function ProjectsPage() {
  const { projects, error, reload } = useProjects();
  const [folders, setFolders] = useState<Record<string, string>>({});
  const [activeFolder, setActiveFolder] = useState<string>('All');

  useEffect(() => {
    getAllProjectFoldersLocal().then(setFolders);
  }, [projects]);

  const folderNames = ['All', ...Array.from(new Set(Object.values(folders).filter(Boolean)))];
  const visible = (projects ?? []).filter((p) => activeFolder === 'All' || (folders[p.id] || '') === activeFolder);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">My Projects</h1>
        <NewProjectButton onCreated={reload} />
      </div>
      {folderNames.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {folderNames.map((fn) => (
            <button
              key={fn}
              type="button"
              onClick={() => setActiveFolder(fn)}
              className={`rounded-lg px-3 py-1 text-xs ${activeFolder === fn ? 'bg-accent text-white' : 'bg-white/5 text-slate-300'}`}
            >
              {fn}
            </button>
          ))}
        </div>
      )}
      {error && <ErrorBox msg={error} />}
      {!projects ? <Loader2 className="animate-spin text-accent-soft" /> :
        visible.length === 0 && !error ? <Empty icon={FolderOpen} title="No projects yet" text="Create your first project to get started." /> :
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <ProjectCard
              key={p.id}
              p={p}
              folder={folders[p.id]}
              onFolderChange={async (f) => {
                await setProjectFolderLocal(p.id, f);
                setFolders(await getAllProjectFoldersLocal());
              }}
              onChanged={reload}
            />
          ))}
        </div>}
    </div>
  );
}

export function VideosPage() {
  const { user } = useAuth();
  const { projects, error } = useProjects();
  const [exportedFiles, setExportedFiles] = useState<AaPanelFileEntry[]>([]);
  const ready = projects?.filter((p) => p.video_status === 'ready') ?? [];

  const reloadExports = () => {
    if (!user) return;
    listUserExportedMedia(user.id).then(setExportedFiles).catch(() => {});
  };

  useEffect(() => {
    reloadExports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-bold text-white">My Videos &amp; Exported Media</h1>
      {error && <ErrorBox msg={error} />}

      {exportedFiles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-soft">
            Saved in /exported/{user?.id}
          </h2>
          <ul className="space-y-2">
            {exportedFiles.map((f) => (
              <li key={f.path} className="card flex flex-wrap items-center justify-between gap-2 p-4 text-white">
                <div className="min-w-0">
                  <p className="truncate font-medium">{f.name}</p>
                  <p className="text-xs text-slate-400">
                    /{f.path} · {(f.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
                <div className="flex gap-2">
                  <a href={`${f.url}?download=1`} download={f.name} className="btn-primary !py-1 text-xs">
                    <Download size={14} /> Download
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAaPanelFile(f.path);
                      reloadExports();
                    }}
                    className="btn-secondary !py-1 text-xs hover:!bg-red-500/20"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!projects ? <Loader2 className="animate-spin text-accent-soft" /> : ready.length === 0 && exportedFiles.length === 0
        ? <Empty icon={Film} title="No exported videos yet" text="Open any project in the 3D Editor and click Export to render WebM/MP4 video in your browser." />
        : ready.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Rendered Projects</h2>
            <ul className="space-y-2">{ready.map((p) => <li key={p.id} className="card flex items-center justify-between p-4 text-white"><span>{p.title}</span><Link to={`/app/project/${p.id}`} className="btn-secondary !py-1 text-xs">Open Editor</Link></li>)}</ul>
          </section>
        )}
    </div>
  );
}

export function LibraryPage({ table, title, icon, note }: { table: 'characters' | 'environments' | 'project_assets'; title: string; icon: typeof Film; note: string }) {
  const [rows, setRows] = useState<{ id: string; name: string; created_at: string }[] | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    supabase.from(table).select('id,name,created_at').order('created_at', { ascending: false })
      .then(({ data, error }) => { if (error) setError(error.message); setRows(data ?? []); });
  }, [table]);
  return (
    <div className="mx-auto max-w-6xl"><h1 className="mb-6 text-2xl font-bold text-white">{title}</h1>
      {error && <ErrorBox msg={error} />}
      {!rows ? <Loader2 className="animate-spin text-accent-soft" /> : rows.length === 0
        ? <Empty icon={icon} title={`No ${title.replace('My ', '').toLowerCase()} yet`} text={note} />
        : <ul className="space-y-2">{rows.map((r) => <li key={r.id} className="card flex justify-between p-4 text-white">{r.name}<span className="text-xs text-slate-500">{new Date(r.created_at).toLocaleDateString()}</span></li>)}</ul>}
    </div>
  );
}

const STARTER_TEMPLATES = [
  {
    title: 'Hospital Consultation (Sample Acceptance Video)',
    description: 'Complete 2-scene hospital story: Male Doctor in medical uniform, Female Patient, talking & reaction animations, phoneme lip-sync, and subtitles.',
    script: `Scene 1: Hospital\nDoctor: Hello Amara! Welcome to the clinic. Your test results look great today.\nPatient: Thank you Doctor! That is wonderful news.\n\nScene 2: Hospital\nDoctor: Remember to rest well and stay hydrated this week.`,
  },
  {
    title: 'Corporate Office Explainer',
    description: 'Two colleagues present a product update in a modern office with establishing and close-up shots.',
    script: `Scene 1: Modern Office\nCorporate: Welcome to our quarterly product update!\nOffice: Let us walk you through the three biggest improvements.\n\nScene 2: Modern Office\nCorporate: Everything runs right in the browser with zero setup.`,
  },
  {
    title: 'Classroom Lesson',
    description: 'A teacher explains a core concept to a student in a bright classroom.',
    script: `Scene 1: School Classroom\nTeacher: Today we are learning how 3D animation keyframes work.\nStudent: That looks awesome! Can we animate the camera too?`,
  },
  {
    title: 'Street Pitch',
    description: 'An energetic outdoor pitch on a city street with dynamic camera movement.',
    script: `Scene 1: City Street\nMale: Imagine turning any script into a 3D cartoon in minutes.\nFemale: Let us build the first scene together right now.`,
  },
  {
    title: 'Clinic Walkthrough',
    description: 'A friendly medical presenter greets a visitor in a hospital setting.',
    script: `Scene 1: Hospital\nMedical: Welcome! Here is how our new check-in workflow saves time.\nCustomer: That is super clear and easy to follow.`,
  },
];

export function TemplatesPage() {
  const { user } = useAuth();
  const go = useNavigate();
  const [creating, setCreating] = useState<string | null>(null);
  const [err, setErr] = useState<string>();

  const useTemplate = async (tpl: (typeof STARTER_TEMPLATES)[number]) => {
    if (!user) return;
    setCreating(tpl.title);
    setErr(undefined);
    try {
      const proj = await createProject(user.id, tpl.title, tpl.description);
      const storyboard = generateStoryboardFromScript(tpl.script);
      const scenes = storyboardToScenes(storyboard).map((sc) => ({
        ...sc,
        dialogueLines: (sc.dialogueLines ?? []).map((dl) => ({
          ...dl,
          mouthFrames: generateMouthFrames(dl.text, dl.duration),
        })),
        subtitles: (sc.dialogueLines ?? []).map((dl) => ({
          id: crypto.randomUUID(),
          text: `${dl.speaker}: ${dl.text}`,
          startTime: dl.startTime,
          endTime: dl.startTime + dl.duration,
        })),
      }));
      await saveProjectDocument(proj.id, proj.title, {
        schemaVersion: 2,
        activeSceneId: scenes[0].id,
        settings: { resolution: '1080p', aspectRatio: '16:9', fps: 30, quality: 'high' },
        scenes,
      });
      go(`/app/project/${proj.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create project from template');
      setCreating(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Starter Templates</h1>
          <p className="mt-1 text-sm text-slate-400">Pick a template to create a pre-populated 3D explainer project.</p>
        </div>
        <NewProjectButton />
      </div>
      {err && <ErrorBox msg={err} />}
      <div className="grid gap-5 sm:grid-cols-2">
        {STARTER_TEMPLATES.map((tpl) => (
          <div key={tpl.title} className="card flex flex-col justify-between p-5">
            <div>
              <h2 className="text-lg font-semibold text-white">{tpl.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{tpl.description}</p>
            </div>
            <button
              type="button"
              disabled={creating !== null}
              onClick={() => useTemplate(tpl)}
              className="btn-primary mt-4 w-full"
            >
              {creating === tpl.title ? <Loader2 size={16} className="animate-spin" /> : <LayoutTemplate size={16} />}
              Use Template
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [err, setErr] = useState<string>();
  const [socialAccounts, setSocialAccounts] = useState(() => getSocialAccounts());
  const [socialDrafts, setSocialDrafts] = useState<Record<string, { token: string; id: string }>>({});
  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle()
      .then(({ data }) => setName(data?.display_name ?? ''));
  }, [user]);
  const save = async () => {
    setState('saving');
    const { error } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', user!.id);
    await supabase.auth.updateUser({ data: { display_name: name.trim() } });
    if (error) { setErr(error.message); setState('error'); } else setState('saved');
  };
  return (
    <div className="mx-auto max-w-xl space-y-6"><h1 className="text-2xl font-bold text-white">Account Settings</h1>
      <div className="card space-y-4 p-6">
        <div><label className="label">Email</label><input className="input opacity-60" value={user?.email ?? ''} disabled /></div>
        <div><label className="label" htmlFor="dn">Display name</label><input id="dn" className="input" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setState('idle'); }} /></div>
        {state === 'error' && <p role="alert" className="text-sm text-red-300">{err}</p>}
        <button className="btn-primary" onClick={save} disabled={state === 'saving'}>{state === 'saving' ? <Loader2 size={16} className="animate-spin" /> : state === 'saved' ? <Check size={16} /> : null}{state === 'saved' ? 'Saved' : 'Save profile'}</button>
      </div>

      <div className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-semibold text-white">Connected Social Accounts</h2>
          <p className="text-xs text-slate-400">Connect OAuth tokens to publish compiled videos straight to YouTube Shorts, TikTok, Instagram, and Facebook.</p>
        </div>
        <div className="space-y-3">
          {SOCIAL_PLATFORMS.map((p) => {
            const connected = Boolean(socialAccounts[p.id]?.accessToken);
            const draft = socialDrafts[p.id] ?? { token: '', id: socialAccounts[p.id]?.accountId ?? '' };
            return (
              <div key={p.id} className="rounded-xl border border-white/10 bg-navy-900/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-white">{p.label}</span>
                  <span className={`text-xs ${connected ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {connected ? 'Connected' : 'Not connected'}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    placeholder="OAuth Access Token"
                    value={draft.token}
                    onChange={(e) => setSocialDrafts((prev) => ({ ...prev, [p.id]: { ...draft, token: e.target.value } }))}
                    className="input !py-1.5 text-xs"
                  />
                  <input
                    placeholder={p.idLabel}
                    value={draft.id}
                    onChange={(e) => setSocialDrafts((prev) => ({ ...prev, [p.id]: { ...draft, id: e.target.value } }))}
                    className="input !py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {connected && (
                    <button
                      type="button"
                      onClick={() => setSocialAccounts({ ...saveSocialAccount(p.id, null) })}
                      className="btn-secondary !py-1 text-xs text-red-300"
                    >
                      Disconnect
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const next = saveSocialAccount(p.id, { accessToken: draft.token, accountId: draft.id });
                      setSocialAccounts({ ...next });
                    }}
                    className="btn-primary !py-1 text-xs"
                  >
                    Save {p.shortLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function BillingPage() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(100);
  const [unlimited, setUnlimited] = useState(false);
  const [plan, setPlan] = useState('free');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = () => {
    fetchUserCredits(user?.email, user?.id).then((res) => {
      setBalance(res.credits);
      setUnlimited(res.unlimited);
      setPlan(res.plan);
    });
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email, user?.id]);

  const handlePay = (opts: { amountNgn: number; credits: number; planId?: 'free' | 'starter' | 'basic' | 'enterprise'; label: string }) => {
    setMsg(null);
    openPaystackCheckout({
      email: user?.email ?? 'user@cartoonexplainer.studio',
      userId: user?.id,
      amountNgn: opts.amountNgn,
      credits: opts.credits,
      planId: opts.planId,
      label: opts.label,
      onSuccess: (nextBal, ref) => {
        setBalance(nextBal);
        if (opts.planId) setPlan(opts.planId);
        setMsg({ ok: true, text: `Payment successful (Ref: ${ref})! Added ${opts.credits.toLocaleString()} credits.` });
      },
      onError: (err) => setMsg({ ok: false, text: err }),
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Credits &amp; Pro Plans</h1>
          <p className="text-sm text-slate-400">Exporting a 30-second video costs 100 credits. Pay securely with Paystack.</p>
        </div>
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-200">
          {unlimited ? 'Admin: Unlimited Credits' : `Balance: ${balance.toLocaleString()} Credits (${plan.toUpperCase()})`}
        </div>
      </div>

      {msg && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            msg.ok ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200' : 'border-red-400/30 bg-red-500/15 text-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="card flex flex-wrap items-center justify-between gap-4 border-amber-400/30 bg-amber-500/10 p-5">
        <div>
          <h2 className="text-base font-bold text-white">{CREDIT_TOPUP_PACK.name} — ₦{CREDIT_TOPUP_PACK.priceNgn.toLocaleString()}</h2>
          <p className="text-xs text-slate-300">{CREDIT_TOPUP_PACK.description}</p>
        </div>
        <button
          type="button"
          onClick={() =>
            handlePay({
              amountNgn: CREDIT_TOPUP_PACK.priceNgn,
              credits: CREDIT_TOPUP_PACK.credits,
              label: CREDIT_TOPUP_PACK.name,
            })
          }
          className="btn-primary text-xs"
        >
          Buy 600 Credits (₦1,000)
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PRICING_PLANS.map((p) => (
          <div key={p.id} className={`card flex flex-col justify-between p-5 ${p.popular ? 'border-indigo-400/60 bg-indigo-950/30' : ''}`}>
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">{p.name}</h3>
                {p.popular && <span className="rounded-full bg-indigo-500 px-2 py-0.5 text-[10px] font-semibold text-white">Popular</span>}
              </div>
              <p className="mt-1 text-xs text-slate-400">{p.tagline}</p>
              <p className="mt-4 text-2xl font-extrabold text-white">
                {p.priceNgn === 0 ? 'Free' : `₦${p.priceNgn.toLocaleString()}`}
              </p>
              <p className="text-xs font-semibold text-emerald-300">{p.credits.toLocaleString()} credits</p>
              <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-1.5">
                    <Check size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            {p.priceNgn === 0 ? (
              <span className="mt-5 block rounded-lg border border-white/10 py-2 text-center text-xs text-slate-400">
                Included on Signup
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handlePay({ amountNgn: p.priceNgn, credits: p.credits, planId: p.id, label: `${p.name} Plan` })}
                className="btn-primary mt-5 w-full justify-center text-xs"
              >
                Pay ₦{p.priceNgn.toLocaleString()} with Paystack
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
