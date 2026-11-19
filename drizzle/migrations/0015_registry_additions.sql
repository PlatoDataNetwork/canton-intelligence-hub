CREATE TABLE public.registry_additions (
  id text PRIMARY KEY,
  source text NOT NULL,
  name text NOT NULL,
  project jsonb NOT NULL,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.registry_additions TO anon, authenticated;
GRANT ALL ON public.registry_additions TO service_role;
ALTER TABLE public.registry_additions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Registry additions are public" ON public.registry_additions FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.registry_sync_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  ok boolean NOT NULL DEFAULT false,
  official_seen int,
  cctools_seen int,
  added int,
  pending int,
  error text
);
GRANT ALL ON public.registry_sync_runs TO service_role;
ALTER TABLE public.registry_sync_runs ENABLE ROW LEVEL SECURITY;