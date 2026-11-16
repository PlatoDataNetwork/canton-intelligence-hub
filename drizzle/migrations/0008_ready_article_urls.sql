CREATE OR REPLACE FUNCTION public.ready_article_urls()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT url FROM public.feed_articles WHERE status = 'ok' $$;
REVOKE ALL ON FUNCTION public.ready_article_urls() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ready_article_urls() TO anon, authenticated, service_role;