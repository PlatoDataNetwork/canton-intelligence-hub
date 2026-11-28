CREATE OR REPLACE FUNCTION public.feed_sitemap_count()
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$
  SELECT count(*)
  FROM public.feed_items AS fi
  LEFT JOIN public.feed_articles AS fa
    ON fa.url = fi.url
   AND fa.status = 'ok'
   AND jsonb_typeof(fa.article->'markdown') = 'string'
   AND length(btrim(fa.article->>'markdown')) > 0
  WHERE length(btrim(fi.title)) > 0
    AND (fi.source_type = 'github' OR fa.url IS NOT NULL)
$$;

CREATE OR REPLACE FUNCTION public.feed_sitemap_page(_offset integer, _limit integer)
RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$
  SELECT fi.title
  FROM public.feed_items AS fi
  LEFT JOIN public.feed_articles AS fa
    ON fa.url = fi.url
   AND fa.status = 'ok'
   AND jsonb_typeof(fa.article->'markdown') = 'string'
   AND length(btrim(fa.article->>'markdown')) > 0
  WHERE length(btrim(fi.title)) > 0
    AND (fi.source_type = 'github' OR fa.url IS NOT NULL)
  ORDER BY fi.published_at DESC NULLS LAST, fi.id ASC
  OFFSET GREATEST(COALESCE(_offset, 0), 0)
  LIMIT LEAST(GREATEST(COALESCE(_limit, 0), 0), 1000)
$$;

REVOKE ALL ON FUNCTION public.feed_sitemap_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feed_sitemap_count() TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.feed_sitemap_page(integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feed_sitemap_page(integer, integer) TO anon, authenticated, service_role;