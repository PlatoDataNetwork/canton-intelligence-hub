do $$
begin
  create type public.app_role as enum ('admin', 'moderator', 'user');
exception
  when duplicate_object then null;
end $$;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles"
on public.user_roles for select to authenticated
using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

create table public.company_ip_registry (
  id uuid primary key default gen_random_uuid(),
  company_slug text not null,
  cidr cidr not null,
  label text not null,
  source text not null,
  notes text,
  active boolean not null default true,
  verified_at timestamptz not null default now(),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_slug, cidr)
);
grant select, insert, update, delete on public.company_ip_registry to authenticated;
grant all on public.company_ip_registry to service_role;
alter table public.company_ip_registry enable row level security;
create policy "Admins manage company IP registry"
on public.company_ip_registry for all to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

create table public.company_network_observations (
  network_prefix cidr primary key,
  organization text,
  asn bigint,
  source text not null default 'RIPE WHOIS',
  observed_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);
grant select on public.company_network_observations to authenticated;
grant all on public.company_network_observations to service_role;
alter table public.company_network_observations enable row level security;
create policy "Admins read company network observations"
on public.company_network_observations for select to authenticated
using (public.has_role(auth.uid(), 'admin'));

create table public.company_analytics_events (
  id uuid primary key default gen_random_uuid(),
  client_event_id uuid not null unique,
  session_key uuid not null,
  ip_hash text not null,
  network_prefix cidr not null,
  event_type text not null,
  path text not null,
  target text,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  company_slug text,
  attribution_confidence text not null default 'unattributed',
  organization text,
  asn bigint,
  occurred_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  constraint company_analytics_event_type_valid check (event_type in ('page_view', 'download', 'outbound_click')),
  constraint company_analytics_confidence_valid check (attribution_confidence in ('verified_network', 'organization_hint', 'unattributed')),
  constraint company_analytics_path_safe check (path !~ '[?#]'),
  constraint company_analytics_hash_shape check (ip_hash ~ '^[0-9a-f]{64}$')
);
grant select on public.company_analytics_events to authenticated;
grant all on public.company_analytics_events to service_role;
alter table public.company_analytics_events enable row level security;
create policy "Admins read company analytics events"
on public.company_analytics_events for select to authenticated
using (public.has_role(auth.uid(), 'admin'));

create index company_analytics_events_occurred_idx on public.company_analytics_events (occurred_at desc);
create index company_analytics_events_company_idx on public.company_analytics_events (company_slug, occurred_at desc);
create index company_analytics_events_session_idx on public.company_analytics_events (session_key, occurred_at);
create index company_analytics_events_expiry_idx on public.company_analytics_events (expires_at);

do $$
begin
  if exists (
    select 1 from pg_policies
    where roles && array['public', 'anon']::name[]
      and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\('
  ) then
    raise exception 'a policy that calls has_role still applies to anon: add to authenticated before this revoke';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;