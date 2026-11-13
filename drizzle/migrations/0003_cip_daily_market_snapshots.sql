CREATE TABLE public.cip_market_snapshots (day date PRIMARY KEY, captured_at timestamptz NOT NULL DEFAULT now(), markets jsonb NOT NULL);
GRANT SELECT ON public.cip_market_snapshots TO anon, authenticated;
GRANT ALL ON public.cip_market_snapshots TO service_role;
ALTER TABLE public.cip_market_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public CIP market snapshots" ON public.cip_market_snapshots FOR SELECT TO anon, authenticated USING (true);