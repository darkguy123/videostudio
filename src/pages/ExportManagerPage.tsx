import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Download, Film, Settings2, XCircle } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import { listExportJobs, type ExportJob } from '../lib/exportJobs';
import type { AspectRatio, ProjectFPS, ProjectResolution } from '../lib/editorTypes';

export default function ExportManagerPage() {
  const { projectId, projectTitle, doc, updateProjectSettings } = useEditorStore();
  const settings = doc.settings ?? { resolution: '1080p', aspectRatio: '16:9', fps: 30, quality: 'high' };
  const totalDuration = doc.scenes.reduce((sum, s) => sum + s.duration, 0);
  const [jobs, setJobs] = useState<ExportJob[]>([]);

  useEffect(() => {
    if (!projectId) return;
    listExportJobs(projectId).then(setJobs).catch(() => {});
  }, [projectId]);

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <Film className="mx-auto mb-3 text-accent-soft" size={36} />
        <h1 className="text-2xl font-bold text-white">Export Manager</h1>
        <p className="mt-2 text-sm text-slate-400">Open a project first to configure resolution, aspect ratio, FPS, and render video.</p>
        <Link to="/app/projects" className="btn-primary mt-5 inline-flex">Go to My Projects</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Export Manager</h1>
          <p className="text-sm text-slate-400">Configure project output settings for {projectTitle} ({doc.scenes.length} scenes · {totalDuration}s).</p>
        </div>
        <Link to={`/app/project/${projectId}`} className="btn-primary text-xs">
          <Film size={14} /> Open Editor &amp; Render Video
        </Link>
      </div>

      <div className="card space-y-5 p-6 text-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Settings2 size={16} className="text-accent-soft" /> Project Video Configuration
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">Resolution</label>
            <select
              value={settings.resolution}
              onChange={(e) => updateProjectSettings({ resolution: e.target.value as ProjectResolution })}
              className="input"
            >
              <option value="720p">720p (1280×720)</option>
              <option value="1080p">1080p (1920×1080)</option>
            </select>
          </div>
          <div>
            <label className="label">Aspect Ratio</label>
            <select
              value={settings.aspectRatio}
              onChange={(e) => updateProjectSettings({ aspectRatio: e.target.value as AspectRatio })}
              className="input"
            >
              <option value="16:9">16:9 Landscape</option>
              <option value="9:16">9:16 Portrait (Reels/Shorts)</option>
              <option value="1:1">1:1 Square</option>
              <option value="4:5">4:5 Social Media</option>
            </select>
          </div>
          <div>
            <label className="label">Frame Rate</label>
            <select
              value={settings.fps}
              onChange={(e) => updateProjectSettings({ fps: Number(e.target.value) as ProjectFPS })}
              className="input"
            >
              <option value={24}>24 FPS (Cinematic)</option>
              <option value={25}>25 FPS (PAL)</option>
              <option value={30}>30 FPS (Standard)</option>
              <option value={60}>60 FPS (Smooth)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card space-y-3 p-6 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Clock size={16} className="text-accent-soft" /> Recent Export History
          </div>
          <span className="text-slate-400">{jobs.length} render{jobs.length === 1 ? '' : 's'}</span>
        </div>
        {jobs.length === 0 ? (
          <p className="text-slate-400">No renders recorded for this project yet. Open the editor and click Export to render your first video.</p>
        ) : (
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-navy-900/60 px-3 py-2">
                <div className="flex items-center gap-2">
                  {job.status === 'done' ? (
                    <CheckCircle2 size={14} className="text-emerald-400" />
                  ) : (
                    <XCircle size={14} className="text-red-400" />
                  )}
                  <span className="font-medium uppercase text-white">{job.format}</span>
                  <span className="text-slate-400">
                    {job.width && job.height ? `${job.width}×${job.height}` : 'Default'} · {job.fps ?? 30} FPS
                  </span>
                  {job.error && <span className="text-red-300">— {job.error}</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">{new Date(job.created_at).toLocaleString()}</span>
                  {job.output_path && (
                    <a href={`${job.output_path}?download=1`} download className="btn-secondary !px-2 !py-1 text-[11px]">
                      <Download size={12} /> Download
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
