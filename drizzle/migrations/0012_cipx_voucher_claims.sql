CREATE TABLE public.cipx_voucher_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  project_id text NOT NULL,
  amount_usd integer NOT NULL CHECK (amount_usd BETWEEN 5 AND 500),
  display_name text,
  email text NOT NULL,
  wallet_address text NOT NULL,
  consent_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.cipx_voucher_claims TO authenticated;
GRANT ALL ON public.cipx_voucher_claims TO service_role;
ALTER TABLE public.cipx_voucher_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own voucher claims" ON public.cipx_voucher_claims FOR SELECT TO authenticated USING (auth.uid() = user_id);