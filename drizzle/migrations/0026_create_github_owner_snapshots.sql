CREATE TABLE public.github_owner_snapshots (
  login TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.github_owner_snapshots TO anon;
GRANT SELECT ON public.github_owner_snapshots TO authenticated;
GRANT ALL ON public.github_owner_snapshots TO service_role;

ALTER TABLE public.github_owner_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read GitHub snapshots"
ON public.github_owner_snapshots
FOR SELECT
TO anon, authenticated
USING (true);