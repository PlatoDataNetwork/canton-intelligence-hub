## CRM sign-in page (30 Dec 2026)
- [x] /auth, /reset-password, CRM gate and sign-out, migration 0055, safe links and CSV cells, tests.
- [ ] Waits on the owner: a sender domain (for 6-digit codes), Google sign-in in the auth settings, and one admin account.

## Article production and CantonSignals half-hour briefings (29 Dec 2026)
- [x] Update writer gap/rolling cap, ten-minute publisher slots, shared story limits, rolling Crypto Briefings limit and x_canton half-hour slot keys; preserve quality gates, dedupe and posting safeguards.
- [x] Verify 113 focused cadence tests and the corrected 29-test rewrite suite; platform build/typecheck passes.
- [x] Final full suite: 1,275 passed / 7 existing failures, plus the existing app-routing suite import failure; all 142 affected tests pass. No real posts, cron changes or deployment.

## Canton InTokenization cover corrections (25 Dec 2026)
- [x] Correct first two video titles and thumbnails, the first film’s opening cover, online report cover and 49-page report download; browser checks and seven compatibility tests pass. Preview only.

# Roadmap

## Featured X video results
- [x] Show the supplied CantonSignals X video with a distinct public-results panel, preserving website campaign activity.
- [x] Verify public-only metrics, missing-value honesty, cache behavior and desktop/phone rendering; real X returned 2,347 impressions, 18 video views and one reply. One original embedded player, refresh and 22 tests pass. Preview only.

## Signals archive optimization (17 Dec 2026)
- [x] Replace dozens of archive row/rewrite requests with one read-only published-archive database result and a completed-article index.
- [x] Stream the archive without retaining it in server memory; retain 30-second HTTP/edge caching and existing publication rules.
- [x] Add an opt-in compact Signals archive (~22 MB versus ~31 MB), preserving the existing object archive and all displayed metadata; bump all three feed script references together and allow 60 seconds for slow cold connections.
- [x] Verify 52,800+ unique published signals, ordering, ready/unfinished parity, normal pagination and updates; ten focused tests pass. Native cold loads completed in 10.9–19.4 seconds, standalone background loading and legacy script parity passed. Preview only; hosted edge-cache behavior remains a post-publish check.

## Index scenario tabs (17 Dec 2026)
- [x] Separate existing observed Index and verified six-month hypothetical backtest with scenario tabs; preserve existing subtab selection.
- [x] Show verified backtest chart, performance, frozen holdings and 50-day coverage warning; browser switching/reload/mobile and 12 backtest tests pass, build OK. Preview only.

## Six-month hypothetical CIPX report (17 Dec 2026)
- [x] Freeze 29 current assets and retrieve June 17–December 17 daily prices; LOCK lacks 50 exact-midnight observations, so 134 days are valued without substitutes.
- [x] Calculate gap-aware hypothetical performance: gross −33.41%, net −33.83%, observed net drawdown −47.73%; verify all valuations against the shared solver and 12 tests. Deliver four-page PDF, daily CSV and reproducible audit with full disclosures; not a complete daily six-month backtest or actual CIPX history.

## CIPX chart-first layout (17 Dec 2026)
- [x] Make all 29 constituent cards equal-size, including CC, and add list/card views without changing holdings or prices.
- [x] Move the comparison-styled CIPX chart above the tabs; place asset views before supplemental pricing and contribution in Constituents.
- [x] Verify equal 196px card heights, list/card switching, pricing overlay, chart ordering/ranges and phone layout; seven chart-data/range tests pass and build OK. Preview only.

## Analytics Web Audit (14 Dec 2026)
- [x] Add Web Audit immediately after Site Audit, using the supplied 16-page web report and separate dated homepage GEO report as static data.
- [x] Build responsive score, category, page, check, recommendation and export views; 57 Analytics tests pass and browser checks verified concrete values, filters, details, JSON/CSV downloads and desktop/mobile behavior.
- [ ] Match any remaining reference-specific visual details after the owner supplies an unlocked screenshot; the supplied URL currently exposes only sign-in.

## Completed research sitemap (13 Dec 2026)
- [x] Add 90 completed reports from the five published research catalogs to the existing public pages sitemap; preserve canton.w3ai.io and omit unverified modification dates.
- [x] Ten focused tests pass; served XML contains the flagship and 90 unique research URLs without lastmod or wrong hosts. All 90 published bodies and three representative report routes return 200; preview build OK. Publication remains separate.

## Hourly X briefings (13 Dec 2026)
- [x] Restore social publishing every hour at :00 for @cantonsignals, @infinitimarkets and @infinitisignals; leave Kalshi trade auto-posts disabled.
- [x] Verify all three account credentials and the latest errors; enforce per-account 24-hour story dedupe and complete-sentence X copy. Real posts succeeded on all three accounts with no errors or ellipsis; 26 focused tests and typecheck pass.
- [x] Request publication and list the active schedules and enabled X accounts; same-slot retry created no duplicates, and both published and public sites respond successfully.

## Interactive video campaign analytics (11 Dec 2026)
- [x] Build filters, real recorded-event charts, campaign comparison, event pagination and CSV for both tracked video links; preserve links and exclude unmeasured playback claims.
- [x] Verified the one recorded InTokenization page view/session, Teaser empty state, date/source filters, chart rollover, daily table, CSV readback and phone layout; six focused tests pass. Preview only; plays, completion and watch time remain unmeasured.

## Analytics chart-first layout (11 Dec 2026)
- [x] Remove Video campaigns from Overview; retain the dedicated tab and Traffic section.
- [x] Reuse existing analytics data and charts in an X Data-style layout, with charts first and responsive metrics/tables; verified saved snapshot filters, chart/table switching, both campaign locations and a fresh phone visit without page errors; 19 focused tests pass. Preview only.

## Distinct video links and tracking (11 Dec 2026)
- [x] Keep /video as the main library; give all three videos distinct /video/<id> links, preserve old query links and UTM parameters, and verify sharing, playback and phone layout. Preview only.
- [x] Provide the requested tokenization query link with share/link UTM tags and its own campaign name.

## Shared page heading pattern (8 Dec 2026)
- [x] Apply the API heading scale and primary/secondary contrast across page headers; use the requested pale primary text on the API headline and match the Registry reference.
- [x] Verify 24 desktop/phone pages, light-mode contrast and unchanged documentation overlay typography; 16 existing API/navigation tests pass. Preview only.

## Dev Fund and expanded validator analytics (8 Dec 2026)
- [x] Expand MainNet license participation/onboarding and SV operator weights, hosted/escrow configuration counts and complete 30-day issued rewards using documented Lighthouse data without placeholder balances or cross-network totals.
- [x] Add /dev-fund and menu with 44 official SIG discussions across 20 groups, Canton/GitHub evidence, funding realization and recipient rankings, grant pagination, beneficiaries, search and filters; forum evidence is a dated offline catalog, ledger observations refresh every five minutes with dated fallback.
- [x] Verify real Rust grant evidence, pagination to 190 events, 36 beneficiaries, 13 operating configurations, Cumberland reward readback and desktop/mobile without overflow or page errors; 35 focused tests pass. Preview only; publication remains separate.

## Validators and Super Validators network analytics (8 Dec 2026)
- [x] Add two dashboard tabs, preserving validator rankings and activity analytics, with mean round reliability and version filters.
- [x] Connect official MainNet, TestNet and DevNet Super Validator deployment/version data with dated fallback observations, network comparisons, search, version filters and cross-network node details.
- [x] Verify real source reads (13/13/14 nodes), both tabs and desktop/mobile layouts without page errors or overflow; network math, source resilience and API boundary tests pass. Publication remains separate; version alignment is not presented as uptime.

## X Data Profile visits (7 Dec 2026)
- [x] Show the owner-reported 18,358 @infinitimarkets profile visits with its confirmed 7-day period, separately from live post clicks; seven tests pass, desktop/mobile card readback verified without page errors or overflow. Preview only.

## Consolidated company review page (6 Dec 2026)
- [x] Correct /company-preview to use the approved Showcase single-page layout, with Registry information in the continuous article, not the substitute tabbed design; desktop/mobile contents navigation and field readback verified, four focused tests pass, original pages preserved.
- [x] Create /company-preview as a separate static-snapshot Canton Signals profile combining Showcase narrative and structured Registry data without changing either original page or duplicating company records; keep it noindexed and outside the public menu/sitemap.
- [x] Verify Overview, Registry data, GitHub and Evidence, deduplicated sources, original Showcase navigation and desktop/phone layouts with no overflow or page errors; 13 focused tests pass and preview build OK. Rollout to other companies and publication remain intentionally unimplemented pending review.

## Homepage GEO audit and Analytics platform icons
- [x] Reconcile the uploaded November 30 Botric PDF/JSON with the current homepage; implement every applicable outstanding recommendation without inventing reviews, profiles, products or unsupported claims.
- [x] Add live homepage/schema/discovery checks to the GEO view and recognizable AI-platform icons wherever Analytics names an engine.
- [x] Run 23 focused tests and verify the homepage source, discovery files and Analytics desktop/mobile interactions in Chrome/WebKit; all 22 live GEO checks pass with no page errors or overflow. See docs/geo-audit-remediation-2026-12-06.md.
- [ ] Verify the external Botric score after public deployment and a fresh audit — blocked on deployment/rescan; the saved 48 remains unchanged and is not presented as a live result.

## Expanded Signal news rail
- [x] Add an automatic You.com related-news rail to full-width Signal articles, with cached results, source links, safe loading/error states and no search requests in the split view.
- [x] Give the expanded article a taller reading area and sticky desktop rail; stack the news below the article on phones. Verified eight real You.com results, one search per uncached headline, external-link targets, Chrome/WebKit desktop and phone layouts, no horizontal overflow or page errors; 16 focused tests pass.

## Canton Wiki
- [x] Build a source-linked topic library, learning paths, search, saved topics and related-topic navigation; add Canton Wiki to the left menu.
- [x] Add an on-demand contextual Agent using the existing production service, keeping the initial Wiki independent of AI and live requests.
- [x] Verify 19 focused tests, search and saved-topic readback, menu/deep links, a real cited Daml Agent answer, and Chrome desktop/WebKit phone dark/light layouts without page errors or horizontal overflow. Existing Agent reports live-source read/search failures explicitly; Wiki remains independent of those services. Nothing published.


## December 5 public API contract fixes
- [x] 1/8/10/11: Safe shared MCP identity resolution, V2 metadata, truthful organisation-footprint labels and evidence deduplication; five real no-match reproductions passed.
- [x] 2: Bounded default feed with ETag/304 and buffered cache headers; explicit archive/update compatibility documented. Handler content-length tested; preview adapter strips it on the wire.
- [x] 3–6/13–14: JSON API boundary, canonical auth/errors, Bearer keys, complete schemas, generated types and spec-driven public/Terminal docs; atomic quota headers and auth-before-validation verified.
- [x] 7: Expose snapshot age/staleness in health, metadata, docs and Overview; diagnose active collectors versus absent bundled rebuild and fix official-directory redirect/pagination plus independent source fetching.
- [ ] 7: Complete fresh bundled snapshot and reliable automatic rebuild — blocked on source fetch timeouts and an external repository/deployment refresh mechanism; authenticated preview callback still partial (199 official entries, CC Tools timeout).
- [x] 9/12: Preserve keyed REST and public MCP with explicit documented differences; user chose to hold the custom IP limiter, so anonymous access/limits remain unchanged.
- [x] Verify 84 focused tests, real production-data keyed flows, pagination/downloads, V1 compatibility, Chrome/WebKit desktop/mobile themes; temporary key revoked. See docs/api-contract-fixes-2026-12-05.md.
- [ ] Verify production Content-Length, CDN HIT and live keyed requests/downloads after approved Lovable publication and canton.w3ai.io deployment — blocked on deployment; nothing published automatically.

## Latest sandbox API documentation transfer
- [x] Inspect authoritative sandbox source and transfer API-only page, key flow, playground, scoped presentation and Signals downloads; preserve production credentials, tables and snapshots.
- [x] Verify real production-data issuance/existing-key flows, all V1/V2 core reads, filtered Signals pagination, JSON/CSV/RSS/Markdown files, all 11 export datasets, dropdown keyboard focus, synchronized/direct version controls, public/Terminal parity, desktop/mobile themes and Safari engine. 47 tests pass; no page errors or sandbox requests. See docs/api-sandbox-transfer-review.md for deliberate compatibility differences.
- [ ] After approval and publishing, repeat API request and downloads on canton.w3ai.io; blocked on approval and deployment.

## Canton inTokenization mobile formatting
- [x] Replace fixed screen page heights and miniature scaling with readable, content-driven pages; preserve text, slides, URL and original PDF.
- [x] Verify all 49 report pages in phone WebKit at 390px, Chrome at 320/430px and desktop at 1105px: no footer collisions, horizontal overflow, broken images or browser errors; measured iframe height matches content. Visually checked summary margins and stacked stats. Physical-device testing and live deployment remain outside this check.

## Install approved Deep Dive deck
- [x] Change the title-slide headline to Canton Signals and supporting line to Open Source Intelligence, including the downloadable deck.
- [x] Replace the ecosystem paper's Deck overlay and Download Deck with the approved 20-slide dark research deck; preserve old numbered deck links and other decks.
- [x] Verify the paper-to-deck flow, actual 20-page 1.03 MB PDF download with new cover, numbered links and phone layout; all pages inspected, 16 tests pass, preview clean. Live sites receive this replacement after deployment.

## Review slides 6–11 visual redesign
- [x] Rebuild adoption, transaction, privacy, settlement and Daml diagrams at slide scale; retain all research content and polish the validator comparison with matching icon treatments.
- [x] Verify all six slides, phone navigation and all 20 exported pages: no clipped content or overlaps, five tests pass, preview clean; delivered revised dark review PDF v4.

## Review deck editorial update
- [x] Use plain-language titles, remove Hypernative from the separate featured players slide, and add Broadridge, Euroclear and Chainlink to the eight-player slide.
- [x] Add a complete Power 25 company-logo slide; preserve 20 pages by replacing the standalone sources slide (references remain in footers). All slides and PDF pages inspected, 25 logos loaded, no overlaps or phone overflow, five tests pass; revised review PDF provided.
- [x] Restore Hypernative in Power 25 as requested; verified its logo and Registry link, all 20 PDF pages, five tests and clean preview; updated review PDF v3.

## Canton Deep Research 20-slide preview
- [x] Build an isolated branded review deck from the uploaded report, with dated evidence, cover, full disclaimer and contact; current published decks unchanged.
- [x] Verify all 20 slides on desktop and phone, navigation and reload; correct slide-transition and print issues, inspect every final PDF page and deliver the 20-page dark review PDF (0.49 MB).

## Report disclaimer and contents navigation
- [x] Added full shared disclaimer before contents online, in overlay and PDF; preserved closing export disclosure.
- [x] Matched contents to body text, added section and return links online/overlay and embedded PDF links; desktop/phone flows passed, actual 43-page PDF has cover page 1, full disclaimer page 2, contents page 3.

## Slides 18–21 redesign
- [x] Redesigned only slides 18–21 with role comparisons, economic inflow/cost layout, dated metric grid and builder coverage hierarchy; preserved facts and dates. Verified desktop/mobile, arrow navigation and actual 33-page dark deck export; five focused tests pass, build OK. Live deployment remains required.

## Technical storytelling edition
- [x] Added five sourced technical sections plus Canton For Dummies, nine new branded figures (19 total), and placed revenue, onboarding and privacy graphics in relevant existing sections.
- [x] Republished Canton For Dummies as a corrected, attributed white-paper section linked to the updated original article.
- [x] Verified all 19 graphics, section navigation, overlay and original article at 2595×1584 and 390×844; downloaded and inspected the 41-page PDF; 12 focused tests pass, build OK. Lovable republish requested; canton.w3ai.io still requires its separate Vercel deployment.

## Main-page report contents
- [x] Removed the report's left contents column and placed the complete interactive list beneath the cover/Deck actions before the report text; verified desktop and phone section navigation and return to top, with three focused tests passing.

## Deck scrolling
- [x] Restore content scrolling with Page Up/Down, Home/End and vertical touch gestures; preserve button Space activation, horizontal swipe and arrow-key slide navigation.
- [x] Enable throttled wheel slide navigation when content fits; long slides retain native scrolling. Fix the phone control layout and keep the overlay heading fixed.
- [x] Verify 2615×1634 desktop, 390×844 phone and standalone deck navigation, wheel/keyboard scrolling and diagonal vertical touch without unwanted slide changes; no page errors, five focused tests pass. Live deployment remains required.

## Slide 5 network revenue
- [x] Check protocol-level Canton revenue separately from apps. CoinDuck reports $48,857,312 / $1,734,855 fee burns with a September 30 update timestamp; archive exact values and explicitly mark historical, not December 2 revenue. Exact rolling-window dates and daily reconciliation are unavailable.
- [x] Add Network Revenue before App Statistics on slide 5 with matching statistic boxes and source-date caveats. Five tests pass; desktop/phone slide and actual 33-page deck download verified without clipping.

## Download-only report front matter
- [x] Create a dedicated branded cover as PDF page 1 and a complete Table of Contents as page 2, without left navigation in the download.
- [x] Remove the research-section count from the report header and change its review label to Updated Dec 2, 2026.
- [x] Verify the actual 32-page PDF, complete front matter with no clipping, nine focused tests and desktop/phone headers. Online navigation and other reports/decks remain unchanged; live Vercel deployment remains required.

## White paper Adoption and Social Pulse graphics
- [x] Add sections 18–19 with three branded graphics: Adoption ladder, Adoption sector heatmap and Social Footprint by sector, using the existing dashboard calculations.
- [x] Preserve November 10 Registry dates and December 2 review dates; distinguish directory presence and source claims from verified production, followers or engagement.
- [x] Verify 12 focused tests, desktop/phone rendering, contents links, overlay inclusion and original Adoption/Social pages. Downloaded 32-page light paper includes all three graphics. Live Vercel deployment remains required.

## White paper navigation and Canton Power 25
- [x] Make contents navigation reach the cover and all sections in the actual reader scroll container; verify real contents scrolling and cover return on desktop/phone.
- [x] Add a sourced editorial Power 25 with sectors, summaries, websites and Registry links; Canton Network first, Canton Foundation second, IntellectEU and Hypernative included. Network links explicitly to creator Digital Asset because it has no standalone Registry record.
- [x] Build and verify an interactive Galaxy-style section plus complete readable/exportable list, search, sector filter and isolated overlay; 24 focused tests pass, no browser errors. Live deployment remains required.

## Infiniti Markets Signals clone
- [x] Trace every `/signals` list, filter, card, reader and relationship dependency; required content is feed items, completed rewrites, Registry context and GitHub-project coverage, not CIPX scoring or unrelated tables.
- [x] Add safe incremental sync tracking and API-key-protected full-row endpoints here for feed items, completed rewrites and Registry/GitHub context.
- [x] Test cursor pagination and authenticated source reads for each synced resource; 24 public API tests pass and temporary verification keys are revoked.
- [x] Prepare `docs/infiniti-markets-signals-clone.md` with destination schema, local read functions, complete FeedMount UI/reader, resumable backfill and five-minute schedule.
- [ ] Install and verify the destination schema, local API/page and schedule in Infiniti Markets; blocked on running its own project chat because this chat has read-only access there.

## Plural Signals address
- [x] Make `/signals` the canonical dashboard feed and article-reader address; update navigation, static references, metadata and sitemaps.
- [x] Permanently redirect `/signal`, `/app/signal`, `/app/feed` and bare `/feed` while preserving public `/feed/<slug>` article URLs and query/search state.
- [x] Add a shared redirect map/rule for future slug renames and verify routes, sitemap output, static references and focused tests.

## Live Analytics deployment health
- [x] Add a data-free public health probe and an Overview status that verifies the exact Analytics forwarding fix and a successful dated data read on canton.w3ai.io.
- [ ] Confirm the live check turns healthy after Vercel deploys this version; the current live domain still serves the previous deployment.

## Longer Signal Feed articles
- [x] Read the full original article instead of related-story cards and target 600–800 words when the source supports it, without padding.
- [x] Expand existing short Infiniti articles in the one-minute processor, preserve their publication dates and verify fresh read-back; the first three now contain 750, 658 and 610 words. Publish to activate continued automatic expansion on the live schedule.

## Social post hashtags
- [x] Add at least three relevant hashtags including #InfinitiMarkets to signals, hourly briefings and every X thread reply; preserve X length limits.
- [x] All 16 focused social formatting, mocked X delivery and media tests pass; preview build is clean. Live scheduled posts receive the change after publication.

## X publishing
- [x] Connect saved X OAuth credentials for the confirmed @infinitimarkets destination to the existing fifteen-minute social publisher, attach rotating artwork, and deliver all six hourly headlines as a thread.
- [x] Verify the authorized account, four real article deliveries with image read-back, six-headline thread delivery, 14 tests and callback authentication.
- [ ] Activate recurring X delivery on the live schedule — app publication is required; Telegram remains active and unchanged.

## Canton Briefing social agent
- [x] Verify model availability and existing social connections; prepare the shared Canton Briefing timestamped post format.
- [x] Use built-in Lovable AI instead of Grok, as requested; no xAI key is needed. Inference implementation and verification remain part of the publishing processor task.
- [ ] Configure publishing connections for the supplied destinations and hourly cadence. Built-in X is read-only; Facebook needs a publishing-capable connection and resolved Page identity. Bryan's Telegram connection requires project-owner Can use access before linking; LinkedIn profile and company Page publishing scopes remain unverified.
- [x] Save all eight supplied images and both videos as CDN assets; prepare tested image rotation and retain the MOV original with a compatible MP4 copy. Actual media posting remains blocked on publishing connections; the Facebook example remains uninspected.
- [ ] Build and verify private publishing controls, bounded durable queue, duplicate prevention, pause/recovery and channel delivery; keep automatic posting off until the above prerequisites are resolved.

## Signal card reader overlay
- [x] Match the CIPX label to score-number sizing and make both card actions open the reader without navigation.
- [x] Match the reader to the Signal Feed article interface and include all five CIPX score details.
- [x] Verified the published French Senate article from both card faces without URL changes, matching 50/100 scores and all five details, Escape closing, 30px label/number parity, and 390px dark/light layouts without overflow; two score tests pass and preview build is clean.

## Infiniti Feed drop delivery
- [x] Identify fresh published articles, stale open-page reads, missing completed listings and the quarter-hour digest's insufficient-source state.
- [x] Deliver articles before consuming sources; reconcile missed completed listings in the existing 15-minute callback and refresh visible readers without blanking them.
- [x] 21 focused tests pass; authenticated callback reported one repaired completed listing, preview builds pass, and real browsers verified independent fast reads and minute retries without page errors. Audited the alternate archives, direct readers, scheduled jobs and completed-body database functions.
- [ ] Confirm live fresh article read-back after service recovery — public database reads, query tools and published Feed currently time out/return 502; publishing requested for the delivery/refresh fixes. No existing article bodies, dates, schedules or permissions changed.

## Canton market metrics and alerts
- [x] Add private minute aggregate metrics and atomic deduplicated alerts; warning/critical thresholds 3/10 refresh failures, 20/100 rejected assets and 5-minute/1-hour fallback age. Retain 30 days and limit repeat notifications to 15 minutes, with immediate escalation.
- [x] Instrument provider failures even when last-live fallback remains usable, cache/archive fallbacks, terminal 502s and asset validation. Public prices, flags, timestamps and allow-lists stay unchanged; no request identifiers, input strings or credentials are recorded.
- [x] Add cron-authenticated `/api/public/market-monitor` with bounded private/no-store reads and document the rules, recovery and delivery. Use request-owned Worker background work and a two-second, fail-open storage deadline; immediate structured logs remain available on storage misses. No extra polling or email/Slack delivery is configured.
- [x] 32 focused tests pass; PostgreSQL threshold/escalation/cooldown/recovery/counter/access assertions pass in a rolled-back privileged transaction. Real concurrent validation requests produced private metrics and one deduplicated warning; latest 12/12 concurrent increments persisted. Signed-out reads return 401, invalid windows 400, and live index reads remain 200. Preview builds pass; publish the instrumentation to enable it on the live site.

## Mobile optimization
- [x] Keep only Media, Index and hamburger in phone headers; desktop controls remain available and were verified unchanged.
- [x] Add the shared five-icon Home/Signals/Registry/Research/Agent tray with safe-area spacing, current-page indication and context-aware links; retain search, theme and language in menus.
- [x] Audit 18 public/native/legacy pages at iPhone, Pixel and Samsung sizes; fix clipped feed tools, endpoint wrapping, legacy frame spacing and Agent overlap. Tables, index tabs and explorer rounds retain intentional internal scrolling.
- [x] Verify real signal/article navigation, media, menu and Agent flows in Chromium at three phone sizes; WebKit checks passed on 10 routes plus menu and Agent interactions. Verify 320px, current 440px, landscape and desktop layouts; 10 navigation tests pass and preview builds pass. Chromium video played for 7.8 seconds without errors.
- [ ] Physical iOS/Android/Samsung Internet and Safari video playback verification — unavailable physical devices; sandbox WebKit terminated during its video attempt, so no Safari playback claim is made.

## Site-wide data refresh (25 Nov 2026)
- [x] Refresh verified GitHub activity/account/repository observations and reconcile shared statistics: 11,908 tracked repositories, 725 analysed repositories, 2,280 developers, 238,889 observed human commits; latest Signals count 26,976 and non-GitHub news 2,218 at verification.
- [x] Rebuild Developers, Registry GitHub summaries, Canton repo allow-list, constituent context and exact homepage counts. Refresh shared Agent/Analyst/MCP GitHub statistics for 315 projects and re-index 10,124 search records; preserve research/source text and older historical records.
- [x] Correct CoinGecko Demo/Pro routing across index, daily capture, compare, portfolio/Agent reads and company/asset pricing endpoints. Capture 32 real market observations for today; verify live index, tape, profiles, charts and selected Bitcoin prices. No simulated backfill or changes to prior daily records.
- [x] Prevent older cached GitHub overlays replacing newer observations; align mixed-date native and legacy activity charts to observed UTC dates without inventing activity. 45 targeted tests pass; Home, Overview, GitHub, Developers, a real developer profile, index refresh and constituent page verified without browser errors. Preview builds pass; publishing remains needed for committed snapshot/routing changes to reach the live site.
- [ ] Refresh unavailable GitHub sources — blocked on Microsoft's full inventory exceeding the bounded provider budget and inaccessible/no-human-history repositories; retain their prior dated observations. Current archived histories remain deliberately unchanged rather than being relabelled fresh.

## Project monitoring pricing fixes
- [x] Verify and remove cross-request pending promises from Canton Index refreshes; preserve dated fallback values.
- [x] Restore company Market search for catalog assets while retaining bounded provider requests and validation; fix the nested-page catalog address too.
- [x] 29 targeted regression tests pass. Real Bitcoin selection shows prices and a yearly chart; index refresh and three simultaneous reads return 200; alternate index and constituent screens render without page errors. Both findings resolved after verification.
- [x] Related-code audit: native index/hero/charts/Technicals/Sensitivity/constituents, ticker, portfolio, alternate SIP index, classic Index/Overview, DeckLive, Agent index tool, company search, native asset pages/overlays, compare handler and daily capture all use request-owned server reads or browser-only pending promises. No additional cross-request server promise cache found; no saved holdings, observations, permissions or settings changed.
- [x] Limits recorded: provider misses currently return explicitly dated archived index prices; an extra 7-day chart request returned a provider 502 although the selected yearly chart loaded. Three pre-existing Overview startup tests fail on unchanged layout expectations; left outside this fix. Production runtime verification requires publishing.

## Completed Signal publication
- [x] Verified and explained five-minute source collection, one-minute V2 processing, fifteen-minute digests, the paused legacy rewrite and reader refresh behavior.
- [x] Withhold unfinished articles from archive/Blog/Terminal, direct links, related startup items, sitemap and search; enforce nonempty complete bodies in shared database readers and save bodies before writer listings. Queued sources, existing articles, permissions and schedules unchanged.
- [x] Bitkub withheld and noindexed; ready Blog/V2 articles open, both Terminal implementations and phone feed verified without runtime errors; 22 tests pass. Live pages require publishing.

## Sensitivity navigation
- [x] Sweep native/alternate CIPX pages, Constituents, model/sample views, observation readers, daily capture and portfolio read paths; remove both remaining Live Run displays, link alternate CIPX to Sensitivity, show four observed sample rows and 30 current weight tiles. Seven tests pass; browser flows pass without errors. Saved portfolio and historical records unchanged; regressions still require verified aligned data.
- [x] Replace Live Run tab with Sensitivity, forward old tab links and move Canton Analysis & Sensitivity out of Technicals; verified observed level, 30 holdings, four daily observations and both explicit regression-data limits in the browser. Long-sample/complete-factor estimation requires a verified aligned dataset not currently supplied.

## CIPX Technicals and Canton Shock
- [x] Balance 12 Technicals KPIs into four desktop columns, add observed nonannualized Sharpe/Sortino, separate Canton Shock, extend Methodology to seven steps and shade formula constituents by 24H direction.
- [x] Verify desktop/mobile charts, +1% CC shock yielding 1005.00, seven steps, 22 green gain/7 red loss tiles and neutral missing data; eight tests pass, no browser errors or page overflow. Publish requested after commit.

## GitHub coverage and catch-up (23 Nov 2026)
- [x] Add and verify refresh controls on GitHub Intelligence and Developers: both reload the latest saved pull, show success/failure feedback and full pull timestamps; historical commit analysis stays dated. Two tests pass, both real refresh flows pass without browser errors.
- [x] Fix dropped modern GitHub pushes and include all known Registry/developer accounts (3,621 verified accounts).
- [x] Bound scheduled work, separate account/repository/activity pulls, and prevent failed accounts blocking the queue.
- [x] Catch up company public events; verify 16,497 separate GitHub signals in Signal Feed, dated EST, Developers and an older shared link; 22 tests pass.
- [x] Publish and verify expanded job on the live site; events every minute, accounts every two minutes, tracked repositories every five minutes.
- [ ] Finish the initial expanded contributor catch-up — automatic jobs are active; 3,209 event checks remain at verification, and unavailable/private GitHub accounts and eight unavailable repositories require GitHub-side access or corrected links. Historical offline commit analysis remains dated rather than invented from new pushes.

## Overview preview-only redesign
- [x] Add the five supplied animated SVG decorations to both preview examples; verify images load, text/links match live Overview, reduced-motion alternatives work and no phone overflow is introduced.
- [x] Create two isolated graphite design examples using existing Overview nodes, figures, descriptions and actions; navigation and live Overview unchanged.
- [x] Verify content parity, desktop/mobile rendering, example switching and real links.
- [x] Apply the approved Evidence Atlas design to the main Overview; preserve the original at /app/overview-original with unchanged dynamic data and navigation.
- [x] Verify both URLs, matching project figures, Registry link and sidebar return, desktop and fresh phone layouts; 12 tests pass and no browser errors.

## Index hero buttons and light-screen polish (Bryan, 21 Nov 2026)
- [x] Order hero buttons Ecosystem, Signals, Whitepaper; Ecosystem colored; remove arrows.
- [x] Price tape on a dark background in both site themes.
- [x] Chat orb darker on light screens.
- [x] Tape entries show token name beside the symbol; tape pricing enlarged to 14px on a 44px band.

## Index reference-chart controls
- [x] Refine the index card toward the supplied chart style; add a 1 Day archive window, dark menus and normalized constituent comparison.
- [x] Verified dark dropdown, 1 Day archived observations, coin selection and two/three comparison lines on desktop and mobile; 15 tests pass, no page errors or horizontal overflow.

## Index home chart refresh
- [x] Enlarge the observed-readings chart, add a subtle endpoint pulse, crosshair and area/line controls without changing pricing or history.
- [x] Verified real observed data at 1920×1080 and 390×844, area/line switching, interval selection, tooltip values and reduced motion; 13 chart-data tests pass, no page errors or phone overflow.

## Canton Signals attribution
- [x] Inspect Muse feed, XML and archives for underlying publisher articles: publisher names occur in briefing text, but original addresses are absent from current feed and archive records.
- [ ] Recover and display verified underlying publisher links for Muse briefings — blocked on access to the briefing-generation source records; asked which tool/service generates them.
- [x] Update site naming, owner/publisher attribution and rights contact.
- [x] Confirm original article link sourcing and verify notices on public and Terminal stories and Signal Feed; Muse's 150 current entries supply no external_url or links, so external originals cannot be recovered from that feed.

## Image loading optimization
- [x] Generate CDN-hosted responsive WebP versions of owned background, deck, tour and report images, plus 701 company logos.
- [x] Use responsive sources, accurate image dimensions and appropriate loading priorities across React and legacy pages.
- [x] Verify Home desktop/mobile, slide gallery, directory logos and both report charts; preserve original tour downloads. Tour password-gated viewer remains unverified without its shared password.

## Constituent pricing overlays
- [x] Open constituent cards and table links in individual pricing overlays.
- [x] Only in Constituents: reorder live-run columns to Name, Symbol, Market Cap, CIPX Ranking, Price, Volume; limit prices to three decimals.
- [x] Test market-cap ranking and verify desktop/mobile overlay flows.

## GRT removal (Bryan, 20 Nov 2026)

- [x] Remove The Graph (GRT) holding from the stored $1M live run; spread its day-1 allocation across the other 24 names (CC stays 50%).
- [x] Remove the GRT clause from the CIP whitepaper revision note.
- [x] Strip the "TheGraph GRT APR" line from the stored POSTHUMAN website text + analyst knowledge.
- [x] Verify the live run tab shows no GRT and the run still totals $1M (25 names, weights sum to 100%).
- [x] Remove GR Digital Corp. (Registry handle `grt`, graniteriver.io) everywhere: Registry entry + its network edge, Showcase paper + article file, focus/card-copy/analyst-knowledge/Registry-list data, CoinGecko catalog row.
- [x] Reader-facing counts: website "Projects in the Registry" 765 -> 764; asset-catalog count 22,793 -> 22,792.
- [x] Confirm a Registry re-sync cannot bring `grt` back: `blocked` array in `src/registry-sync/known.json`, honoured by the sync and carried forward by `scripts/registry-known.py`; rule recorded in AGENTS.md.
- [x] Verified in the browser: Registry, Showcase and homepage show no GRT; Registry reads 764 projects.
- [ ] Left in place on purpose (source fidelity, not our editorial content): third-party whitepaper extracts mentioning The Graph, scraped site text, Noves "alternatives listed", the observed `grt-validator-1` entry in the validator snapshot, and forks of The Graph repos by other companies in the GitHub data.

## Intelligence preview refinement
 [x] Align grid titles to two lines and summaries to three with whole-word fitting; verified 18px titles, 14px body, equal card heights, full List text and desktop/mobile resizing.
 [x] Default preview Grid to three desktop columns, verified with filters shown/hidden and on page 2; two tablet columns and one phone column. Live pages unchanged.
 [x] Animate showing/hiding filters smoothly, including reduced-motion support; verified desktop transitions and mobile collapse.
 [x] Remove stretched featured-card whitespace and verify unclipped search focus outlines in the browser.
 [x] Make all first-page stories follow List view; remove clipped text and empty list-row space.
 [x] Brand filter controls, improve typography, and allow full-width stories with hidden filters.
 [x] Verify desktop/mobile article views, source/date filtering and numbered pagination; existing global top-bar overflow is outside this preview change.

## Promote Intelligence design
- [x] Replace public Intelligence with the approved design and remove preview-only labels/styles.
- [x] Redirect the retired preview address and keep only the public header.
- [x] Verify desktop/mobile views, filter toggle, search, source filtering, calendar opening, numbered pagination and real story navigation; no runtime errors or mobile overflow.

## Home pill + 1920x1080 open check (Bryan, 21 Nov 2026)
- [x] Enlarge the "Open to Everyone. Free Forever." pill on the home page.
- [x] Confirm the site opens cleanly at 1920x1080 across public and Terminal pages: no horizontal cut-off or runtime errors on Home, About, Research, Intelligence, Ecosystem, Community, API docs, Disclaimer, Tour and /app/index; hero fits the first screen.

## Menu label + home pill/button polish (Bryan, 21 Nov 2026)
- [x] Menu and footer link "Canton Index" -> "CIPX Index".
- [x] Pill: green dot, no yellow border, text same size/weight as the button text.
- [x] Button: "Explore the Terminal", arrow removed.
- [x] Verified in the preview: pill 15px/600 with green dot and transparent border, button reads "Explore the Terminal", drawer and footer show "CIPX Index", no runtime errors.

## Pricing stream + overlay cleanup (Bryan, 21 Nov 2026)
- [x] Pricing stream text 1.5x larger (21px symbols/prices, 18px names/changes) on a 66px band; verified on legacy and native dashboard pages.
- [x] Remove the GitHub metric row (Stars (CoinGecko), Forks, Commits · 4 weeks, Merged PRs, Contributors, Closed / total issues) from the pricing overlays; the live GitHub profile and repository list stay.

## Algolia header search (amjadkhatri, 22 Nov 2026)
- [x] Resize shared click-to-open search to a compact standard dialog; verified real results from public desktop/mobile, native Registry, legacy Overview, imported SIP and old /registry headers. Local page filters and the dedicated full-results page stay separate.
- [x] Branded Algolia search box in the public site header (desktop) and menu drawer (mobile): grouped results (Pages, Projects, Intelligence, Research, Repositories, News), keyboard navigation, "see all" to /app/search.
- [x] Extended scripts/algolia-sync.mjs with intelligence stories (931 from the snapshot) and 23 site pages; fixed research docs source (now the public/canton/research catalogs); synced 9,043 records.
- [x] Verified in the preview: typing, groups, keyboard open, see-all, mobile drawer.
- [x] Rewards marketplace inside site at /rewards

## GitHub Signals: Canton-only repos (Bryan, 23 Nov 2026)
- [x] Only repos with Canton evidence become GitHub Signals; removed ~20k unrelated signals (e.g. Microsoft). Live site needs publish.

## Home header mirrors the app header (Bryan, 23 Nov 2026)
- [x] Home header rebuilt to the app layout: Signals, Genesis, Analyst pills, then Index, Showcase, Registry, media icons, language, theme, menu, orb at far right.
- [x] Showcase and Registry icons added after Index in both headers (shared artwork in src/components/site/header-icons.tsx).
- [x] Intro video overlay shared by both headers (src/components/site/IntroVideo.tsx); orb and overlay styles consolidated in src/styles.css.
- [x] Verified at 1240-1920px: no overflow, no clipped search label, overlay opens and closes via X, backdrop and Escape.
- [x] Fixed two stale test fixtures (article body length, nav group order); full suite 206 passed.
- [x] Social destinations recorded (LinkedIn profile + Infiniti Page, Facebook, Telegram @infinitimarkets, X @infinitisignals)
- [ ] Social agent posting (hourly) — blocked on: images, Grok/xAI key, publishing-capable connections
- [x] Research cards (/app/research): date & time stamp in lower-right corner
- [x] Research cards: date top-right, numeric format

## Company deep dives (Nov 26)
- [x] 34 approved companies from the LinkedIn tab (not the 4 unclear: Modulo Labs, Cosimo Capital, Avro Digital, FTP) — research files in scripts/deepdives/, publish when all are built.

## Dashboard Signal address
- [x] Move dashboard feed and readers to /app/signal, update navigation and preserve public article URLs.
- [x] Verified live-data archive, article selection, old dashboard redirects and unchanged public article URLs; 18 tests passed.

## Remove dashboard URL prefix
- [x] Remove /app from dashboard addresses and update navigation, legacy mappings and compatible old links — confirmed: dashboard /research replaces website Research, website /community stays and dashboard Community becomes /social, dashboard Rewards becomes /rewards.
- [x] Verified all 25 menu destinations, Research and Signal reader selection, old URL redirects, website Community, unchanged public Feed links and mobile navigation; 28 focused tests pass and preview builds are clean. The full suite also surfaced existing Muse write-order/Overview fixtures and a Worker-only import limitation.
- [x] v2 signal endpoints with type filters (briefing, github, news, all) + CSV download
- [x] Registry company URLs /registry/{id}, sitemap updated, Analyst tab removed

## Canton ecosystem white paper corrections
- [x] Audit all 36 original citations; remove two missing pages and verify retained claims against current primary sources.
- [x] Correct Foundation/resource names, Daml semantics, directory redirects and unsupported or outdated claims; preserve unrelated pages.
- [x] Verify the real reader, source links, contents navigation and 20 focused tests; document checks in docs/canton-ecosystem-paper-review-2026-12-02.md. Live Vercel deployment remains a publication step.

## White paper six-button controls
- [x] Add six dark/grey actions for paper, deck, light paper download, dark deck download and both video overlays.
- [x] Replace paper branding and deck labels with the Canton Signals orb/wordmark; isolated deck overlays leave the reader URL unchanged. The deck remains its original November edition.
- [x] Verify all four overlays, slide navigation, video playback and both themes at 390/1060px; downloaded and visually inspected all 11 light-paper and 21 dark-deck PDF pages (including full disclosures). Fixed transparent overlay shell and deck slide-count mismatch; 29 focused tests passed. Live Vercel deployment remains required.

## Expanded ecosystem white paper and deck
- [x] Add eight sourced analytical sections, three factual graphics and 20 internal Canton Signals application/resource links in Sources, preserving dates and evidence limits.
- [x] Align the ecosystem deck with the reviewed paper and new sections in 26 slides; preserve the six controls and unrelated decks.
- [x] Verify all graphics and 26 slides at 1110/390px, all 20 resource URLs, actual 18-page light paper and 31-page dark deck downloads with visual inspection; 29 focused regressions pass and preview build is clean. Live Vercel deployment remains required.

## Validator / Super Validator analysis and Slide 5 revenue
- [x] Expand Section 12 with official-source roles, processing, rewards, operating costs and dated stats; add four branded figures, with no invented TPS or passive yield.
- [x] Replace Slide 5 with verified $193,515.61 30-day and $5,978.09 24-hour tracked-app revenue, exact completed UTC windows and source/capture footnotes; add three validator slides (28 total).
- [x] Verify 12 source URLs, all seven reader images and all 28 slides at 1110/390px, actual 24-page light paper and 33-page dark deck downloads; visually inspect every PDF page. 32 focused tests pass; preview build OK. Whole-network revenue/TPS remains unverified and explicitly excluded; live deployment still requires Vercel.
- [x] Download WP uses dark compressed version only

## Platform-wide data refresh (6 Dec 2026)
- [x] Refresh existing live collection jobs: Registry checks, GitHub, Signals, Calendar, Analytics, Overview and current market observations; retain prior successful data on failures.
- [x] Refresh saved startup data and rebuild Registry/GitHub/Developers/maps/Agent/API/search dependencies from verified observations; retain failed sources and unconfirmed additions.
- [x] Verify updated data through the platform and report exact updates, unchanged historical material and external-source blockers; 78 focused tests and desktop/mobile readback passed. No automatic publication or social posting.
- [ ] @CantonSignals X posting via OAuth 2.0 (user sign-in, auto-refresh tokens)

## Add Canton Signals to the Project Registry (6 Dec 2026)
- [x] Add a sourced first-party Canton Signals record with brand, website, documentation and published social links.
- [x] Build its Showcase profile and connect Registry, Web, Social, Evidence, graph, sitemap, search and Agent knowledge views.
- [x] Link and populate the confirmed official repository: https://github.com/PlatoDataNetwork/canton-intelligence-hub; keep unrelated repositories and market claims un-attributed.
- [x] Rebuild dependent snapshots and verify desktop/mobile company pages, search, metadata and tests.

## Company Network Intelligence (7 Dec 2026)
- [x] Confirm privacy-first storage and collection only after analytics consent.
- [x] Add admin-only event, network observation, role and verified company CIDR records with expiry.
- [x] Build consent-aware first-party collection and confidence-labelled company attribution.
- [x] Build the interactive Company Intelligence dashboard with acquisition, actions, Registry/GitHub joins and golden-angle mapping.
- [x] Add daily retention, governance controls, focused tests and signed-out/admin browser verification; test records and test role removed.
- [ ] Grant the first permanent administrator after the owner nominates a signed-in email.

## Registry company research tearsheet (25 Dec 2026)
- [x] Replace Product research with structured company research in Intelligence; add a Canton Signals yellow-accented single-page Research tab beside Social.
- [x] Rename Export research to Research; add a refresh action immediately to its right; verified navigation, refresh, Markdown download with disclosure, sparse records and mobile/light/dark layout. Three company tests pass; build OK. Preview only.
- [x] Use the supplied weekly-page screenshot’s dark masthead, yellow rule, metric strip, numbered paired research blocks and source footer in a continuous company tearsheet.

## Two-page company report refresh (25 Dec 2026)
- [x] Rebuild and timestamp the company tearsheet on screen refresh, organizing existing sourced research into two numbered pages.
- [x] Verified refresh from Intelligence and Research, source dates, expanded Markdown download, sparse records and phone layout; four tests pass. Preview only.
- [x] Owner confirmed the latest saved records, with no new AI charges or external research.

## Themed company research PDF (25 Dec 2026)
- [x] Matched dark/light screens; added canonical site URL and short closing disclaimer.
- [x] Research downloads the two report pages as PDF with clickable source/site links and full disclosure appendix.
- [x] Verified both themes, actual downloads, 15 canonical link annotations, three PDF pages, phone layout and five report tests. Fixed stretched export text by preserving proportions and compacting PDF spacing. Preview only.

## MindMap section filters (25 Dec 2026)
- [x] Move the canonical map to /mindmap, preserving old graph links and updating navigation/discovery.
- [x] Add complete section filters, peer and external relationship views, and map zoom/pan.
- [x] Verify filter rules, redirects, retained filter state and desktop/phone interactions.

## Enhanced MindMap filters (25 Dec 2026)
- [x] Add searchable multi-select choices with counts and removable active filters.
- [x] Add peer/external relationship scope and broad Canton membership controls; preserve peers when focused after search.
- [x] Test selection rules, share/reload state, keyboard controls, and desktop/phone layouts.

## Social directory stream (25 Dec 2026)
- [x] Arrange Social filters side by side with phone wrapping.
- [x] Add filtered, deduplicated directory X timelines with account pagination and honest availability notices.
- [x] Verify filters, coverage, paging and phone layout; owner selected embedded timelines. Six focused tests pass; real X embed timed out and the fallback link was verified. Nothing published.

## Developer accounts in Social Pulse
- [x] Include recorded developer X handles with shared-handle deduplication and honest presence-only cards.
- [x] Add shareable developer/type/scope/organization filters; 40 tests and real-developer desktop/mobile checks passed. Preview only.
