<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
- No brown/tan/maroon/sienna/chocolate or muted dark orange/red; no stone-*, amber/orange/yellow 700+, or red-900. Warm colors on dark surfaces are solid text/lines/borders only, never rgba fills.
- Legacy host compatibility: see src/components/dashboard/AGENTS.md.
- Analyst chat and MCP server share `src/lib/analyst/search.ts` over the static snapshot `src/lib/analyst/knowledge.json` (rebuilt from `public/canton/data/*`, incl. scraped homepages in `sites.json`); keeps answers grounded and the Worker free of runtime scraping.
- GitHub refresh: `scripts/github-expand.py` (inventory Registry-linked accounts) then `scripts/github-analyse.py` (merge into github.json, re-analyse in-scope repos from history-only clones); then developers-build.py. Keeps the Registry, GitHub and Developers pages on one snapshot.
- Canton Signal Feed is filled by the 5-minute `/api/public/feed-sync` schedule into `feed_items` (websites rotate in batches, GitHub accounts hourly, fetched in parallel); the static dashboard reads it from `/api/public/feed-items`, and `src/research/feed-sources.json` is derived from the registry snapshot.
- Feed story rewrites are stored in `feed_articles` (keyed by source URL); `/api/public/feed-rewrite` runs every 5 minutes, rewriting a small locked batch of not-yet-rewritten stories and pausing on AI credit/permission errors, so readers rarely wait for a live rewrite.
- Muse briefings come from the `PlatoDataNetwork/canton-infiniti-feed` JSON Feed via `src/research/muse-sync.server.ts` (run inside the hourly feed sync) and are stored verbatim in `feed_items` (source_type `muse`) plus a ready `feed_articles` row, so the rewrite job never touches them.
- The community website (/, /about, /ecosystem, /research, /community, /disclaimer, /api-docs) is native React using `SiteLayout`; the iframe dashboard lives at /app (and /app/$), while the legacy /$ catch-all still serves the dashboard so old shared links keep working.
- Company spotlight articles carry a generated "Company links" block built from each company's `registry.json` links by `scripts/spotlight-links.py`; re-run that script after the registry snapshot refreshes so spotlights never show stale or missing GitHub/social links.
- Registry/Canton white papers are pulled by `scripts/whitepaper-pull.py` + `scripts/whitepaper-publish.py`: PDFs go to Lovable Assets (pointers in `scripts/whitepaper-assets.json`), extracted text to `public/canton/data/wp/<slug>.json`; keeps the repo free of large binaries. `whitepaper-publish.py` regenerates `src/research/whitepaper-files.ts` through `scripts/whitepaper-files.py`, the allow-list the download route serves from.
- White paper downloads are served same-origin by `/api/public/whitepaper-pdf?slug=...`, which streams the stored copy back as an attachment so readers never leave the current site's host; the asset host rejects non-browser user agents, so that route sends a browser-like UA.
- Canton Explorer (`public/canton/explorer.js`, `#/explorer`) reads Lighthouse only through the cached allow-list proxy `/api/public/explorer`; the key stays server-side and caching keeps the live feed under the plan rate limit.
- Explorer paints a timestamped public startup snapshot before live requests; proxy reads deduplicate and back off on rate limits, and failed totals retry so first-screen data never depends on Lighthouse availability.
- CIP uses pure tested math in `src/research/cip-math.ts`, durable observed daily market snapshots in `cip_market_snapshots`, and an authenticated midnight UTC `/api/public/cip-sync` callback; intraday quotes mark the last basket without rewriting historical weights. Committed legacy prices are only a CC benchmark, not reconstructed CIP performance.
- CIP reserve and token-supply figures remain unverified until real custody and issuance are connected; model notional holdings separately to avoid presenting simulated backing as actual assets.
- The website's `/cip-index` page introduces CIP and links to the existing `/app/index` dashboard; keep calculations in the shared protocol implementation rather than duplicating them in website copy.
- CIP chart comparisons use constituent price histories independently normalized to 100; never infer historical CIP basket performance from them.
- CIP modeled NAV scales the protocol's unit holdings by an explicit initial-capital assumption, marks each constituent at current prices and divides net value by the modeled float; never derive dollar NAV from index points alone.
- The website Agent (`src/agent/`, POST `/api/agent`) answers from `src/lib/analyst/search.ts` plus Firecrawl web search/read, logs to `agent_exchanges` via the `log_agent_exchange` RPC, and runs on every host with its own OpenAI key.
- Registry "Analyse" (inside the /app frame) posts `ci:analyse` to the parent, which opens the Agent focused on that project; `/api/agent` takes `focus` (added to the system prompt) and `mode:"suggest"` (fresh news-based follow-ups, skipping shown/asked ones) so both share one endpoint.
- Canton Calendar's authenticated five-minute calendar-sync callback persists each official source independently in calendar_source_snapshots; public calendar-events only reads these snapshots. Preserve last successful events on outages, keep attempted/successful timestamps separate, reconcile dates by stable IDs, deduplicate at read time, and never infer cancellation from disappearance.
- Calendar subscriptions use a same-origin public ICS feed over the shared snapshot reader, with stable event UIDs and explicit cancelled status; calendar providers decide their own refresh cadence, so never promise five-minute subscriber updates.
- Calendar date normalization reuses one Eastern-time formatter, and public snapshot reads allow bundled publishable configuration on external hosts; this keeps scheduled CPU work bounded and external deployments independent of privileged credentials.
- New research batches use a shared static catalog consumed by the website and dashboard, with HTML article bodies generated by scripts/publish-research.py; this prevents list drift and validates narrative length and source references before publication.

- The pathless dashboard layout owns the native sidebar and native/legacy page split; see src/components/dashboard/AGENTS.md for root-address routing and compatibility rules. Styles come from `public/canton/host.css`, generated by `scripts/host-css.py` (re-run after editing `public/canton/index.html` styles); this keeps one route system while pages are ported one at a time.
- Whitepaper math uses labelled `:::equation` TeX blocks rendered with locally vendored KaTeX (HTML and MathML); keep explanations outside formulas so math is accessible and mobile overflow stays within the equation.
- Share candidates via `cip-candidates.ts`; the native `/app/backtest` uses dated public snapshots and the pure `cip-backtest.ts` engine, separate from durable observed CIP. Freeze current screened membership, accept only exact UTC price observations, pause gaps, and solve proportional execution costs from available capital to avoid look-ahead and external funding.
- CIP candidate definitions live in browser-safe `cip-basket.ts`, shared by the protocol server and research tools; `cip-candidates.ts` re-exports them for backtesting compatibility to prevent membership drift without importing server code into the client.
- Fixed-basket short simulations use pure `cip-short-math.ts` with immutable entry units, restricted proceeds and explicit cost ledgers; scenario marks must never be labelled historical, and saved quotes carry source/capture timestamps.- RWA Spotlight series lives in `scripts/rwa-series.json`, published by `scripts/publish-rwa.py` into its own `research/rwa-2026.json` catalog (read by website and dashboard research lists); keeps it separate from the fixed 20-article editorial batch rules.

- Imported SIP pages live under `src/sip/` (routes `/app/sip-*`): a `router-shim` maps their old react-router paths to `/app/sip-*`, `src/sip/sb.ts` routes `functions.invoke` to `/api/public/sip/$fn` (old edge functions converted in `src/sip/server/`), and `.sip-root` scopes their original palette; keeps the copied code close to its source.
- Research/white paper/deck PDFs are built client-side by `src/lib/pdf-export.ts` (exposed to the static scripts as `window.CantonPdfExport` via legacy-host, driven by `public/canton/pdf.js`) from the live DOM, so a translated page saves in that language; print is only the fallback.
- Legacy Overview renders from required local snapshots independently of optional live index/history requests; update only index fields when they arrive so a market-provider delay cannot block Terminal entry or reset navigation/scroll.
- Registry Showcase-link availability is a non-suspending supplemental query; Galaxy reuses the host registry, and classic Index loads comparison history independently so unrelated data cannot gate ready content.
- Calendar and company Market reuse prior observations during refresh; index reference history is bundled and optional derivatives are bounded so supplemental providers cannot delay ready data.
- The feed scheduler hangs up about 4.5s after it fires, so `runFeedSync` must finish inside `RUN_BUDGET_MS`: it alternates its web and GitHub phases and `syncMuse` writes only briefings whose fingerprint changed. A run that overruns is aborted mid-flight, keeps its lock set and stores nothing.

- The native `/app/validators` page paints from `public/canton/data/validators-startup.json` then refreshes through the cached `/api/public/explorer` proxy; ranking/status math lives in pure, tested `src/validators/validator-math.ts` so scores stay consistent.
- The native `/app/developers` directory and `/app/developers/$devId` profiles read `public/canton/data/developers/` (index.json = Canton core + directory, index-feed.json = feed + org, d/ and r/ = profile and repo shards), built by `scripts/developers-build.py` from github.json (merged by commit identity + name, e-mails stripped) plus the canton-signals-sandbox GitHub developer export (matched by login/name, new accounts as `gh-<login>`, stats from GitHub REST, cached). Rebuild command in the script header; re-run it after github-sync so profiles match the repo snapshot.
- CCTools projects come from `scripts/cctools-import.py` (cached JSON-LD; never overwrites); then re-run focus-classify.py + card-copy.py.

- Line-clamped card text is trimmed to whole words by `src/lib/fit-lines.ts` (from `ResearchArchive`) so narrow layouts never slice words or show the clamp ellipsis; re-fit on resize, don't rely on the CSS clamp alone.

- Daily directory check: see src/registry-sync/AGENTS.md.
- Native CIP price surfaces share one deduplicated, browser-cacheable request; render dated archived replies when live providers miss the interactive deadline, never recording them as fresh ticks — prevents blank pricing and duplicate provider work.
- Constituent price pages (/app/asset/$id, `src/asset-page/`) read CoinGecko only via `/api/public/market-data` and a compact snapshot from `scripts/asset-snapshot.py`; re-run it after registry/GitHub refreshes.
- The Constituents tab reuses AssetPage in a dismissible pricing overlay and ranks the held CIPX basket by descending observed market cap (constituent-ranking.ts); preserves tab position and keeps portfolio membership distinct from index ranking.
- A company deliberately taken out of the Registry must also be listed in the `blocked` array of `src/registry-sync/known.json`: the daily directory check treats blocked ids as already known and `scripts/registry-known.py` carries the list forward, so a source directory that still lists the company cannot re-add it.
- Owned image variants are built by scripts/optimize-images.py into CDN pointers and public/media/images.json; React and legacy readers share that manifest so responsive choices stay consistent and originals stay unchanged.
- Public Intelligence uses aligned grid text slots with resize-aware word fitting, full List text and an inert animated filter wrapper for consistent cards and safe focus.
- Site search (header box + /app/search) queries the Algolia "canton" index from the browser with a search-only key (src/lib/algolia.ts); re-index offline with scripts/algolia-sync.mjs after registry, research or intel-snapshot refreshes.
- Public v1 API: see src/lib/public-api/AGENTS.md.

- Asset proxy: vercel.json.

- Internal CRM lives inside the dashboard at `/crm`. Its developer list IS the /developers directory (`public/canton/data/developers` index files + `profiles.json`, via `src/crm/directory.ts`); never copy developers into the database. `crm_contacts` only holds CRM work (stage, owner, tags, follow-up) per developer, keyed by GitHub login (or directory id when no login), created the first time the team works on someone. The CRM (`src/routes/_dashboard.crm*.tsx`, `src/crm/`), listed in the sidebar's "CRM" group (`src/components/dashboard/nav.ts`). It is **team-only** (owner's decision, 2026-12-18): every `crm_*` table allows signed-in CRM members only (admins, `crm_team_members`, or confirmed `@platodata.io` emails) and nothing for anon. Never add anonymous or public access to `crm_*` tables or `is_crm_member()`. CRM writes go through `useAct` (`src/crm/ui.tsx`) so a failed save shows its error; keep bulk writes batched. `/crm/import` copies the sandbox CRM once and is safe to re-run (it never duplicates).

- **AI calls go to OpenAI, not the Lovable gateway** (owner's decision, 2026-12-24; overrides the "AI gateway" line in the Lovable block above). Every call uses `src/lib/server/ai-gateway.ts` (`OPENAI_API_KEY`, one model constant) or `createResponsesCall` in `src/research/responses.ts`. Live web searches use `webResearch` in the same file; each one is paid, so keep results reused (see `src/sip/server/stock-brief.ts`). Hand-run Python scripts use `scripts/openai_call.py`. Never add a call to `ai.gateway.lovable.dev`. `LOVABLE_API_KEY` stays for the connector gateway only (GitHub, social posting, Botric); `AI_PROXY_URL` and `AI_PROXY_SECRET` stay for the Botric proxy.
- The Analyst page is src/analyst-desk/ (page, evidence panel, live wire, Know Canton game). It shares useAgent and runAgent with /ask and the floating Agent; it sends `answer_mode`, whose instruction text lives only in src/agent/modes.ts and makes every answer use the site tools and You.com together. Its company list is public/canton/data/analyst-cards.json, rebuilt by scripts/site-stats-build.py.
