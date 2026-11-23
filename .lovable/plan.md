# Canton Signals Briefing (stand-in for Muse)

## What you get
- A new briefing published **4 times per hour** (every 15 minutes) into the Canton Signal Feed and Intelligence.
- Each briefing has **3–4 headlines**, each with a short summary, written in the same style we already publish.
- Each briefing ends with the usual **Sources, Attribution & Disclaimer** box: lead source, publisher, original page link and all source links clickable, timestamp in EST.
- Sources come only from **Registry companies** (their websites, news and Canton-related GitHub activity) and **Canton itself** (Canton Network blog, CantonNews.org, Canton Forum/official posts).
- If nothing new happened in the last 15 minutes, no empty briefing is published (it waits for the next slot).
- When Muse is working again, its briefings keep flowing in as before; both can run side by side or we switch this one off.

## What you need to do
- Nothing to set up. It uses the site's built-in AI and the sources we already collect.
- Publish once after it is built so the 15-minute schedule runs on the live site.
- Optional: tell us a name for these briefings (default: "Canton Signals Briefing").

## How it works
1. Every 15 minutes the job collects the newest signals already gathered from Registry companies and Canton sources (not yet used in a briefing).
2. It ranks them (Canton official news first, then Registry company news, then notable GitHub releases) and picks the best 3–4, skipping duplicates.
3. AI rewrites them into the briefing template: title, intro line, 3–4 headline + summary sections, each with its source link.
4. A check confirms every headline has a working original link and attribution before publishing; failed items are dropped.
5. The briefing is saved and shows instantly in the Signal Feed (new "Briefing" source) and Intelligence with its own Signal page.

## Technical details
- New route `/api/public/briefing-build` with managed 15-minute HTTP schedule (`*/15 * * * *`, 96 runs/day), single-flight lock, bounded batch, pause on AI credit/permission errors.
- Reads candidates from `feed_items` (registry websites, Canton RSS, Canton-scoped GitHub); records used item ids to avoid reuse.
- Writes a `feed_items` row (source_type `briefing`) with source_links/external_url/source/publisher filled, plus a ready `feed_articles` row (same pattern as Muse), so the rewrite job skips it.
- AI via Lovable AI Gateway, strict JSON output; tests for ranking/dedupe and attribution rules.
