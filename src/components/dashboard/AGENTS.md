# Dashboard routing

- Dashboard content lives under the pathless `_dashboard` layout; `dashboard-path.ts` translates canonical root URLs and original legacy renderer keys so all dashboard navigation stays prefix-free.
- Keep `/app` and `/app/$` as compatibility redirects, public `/feed/<slug>` readers unchanged, `/community` on the website and dashboard Community at `/social`; this preserves shared links and distinct website content.
- The canonical Signal Feed is `/signals`; `/signal`, `/app/signal`, `/app/feed` and bare `/feed` permanently redirect there with suffix/query/hash preserved, while public `/feed/<slug>` articles remain unchanged.
- Every slug rename must update `DASHBOARD_SLUG_REDIRECTS`, navigation/search/static references and `SITEMAP_PAGE_PATHS` together; retain a 301 for the old path and test story suffixes and browser state before removing its route.
- `/overview` is the dashboard entry while `/` stays the public home page; determine dashboard header/mobile context from the matched layout, never from a URL prefix.
- Data Exports (`DataExports`) is the Terminal page at `/api`; `/api-docs` permanently redirects there with query and hash preserved, and `/data-export` shows the shared `ApiDocsPage` simple flow; both render the fixed `ApiKeyProfile` key locker.
- Analytics and X Data live in the administrator area (src/admin/AGENTS.md); `/analytics`, `/x-data`, `/network/analytics` and `/seo` permanently redirect there through the slug map with query and hash preserved. Keep `admin` out of `NAV_ICONS`, whose keys count as public addresses. `/network` remains the separate native network explorer (see src/network/AGENTS.md).
- DocumentActions portals shared React buttons into the legacy paper's empty slot; the Canton ecosystem Deep Dive uses the shared React research deck at `/research-deck` in a same-origin overlay, with old deck URLs redirecting there and an allow-listed stored dark PDF download. Other decks keep isolated legacy renderers; this replaces only the approved Deep Dive without disrupting the paper.
- Power25 uses one dated static editorial catalog and React portals in dedicated paper/overlay slots; keep the full sourced Markdown roster for exports and strip portal markup when cloning to avoid stale controls.

- The outer `/` and `/$` routes host the static dashboard in an iframe; the dashboard posts `ci:route` messages and the parent mirrors them into the address bar with replaceState (the iframe's hash changes already create history entries, so pushing would double Back).

- Vercel deploys proxy `/__l5e/*` to Lovable via `vercel.json` (asset URLs are relative).
- Terminal side spacing is owned by `--terminal-gutter` in terminal-frame.css (shared, byte-identical on every site), matching Analytics' centered 1400px frame with 24px desktop/16px mobile inner gutters; apply it to page wrappers, not cards or overlays, to keep native, legacy and imported views aligned.
- Keep the Signal Feed header fallback equivalent to the shared page heading and advance its script revision in all three entry points together, so external and cached views retain both title lines.

- Research web results mount only into the legacy reader’s dedicated empty slot and reuse the same-origin Signals search endpoint; keep supplemental coverage outside the report and exports. Normal reader headers share the left grid column with the article, while the sticky results rail spans both rows and scrolls within the viewport.

- Research reader headings use one primary-colored title without a forced subtitle break, the tokenization report included.
