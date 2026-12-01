# Feed-only mirror for Infiniti Markets

## Source project (Canton Signals)
- Add an `updated_at` timestamp and update trigger to `feed_items`, plus an index for efficient incremental reads. Existing rows remain unchanged apart from receiving their sync timestamp.
- Add equivalent modification tracking to `feed_articles`, so completed rewritten stories shown on `/signals` synchronize too.
- Add API-key-protected, cursor-paginated sync endpoints returning complete `feed_items` rows in stable `updated_at, id` order and ready `feed_articles` rows in stable `updated_at, url` order. No other tables or private database access are exposed.
- Add focused tests for cursor validation, page limits, ordering and continuation; run the relevant API tests and verify both endpoints with authenticated requests.

## Destination project (Infiniti Markets)
- First create its missing local `feed_items` and `feed_articles` tables plus sync-state storage in its own Lovable Cloud database; no data can be inserted until that schema exists.
- Prepare a self-contained setup guide for its own project chat: call the source endpoints with a secret API key, insert/update items by `id` and rewrites by source `url`, then save the last sync cursors.
- Create the feed read functions needed to identify completed rewrites, read an article and generate feed sitemap pages; unrelated source functions stay excluded.
- Use the confirmed five-minute schedule (288 checks per day), with bounded batches and retry-safe idempotent writes.
- Apply and verify the destination schema and code from the Infiniti Markets chat because this chat has read-only access to that project and cannot insert into its database directly.

## Safety and scope
- One-way synchronization only: Canton Signals to Infiniti Markets.
- No database password, service key, full connection string, or database-wide read grant is shared.
- Mirror `feed_items` and the completed rewritten `feed_articles` currently eligible for `/signals`; unrelated tables, functions, failed rewrites and private sync bookkeeping are excluded.
