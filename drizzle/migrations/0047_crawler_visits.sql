CREATE TABLE public.crawler_visits (
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  crawler text NOT NULL,
  path text NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  last_status integer NOT NULL DEFAULT 200,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, crawler, path)
);
GRANT ALL ON public.crawler_visits TO service_role;
ALTER TABLE public.crawler_visits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.log_crawler_visit(p_crawler text, p_path text, p_status integer) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.crawler_visits(crawler, path, last_status)
  SELECT p_crawler, left(p_path, 300), coalesce(p_status, 200)
  WHERE p_path LIKE '/%'
    AND p_crawler = ANY (ARRAY['OAI-SearchBot','ChatGPT-User','GPTBot','OAI-AdsBot','PerplexityBot','Perplexity-User','Googlebot','Google-Extended','GoogleOther','Claude-SearchBot','Claude-User','ClaudeBot','Bingbot','DuckDuckBot','DuckAssistBot','Bravebot','Applebot','Applebot-Extended','Meta-ExternalAgent','Amazonbot','YouBot','MistralAI-User','CCBot'])
  ON CONFLICT (day, crawler, path) DO UPDATE
    SET hits = public.crawler_visits.hits + 1, last_status = excluded.last_status, last_seen = now();
$$;
REVOKE ALL ON FUNCTION public.log_crawler_visit(text,text,integer) FROM public;
GRANT EXECUTE ON FUNCTION public.log_crawler_visit(text,text,integer) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.crawler_visit_stats(p_days integer DEFAULT 30) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH w AS (
    SELECT * FROM public.crawler_visits
    WHERE day >= (now() AT TIME ZONE 'utc')::date - (least(greatest(coalesce(p_days, 30), 1), 365) - 1)
  )
  SELECT jsonb_build_object(
    'since', (SELECT min(first_seen) FROM public.crawler_visits),
    'hits', (SELECT coalesce(sum(hits), 0) FROM w),
    'pages', (SELECT count(DISTINCT path) FROM w),
    'crawlers', coalesce((SELECT jsonb_agg(jsonb_build_object('crawler', crawler, 'hits', hits, 'pages', pages, 'last_seen', last_seen) ORDER BY hits DESC)
      FROM (SELECT crawler, sum(hits) AS hits, count(DISTINCT path) AS pages, max(last_seen) AS last_seen FROM w GROUP BY crawler) c), '[]'::jsonb),
    'days', coalesce((SELECT jsonb_agg(jsonb_build_object('day', day, 'hits', hits) ORDER BY day)
      FROM (SELECT day, sum(hits) AS hits FROM w GROUP BY day) d), '[]'::jsonb),
    'paths', coalesce((SELECT jsonb_agg(jsonb_build_object('path', path, 'hits', hits, 'crawlers', crawlers) ORDER BY hits DESC)
      FROM (SELECT path, sum(hits) AS hits, count(DISTINCT crawler) AS crawlers FROM w GROUP BY path ORDER BY sum(hits) DESC LIMIT 15) p), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.crawler_visit_stats(integer) FROM public;
GRANT EXECUTE ON FUNCTION public.crawler_visit_stats(integer) TO anon, authenticated, service_role;