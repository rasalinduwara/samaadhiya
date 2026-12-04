-- Samaadhiya — Optional Cloud Sync Schema (Supabase Postgres)
-- Run this once in your Supabase Dashboard → SQL Editor.

-- 1. Saved coloring progress per artwork
create table if not exists public.user_artworks (
  user_id uuid not null references auth.users (id) on delete cascade,
  artwork_id text not null,
  fills jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

alter table public.user_artworks enable row level security;

create policy "Users can view their own artworks"
  on public.user_artworks for select
  using (auth.uid() = user_id);

create policy "Users can insert their own artworks"
  on public.user_artworks for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own artworks"
  on public.user_artworks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own artworks"
  on public.user_artworks for delete
  using (auth.uid() = user_id);

-- 2. Custom user-created color palettes
create table if not exists public.user_palettes (
  user_id uuid not null references auth.users (id) on delete cascade,
  palette_id text not null,
  name text not null,
  colors jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, palette_id)
);

alter table public.user_palettes enable row level security;

create policy "Users can view their own palettes"
  on public.user_palettes for select
  using (auth.uid() = user_id);

create policy "Users can insert their own palettes"
  on public.user_palettes for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own palettes"
  on public.user_palettes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own palettes"
  on public.user_palettes for delete
  using (auth.uid() = user_id);
