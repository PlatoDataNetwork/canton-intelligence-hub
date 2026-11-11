-- Dashboard template: the data table. One row per document, grouped by collection (see
-- src/dash/schema.ts and docs/data-contract.md). Anyone can read; nothing can be written from the browser.
-- Update rows from the Cloud SQL editor or with the service role, and open pages refresh live.
-- The company's rows come from supabase/seed/, made by scripts/cloud-seed-sql.mjs.
-- Lovable does not read this folder: it runs its own drizzle migrations (drizzle/migrations/). Ask its
-- agent to file this SQL as one of its own, or run supabase/seed/00-table.sql in the SQL editor.

create table if not exists public.dashboard_docs (
  collection text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

alter table public.dashboard_docs enable row level security;

drop policy if exists "Dashboard data is readable by everyone" on public.dashboard_docs;
create policy "Dashboard data is readable by everyone"
  on public.dashboard_docs for select
  to anon, authenticated
  using (true);

grant select on public.dashboard_docs to anon, authenticated;
-- Supabase's default privileges on public give every new table INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES
-- and TRIGGER to anon and authenticated: the publishable key in every page bundle. RLS with no write policy
-- blocks writes today, but that is one switch: disable RLS while debugging, or add one permissive policy,
-- and the public key can empty the table. So revoke them (COPR, SNES and Martı held all seven; QUCY's
-- Lovable migration had already revoked them).
revoke insert, update, delete, truncate, references, trigger
  on public.dashboard_docs from anon, authenticated;

create or replace function public.dashboard_docs_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists dashboard_docs_touch on public.dashboard_docs;
create trigger dashboard_docs_touch
  before update on public.dashboard_docs
  for each row execute function public.dashboard_docs_touch();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dashboard_docs'
  ) then
    alter publication supabase_realtime add table public.dashboard_docs;
  end if;
end;
$$;
