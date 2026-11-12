CREATE TABLE public.feed_items (
  id text PRIMARY KEY,
  url text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  host text NOT NULL DEFAULT '',
  source_type text NOT NULL DEFAULT 'web',
  project_ids text[] NOT NULL DEFAULT '{}',
  published_at timestamptz,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX feed_items_published_idx ON public.feed_items (published_at DESC NULLS LAST);
GRANT SELECT ON public.feed_items TO anon, authenticated;
GRANT ALL ON public.feed_items TO service_role;
ALTER TABLE public.feed_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Feed items are public" ON public.feed_items FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.feed_sync_state (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.feed_sync_state TO service_role;
ALTER TABLE public.feed_sync_state ENABLE ROW LEVEL SECURITY;