CREATE OR REPLACE FUNCTION public.feed_title_slug(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT rtrim(left(btrim(regexp_replace(replace(lower(coalesce(t,'')),'&',' and '),'[^a-z0-9]+','-','g'),'-'),90),'-')
$$;
CREATE INDEX IF NOT EXISTS feed_items_title_slug_idx ON public.feed_items (public.feed_title_slug(title));

CREATE OR REPLACE FUNCTION public.feed_items_unique_title() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE base text := NEW.title; cand text; stamp text;
BEGIN
  IF current_setting('app.skip_title_dedupe', true) = '1' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.title IS NOT NULL AND (OLD.title = NEW.title OR OLD.title LIKE NEW.title || ' · %' OR OLD.title LIKE left(NEW.title,50) || '… · %') THEN
    NEW.title := OLD.title; RETURN NEW;
  END IF;
  IF length(btrim(coalesce(base,''))) = 0 OR NOT EXISTS (SELECT 1 FROM feed_items WHERE feed_title_slug(title) = feed_title_slug(base) AND id <> NEW.id) THEN
    RETURN NEW;
  END IF;
  stamp := to_char(coalesce(NEW.published_at, NEW.fetched_at, now()) AT TIME ZONE 'America/New_York', 'Mon DD, YYYY HH12:MI AM') || ' EST';
  cand := base || ' · ' || stamp;
  IF length(feed_title_slug(base)) > 55 THEN cand := left(base,50) || '… · ' || stamp; END IF;
  IF EXISTS (SELECT 1 FROM feed_items WHERE feed_title_slug(title) = feed_title_slug(cand) AND id <> NEW.id) THEN
    cand := cand || ' #' || left(md5(NEW.id), 6);
  END IF;
  NEW.title := cand; RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS feed_items_unique_title ON public.feed_items;
CREATE TRIGGER feed_items_unique_title BEFORE INSERT OR UPDATE OF title ON public.feed_items FOR EACH ROW EXECUTE FUNCTION public.feed_items_unique_title();

DO $$ DECLARE r record; stamp text; cand text; BEGIN
  PERFORM set_config('app.skip_title_dedupe', '1', true);
  FOR r IN SELECT id, title, published_at, fetched_at FROM (
    SELECT id, title, published_at, fetched_at, row_number() OVER (PARTITION BY feed_title_slug(title) ORDER BY published_at ASC NULLS LAST, id) rn
    FROM feed_items WHERE length(btrim(title)) > 0) x WHERE rn > 1
  LOOP
    stamp := to_char(coalesce(r.published_at, r.fetched_at) AT TIME ZONE 'America/New_York', 'Mon DD, YYYY HH12:MI AM') || ' EST';
    cand := CASE WHEN length(feed_title_slug(r.title)) > 55 THEN left(r.title,50) || '… · ' || stamp ELSE r.title || ' · ' || stamp END;
    IF EXISTS (SELECT 1 FROM feed_items WHERE feed_title_slug(title) = feed_title_slug(cand)) THEN cand := cand || ' #' || left(md5(r.id),6); END IF;
    UPDATE feed_items SET title = cand WHERE id = r.id;
  END LOOP;
  PERFORM set_config('app.skip_title_dedupe', '0', true);
END $$;