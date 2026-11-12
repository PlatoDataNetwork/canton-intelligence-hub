ALTER TABLE public.feed_articles ADD COLUMN status text NOT NULL DEFAULT 'ok';
ALTER TABLE public.feed_articles ADD COLUMN error text;
ALTER TABLE public.feed_articles ADD COLUMN attempts int NOT NULL DEFAULT 1;