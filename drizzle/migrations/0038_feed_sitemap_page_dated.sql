CREATE OR REPLACE FUNCTION public.feed_sitemap_page_dated(_offset integer, _limit integer)
RETURNS TABLE(title text, published_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH ready AS (
    SELECT DISTINCT ON (fi.title) fi.title, fi.published_at, fi.id
    FROM public.feed_items AS fi
    LEFT JOIN public.feed_articles AS fa
      ON fa.url = fi.url AND fa.status = 'ok'
     AND jsonb_typeof(fa.article->'markdown') = 'string'
     AND length(btrim(fa.article->>'markdown')) > 0
    WHERE length(btrim(fi.title)) > 0
      AND (fi.source_type = 'github' OR fa.url IS NOT NULL)
    ORDER BY fi.title, fi.published_at DESC NULLS LAST, fi.id ASC
  )
  SELECT title, published_at FROM ready
  ORDER BY published_at DESC NULLS LAST, id ASC
  OFFSET GREATEST(COALESCE(_offset, 0), 0)
  LIMIT LEAST(GREATEST(COALESCE(_limit, 0), 0), 1000)
$$;
GRANT EXECUTE ON FUNCTION public.feed_sitemap_page_dated(integer, integer) TO anon, authenticated, service_role;