CREATE OR REPLACE FUNCTION public.feed_sitemap_count()
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$
  SELECT count(*)
  FROM (
    SELECT DISTINCT ON (fi.title) fi.title
    FROM public.feed_items AS fi
    LEFT JOIN public.feed_articles AS fa
      ON fa.url = fi.url
     AND fa.status = 'ok'
     AND jsonb_typeof(fa.article->'markdown') = 'string'
     AND length(btrim(fa.article->>'markdown')) > 0
    WHERE length(btrim(fi.title)) > 0
      AND (fi.source_type = 'github' OR fa.url IS NOT NULL)
    ORDER BY fi.title, fi.published_at DESC NULLS LAST, fi.id ASC
  ) AS ready
$$;

CREATE OR REPLACE FUNCTION public.feed_sitemap_page(_offset integer, _limit integer)
RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$
  WITH ready AS (
    SELECT DISTINCT ON (fi.title) fi.title, fi.published_at, fi.id
    FROM public.feed_items AS fi
    LEFT JOIN public.feed_articles AS fa
      ON fa.url = fi.url
     AND fa.status = 'ok'
     AND jsonb_typeof(fa.article->'markdown') = 'string'
     AND length(btrim(fa.article->>'markdown')) > 0
    WHERE length(btrim(fi.title)) > 0
      AND (fi.source_type = 'github' OR fa.url IS NOT NULL)
    ORDER BY fi.title, fi.published_at DESC NULLS LAST, fi.id ASC
  )
  SELECT title
  FROM ready
  ORDER BY published_at DESC NULLS LAST, id ASC
  OFFSET GREATEST(COALESCE(_offset, 0), 0)
  LIMIT LEAST(GREATEST(COALESCE(_limit, 0), 0), 1000)
$$;