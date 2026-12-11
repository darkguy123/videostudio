import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, ExternalLink, Film, FolderKanban, RefreshCw, Trash2, XCircle } from 'lucide-react';
import { deleteProject, listProjects, type Project } from '../../lib/projects';
import { clearLocalExportJobs, listExportJobs, type ExportJob } from '../../lib/exportJobs';

export function AdminProjectsExportsTab() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [projs, expJobs] = await Promise.all([
        listProjects().catch(() => [] as Project[]),
        listExportJobs().catch(() => [] as ExportJob[]),
      ]);
      setProjects(projs);
      setJobs(expJobs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const handleDeleteProject = async (id: string, title: string) => {
    if (!window.confirm(`Delete project "${title}"? This cannot be undone.`)) return;
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Projects Manager */}
      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <FolderKanban size={18} className="text-indigo-400" />
              <h2 className="text-lg font-semibold text-white">Studio Projects ({projects.length})</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Inspect, open in the 3D Editor, or delete projects across the active workspace.
            </p>
          </div>
          <button type="button" onClick={refreshAll} disabled={loading} className="btn-secondary !py-1.5 text-xs">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {projects.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-navy-900/60 p-4 text-xs text-slate-400">
            No projects found yet. Create a project from the Dashboard or Prompt-to-Video Wizard.
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-navy-900/80 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Updated</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {projects.map((proj) => (
                  <tr key={proj.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-medium text-white">{proj.title}</td>
                    <td className="px-3 py-2 text-slate-400">{new Date(proj.updated_at).toLocaleString()}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link to={`/app/project/${proj.id}`} className="inline-flex items-center gap-1 rounded px-2 py-1 text-indigo-300 hover:bg-indigo-500/20">
                          <ExternalLink size={12} /> Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(proj.id, proj.title)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-red-300 hover:bg-red-500/20"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Export Jobs History */}
      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Film size={18} className="text-fuchsia-400" />
              <h2 className="text-lg font-semibold text-white">Export Jobs &amp; Render History ({jobs.length})</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Monitor all completed and failed video renders across projects.
            </p>
          </div>
          {jobs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearLocalExportJobs();
                refreshAll();
              }}
              className="btn-secondary !py-1.5 text-xs text-red-300 hover:!bg-red-500/20"
            >
              <Trash2 size={13} /> Clear Local History
            </button>
          )}
        </div>

        {jobs.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-navy-900/60 p-4 text-xs text-slate-400">
            No export jobs recorded yet.
          </p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
            {jobs.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-navy-900/60 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  {job.status === 'done' ? (
                    <CheckCircle2 size={14} className="text-emerald-400" />
                  ) : (
                    <XCircle size={14} className="text-red-400" />
                  )}
                  <span className="font-semibold uppercase text-white">{job.format}</span>
                  <span className="text-slate-400">
                    {job.width && job.height ? `${job.width}×${job.height}` : 'Default'} · {job.fps ?? 30} FPS
                  </span>
                  {job.error && <span className="text-red-300">— {job.error}</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">{new Date(job.created_at).toLocaleString()}</span>
                  {job.output_path && (
                    <a href={`${job.output_path}?download=1`} download className="btn-secondary !px-2.5 !py-1 text-[11px]">
                      <Download size={12} /> Download
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
