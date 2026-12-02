# Canton ecosystem paper review — December 2, 2026

Scope: `/whitepapers/canton-network-ecosystem-deep-dive`, its Markdown source, reader metadata and source-specific page metadata. No other research papers, Registry records, market calculations, database data or schedules changed.

## Findings and corrections

- Audited all 36 unique original external citations, saving page text outside the repository for review. Two returned missing-page responses: the KuCoin DeFi-TVL flash item and `sync.global/?p=1040`. Removed both citations and claims dependent on them.
- Replaced current Global Synchronizer Foundation/GSF references with Canton Foundation. Preserved Global Synchronizer as the technical infrastructure name.
- Added the Foundation onboarding/development-fund guide and community Awesome Canton repository. Technical documentation uses only `docs.canton.network`.
- Followed the old Foundation app-directory address to `https://www.cantonecosystem.com/`; corrected the obsolete seven-app/no-category description and linked the current destination directly.
- Corrected Daml template versus contract instance, consuming versus nonconsuming choices, optional application-defined ownership, and controller expressions that may depend on choice arguments. Removed blanket exploit-immunity claims.
- Qualified privacy by stakeholder/disclosure arrangements and atomicity by synchronization prerequisites; did not promise arbitrary atomic settlement across unrelated synchronizers.
- Replaced inconsistent validator counts with a explicitly dated Foundation homepage observation: 65 Super Validator nodes and 756 total validators. These are not unique-organization counts.
- Verified the June 11 Digital Asset $355 million announcement directly; removed an unconfirmed company valuation and misleading ecosystem-wide funding aggregation.
- Removed unarchived token-price/decline claims, unsupported 30-day fee rankings and speculative ecosystem-size extrapolation. Retained the April 30 daily-fee comparison only as historical secondary reporting.
- Distinguished gross turnover, asset inventories, tokenized assets, DeFi TVL and CC market capitalization.
- Replaced the asserted October DTCC full launch with the stages actually described in the announcement and current service page.
- Read the November 3 SEC staff response: fact-dependent enforcement position, not a legal conclusion or blanket network approval. Corrected the assertion that the incoming legal submission was unavailable; it is linked on the SEC page.

## Link verification

The revised paper contains 23 unique external citations. Twenty returned HTTP 200 through direct checks. CoinGecko, DefiLlama and the SEC returned 403 to direct automated requests, but their content was readable through the website reader; these are not claimed to be independently verified in every visitor's browser. No remaining cited URL returned 404 in the audit.

## Export boundary

The corrected paper retains its existing live-content PDF export. Links to the old prebuilt dark/light PDFs were removed from this paper so they cannot silently deliver the uncorrected edition. The separate slide deck was not rewritten and is labelled “Original Nov 2026 deck.”

## Verification

- Research author, byline and dashboard-path tests: 20 passed.
- Chromium opened the real paper URL, rendered the revised body, navigated to the technical section, checked all official resource links and new-tab targets, and confirmed no archived PDF links remain; no page errors.
- Preview compilation reported build OK.
- The externally hosted `canton.w3ai.io` deployment still needs its normal Vercel redeployment to serve this revision; this review does not claim live publication.