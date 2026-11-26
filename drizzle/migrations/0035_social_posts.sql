CREATE TABLE public.social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('signal','briefing')),
  dedupe_key text NOT NULL,
  item_urls text[] NOT NULL DEFAULT '{}',
  body text NOT NULL DEFAULT '',
  image_id text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','skipped')),
  platform_post_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  posted_at timestamptz,
  UNIQUE (channel, kind, dedupe_key)
);
GRANT ALL ON public.social_posts TO service_role;
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
CREATE INDEX social_posts_created ON public.social_posts (created_at DESC);