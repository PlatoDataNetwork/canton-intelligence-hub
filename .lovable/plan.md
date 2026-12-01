# Feed-only mirror for Infiniti Markets

## Source project (Canton Signals)
- Add an `updated_at` timestamp and update trigger to `feed_items`, plus an index for efficient incremental reads. Existing rows remain unchanged apart from receiving their sync timestamp.
- Add an API-key-protected, cursor-paginated sync endpoint returning complete `feed_items` rows in stable `updated_at, id` order. No other tables or private database access are exposed.
- Add focused tests for cursor validation, page limits, ordering and continuation; run the relevant API tests and verify the endpoint with an authenticated request.

## Destination project (Infiniti Markets)
- Prepare a self-contained setup guide for its own project chat: create a local `feed_items` mirror and sync-state storage, call the source endpoint with a secret API key, upsert rows, and save the cursor.
- Use the confirmed five-minute schedule (288 checks per day), with bounded batches and retry-safe idempotent writes.
- Apply and verify the destination changes from the Infiniti Markets chat because cross-project access here is read-only.

## Safety and scope
- One-way synchronization only: Canton Signals to Infiniti Markets.
- No database password, service key, full connection string, or database-wide read grant is shared.
- Only `feed_items` is mirrored; rewritten article bodies and unrelated tables/functions are excluded.
