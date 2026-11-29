CREATE TABLE public.analytics_snapshots (
  source text PRIMARY KEY,
  data jsonb NOT NULL,
  fetched_at timestamptz NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  last_error text
);
GRANT SELECT ON public.analytics_snapshots TO anon, authenticated;
GRANT ALL ON public.analytics_snapshots TO service_role;
ALTER TABLE public.analytics_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Analytics snapshots are publicly readable" ON public.analytics_snapshots FOR SELECT TO anon, authenticated USING (true);