# Ready-data loading check

Rule: ready observations must remain visible while optional live services refresh; unavailable new data must not be invented or presented as current.

## Read and opened
- Explorer: timestamped startup totals, transfers, rounds and history paint independently; retries and proxy backoff verified on desktop and phone.
- Overview, Registry, Galaxy, Graph/MindMap, Adoption, Divergence, GitHub, Sources, Methodology, Social Pulse: required local snapshots; supplementary live data does not gate these views.
- Research, Showcase, Whitepapers and Backtesting: required local catalogs or dated inputs, not live-provider waits. Research/article/deck bodies require their actual source files.
- Main Index: initial protocol view renders immediately; live marks update separately. Classic Index requires current protocol observations, but comparison history is independent.
- Calendar: saved snapshot reader, not live source scraping. Reuses the previous in-page observation on navigation; browser-verified with refresh aborted.
- Intelligence list: bundled rewritten-only metadata renders before refresh. Story page requires the stored successful article; it never waits for a new rewrite.
- Signal Feed: only successfully stored rewrites are listed; no new browser-cache seed introduced. Rewrite eligibility reads now run concurrently rather than serially.
- Company Market: expired but timestamped observations paint before refresh and survive a failed update; price chart stays independent. Tested with live refresh held pending.
- CIP Media, Oracle, Sentiment, Stack: opened and read. Media, quote/chart and ticker-news calls now use existing same-origin services instead of retired function URLs; Media retains previously obtained videos on refresh failure. New AI research has no ready result until generated and does not block the surrounding page.
- Public Home, About, Research, Community, CIP introduction, Disclaimer, API documentation, Proposal and redirects: source-read; their initial content is static, not gated on live data.

## Background paths and stored readers
- Calendar sync/read/ICS: independent source snapshots preserved on outages; dates and cancellation rules unchanged.
- CIP daily sync: durable daily captures remain immutable; live refresh and comparison histories do not rewrite historical observations.
- Feed sync/rewrite: scheduled independently of readers; previous successfully rewritten stories remain readable. Muse remains verbatim.
- Database functions `feed_rewritten_urls` and `get_feed_article`: read successful stored rows only; no runtime generation. Permissions and rows unchanged.
- Explorer and market proxies: public reads only; no database schema or settings changes.

## Verification limits
25 preview screens opened; this is not a full authenticated-flow or external-link audit. Calendar navigation and Explorer first-screen data were exercised end-to-end; company refresh and quote/chart paths also have targeted tests. Provider data availability and new AI reports were not verified on every imported screen. Public deployment remains unchanged until publishing; third-party rate limits still apply to fresh data. Explorer's bundled fallback is explicitly timestamped and live refresh attempts replace it; it is not a continuously scheduled snapshot.