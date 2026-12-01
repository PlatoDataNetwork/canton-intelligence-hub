# Feed-only mirror for Infiniti Markets

## Source project (Canton Signals)
- Add an `updated_at` timestamp and update trigger to `feed_items`, plus an index for efficient incremental reads. Existing rows remain unchanged apart from receiving their sync timestamp.
- Add an API-key-protected, cursor-paginated sync endpoint returning complete `feed_items` rows in stable `updated_at, id` order. No other tables or private database access are exposed.
- Add focused tests for cursor validation, page limits, ordering and continuation; run the relevant API tests and verify the endpoint with an authenticated request.

## Destination project (Infiniti Markets)
- First create its missing local `feed_items` table and sync-state storage in its own Lovable Cloud database; no data can be inserted until that schema exists.
- Prepare a self-contained setup guide for its own project chat: call the source endpoint with a secret API key, insert new rows and update existing rows by `id`, then save the last sync cursor.
- Use the confirmed five-minute schedule (288 checks per day), with bounded batches and retry-safe idempotent writes.
- Apply and verify the destination schema and code from the Infiniti Markets chat because this chat has read-only access to that project and cannot insert into its database directly.

## Safety and scope
- One-way synchronization only: Canton Signals to Infiniti Markets.
- No database password, service key, full connection string, or database-wide read grant is shared.
- Only `feed_items` is mirrored; rewritten article bodies and unrelated tables/functions are excluded.
