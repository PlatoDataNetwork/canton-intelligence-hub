-- Verify the seed of dashboard.data.json: 600 documents in 18 collections.
-- Every row must say ok. A Lovable commit saying the seed was applied is not evidence; this query is.
with expected(collection, n) as (values
  ('campaigns', 1),
  ('weeks', 12),
  ('events', 35),
  ('posts', 302),
  ('library', 152),
  ('channels', 3),
  ('market', 8),
  ('intel_events', 15),
  ('intel', 1),
  ('geo', 1),
  ('actions', 22),
  ('outlets', 11),
  ('peers', 6),
  ('company', 1),
  ('timeline', 14),
  ('sites', 3),
  ('risks', 12),
  ('seo', 1)
), actual as (
  select collection, count(*)::int as n from public.dashboard_docs group by collection
)
select * from (
  select coalesce(e.collection, a.collection) as collection, e.n as expected, a.n as actual,
    case when e.n is null then 'extra (not in the dataset)'
         when a.n is null then 'MISSING'
         when a.n < e.n then 'SHORT'
         when a.n > e.n then 'extra rows'
         else 'ok' end as status
  from expected e full join actual a on a.collection = e.collection
) v
order by v.status <> 'ok' desc, v.collection;

-- Policies: exactly one, SELECT, for anon and authenticated. Policies say what RLS enforces now.
select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'dashboard_docs';

-- Grants: what anon and authenticated keep if RLS is ever switched off or a permissive policy is added.
-- Every row must say ok: SELECT and nothing else. A write grant here is the public key one switch away
-- from emptying the table. (Run as the table owner or in the SQL editor; Lovable's agent sees only its
-- own grants, which is not the same as there being none.)
select grantee, privilege_type,
  case when privilege_type = 'SELECT' then 'ok' else 'REVOKE: public key can ' || lower(privilege_type) end as status
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'dashboard_docs' and grantee in ('anon', 'authenticated')
order by privilege_type <> 'SELECT' desc, grantee, privilege_type;
