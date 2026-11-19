CREATE TABLE public.cip_index_ticks (
  ts timestamptz PRIMARY KEY DEFAULT date_trunc('minute', now()),
  pure numeric,
  extended numeric
);
GRANT SELECT ON public.cip_index_ticks TO anon, authenticated;
GRANT ALL ON public.cip_index_ticks TO service_role;
ALTER TABLE public.cip_index_ticks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read index ticks" ON public.cip_index_ticks FOR SELECT TO anon, authenticated USING (true);