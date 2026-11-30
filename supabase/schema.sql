-- Run in Supabase SQL editor for live multi-phone sync.
-- Then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for the Pages build.

create table if not exists public.viskimen_bundle (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.viskimen_bundle enable row level security;

-- Party app: anon clients may read/write the single shared bundle.
-- Tighten later if you add real Supabase Auth.
create policy "anon read bundle"
  on public.viskimen_bundle for select
  to anon
  using (true);

create policy "anon upsert bundle"
  on public.viskimen_bundle for insert
  to anon
  with check (true);

create policy "anon update bundle"
  on public.viskimen_bundle for update
  to anon
  using (true)
  with check (true);

-- Realtime
alter publication supabase_realtime add table public.viskimen_bundle;
