CREATE TABLE public.calendar_source_snapshots (
 source text PRIMARY KEY,
 url text NOT NULL,
 events jsonb NOT NULL DEFAULT '[]'::jsonb,
 ok boolean NOT NULL DEFAULT false,
 checked_at timestamptz NOT NULL,
 last_success_at timestamptz,
 error text
);
GRANT SELECT ON public.calendar_source_snapshots TO anon, authenticated;
GRANT ALL ON public.calendar_source_snapshots TO service_role;
ALTER TABLE public.calendar_source_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Official calendar snapshots are public" ON public.calendar_source_snapshots FOR SELECT TO anon, authenticated USING (true);