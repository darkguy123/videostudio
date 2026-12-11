import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({
  isSupabaseConfigured: false,
  supabase: {},
}));

import { clearLocalExportJobs, listExportJobs, recordExportJob } from './exportJobs';

describe('exportJobs', () => {
  beforeEach(() => {
    clearLocalExportJobs();
  });

  it('records and lists export jobs filtered by projectId', async () => {
    await recordExportJob({
      userId: 'user-1',
      projectId: 'proj-a',
      status: 'done',
      format: 'webm',
      width: 1920,
      height: 1080,
      fps: 30,
      outputPath: 'https://storage.example.com/exported/user-1/demo.webm',
    });

    await recordExportJob({
      userId: 'user-1',
      projectId: 'proj-b',
      status: 'failed',
      format: 'mp4',
      width: 1280,
      height: 720,
      fps: 24,
      error: 'Codec unsupported',
    });

    const all = await listExportJobs();
    expect(all).toHaveLength(2);

    const projA = await listExportJobs('proj-a');
    expect(projA).toHaveLength(1);
    expect(projA[0].status).toBe('done');
    expect(projA[0].width).toBe(1920);

    const projB = await listExportJobs('proj-b');
    expect(projB).toHaveLength(1);
    expect(projB[0].status).toBe('failed');
    expect(projB[0].error).toBe('Codec unsupported');
  });
});
