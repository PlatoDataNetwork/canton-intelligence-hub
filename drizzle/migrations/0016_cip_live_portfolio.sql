CREATE TABLE public.cip_live_portfolio (
  id text PRIMARY KEY,
  start_date date NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  initial_capital numeric NOT NULL,
  cc_price numeric NOT NULL,
  holdings jsonb NOT NULL
);
GRANT SELECT ON public.cip_live_portfolio TO anon, authenticated;
GRANT ALL ON public.cip_live_portfolio TO service_role;
ALTER TABLE public.cip_live_portfolio ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read live portfolio" ON public.cip_live_portfolio FOR SELECT TO anon, authenticated USING (true);