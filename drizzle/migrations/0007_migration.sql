CREATE TABLE public.genesis_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  paddle_transaction_id text NOT NULL UNIQUE,
  paddle_customer_id text,
  price_id text NOT NULL,
  environment text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_genesis_passes_user ON public.genesis_passes(user_id, environment);
GRANT SELECT ON public.genesis_passes TO authenticated;
GRANT ALL ON public.genesis_passes TO service_role;
ALTER TABLE public.genesis_passes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own genesis pass" ON public.genesis_passes FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.genesis_passes_sold(check_env text DEFAULT 'live')
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.genesis_passes WHERE environment = check_env AND status = 'active';
$$;
GRANT EXECUTE ON FUNCTION public.genesis_passes_sold(text) TO anon, authenticated;