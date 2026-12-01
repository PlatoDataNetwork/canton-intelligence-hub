# Completed Infiniti drop delivery

Rule: a completed Infiniti article must be readable in Canton Signal Feed immediately after storage; an already-open reader must discover it without a manual reload. Discovery and incomplete articles are not publication, and settled article content and timestamps must not be changed.

## Checked paths

- `intel/engine.server.ts`: stores the completed V2 article, saves the readable Feed body, then lists it and marks the source used. A failed delivery retains the stored article and retries delivery without another AI rewrite or a new date.
- `/api/public/briefing-build`: existing managed quarter-hour callback; reconciles missing completed V2 listings before building a digest. Does not require another schedule or artificial news when fewer than three fresh candidates exist.
- `feed-delivery.server.ts`: bounded reconciliation reads published articles only, skips empty bodies and already-delivered slugs. Repair does not edit existing publications.
- `briefing.server.ts`: completed digest body precedes its listing; insufficient new candidates skip generation. Existing minimum remains unchanged.
- `muse-sync.server.ts`: original external Infiniti JSON Feed stores changed completed bodies before their listings; last original drop observed was 23 November. `feed.js` now includes this Muse path in the default Canton Signals source alongside both local generators.
- `/api/public/feed-items`: completed-body allow-list applies to full and fast update reads. `updates=1` separately reads latest briefings and recent activity, so heavy GitHub/full-archive reads cannot block briefing updates. Settled response cache only, 30-second TTL, bounded database fetches.
- `feed_rewritten_urls` and `get_feed_article` (migration 0032): already require `status=ok` and nonempty stored Markdown; unchanged.
- Public `/feed`, Terminal `/app/intelligence`, alternate `IntelList`, `/blog`, and `DeckLive`: common `watchFeedItems` fetches fast updates immediately, polls every minute while visible, reads the full archive independently, and retains shown content during errors.
- Native `FeedMount` and in-page `legacy-host`: both install the shared refresh bridge; the static dashboard has a minute/visibility fallback for standalone use. Both use the updated script version.
- Public/Terminal V2 archives: shared `SignalsV2List` refreshes only the current V2 listing loader; complete-body public reads already enforced by `signals-v2.functions.ts`.
- Public/Terminal direct story loaders, `/api/public/feed-story`, and `getIntelStoryBySlug`/`getIntelArticle`: resolve stored completed articles on open; no requirement to rewrite settled article bodies.
- `sitemap.xml`: lightweight parent index for `sitemap-pages.xml` and `sitemap-feed.xml?page=N` groups of at most 1,000 stories. Each group reads only its own page of live completed Feed entries and is cached for one hour; source failures never return a partial archive. The original `sitemap-feed.xml` address serves group one.
- Public v1 API/MCP snapshot directory data is not a live briefing list; its `/v1/changes` surface reads live feed ingestion. `/signals` is the canonical Infiniti publication feed; the former independent `signals`-table archive was retired by the plural-slug consolidation.

## Verification

21 focused regression tests cover completed-body-before-listing order, no unfinished publication, missing-only reconciliation, preserving original timestamps, immediate independent update reads, one-minute refresh, hidden-page behavior, and retry/overlap safeguards.

The authenticated preview quarter-hour callback reported `delivered: 1`, repairing the missing Johnson article while preserving its 24 November publication date. Subsequent public database reads and the live Feed began timing out/returning 502; database health metrics and query tools were also unavailable. Live post-repair article read-back must be rechecked after service recovery; no claim of live verification during that interruption.