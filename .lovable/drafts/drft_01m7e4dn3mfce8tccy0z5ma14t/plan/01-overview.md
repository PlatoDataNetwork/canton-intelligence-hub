# Canton UI/UX redesign — audit and approval plan

**Phase 1 is complete. Phase 2 has not started.** No application code, APIs, records, settings or live deployment were changed. The complete audit includes every route, seven-reference analysis, page assessments, dependencies and a safety register.

## Audit findings

- `/app` has a React shell, but many analytical/detail pages still render legacy HTML/SVG/Canvas in-page. Feed and Calendar use legacy widgets; React routing alone does not make their inner content visually editable.
- Theme colors, typography, radii, card spacing and controls are distributed across site, dashboard, legacy and Agent styles. Existing dark/light support must be preserved.
- Overview has ten equally weighted metrics; Registry has distracting glowing actions and clipped card metadata; phone Search gives filters most of the first screen.
- Source-confirmed gaps include search failure stuck in “Searching…”, incomplete tabs, click-only table rows, hidden flip-face links and deck zoom focus handling.
- Existing strengths remain: source attribution, unavailable-data disclosures, newest-first research, calendar source status and CIP's interactive comparisons and transparent modeling.
- The root misclassifies `/cip-index`; one CIP summary still displays “75%” despite shared math using 50%. These are documented, not fixed in Phase 1.

## Reference adaptation

| Supplied screenshot | Pattern to adapt |
|---|---|
| Crypto | Entity/quote hierarchy, return strip, chart toolbar and compact metrics |
| Commodities | Category rail, range statistics, dominant chart and honest empty states |
| Sentiment | Repeated comparison rows and labelled measured-status bars |
| SIP Index | Chart-led narrative, daily observations and clear methodology |
| Market Data | Multi-series comparison, consistent legends and research/news context |
| BTC Intel | Research grid/list, metadata, clamped titles/excerpts and clear read actions |
| Oracle | Existing model inputs, result hierarchy and contribution presentation |

Do not copy order buttons, voting, sentiment/probability models, TradingView embeds or unsupported history. Keep Canton's product, data and workflows.

## Production safety

**Confirmed:** this draft has its own separate database; its data does not affect your app or other drafts. Draft code remains separate until accepted. This audit made no data writes and created no staging deployment.

**Still shared or unverified:** AI/search/scraping quotas, Algolia, analytics, external proxy destinations, asset delivery and hosted job settings. Ordinary Agent/story actions can cause paid calls or persistence. Audit browsing blocked external services, API calls and writes; connected workflows were not certified.

After approval, disconnected presentation work is safe in this draft. Before connected tests, verify destinations and side effects without changing your settings. If isolation cannot be confirmed for a workflow, stop that workflow and report it. No publishing, acceptance, environment changes, production data edits or job runs.
