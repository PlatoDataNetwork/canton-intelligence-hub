CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  label text,
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  per_minute int NOT NULL DEFAULT 60,
  per_day int NOT NULL DEFAULT 5000,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX api_keys_email_idx ON public.api_keys (lower(email));
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.api_usage (
  key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  minute timestamptz NOT NULL,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (key_id, minute)
);
GRANT ALL ON public.api_usage TO service_role;
ALTER TABLE public.api_usage ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.api_key_requests (
  id bigserial PRIMARY KEY,
  ip_hash text NOT NULL,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_key_requests_ip_idx ON public.api_key_requests (ip_hash, created_at);
GRANT ALL ON public.api_key_requests TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.api_key_requests_id_seq TO service_role;
ALTER TABLE public.api_key_requests ENABLE ROW LEVEL SECURITY;

-- Atomic check-and-count for one key. Returns allowed flag and remaining quotas.
CREATE OR REPLACE FUNCTION public.api_consume(_key_hash text)
RETURNS TABLE(allowed boolean, reason text, minute_remaining int, day_remaining int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k public.api_keys; m int; d int; cur timestamptz := date_trunc('minute', now());
BEGIN
  SELECT * INTO k FROM public.api_keys WHERE key_hash = _key_hash;
  IF NOT FOUND OR k.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT false, 'invalid_key', 0, 0; RETURN;
  END IF;
  INSERT INTO public.api_usage(key_id, minute, count) VALUES (k.id, cur, 1)
    ON CONFLICT (key_id, minute) DO UPDATE SET count = api_usage.count + 1
    RETURNING count INTO m;
  SELECT coalesce(sum(count),0) INTO d FROM public.api_usage WHERE key_id = k.id AND minute >= now() - interval '1 day';
  UPDATE public.api_keys SET last_used_at = now() WHERE id = k.id;
  DELETE FROM public.api_usage WHERE key_id = k.id AND minute < now() - interval '2 days';
  IF m > k.per_minute THEN RETURN QUERY SELECT false, 'rate_limited_minute', 0, greatest(k.per_day - d, 0); RETURN; END IF;
  IF d > k.per_day THEN RETURN QUERY SELECT false, 'rate_limited_day', greatest(k.per_minute - m, 0), 0; RETURN; END IF;
  RETURN QUERY SELECT true, 'ok', k.per_minute - m, k.per_day - d;
END $$;
REVOKE ALL ON FUNCTION public.api_consume(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_consume(text) TO service_role;