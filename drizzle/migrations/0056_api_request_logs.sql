-- V2 API usage log. Holds no key, address, query text or user detail: only time, endpoint pattern, status, error code, duration.
CREATE TABLE public.api_request_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  endpoint text NOT NULL CHECK (length(endpoint) <= 120),
  status smallint NOT NULL,
  error_code text CHECK (length(error_code) <= 60),
  duration_ms integer NOT NULL CHECK (duration_ms >= 0)
);
CREATE INDEX api_request_logs_created_at_idx ON public.api_request_logs (created_at DESC);

ALTER TABLE public.api_request_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_request_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.api_request_logs TO service_role;

-- Deletes rows past 30 days, a bounded batch at a time, so the caller stays fast. Called by the two functions below.
CREATE FUNCTION public.prune_api_request_logs(_limit integer)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  DELETE FROM public.api_request_logs WHERE id IN (
    SELECT id FROM public.api_request_logs
    WHERE created_at < now() - interval '30 days'
    ORDER BY created_at LIMIT _limit FOR UPDATE SKIP LOCKED
  )
$$;

CREATE FUNCTION public.log_api_request(_endpoint text, _status integer, _error_code text, _duration_ms integer)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  INSERT INTO public.api_request_logs (endpoint, status, error_code, duration_ms)
  VALUES (left(_endpoint, 120), _status, left(_error_code, 60), greatest(0, _duration_ms));
  PERFORM public.prune_api_request_logs(200);
END
$$;

-- Totals are computed here so a busy period is never cut off by a row limit.
CREATE FUNCTION public.api_telemetry(_hours integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  _span integer := least(720, greatest(1, _hours));
  _unit text := CASE WHEN _span <= 24 THEN 'hour' ELSE 'day' END;
  _result jsonb;
BEGIN
  PERFORM public.prune_api_request_logs(5000);
  WITH rows AS (
    SELECT * FROM public.api_request_logs WHERE created_at >= now() - make_interval(hours => _span)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM rows),
    'errors', (SELECT count(*) FROM rows WHERE status >= 400),
    'avg_ms', (SELECT round(avg(duration_ms)) FROM rows),
    'p95_ms', (SELECT round(percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms)) FROM rows),
    'first_logged_at', (SELECT min(created_at) FROM public.api_request_logs),
    'unit', _unit,
    'buckets', coalesce((SELECT jsonb_agg(jsonb_build_object('at', b.at, 'requests', b.requests, 'errors', b.errors) ORDER BY b.at)
      FROM (SELECT date_trunc(_unit, created_at, 'UTC') AS at, count(*) AS requests, count(*) FILTER (WHERE status >= 400) AS errors
            FROM rows GROUP BY 1) b), '[]'::jsonb),
    'endpoints', coalesce((SELECT jsonb_agg(jsonb_build_object('endpoint', e.endpoint, 'requests', e.requests, 'errors', e.errors, 'avg_ms', e.avg_ms, 'last_at', e.last_at) ORDER BY e.requests DESC, e.endpoint)
      FROM (SELECT endpoint, count(*) AS requests, count(*) FILTER (WHERE status >= 400) AS errors, round(avg(duration_ms)) AS avg_ms, max(created_at) AS last_at
            FROM rows GROUP BY endpoint) e), '[]'::jsonb),
    'error_codes', coalesce((SELECT jsonb_agg(jsonb_build_object('status', c.status, 'code', c.code, 'count', c.n, 'last_at', c.last_at) ORDER BY c.n DESC, c.status)
      FROM (SELECT status, coalesce(error_code, 'unspecified') AS code, count(*) AS n, max(created_at) AS last_at
            FROM rows WHERE status >= 400 GROUP BY 1, 2) c), '[]'::jsonb)
  ) INTO _result;
  RETURN _result;
END
$$;

REVOKE EXECUTE ON FUNCTION public.prune_api_request_logs(integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_api_request(text, integer, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.api_telemetry(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_api_request_logs(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.log_api_request(text, integer, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.api_telemetry(integer) TO service_role;