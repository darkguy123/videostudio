import { isSupabaseConfigured, supabase } from './supabase';
import { isAdminUnlocked } from './credits';

const LOCAL_PROJECTS_KEY = 'ces_admin_local_projects';
type LocalProjectRecord = Project & { document: unknown };

function useLocalProjects(userId?: string): boolean {
  if (userId === 'admin-local') return true;
  if (isAdminUnlocked() && !isSupabaseConfigured) return true;
  return !isSupabaseConfigured && typeof window !== 'undefined' && isAdminUnlocked();
}

function readLocalProjects(): LocalProjectRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_PROJECTS_KEY);
    return raw ? (JSON.parse(raw) as LocalProjectRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProjects(items: LocalProjectRecord[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(items));
}

export type VideoStatus = 'none' | 'rendering' | 'ready' | 'failed';

export interface Project {
  id: string;
  title: string;
  description: string;
  thumbnail_path: string | null;
  scene_count: number;
  video_status: VideoStatus;
  created_at: string;
  updated_at: string;
}

const COLS = 'id,title,description,thumbnail_path,scene_count,video_status,created_at,updated_at';

export async function listProjects(): Promise<Project[]> {
  if (useLocalProjects()) {
    return readLocalProjects().map(({ document: _doc, ...p }) => p);
  }
  const { data, error } = await supabase.from('projects').select(COLS).order('updated_at', { ascending: false });
  if (error) throw error;
  return data as Project[];
}

export async function createProject(userId: string, title: string, description = ''): Promise<Project> {
  if (useLocalProjects(userId)) {
    const now = new Date().toISOString();
    const rec: LocalProjectRecord = {
      id: crypto.randomUUID(),
      title: title.trim() || 'Untitled project',
      description,
      thumbnail_path: null,
      scene_count: 1,
      video_status: 'none',
      created_at: now,
      updated_at: now,
      document: {},
    };
    const items = [rec, ...readLocalProjects()];
    writeLocalProjects(items);
    const { document: _doc, ...proj } = rec;
    return proj;
  }
  const { data, error } = await supabase
    .from('projects')
    .insert({ user_id: userId, title: title.trim() || 'Untitled project', description })
    .select(COLS).single();
  if (error) throw error;
  return data as Project;
}

export async function updateProject(
  id: string,
  patch: Partial<Pick<Project, 'title' | 'description' | 'video_status' | 'thumbnail_path'>>,
) {
  const { error } = await supabase.from('projects').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteProject(id: string) {
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw error;
}

export async function duplicateProject(userId: string, id: string): Promise<Project> {
  const { data: src, error } = await supabase.from('projects').select('*').eq('id', id).single();
  if (error) throw error;
  const { data: copy, error: e2 } = await supabase.from('projects').insert({
    user_id: userId, title: `${src.title} (copy)`.slice(0, 120), description: src.description,
    document: src.document, schema_version: src.schema_version, scene_count: src.scene_count,
  }).select(COLS).single();
  if (e2) throw e2;
  const { data: scenes } = await supabase.from('project_scenes').select('*').eq('project_id', id);
  if (scenes?.length) {
    await supabase.from('project_scenes').insert(scenes.map((s) => ({
      project_id: copy.id, user_id: userId, position: s.position, name: s.name,
      schema_version: s.schema_version, config: s.config,
    })));
  }
  return copy as Project;
}

export async function loadProjectDocument(id: string): Promise<{ id: string; title: string; document: unknown }> {
  if (useLocalProjects()) {
    const found = readLocalProjects().find((p) => p.id === id);
    if (!found) throw new Error('Local project not found');
    return { id: found.id, title: found.title, document: found.document };
  }
  const { data, error } = await supabase
    .from('projects')
    .select('id,title,document')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

export async function saveProjectDocument(
  id: string,
  title: string,
  document: { schemaVersion: number; activeSceneId?: string; settings?: unknown; characters?: unknown[]; scenes: unknown[] },
) {
  if (useLocalProjects()) {
    const items = readLocalProjects().map((p) =>
      p.id === id
        ? {
            ...p,
            title: title.trim() || 'Untitled project',
            document,
            scene_count: document.scenes.length,
            updated_at: new Date().toISOString(),
          }
        : p,
    );
    writeLocalProjects(items);
    return;
  }
  const { error } = await supabase
    .from('projects')
    .update({
      title: title.trim() || 'Untitled project',
      document,
      schema_version: document.schemaVersion,
      scene_count: document.scenes.length,
    })
    .eq('id', id);
  if (error) throw error;
}

