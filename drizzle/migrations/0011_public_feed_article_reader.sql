create or replace function public.get_feed_article(_url text)
returns jsonb language sql stable security definer set search_path = public as $$
  select article from public.feed_articles where url = _url and status = 'ok' limit 1
$$;
revoke all on function public.get_feed_article(text) from public;
grant execute on function public.get_feed_article(text) to anon, authenticated, service_role;