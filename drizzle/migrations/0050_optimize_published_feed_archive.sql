CREATE INDEX IF NOT EXISTS feed_articles_ready_url_idx
ON public.feed_articles (url)
WHERE status = 'ok'
  AND jsonb_typeof(article->'markdown') = 'string'
  AND length(btrim(article->>'markdown')) > 0;

CREATE OR REPLACE FUNCTION public.feed_archive(
  _github_projects text[] DEFAULT '{}'::text[],
  _count_only boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $$
BEGIN
  IF _count_only THEN
    RETURN (
      SELECT jsonb_build_object('count', count(*), 'scope', 'archive')
      FROM public.feed_items f
      WHERE f.source_type = 'github'
         OR EXISTS (
           SELECT 1 FROM public.feed_articles a
           WHERE a.url = f.url
             AND a.status = 'ok'
             AND jsonb_typeof(a.article->'markdown') = 'string'
             AND length(btrim(a.article->>'markdown')) > 0
         )
    );
  END IF;

  RETURN (
    WITH published AS (
      SELECT f.id, f.url, f.title, f.description, f.host, f.source_type,
             f.project_ids, f.published_at, f.fetched_at, f.meta
      FROM public.feed_items f
      WHERE f.source_type = 'github'
         OR EXISTS (
           SELECT 1 FROM public.feed_articles a
           WHERE a.url = f.url
             AND a.status = 'ok'
             AND jsonb_typeof(a.article->'markdown') = 'string'
             AND length(btrim(a.article->>'markdown')) > 0
         )
    )
    SELECT jsonb_build_object(
      'items', coalesce(
        jsonb_agg(to_jsonb(published) ORDER BY published.published_at DESC NULLS LAST, published.id),
        '[]'::jsonb
      ),
      'page', 'null'::jsonb,
      'limit', 'null'::jsonb,
      'next_page', 'null'::jsonb,
      'unpaginated', true,
      'githubProjects', coalesce((
        SELECT jsonb_agg(project ORDER BY ordinality)
        FROM unnest(_github_projects) WITH ORDINALITY AS projects(project, ordinality)
      ), '[]'::jsonb)
    )
    FROM published
  );
END;
$$;

REVOKE ALL ON FUNCTION public.feed_archive(text[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feed_archive(text[], boolean) TO anon, authenticated, service_role;