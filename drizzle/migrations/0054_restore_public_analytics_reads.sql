-- Analytics is a public page again: put back exactly the reads 0053 removed, as defined in 0039, 0040 and 0047.
GRANT SELECT ON public.analytics_snapshots TO anon, authenticated;
CREATE POLICY "Published analytics snapshot is publicly readable" ON public.analytics_snapshots FOR SELECT TO anon, authenticated USING (source = 'botric');
-- public.crawler_visits itself stays unreadable, as in 0047; visitors only get the totals from this function.
GRANT EXECUTE ON FUNCTION public.crawler_visit_stats(integer) TO anon, authenticated;