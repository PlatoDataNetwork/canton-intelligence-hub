CREATE TABLE public.site_captures (
  project_id text PRIMARY KEY,
  url text NOT NULL,
  image_url text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  captured_at timestamptz,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  last_error text
);
GRANT SELECT ON public.site_captures TO anon, authenticated;
GRANT ALL ON public.site_captures TO service_role;
ALTER TABLE public.site_captures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Site captures with an image are publicly readable" ON public.site_captures
  FOR SELECT TO anon, authenticated USING (image_url IS NOT NULL);