CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.tour_removed (
  src text PRIMARY KEY,
  removed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tour_removed TO anon, authenticated;
GRANT ALL ON public.tour_removed TO service_role;
ALTER TABLE public.tour_removed ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read tour removals" ON public.tour_removed FOR SELECT TO anon, authenticated USING (length(src) > 0);

CREATE TABLE public.tour_access (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  pass_hash text NOT NULL
);
REVOKE ALL ON public.tour_access FROM anon, authenticated;
GRANT ALL ON public.tour_access TO service_role;
ALTER TABLE public.tour_access ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.tour_check(_pass text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  PERFORM pg_sleep(0.3);
  IF _pass IS NULL OR length(_pass) > 200 THEN RETURN false; END IF;
  RETURN EXISTS (SELECT 1 FROM tour_access WHERE id = 1 AND pass_hash = crypt(_pass, pass_hash));
END $$;

CREATE OR REPLACE FUNCTION public.tour_set_removed(_src text, _removed boolean, _pass text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF NOT public.tour_check(_pass) THEN RAISE EXCEPTION 'Wrong password'; END IF;
  IF _src IS NULL OR _src !~ '^/tour/[A-Za-z0-9/_.-]{1,200}\.png$' THEN RAISE EXCEPTION 'Invalid image'; END IF;
  IF _removed THEN
    INSERT INTO tour_removed (src) VALUES (_src) ON CONFLICT (src) DO NOTHING;
  ELSE
    DELETE FROM tour_removed WHERE src = _src;
  END IF;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.tour_check(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.tour_set_removed(text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tour_check(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tour_set_removed(text, boolean, text) TO anon, authenticated;