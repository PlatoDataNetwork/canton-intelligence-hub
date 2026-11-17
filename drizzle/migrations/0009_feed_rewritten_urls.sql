create or replace function public.feed_rewritten_urls(_urls text[])
returns setof text language sql stable security definer set search_path = public as $$
  select url from public.feed_articles where status = 'ok' and url = any(_urls)
$$;
revoke all on function public.feed_rewritten_urls(text[]) from public;
grant execute on function public.feed_rewritten_urls(text[]) to anon, authenticated, service_role;