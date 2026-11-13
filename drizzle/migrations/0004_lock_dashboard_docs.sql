DROP POLICY IF EXISTS "Dashboard data is readable by everyone" ON public.dashboard_docs;
REVOKE SELECT ON public.dashboard_docs FROM anon, authenticated;