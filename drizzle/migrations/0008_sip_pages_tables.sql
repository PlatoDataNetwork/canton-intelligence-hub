CREATE TABLE public.equity_briefs (
  ticker text PRIMARY KEY,
  brief text,
  price numeric,
  change_pct numeric,
  inception_pct numeric,
  index_value numeric,
  generated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.equity_briefs TO anon, authenticated;
GRANT ALL ON public.equity_briefs TO service_role;
ALTER TABLE public.equity_briefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read equity briefs" ON public.equity_briefs FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.intelligence_feed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL,
  title text NOT NULL,
  url text NOT NULL UNIQUE,
  source text,
  snippet text,
  image_url text,
  published_at timestamptz,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX intelligence_feed_topic_idx ON public.intelligence_feed (topic, published_at DESC);
GRANT SELECT ON public.intelligence_feed TO anon, authenticated;
GRANT ALL ON public.intelligence_feed TO service_role;
ALTER TABLE public.intelligence_feed ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read intelligence feed" ON public.intelligence_feed FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.route_seo_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path text NOT NULL,
  lang text,
  title text,
  description text,
  og_image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.route_seo_overrides TO anon, authenticated;
GRANT ALL ON public.route_seo_overrides TO service_role;
ALTER TABLE public.route_seo_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read seo overrides" ON public.route_seo_overrides FOR SELECT TO anon, authenticated USING (true);