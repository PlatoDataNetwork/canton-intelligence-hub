CREATE TABLE public.intel_sources (
  id text PRIMARY KEY,
  name text NOT NULL,
  website text NOT NULL,
  priority text NOT NULL DEFAULT 'P1',
  category text NOT NULL DEFAULT 'registry',
  status text NOT NULL DEFAULT 'pending',
  discovered_at timestamptz,
  last_collected_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.intel_endpoints (
  id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES public.intel_sources(id) ON DELETE CASCADE,
  kind text NOT NULL,
  url text NOT NULL UNIQUE,
  verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  last_status int,
  last_error text,
  item_count int NOT NULL DEFAULT 0,
  interval_minutes int NOT NULL DEFAULT 60,
  next_check_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  enabled boolean NOT NULL DEFAULT true
);
CREATE INDEX intel_endpoints_due ON public.intel_endpoints (next_check_at) WHERE enabled AND verified;
CREATE TABLE public.intel_items (
  id text PRIMARY KEY,
  source_id text NOT NULL,
  endpoint_id text,
  url text NOT NULL,
  canonical_url text NOT NULL,
  title text NOT NULL,
  summary text,
  published_at timestamptz,
  first_detected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  content_hash text NOT NULL,
  collection_method text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  relevance text,
  article_slug text
);
CREATE INDEX intel_items_status ON public.intel_items (status, first_detected_at DESC);
CREATE TABLE public.intel_articles (
  slug text PRIMARY KEY,
  title text NOT NULL,
  summary text NOT NULL,
  body text NOT NULL,
  category text NOT NULL,
  verification text NOT NULL,
  impact text NOT NULL,
  entities text[] NOT NULL DEFAULT '{}',
  sources jsonb NOT NULL DEFAULT '[]',
  item_ids text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'published',
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX intel_articles_pub ON public.intel_articles (status, published_at DESC);
GRANT ALL ON public.intel_sources, public.intel_endpoints, public.intel_items, public.intel_articles TO service_role;
GRANT SELECT ON public.intel_articles TO anon, authenticated;
ALTER TABLE public.intel_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intel_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intel_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intel_articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published V2 articles are public" ON public.intel_articles FOR SELECT TO anon, authenticated USING (status = 'published');