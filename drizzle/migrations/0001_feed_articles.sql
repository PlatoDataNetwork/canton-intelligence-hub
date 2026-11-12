CREATE TABLE public.feed_articles (
  url text PRIMARY KEY,
  article jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.feed_articles TO service_role;
ALTER TABLE public.feed_articles ENABLE ROW LEVEL SECURITY;