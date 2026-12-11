-- Add credits and plan columns to profiles for video export billing
alter table public.profiles
  add column if not exists credits integer not null default 100,
  add column if not exists plan text not null default 'free' check (plan in ('free', 'starter', 'basic', 'enterprise'));
