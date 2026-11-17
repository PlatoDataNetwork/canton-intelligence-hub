drop policy if exists "Public can read intelligence feed" on public.intelligence_feed;
create policy "Public can read published intelligence headlines" on public.intelligence_feed
  for select to anon, authenticated
  using (url like 'https://%' and length(title) > 0);

drop policy if exists "Public can read seo overrides" on public.route_seo_overrides;
create policy "Public can read seo overrides for site paths" on public.route_seo_overrides
  for select to anon, authenticated
  using (path like '/%');

drop policy if exists "Public can read equity briefs" on public.equity_briefs;
create policy "Public can read generated equity briefs" on public.equity_briefs
  for select to anon, authenticated
  using (length(ticker) > 0 and brief is not null);