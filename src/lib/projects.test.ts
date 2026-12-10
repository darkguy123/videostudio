import { describe, expect, it, vi, beforeEach } from 'vitest';

const fromMock = vi.fn();

vi.mock('./supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
}));

import { createProject, deleteProject, duplicateProject, listProjects, updateProject } from './projects';

describe('projects service', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('listProjects returns rows ordered by updated_at desc', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ id: 'p1', title: 'Demo' }], error: null });
    const select = vi.fn().mockReturnValue({ order });
    fromMock.mockReturnValue({ select });

    const res = await listProjects();
    expect(fromMock).toHaveBeenCalledWith('projects');
    expect(order).toHaveBeenCalledWith('updated_at', { ascending: false });
    expect(res).toHaveLength(1);
    expect(res[0].title).toBe('Demo');
  });

  it('createProject trims title and falls back to Untitled project', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'p2', title: 'Untitled project' }, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    fromMock.mockReturnValue({ insert });

    const res = await createProject('u1', '   ', 'desc');
    expect(insert).toHaveBeenCalledWith({
      user_id: 'u1',
      title: 'Untitled project',
      description: 'desc',
    });
    expect(res.id).toBe('p2');
  });

  it('updateProject updates by id and throws on error', async () => {
    const eq = vi.fn().mockResolvedValue({ error: { message: 'RLS denied' } });
    const update = vi.fn().mockReturnValue({ eq });
    fromMock.mockReturnValue({ update });

    await expect(updateProject('p1', { title: 'New' })).rejects.toEqual({ message: 'RLS denied' });
    expect(eq).toHaveBeenCalledWith('id', 'p1');
  });

  it('deleteProject deletes by id', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const del = vi.fn().mockReturnValue({ eq });
    fromMock.mockReturnValue({ delete: del });

    await deleteProject('p1');
    expect(fromMock).toHaveBeenCalledWith('projects');
    expect(eq).toHaveBeenCalledWith('id', 'p1');
  });

  it('duplicateProject copies project and its scenes', async () => {
    const srcProject = {
      id: 'p1', title: 'Explainer', description: 'D', document: { v: 1 }, schema_version: 1, scene_count: 1,
    };
    const copyProject = { id: 'p2', title: 'Explainer (copy)', description: 'D', scene_count: 1 };

    const srcSingle = vi.fn().mockResolvedValue({ data: srcProject, error: null });
    const srcEq = vi.fn().mockReturnValue({ single: srcSingle });
    const srcSelect = vi.fn().mockReturnValue({ eq: srcEq });

    const copySingle = vi.fn().mockResolvedValue({ data: copyProject, error: null });
    const copySelect = vi.fn().mockReturnValue({ single: copySingle });
    const copyInsert = vi.fn().mockReturnValue({ select: copySelect });

    const scenesEq = vi.fn().mockResolvedValue({
      data: [{ position: 0, name: 'Scene 1', schema_version: 1, config: { a: 1 } }],
    });
    const scenesSelect = vi.fn().mockReturnValue({ eq: scenesEq });
    const scenesInsert = vi.fn().mockResolvedValue({ error: null });

    fromMock
      .mockReturnValueOnce({ select: srcSelect })
      .mockReturnValueOnce({ insert: copyInsert })
      .mockReturnValueOnce({ select: scenesSelect })
      .mockReturnValueOnce({ insert: scenesInsert });

    const res = await duplicateProject('u1', 'p1');
    expect(res.id).toBe('p2');
    expect(scenesInsert).toHaveBeenCalledWith([
      { project_id: 'p2', user_id: 'u1', position: 0, name: 'Scene 1', schema_version: 1, config: { a: 1 } },
    ]);
  });
});
