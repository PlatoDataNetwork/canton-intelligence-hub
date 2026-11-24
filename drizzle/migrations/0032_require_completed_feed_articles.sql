CREATE OR REPLACE FUNCTION public.feed_rewritten_urls(_urls text[])
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$ SELECT url FROM public.feed_articles WHERE status = 'ok' AND jsonb_typeof(article->'markdown') = 'string' AND length(btrim(article->>'markdown')) > 0 AND url = ANY(_urls) $$;
CREATE OR REPLACE FUNCTION public.get_feed_article(_url text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$ SELECT article FROM public.feed_articles WHERE url = _url AND status = 'ok' AND jsonb_typeof(article->'markdown') = 'string' AND length(btrim(article->>'markdown')) > 0 LIMIT 1 $$;