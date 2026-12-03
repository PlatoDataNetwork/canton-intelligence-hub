CREATE OR REPLACE FUNCTION public.active_market_alerts() RETURNS TABLE(rule text, severity text, observed_count bigint, observed_value double precision, observed_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.rule, a.severity, a.observed_count, a.observed_value, a.observed_at
  FROM public.market_monitor_alerts a
  WHERE a.active
  ORDER BY a.rule;
$$;
REVOKE ALL ON FUNCTION public.active_market_alerts() FROM public;
GRANT EXECUTE ON FUNCTION public.active_market_alerts() TO anon, authenticated, service_role;