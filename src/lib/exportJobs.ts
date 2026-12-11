import { isSupabaseConfigured, supabase } from './supabase';

export type ExportJobStatus = 'queued' | 'rendering' | 'done' | 'failed';

export interface ExportJob {
  id: string;
  user_id: string;
  project_id: string;
  status: ExportJobStatus;
  format: 'webm' | 'mp4';
  width: number | null;
  height: number | null;
  fps: number | null;
  output_path: string | null;
  error: string | null;
  created_at: string;
  updated_at?: string;
}

export interface RecordExportJobInput {
  userId: string;
  projectId: string;
  status: ExportJobStatus;
  format: 'webm' | 'mp4';
  width?: number;
  height?: number;
  fps?: number;
  outputPath?: string | null;
  error?: string | null;
}

const LS_EXPORT_JOBS_KEY = 'ces_export_jobs_history';
let memoryJobs: ExportJob[] = [];

function readLocalJobs(): ExportJob[] {
  if (typeof window === 'undefined') return [...memoryJobs];
  try {
    const raw = window.localStorage.getItem(LS_EXPORT_JOBS_KEY);
    return raw ? (JSON.parse(raw) as ExportJob[]) : [];
  } catch {
    return [];
  }
}

function writeLocalJobs(jobs: ExportJob[]): void {
  const trimmed = jobs.slice(0, 30);
  memoryJobs = trimmed;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_EXPORT_JOBS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Records a completed or failed browser render into `export_jobs` (Supabase when configured)
 * and mirrors to local history so Export Manager works seamlessly offline or in demo mode.
 */
export async function recordExportJob(input: RecordExportJobInput): Promise<ExportJob> {
  const now = new Date().toISOString();
  const localEntry: ExportJob = {
    id: crypto.randomUUID(),
    user_id: input.userId,
    project_id: input.projectId,
    status: input.status,
    format: input.format,
    width: input.width ?? null,
    height: input.height ?? null,
    fps: input.fps ?? null,
    output_path: input.outputPath ?? null,
    error: input.error ?? null,
    created_at: now,
    updated_at: now,
  };

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('export_jobs')
        .insert({
          user_id: input.userId,
          project_id: input.projectId,
          status: input.status,
          format: input.format,
          width: input.width ?? null,
          height: input.height ?? null,
          fps: input.fps ?? null,
          output_path: input.outputPath ?? null,
          error: input.error ?? null,
        })
        .select('*')
        .single();
      if (!error && data) {
        const row = data as ExportJob;
        writeLocalJobs([row, ...readLocalJobs().filter((j) => j.id !== row.id)]);
        return row;
      }
    } catch {
      // Fall back to local history on network/RLS failure
    }
  }

  writeLocalJobs([localEntry, ...readLocalJobs()]);
  return localEntry;
}

/**
 * Lists recent export jobs for a project (or all projects for the current user).
 */
export async function listExportJobs(projectId?: string): Promise<ExportJob[]> {
  if (isSupabaseConfigured) {
    try {
      let query = supabase
        .from('export_jobs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);
      if (projectId) query = query.eq('project_id', projectId);
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return data as ExportJob[];
      }
    } catch {
      // Fall through to local history
    }
  }

  const local = readLocalJobs();
  return projectId ? local.filter((j) => j.project_id === projectId) : local;
}

export function clearLocalExportJobs(): void {
  memoryJobs = [];
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(LS_EXPORT_JOBS_KEY);
  }
}
