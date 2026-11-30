-- Run once in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/sximiiavcireufykblxp/sql/new

create table if not exists public.viskimen_bundle (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.viskimen_bundle enable row level security;

drop policy if exists "anon read bundle" on public.viskimen_bundle;
create policy "anon read bundle"
  on public.viskimen_bundle for select
  to anon
  using (true);

drop policy if exists "anon upsert bundle" on public.viskimen_bundle;
create policy "anon upsert bundle"
  on public.viskimen_bundle for insert
  to anon
  with check (true);

drop policy if exists "anon update bundle" on public.viskimen_bundle;
create policy "anon update bundle"
  on public.viskimen_bundle for update
  to anon
  using (true)
  with check (true);

-- Realtime (ignore if already added)
do $$
begin
  alter publication supabase_realtime add table public.viskimen_bundle;
exception
  when duplicate_object then null;
end $$;

grant select, insert, update on public.viskimen_bundle to anon, authenticated;
