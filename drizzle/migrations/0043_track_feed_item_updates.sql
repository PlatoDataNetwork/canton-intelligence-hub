ALTER TABLE public.feed_items
  ADD COLUMN updated_at timestamp with time zone NOT NULL DEFAULT now();

COMMENT ON COLUMN public.feed_items.updated_at IS 'Last row modification time for incremental feed synchronization.';

CREATE OR REPLACE FUNCTION public.feed_items_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER feed_items_touch
BEFORE UPDATE ON public.feed_items
FOR EACH ROW
EXECUTE FUNCTION public.feed_items_touch();

CREATE INDEX feed_items_updated_at_id_idx
  ON public.feed_items (updated_at, id);