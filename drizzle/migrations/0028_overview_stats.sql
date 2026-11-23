CREATE TABLE public.overview_stats (id text PRIMARY KEY, stats jsonb NOT NULL DEFAULT '{}'::jsonb, refreshed_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.overview_stats TO anon, authenticated;
GRANT ALL ON public.overview_stats TO service_role;
ALTER TABLE public.overview_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Overview stats are public" ON public.overview_stats FOR SELECT TO anon, authenticated USING (true);