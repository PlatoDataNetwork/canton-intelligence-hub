CREATE OR REPLACE FUNCTION public.feed_archive_compact(
  _github_projects text[] DEFAULT '{}'::text[]
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $$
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
      jsonb_agg(
        jsonb_build_array(
          published.id, published.url, published.title, published.description,
          published.host, published.source_type, published.project_ids,
          published.published_at, published.fetched_at,
          jsonb_strip_nulls(jsonb_build_object(
            'favicon', published.meta->'favicon',
            'repo', published.meta->'repo',
            'generator', published.meta->'generator',
            'intel', published.meta->'intel',
            'source_links', published.meta->'source_links',
            'source_name', published.meta->'source_name',
            'source_url', published.meta->'source_url',
            'feed', published.meta->'feed'
          ))
        ) ORDER BY published.published_at DESC NULLS LAST, published.id
      ),
      '[]'::jsonb
    ),
    'columns', jsonb_build_array(
      'id', 'url', 'title', 'description', 'host', 'source_type',
      'project_ids', 'published_at', 'fetched_at', 'meta'
    ),
    'compact', true,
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
$$;

REVOKE ALL ON FUNCTION public.feed_archive_compact(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feed_archive_compact(text[]) TO anon, authenticated, service_role;