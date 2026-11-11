create table if not exists public.dashboard_docs (
  collection text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

grant select on public.dashboard_docs to anon, authenticated;
grant all on public.dashboard_docs to service_role;

alter table public.dashboard_docs enable row level security;

drop policy if exists "Dashboard data is readable by everyone" on public.dashboard_docs;
create policy "Dashboard data is readable by everyone"
  on public.dashboard_docs for select
  to anon, authenticated
  using (true);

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