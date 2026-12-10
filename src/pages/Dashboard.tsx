import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FolderOpen, Film, User, Building2, Boxes, LayoutTemplate, Settings, LogOut,
  Plus, Loader2, Copy, Trash2, Pencil, Clapperboard, AlertTriangle, Check, ShieldCheck,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import {
  createProject, deleteProject, duplicateProject, listProjects, updateProject, type Project,
} from '../lib/projects';

const nav = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/projects', label: 'Projects', icon: FolderOpen },
  { to: '/app/videos', label: 'My Videos', icon: Film },
  { to: '/app/characters', label: 'My Characters', icon: User },
  { to: '/app/environments', label: 'My Environments', icon: Building2 },
  { to: '/app/assets', label: 'My Assets', icon: Boxes },
  { to: '/app/templates', label: 'Templates', icon: LayoutTemplate },
  { to: '/app/settings', label: 'Account Settings', icon: Settings },
  { to: '/app/admin', label: 'Admin & Env', icon: ShieldCheck },
];

export function DashboardLayout() {
  const { user } = useAuth();
  const go = useNavigate();
  const logout = async () => { await supabase.auth.signOut(); go('/'); };
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="glass-bar border-b border-white/15 p-4 md:w-64 md:border-b-0 md:border-r">
        <Logo to="/app" />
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

function ProjectCard({ p, onChanged }: { p: Project; onChanged: () => void }) {
  const { user } = useAuth();
  const [modal, setModal] = useState<'rename' | 'delete' | null>(null);
  const [title, setTitle] = useState(p.title);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr(undefined);
    try { await fn(); setModal(null); onChanged(); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed'); }
    finally { setBusy(false); }
  };
  return (
    <div className="card overflow-hidden">
      <Link to={`/app/project/${p.id}`} className="grid aspect-video place-items-center bg-gradient-to-br from-navy-700 to-navy-900 text-slate-500" aria-label={`Open ${p.title}`}>
        <Clapperboard />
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
        <div className="mt-4 flex gap-2">
          <Link to={`/app/project/${p.id}`} className="btn-primary flex-1 !py-1.5">Open</Link>
          <button title="Rename" aria-label="Rename" className="btn-secondary !px-2.5 !py-1.5" onClick={() => { setTitle(p.title); setModal('rename'); }}><Pencil size={14} /></button>
          <button title="Duplicate" aria-label="Duplicate" disabled={busy} className="btn-secondary !px-2.5 !py-1.5" onClick={() => run(() => duplicateProject(user!.id, p.id))}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />}</button>
          <button title="Delete" aria-label="Delete" className="btn-secondary !px-2.5 !py-1.5 hover:!bg-red-500/20" onClick={() => setModal('delete')}><Trash2 size={14} /></button>
        </div>
      </div>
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold text-white">Welcome, {name} 👋</h1><p className="text-slate-400">Pick up where you left off or start something new.</p></div>
        <NewProjectButton onCreated={reload} />
      </div>
      <h2 className="mb-4 mt-10 font-semibold text-white">Recent Projects</h2>
      {error && <ErrorBox msg={error} />}
      {!projects ? <Loader2 className="animate-spin text-accent-soft" /> :
        projects.length === 0 && !error ? <Empty icon={FolderOpen} title="No projects yet" text="Create your first project to get started." /> :
        <Grid projects={projects.slice(0, 6)} reload={reload} />}
    </div>
  );
}

export function ProjectsPage() {
  const { projects, error, reload } = useProjects();
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-center justify-between"><h1 className="text-2xl font-bold text-white">Projects</h1><NewProjectButton onCreated={reload} /></div>
      {error && <ErrorBox msg={error} />}
      {!projects ? <Loader2 className="animate-spin text-accent-soft" /> :
        projects.length === 0 && !error ? <Empty icon={FolderOpen} title="No projects yet" text="Create your first project to get started." /> :
        <Grid projects={projects} reload={reload} />}
    </div>
  );
}

export function VideosPage() {
  const { projects, error } = useProjects();
  const ready = projects?.filter((p) => p.video_status === 'ready') ?? [];
  return (
    <div className="mx-auto max-w-6xl"><h1 className="mb-6 text-2xl font-bold text-white">My Videos</h1>
      {error && <ErrorBox msg={error} />}
      {!projects ? <Loader2 className="animate-spin text-accent-soft" /> : ready.length === 0
        ? <Empty icon={Film} title="No exported videos yet" text="Video export is planned for Milestone 6. Finished videos will be listed here." />
        : <ul className="space-y-2">{ready.map((p) => <li key={p.id} className="card p-4 text-white">{p.title}</li>)}</ul>}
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

export function TemplatesPage() {
  return (
    <div className="mx-auto max-w-6xl"><h1 className="mb-6 text-2xl font-bold text-white">Templates</h1>
      <Empty icon={LayoutTemplate} title="Templates are coming" text="Scene templates arrive together with the AI Director (Milestone 4). For now, start from a blank project." action={<NewProjectButton />} />
    </div>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [err, setErr] = useState<string>();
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
    <div className="mx-auto max-w-xl"><h1 className="mb-6 text-2xl font-bold text-white">Account Settings</h1>
      <div className="card space-y-4 p-6">
        <div><label className="label">Email</label><input className="input opacity-60" value={user?.email ?? ''} disabled /></div>
        <div><label className="label" htmlFor="dn">Display name</label><input id="dn" className="input" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setState('idle'); }} /></div>
        {state === 'error' && <p role="alert" className="text-sm text-red-300">{err}</p>}
        <button className="btn-primary" onClick={save} disabled={state === 'saving'}>{state === 'saving' ? <Loader2 size={16} className="animate-spin" /> : state === 'saved' ? <Check size={16} /> : null}{state === 'saved' ? 'Saved' : 'Save profile'}</button>
      </div>
    </div>
  );
}
