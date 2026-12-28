-- The saved Analytics bundle and the crawler totals now belong to the administrator area.
-- Both were readable straight from the Data API with the site's public browser key, so hiding the page
-- or guarding the site's own endpoints would not have protected them. The server reads both with the
-- service role after checking the caller's token and admin role.
DROP POLICY IF EXISTS "Published analytics snapshot is publicly readable" ON public.analytics_snapshots;
REVOKE ALL ON public.analytics_snapshots FROM anon, authenticated;
GRANT ALL ON public.analytics_snapshots TO service_role;

REVOKE ALL ON public.crawler_visits FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.crawler_visit_stats(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crawler_visit_stats(integer) TO service_role;
-- public.log_crawler_visit stays callable: it is the write-only visit recorder.