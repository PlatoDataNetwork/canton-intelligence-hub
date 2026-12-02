CREATE OR REPLACE FUNCTION public.feed_sitemap_count()
 RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT count(DISTINCT fi.title) FROM public.feed_items fi WHERE length(btrim(fi.title)) > 0
$$;
CREATE OR REPLACE FUNCTION public.feed_sitemap_page_dated(_offset integer, _limit integer)
 RETURNS TABLE(title text, published_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH ready AS (
    SELECT DISTINCT ON (fi.title) fi.title, fi.published_at, fi.id
    FROM public.feed_items AS fi
    WHERE length(btrim(fi.title)) > 0
    ORDER BY fi.title, fi.published_at DESC NULLS LAST, fi.id ASC
  )
  SELECT title, published_at FROM ready
  ORDER BY published_at DESC NULLS LAST, id ASC
  OFFSET GREATEST(COALESCE(_offset, 0), 0)
  LIMIT LEAST(GREATEST(COALESCE(_limit, 0), 0), 1000)
$$;