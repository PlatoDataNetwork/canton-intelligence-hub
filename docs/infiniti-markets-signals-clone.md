# Infiniti Markets: complete `/signals` clone

Use this as the implementation brief in the **Infiniti Markets** project chat. Canton Signals is the source; Infiniti Markets is the destination. The destination currently has no feed tables or server routes, so create those before attempting to insert data.

## Architecture

- One-way synchronization from Canton Signals to Infiniti Markets every five minutes (288 checks per day).
- The destination owns local copies of `feed_items`, completed public `feed_articles`, Registry project context and GitHub-project coverage.
- The destination calls only key-protected HTTPS APIs. Never share or request the source database password, service key, full connection string or database-wide read grant.
- Keep source API credentials in destination server secrets, never in browser code, repository files or logs.
- Copy the feed interface and reader, but not source ingestion, AI rewriting, social posting, user, analytics or private job tables.

Source project for cross-project checkout: `Canton Signals` / `0010867a-6723-40dc-979c-6835a3042bf7`.

Server-only source base URL:

```text
https://canton-ecosystem-compass.lovable.app/api/public/v2/signals
```

This backend URL is not a visitor-facing link. Do not publish source credentials or use a `VITE_` prefix for them.

## Source endpoints already implemented

All require `x-api-key: csk_...` and return JSON with CORS and quota headers.

1. `GET /sync?since=<ISO>&after=<id>&limit=<1..1000>`
   - Complete `feed_items` rows: `id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta,updated_at`.
   - Stable order: `updated_at ASC, id ASC`.
   - Omit both cursor fields to begin at the epoch and backfill everything.
2. `GET /articles/sync?since=<ISO>&after=<url>&limit=<1..1000>`
   - Completed public rewrites from `feed_articles`, including the full `article` JSON and Markdown.
   - Stable order: `updated_at ASC, url ASC`.
   - Only `status=ok` rows with a nonempty `article.markdown` are returned.
3. `GET /context`
   - `{ data: { registry, githubProjects } }`, the Registry lookup and GitHub coverage used by `/signals`.

Both sync list endpoints return:

```json
{
  "data": [],
  "has_more": false,
  "next_cursor": { "since": "2026-12-01T15:40:00+00:00", "after": "last-id-or-url" }
}
```

Use `next_cursor` verbatim in the next request. `after` for articles is a complete URL and must be transported as a query parameter through `URLSearchParams`, never interpolated into a PostgREST filter.

## 1. Create destination schema first

Apply this through the destination project's Lovable Database migration tool. It creates public read-only feed content and private sync cursors. Browser roles cannot insert, update or delete feed rows. Only the destination's trusted server code can write the mirror.

```sql
CREATE TABLE public.feed_items (
  id text PRIMARY KEY,
  url text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  host text NOT NULL DEFAULT '',
  source_type text NOT NULL DEFAULT 'web',
  project_ids text[] NOT NULL DEFAULT '{}',
  published_at timestamp with time zone,
  fetched_at timestamp with time zone NOT NULL DEFAULT now(),
  meta jsonb NOT NULL DEFAULT '{}',
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.feed_items TO anon, authenticated;
GRANT ALL ON public.feed_items TO service_role;
ALTER TABLE public.feed_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Feed items are public" ON public.feed_items
  FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX feed_items_updated_at_id_idx ON public.feed_items (updated_at, id);
CREATE INDEX feed_items_published_at_idx ON public.feed_items (published_at DESC);
CREATE INDEX feed_items_fetched_at_idx ON public.feed_items (fetched_at DESC);

CREATE TABLE public.feed_articles (
  url text PRIMARY KEY,
  article jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'ok',
  error text,
  attempts integer NOT NULL DEFAULT 1,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.feed_articles TO anon, authenticated;
GRANT ALL ON public.feed_articles TO service_role;
ALTER TABLE public.feed_articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ready feed articles are public" ON public.feed_articles
  FOR SELECT TO anon, authenticated USING (
    status = 'ok'
    AND jsonb_typeof(article->'markdown') = 'string'
    AND length(btrim(article->>'markdown')) > 0
  );
CREATE INDEX feed_articles_updated_at_url_idx ON public.feed_articles (updated_at, url);

CREATE TABLE public.feed_sync_state (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}',
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.feed_sync_state TO anon, authenticated;
GRANT ALL ON public.feed_sync_state TO service_role;
ALTER TABLE public.feed_sync_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signals context is public" ON public.feed_sync_state
  FOR SELECT TO anon, authenticated USING (key = 'signals-context');
```

Do not add modification triggers to the destination feed tables: `updated_at` is the **source** modification time and must be preserved during upserts.

Create these source-compatible read functions in the destination, with the same public-content checks. They support the feed list, article reader and sitemap:

- `feed_rewritten_urls(_urls text[]) RETURNS SETOF text`
- `get_feed_article(_url text) RETURNS jsonb`
- `feed_sitemap_count() RETURNS bigint`
- `feed_sitemap_page(_offset integer, _limit integer) RETURNS SETOF text`
- `feed_sitemap_page_dated(_offset integer, _limit integer) RETURNS TABLE(title text, published_at timestamptz)`

Copy their current definitions from the Canton Signals project (the source database functions and `drizzle/migrations/0032_require_completed_feed_articles.sql`). Keep `SECURITY DEFINER SET search_path = public`, grant execution only to `anon` and `authenticated` where the public feed requires it, and do not copy writer/ingestion functions such as `ready_article_urls` or `feed_articles_sync`.

## 2. Store source access securely in Infiniti Markets

Create a dedicated source API key through:

```http
POST https://canton-ecosystem-compass.lovable.app/api/public/v2/keys
Content-Type: application/json

{"email":"Infiniiti@w3ai.io","label":"infiniti-markets-signals-clone"}
```

The response shows the key once. Immediately store it as the destination server secret `CANTON_SIGNALS_API_KEY`; never print, commit or return it. Store the source base above as server-only `CANTON_SIGNALS_SYNC_BASE`.

## 3. Add the destination sync callback

Create `src/routes/api/public/feed-mirror-sync.ts` with a `POST` handler under `server.handlers`.

- Immediately call the destination's generated `authenticateCronRequest(request)` and return any denial response.
- Read both source environment variables inside the handler. Fail closed with a non-secret configuration error if either is absent.
- Load `supabaseAdmin` inside the handler, after callback authentication.
- Use separate sync-state keys: `signals-items`, `signals-articles`, and `signals-context`.
- Start each missing cursor at `1970-01-01T00:00:00Z` with no `after` value.
- Fetch bounded pages with `limit=1000`, `x-api-key`, and an eight-second request timeout.
- After each successful response, upsert items with `onConflict: 'id'` and articles with `onConflict: 'url'` in chunks of at most 200. Preserve every source column, especially `meta`, `article`, `project_ids`, `fetched_at` and `updated_at`.
- Save that page's `next_cursor` only after its upsert succeeds. A timeout or failed write must leave the prior cursor intact so the next run retries safely.
- Alternate items and articles so a large item backfill cannot starve rewrites. Stop at four pages per resource or a four-second overall deadline, whichever comes first. Subsequent scheduled runs resume automatically until `has_more` is false.
- Refresh `/context` when `signals-context` is older than one hour or missing. Store its complete `data` value under sync-state key `signals-context`.
- Return only counts, completion flags and cursors; never return the API key.
- Keep all work inside the originating request; do not detach promises after the scheduler disconnects.

Create the destination managed HTTP schedule with:

```text
name: signals-mirror-sync
schedule: */5 * * * *
target_path: /api/public/feed-mirror-sync
body: {}
```

The initial backfill is deliberately resumable across several five-minute runs. Do not disable later runs after the first empty page; that empty page is the ongoing update check.

## 4. Recreate the actual Signals interface locally

Check out the source project and copy/adapt these current files:

- `src/components/dashboard/FeedMount.tsx`
- `public/canton/feed.js`
- `public/canton/feed.css`
- `src/routes/_dashboard.signals.index.tsx` as destination `src/routes/signals.index.tsx`
- `src/routes/_dashboard.signals.$slug.tsx` as destination `src/routes/signals.$slug.tsx`

The destination has no `_dashboard` layout, so render `FeedMount` directly and keep `ssr: false`. Add unique destination head metadata for `/signals` and `/signals/$slug`; do not create a competing `/` route. Preserve the complete search, source/project/topic/category/verification/impact/time filters, Cards/List preference, project links, article overlay, fullscreen/Escape behavior, source attribution and disclaimers.

Adapt data calls to the destination's same-origin endpoints:

- `GET /api/public/feed-items` and `?updates=1`
- `GET /api/public/feed-story?slug=...`
- `POST /api/public/canton-article` with `{url}`
- `GET /api/public/feed-context` for the Registry object instead of `/canton/data/registry.json`

Copy/adapt the source implementations of:

- `src/routes/api/public/feed-items.ts`
- `src/routes/api/public/feed-story.ts`
- `src/routes/api/public/canton-article.ts`
- `src/research/rewrite.server.ts` (stored-article reader only)
- `src/lib/feed-publication.ts`

Keep publication rules identical: non-GitHub stories display only when a completed stored rewrite exists. `feed-items` reads local `feed_items` and local `feed_rewritten_urls`; obtain `githubProjects` from local `signals-context`. `feed-context` returns the locally stored context value. Public routes use the destination publishable client and the RLS policies above; only the authenticated mirror callback uses the privileged destination client.

Keep GitHub repository/commit detail links and reads working as in the source feed. Do not introduce GitHub ingestion into the destination; it only displays facts for already mirrored GitHub signals.

Do not copy the wider dashboard sidebar, ticker, Agent, pricing overlay, Signals V2 tables, `intel_*`, `social_posts`, `feed_sync_state` writer history or source AI jobs. They are not required by the actual feed and reader.

## 5. Verify before enabling the schedule

- Missing/wrong source API key returns 401 without writing local data.
- Unauthenticated destination callback returns 401; a valid managed callback succeeds.
- First item and article pages insert complete rows; repeating the same page causes no duplicates.
- A source edit changes `updated_at` and updates the existing destination row rather than inserting a duplicate.
- Cursor resume starts after the last emitted id/URL, including pages where many rows share one timestamp.
- Initial backfill eventually reaches all source items and all completed rewrites; counts reconcile by source type/status.
- `/signals` displays Infiniti Briefings, web stories and GitHub signals with working filters and Registry names.
- `/signals/$slug` opens a real mirrored story with complete Markdown, attribution, related project links and source links.
- Registry context and `githubProjects` come from the local saved context, not live source requests during page visits.
- Existing Infiniti Markets pages remain unchanged, phone/desktop feed layouts work, and sitemap output uses the local mirrored stories.

Publish Canton Signals before starting the destination backfill so the server-only source base contains these endpoints.
