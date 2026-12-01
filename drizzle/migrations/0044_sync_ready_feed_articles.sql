ALTER TABLE public.feed_articles
  ADD COLUMN updated_at timestamp with time zone NOT NULL DEFAULT now();

COMMENT ON COLUMN public.feed_articles.updated_at IS 'Last rewrite modification time for incremental feed synchronization.';

CREATE OR REPLACE FUNCTION public.feed_articles_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER feed_articles_touch
BEFORE UPDATE ON public.feed_articles
FOR EACH ROW
EXECUTE FUNCTION public.feed_articles_touch();

CREATE INDEX feed_articles_updated_at_url_idx
  ON public.feed_articles (updated_at, url)
  WHERE status = 'ok';

GRANT SELECT ON public.feed_articles TO anon, authenticated;
GRANT ALL ON public.feed_articles TO service_role;

ALTER TABLE public.feed_articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ready feed articles are public"
ON public.feed_articles
FOR SELECT
TO anon, authenticated
USING (
  status = 'ok'
  AND jsonb_typeof(article->'markdown') = 'string'
  AND length(btrim(article->>'markdown')) > 0
);

CREATE OR REPLACE FUNCTION public.feed_articles_sync(
  _since timestamp with time zone,
  _after text,
  _limit integer
)
RETURNS SETOF public.feed_articles
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT fa.*
  FROM public.feed_articles AS fa
  WHERE fa.status = 'ok'
    AND jsonb_typeof(fa.article->'markdown') = 'string'
    AND length(btrim(fa.article->>'markdown')) > 0
    AND fa.updated_at >= _since
    AND (
      _after IS NULL
      OR (fa.updated_at, fa.url) > (_since, _after)
    )
  ORDER BY fa.updated_at ASC, fa.url ASC
  LIMIT LEAST(GREATEST(COALESCE(_limit, 500), 1), 1001);
$$;

GRANT EXECUTE ON FUNCTION public.feed_articles_sync(timestamp with time zone, text, integer) TO anon, authenticated;