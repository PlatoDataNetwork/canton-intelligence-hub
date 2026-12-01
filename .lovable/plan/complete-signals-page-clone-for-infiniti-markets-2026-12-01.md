# Complete Signals page clone for Infiniti Markets

## Source project (Canton Signals)
- Track modifications to `feed_items` and completed `feed_articles`, with indexes for efficient incremental reads.
- Add API-key-protected, cursor-paginated endpoints for complete feed rows and ready rewrites, ordered by `updated_at, id` and `updated_at, url` respectively.
- Add a protected context endpoint containing the Registry project lookup and GitHub-project coverage used by `/signals`; no unrelated tables or private database access are exposed.
- Add focused tests for cursor validation, page limits, ordering and continuation; verify all sync endpoints with authenticated requests.

## Destination project (Infiniti Markets)
- First create its missing local `feed_items` and `feed_articles` tables plus sync-state storage in its own Lovable Cloud database; no data can be inserted until that schema exists.
- Prepare a self-contained setup guide for its own project chat: call the source endpoints with a secret API key, insert/update items by `id` and rewrites by source `url`, refresh Registry/GitHub context, then save the last sync cursors.
- Recreate the actual `/signals` FeedMount interface and `/signals/$slug` reader, including the legacy feed script/styles, local feed-items/feed-story/canton-article endpoints, search, filters, cards/list, attribution, overlays and GitHub repository details.
- Create the feed read functions needed to identify completed rewrites, read an article and generate feed sitemap pages; unrelated source functions stay excluded.
- Use the confirmed five-minute schedule (288 checks per day), with bounded batches and retry-safe idempotent writes.
- Apply and verify the destination schema and code from the Infiniti Markets chat because this chat has read-only access to that project and cannot insert into its database directly.

## Safety and scope
- One-way synchronization only: Canton Signals to Infiniti Markets.
- No database password, service key, full connection string, or database-wide read grant is shared.
- Mirror everything used by the actual `/signals` feed and reader: `feed_items`, completed rewritten `feed_articles`, Registry project lookup and GitHub-project coverage. Unrelated tables, failed rewrites, private sync bookkeeping, ingestion jobs and AI writers are excluded.
- The wider dashboard sidebar, ticker, Agent and pricing overlays are separate shell features, not part of the feed content clone.
