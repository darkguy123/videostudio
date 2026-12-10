-- Cartoon Explainer Studio – initial schema (run in Supabase SQL editor or `supabase db push`)
-- Free tier compatible. Large files live in Storage buckets; rows hold only metadata + versioned JSON.

create extension if not exists "pgcrypto";

-- Shared updated_at trigger
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- profiles ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;

-- user_preferences -------------------------------------------------------
create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- projects ---------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled project' check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  thumbnail_path text,
  scene_count integer not null default 0,
  video_status text not null default 'none' check (video_status in ('none','rendering','ready','failed')),
  schema_version integer not null default 1,
  document jsonb not null default '{}'::jsonb,   -- versioned project JSON
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_user_updated_idx on public.projects (user_id, updated_at desc);

-- project_scenes ---------------------------------------------------------
create table public.project_scenes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position integer not null default 0,
  name text not null default 'Scene',
  schema_version integer not null default 1,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_scenes_project_idx on public.project_scenes (project_id, position);
create index project_scenes_user_idx on public.project_scenes (user_id);

-- generic asset-like tables ----------------------------------------------
create table public.project_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null check (kind in ('model','texture','image','other')),
  name text not null,
  storage_path text not null,
  size_bytes bigint,
  license text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_assets_user_idx on public.project_assets (user_id);
create index project_assets_project_idx on public.project_assets (project_id);

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'custom',
  storage_path text,
  rigged boolean not null default false,   -- never claim skeletal animation for unrigged models
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index characters_user_idx on public.characters (user_id);

create table public.environments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'custom',
  config jsonb not null default '{}'::jsonb,
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index environments_user_idx on public.environments (user_id);

create table public.animation_clips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  storage_path text,
  duration_seconds real,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index animation_clips_user_idx on public.animation_clips (user_id);

create table public.audio_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null check (kind in ('music','sfx','voice','upload')),
  name text not null,
  storage_path text not null,
  duration_seconds real,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audio_assets_user_idx on public.audio_assets (user_id);
create index audio_assets_project_idx on public.audio_assets (project_id);

create table public.export_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','rendering','done','failed')),
  format text not null default 'webm',
  width integer, height integer, fps integer,
  output_path text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index export_jobs_user_idx on public.export_jobs (user_id, created_at desc);
create index export_jobs_project_idx on public.export_jobs (project_id);

-- updated_at triggers + RLS ----------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','user_preferences','projects','project_scenes','project_assets',
    'characters','environments','animation_clips','audio_assets','export_jobs']
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles keyed on id, user_preferences on user_id, all others on user_id
create policy "own profile select" on public.profiles for select using (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "own prefs select" on public.user_preferences for select using (auth.uid() = user_id);
create policy "own prefs insert" on public.user_preferences for insert with check (auth.uid() = user_id);
create policy "own prefs update" on public.user_preferences for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
declare t text;
begin
  foreach t in array array['projects','project_scenes','project_assets','characters','environments',
    'animation_clips','audio_assets','export_jobs']
  loop
    execute format('create policy "own rows select" on public.%I for select using (auth.uid() = user_id)', t);
    execute format('create policy "own rows insert" on public.%I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows delete" on public.%I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- Child rows may only reference the owner's projects
create policy "scene project ownership" on public.project_scenes as restrictive for insert
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "export project ownership" on public.export_jobs as restrictive for insert
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));

-- Storage: private bucket, files under <user_id>/...
insert into storage.buckets (id, name, public) values ('user-assets','user-assets', false)
  on conflict (id) do nothing;

create policy "own files select" on storage.objects for select
  using (bucket_id = 'user-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files insert" on storage.objects for insert
  with check (bucket_id = 'user-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files update" on storage.objects for update
  using (bucket_id = 'user-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files delete" on storage.objects for delete
  using (bucket_id = 'user-assets' and (storage.foldername(name))[1] = auth.uid()::text);
