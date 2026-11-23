# Signals V2 — Canton Intelligence Engine (Phase 0 review)

The brief asks to stop after Phase 0 and wait for approval. This is that review. Nothing has been changed yet.

## What exists today
- **Signal Feed**: `/app/feed` (dashboard) and `/feed/<slug>` (public), plus Intelligence at `/intelligence` and `/app/intelligence`. All read one table of collected items (`feed_items`) and their rewritten versions (`feed_articles`).
- **Collection**: a 5-minute job checks Registry company websites in batches, CantonNews.org and the Canton Network blog by RSS, and GitHub. A separate 15-minute job writes 3–4 headline briefings in the Canton Signals template.
- **Attribution**: every Signal ends with the **Sources, Attribution & Disclaimer** box (lead source, publisher, original link, clickable source links, ET timestamp, DMCA contact Infiniiti@w3ai.io). This is reused as-is.
- **Sources**: 972 company websites and GitHub accounts from the Registry (the spreadsheet you received).
- **AI**: built-in Lovable AI, already used for rewrites, briefings, Analyst and Agent. Web search/reading through Firecrawl.
- **Search/SEO**: Algolia site search, sitemaps already include Signals, each Signal has its own page and title.
- **Missing**: no editor sign-in or review queue, no per-source health tracking, no event grouping across sources, no verification status, no public API keys.

## What V2 changes
- **Original sources only, no GitHub.** V2 collects only from pages with a real web address we can credit: official Canton (Canton Network, Canton Foundation, Digital Asset, docs, governance/CIP), Registry company newsrooms, institutional pressrooms and specialist publications. GitHub activity stays in the current feed but never enters V2.
- **Every V2 article uses the current Signal format**: headline, summary, body, then the same Sources, Attribution & Disclaimer card linking each claim to its original URL.
- **New page**: `/app/signals-v2` (and public `/signals-v2`), new design: category tabs (All, Breaking, Institutional Adoption, Tokenization & RWA, Canton Network, Governance & CIP, Developer & Technology, Regulatory, Ecosystem & Markets, Research), featured strip, cards showing source, date, institutions involved, verification state (Single source / Corroborated / Official), linked filters in the address bar, full search. The existing Signal Feed stays untouched until you decide to switch.
- **Event pages** `/signals-v2/<slug>`: what happened, why it matters, how it relates to Canton, who is involved, what changed, evidence, what is uncertain, what to watch — plus timeline and all supporting sources.

## Delivery phases
1. **Source registry**: import the 972 sources plus official Canton sources; automatically test each for RSS/Atom/JSON feeds or sitemaps. Only tested endpoints are marked verified; nothing is invented.
2. **Collection**: scheduled checks by priority (official every 15 min, institutions 30 min, publications hourly), duplicate removal, original URL and dates kept on every item.
3. **AI pipeline**: Canton relevance check (irrelevant items dropped), people/company/asset detection linked to Registry records, event grouping across sources, verification level, scores, then an original article in the Signal template.
4. **V2 feed page + event pages** (design above).
5. **Editor review**: sign-in for editors, queue with statuses Detected → Under Review → Approved → Published (plus Rejected / Needs Evidence / Corrected / Retracted); high-impact items wait for approval; full change history.
6. **Public feeds**: RSS and JSON Feed for V2, sitemap entries, article structured data.
7. Later: knowledge graph links into Adoption/Projects/Research, paid API keys.

## Decisions needed from you
- **Separate database.** The brief asks for a separate Supabase project. Lovable Cloud gives this app one backend. Recommended: keep V2 in its own clearly separated tables in the current backend, so no existing table or data is touched. A truly separate project is possible but needs you to supply its address and keys and would lose the built-in scheduling.
- **Cloud Run / Cloud Scheduler.** Not available inside Lovable. The built-in schedules plus small batches handle this volume (~1,000 sources); I'd only prepare Cloud Run files if you want them.
- **Editors**: which email addresses get editor access.

## Running costs (estimate)
- AI: roughly 4–8 articles/hour plus relevance checks, a few thousand AI calls a day, taken from workspace credits.
- Firecrawl: only for sources without a feed; a few hundred page reads/day.
- Database/schedules: within current plan.

## Risks
- Many company sites have no feed; those rely on page checks and will be slower and less complete.
- Some publishers block automated reading or restrict reuse; those stay link-only.
- Verification depends on finding a second source; most items will show "Single source", which is honest but less impressive.

## Technical details
- New tables (prefix `intel_`): `intel_sources`, `intel_endpoints`, `intel_items` (raw, content hash, canonical URL, first-detected/published/updated), `intel_events`, `intel_event_sources`, `intel_entities`, `intel_articles` (+ revisions), `intel_review_log`; `user_roles` with `editor`/`admin` via `has_role`. RLS: public reads only published articles/events.
- Jobs as `/api/public/intel/*` routes with cron auth: `verify-endpoints`, `collect` (per-priority batches inside the 4.5s budget), `process` (AI stages, locked batches, pause on 402/403).
- Pure tested modules: endpoint parsing, dedup/hash, scoring, article template builder reusing the existing Sources, Attribution & Disclaimer component.
