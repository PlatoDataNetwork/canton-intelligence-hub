CREATE TABLE public.github_repo_snapshots (
  full_name TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.github_repo_snapshots TO anon;
GRANT SELECT ON public.github_repo_snapshots TO authenticated;
GRANT ALL ON public.github_repo_snapshots TO service_role;
ALTER TABLE public.github_repo_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read GitHub repo snapshots" ON public.github_repo_snapshots FOR SELECT TO anon, authenticated USING (true);