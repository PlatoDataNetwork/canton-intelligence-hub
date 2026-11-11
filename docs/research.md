# Research: FG Communities Holdings Inc. (Nasdaq: FGC)

Every source used to build this dashboard, with the date it was retrieved and what was taken from it.
Built 25 October 2026 from `PlatoDataNetwork/dashboard-template` v1.11.1 (`ee52305`).

---

## 0. The subject, and why it is not what the brief said

The dashboard was commissioned as an "FG Group dashboard" from fg.group. It is not about FG Group
Holdings, and it is not about FG Nexus either. Both names are dead, and the primary source settles it.

**SEC EDGAR, `formerNames` on CIK 0001591890** (retrieved 25 Oct 2026 from
`https://data.sec.gov/submissions/CIK0001591890.json`):

| Name | From | To |
|---|---|---|
| 1347 Property Insurance Holdings, Inc. | 2013-12-06 | 2020-11-16 |
| FG Financial Group, Inc. | 2020-12-17 | 2024-02-22 |
| Fundamental Global Inc. | 2024-02-29 | 2025-09-08 |
| FG Nexus Inc. | 2025-08-12 | 2026-09-25 |
| **FG Communities Holdings Inc.** | **2026-09-25** | current |

Current tickers on that filer: **FGC** and **FGCPP**, both Nasdaq. Nevada incorporation, commission
file 001-36366.

**SEC EDGAR, CIK 0000946454** (FG Group Holdings Inc., formerly Ballantyne Strong): no tickers, no
exchanges, and the last filing is **Form 15-12G on 2024-03-14** — deregistration. The final Form 4s
report 2024-02-29, the merger date. FGH stopped being an SEC reporting company nineteen months ago.

Amjad confirmed the subject on 25 October 2026: build it about FG Communities Holdings (FGC).

---

## 1. SEC filings — CIK 0001591890

Taken from `data.sec.gov` (submissions, companyfacts, companyconcept and XBRL frames) and from the
filing documents themselves on `www.sec.gov/Archives`. Retrieved 25 October 2026.

### 10-Q for the quarter ended 30 June 2026, filed 12 August 2026 (`0001493152-26-037445`)

The single most important document here. Taken from it:

- **Note 1:** "In June 2026, the Board of Directors … authorized management to continue reducing the
  Company's exposure to digital assets by exiting the Company's digital asset business. The Company
  completed the sale of all of its previously held digital assets" before 30 June 2026. Digital assets
  are presented as **discontinued operations**.
- **Nature of business:** "a Nevada corporation, operates a merchant banking business and holds real
  estate and equity holdings."
- **Balance sheet at 30 Jun 2026** (thousands): cash 24,923; equity holdings 24,259; property, plant
  and equipment net 1,986; receivable from sale of ETH digital assets 14,983; other assets 3,177;
  **total assets 69,328**. Liabilities: accounts payable and accrued 1,865; short-term debt net 1,800;
  deferred income taxes 544; liabilities of discontinued operations 998; **total liabilities 5,207**.
  Assets of discontinued operations were 133,267 at 31 Dec 2025 and are nil now.
- **Equity at 30 Jun 2026:** preferred 621 (thousand shares) / $15,520; common 5,610 (thousand shares)
  / $70; treasury stock $(41,431) on 3,110,873 shares at cost; additional paid-in capital 216,994;
  accumulated deficit $(126,381); accumulated other comprehensive loss $(651); **total $64,121**.
  At 31 Dec 2025 the same line was $143,491.
- **Cash flow H1 2026:** net cash used in operating activities $(10,772); proceeds from sales of ETH
  digital assets **60,956**; purchases of equity securities $(15,688).
- **Net loss:** Q2 2026 $(18,289); H1 2026 $(56,928), of which $(43,582) discontinued operations and
  $(13,346) continuing. Dividends declared on Series A preferred H1 2026 $(695). Net loss attributable
  to common shareholders H1 2026 $(57,611).
- **Warrants**, six months to 30 Jun 2026: outstanding 31 Dec 2025 **877,316** at a weighted average
  exercise price of **$28.43** (9.5 years); granted 25,000 at $5.52; expired (3,716) at $356.01;
  **outstanding 30 Jun 2026 898,600 at $26.44** (9.0 years). The filing gives a weighted average, not
  a strike ladder, which is why `intel.warrants` carries one row and `warrantSrc` says so.
- **Stock options:** outstanding 30 Jun 2026 **3,200** at a weighted average exercise price of
  **$394.06** (3.5 years), aggregate intrinsic value **$0**. Exercisable 2,064 at $386.01.
- **Preferred:** 620,818 outstanding at 30 Jun 2026 against 888,884 at 31 Dec 2025; **619,357 as of
  7 Aug 2026**. $25.00 par and liquidation value. Dividends cumulative from issue, payable quarterly
  on the 15th of March, June, September and December when declared, at 8.00% per annum per $25.00, or
  **$2.00 a share a year**. Not convertible into common stock.
- **Common shares:** 5,609,758 at 30 Jun 2026; 7,080,747 at 31 Dec 2025; **5,095,688 as of 7 Aug
  2026**. Authorised: 180,000,000,000 common and 10,000,000,000 preferred, as the balance sheet states
  them.
- **Buybacks:** a common share repurchase programme of up to **$200 million** adopted September 2025,
  open-ended; a preferred repurchase programme for up to **894,580** shares approved December 2025.
  "Through August 7, 2026, the Company has repurchased approximately **42%** of its Common Stock
  outstanding immediately prior to implementation of the program."
- **CVR Trust:** "In August 2025, the Company transferred a significant portion of its legacy assets
  (the 'Asset Transfer') to a trust (the 'CVR Trust') established in connection with the creation of
  contingent value rights ('CVRs') for the benefit of the Company's stockholders as of August 8, 2025.
  The CVRs represent the contractual right to receive a pro rata portion of the net proceeds received
  by the CVR Trust upon the future disposition, **if any**, of the assets transferred to the CVR Trust
  by the Company."
- And, closing the loop: "the Company's ownership interest in **FG Communities** was distributed to the
  CVR Trust in August 2025."
- **Merchant banking:** "has facilitated the launch of several new companies, including FG Communities
  … Craveworthy LLC … and Saltire Holdings Ltd."
- **Strategic review:** the Board "discussed a potential business combination transaction with FG
  Communities … to establish a durable, income-producing real estate business that addresses critical
  housing needs", and "has established a special committee composed solely of independent directors".
- **Real estate:** at 30 Jun 2026 the company concluded a sale under a previous letter of intent was no
  longer probable, and "continues to hold the real estate as part of its ongoing real estate
  operations … classified as held and used."
- **Reverse split:** the statements give retroactive effect to a 1-for-5 reverse stock split effective
  **13 February 2026**.

### 8-K filed 16 September 2026 (`0001493152-26-042810`), event 15 September 2026

Item 8.01: "as of September 14, 2026, the Company had **4,707,615** shares of common stock …
outstanding" and "**619,357** shares of Series A Preferred Stock … outstanding". Signed by Mark D.
Roberson, Chief Financial Officer.

### 8-K filed 23 September 2026 (`0001493152-26-043961`), event 17 September 2026

Item 1.01: a subscription agreement with **FG Communities, Inc.**, a Nevada corporation, to purchase
**1,818,182** shares of its common stock for **$10,000,001** (equal to **$5.50** per share) in cash;
"Closing of the acquisition of the FGC Shares occurred on September 21, 2026." FG Communities is "a
privately held self-administered, self-managed real estate investment company headquartered in North
Carolina" whose "portfolio currently consists of **96 communities with over 4,000 home sites** either
owned or pending acquisition."

The same item discloses that "[c]ertain officers and directors of the Company, including Kyle
Cerminara, the Company's Chairman and Chief Executive Officer, also hold significant equity positions
in, and serve as officers and directors of, FGC. Kyle Cerminara serves as President and Chairman of
FGC," and that the transaction "was evaluated and approved by the Company's Board of Directors …
following a review and recommendation by both the Special Committee of the Board, consisting solely of
independent directors, and an independent financial advisor."

**Both halves of that disclosure are carried wherever the transaction appears on the dashboard.**

### 8-K filed 25 September 2026 (`0001493152-26-044257`), event 24 September 2026

Item 7.01: the company "will change, effective at market open on Monday, September 28, 2026, its name
to FG Communities Holdings Inc. and that in connection with the name change, the Company's ticker
symbols on The Nasdaq Stock Market will change as follows to: **FGC** for its Common Stock replacing
the previous symbol 'FGNX' and **FGCPP** for its Series A Preferred Shares, replacing the previous
symbol 'FGNXP'."

### 8-K filed 15 October 2026 (`0001493152-26-047286`), event 8 October 2026

Item 7.01: press releases of 12 October 2026 and 15 October 2026 announcing the acquisition of
manufactured housing communities in **Garner, North Carolina** and **Mars Hill, North Carolina**.
Filed under the new name.

### DEF 14A filed 9 October 2026 (`0001493152-26-046532`)

- **Annual meeting: 30 November 2026, 10:00 a.m. Eastern**, virtual at
  `www.virtualshareholdermeeting.com/FGC2026`. **Record date 1 October 2026.** Notice of Internet
  Availability mailed on or about 14 October 2026. Quorum is one third of shares outstanding.
- Proposals: eight director nominees; ratification of **BPM LLP** as independent registered public
  accounting firm for the year ending 31 December 2026; advisory say-on-pay; advisory say-on-frequency.
- **Beneficial ownership as of the record date:** Joseph H. Moglia 630,500 (**13.7%**); Vanguard
  Capital Management LLC 343,274 (**7.5%**); D. Kyle Cerminara 252,469 (**5.4%**); Jose Vargas 50,000
  (1.1%); current executive officers and directors as a group, 10 individuals, 356,997 (**7.6%**).
  **No total institutional figure is disclosed anywhere in the proxy, so none is stated or computed on
  the dashboard** — `intel.instPct` is deliberately absent and the scorecard row says why.
- Officers: D. Kyle Cerminara (CEO and Chairman, appointed 29 Feb 2024), Mark D. Roberson (CFO,
  appointed 29 Feb 2024), Todd R. Major (Chief Accounting Officer), Larry G. Swets, Jr. (Head of
  Merchant Banking and former President and CEO), Maja Vujinovic (CEO of the Digital Assets Division).
  Directors named in the ownership table include Robert J. Roschman, Rita Hayes, Scott D. Wollney,
  Richard E. Govignon, Jr. The Board held 27 meetings during 2025.

### XBRL `companyfacts`, CIK 0001591890

Every figure below arrives with the form that reported it, which is why this route was used rather
than parsing filing HTML.

| Tag | Value | As of | Form (filed) |
|---|---:|---|---|
| `CryptoAssetNumberOfUnits` | 50,778.0 ETH | 2025-09-30 | 10-Q (2025-11-14) |
| `CryptoAssetNumberOfUnits` | 40,093.0 ETH | 2025-12-31 | 10-K (2026-03-27) |
| `CryptoAssetFairValue` | $210.435M | 2025-09-30 | 10-Q (2025-11-14) |
| `CryptoAssetFairValue` | $119.384M | 2025-12-31 | 10-K (2026-03-27) |
| `CryptoAssetFairValue` | $43.455M | 2026-03-31 | 10-Q (2026-05-07) |
| `CryptoAssetCost` | $157.711M | 2025-12-31 | 10-K (2026-03-27) |
| `CryptoAssetUnrealizedGainLossOperating` | $(38.327)M | FY2025 | 10-K (2026-03-27) |
| `CryptoAssetRealizedGainLossOperating` | $(18.664)M | Q1 2026 | 10-Q (2026-05-07) |
| `CashAndCashEquivalentsAtCarryingValue` | $24.923M | 2026-06-30 | 10-Q (2026-08-12) |
| `Assets` | $69.328M | 2026-06-30 | 10-Q (2026-08-12) |
| `StockholdersEquity` | $64.121M | 2026-06-30 | 10-Q (2026-08-12) |
| `CommonStockSharesOutstanding` | 6,555,124 | 2026-02-13 | 10-Q (2026-05-07) |
| `CommonStockSharesOutstanding` | 5,609,758 | 2026-06-30 | 10-Q (2026-08-12) |
| `dei:EntityCommonStockSharesOutstanding` | 5,095,688 | 2026-08-07 | 10-Q cover (2026-08-12) |

**Note on units.** The ETH counts are tagged as Integers with three implied decimals (`40093000` for
40,093.0 ETH), which is why the XBRL and the analyst report's "40,093 ETH" agree.

**No `CryptoAssetFairValue` is tagged for 2026-06-30** — consistent with Note 1: the position was sold.

---

## 2. Market data

- **Daily bars**: `https://query1.finance.yahoo.com/v8/finance/chart/<SYM>?range=5y&interval=1d`,
  retrieved 25 October 2026 and refreshed 4 November 2026 for FGC, FGCPP, IWM, ELS, SUI, UMH, LEGH
  and CVCO. Converted to `[date, open, high, low, close, volume]`.
- **Series trimmed to 2024-02-29**, 673 bars each, through the session of 3 November 2026. The engine computes the "since" return from the
  **first bar in the series**, not from `config.market.since.date`, so a five-year series would have
  put a true −99% (back to the FG Financial Group era) under the label "Since the Feb 2024 merger".
  Trimmed, the figure is −96% and the label is true. This was found by reading the rendered page, not
  by a test.
- Yahoo's FGC series is split-adjusted: 2024-02-29 closes at $162.50 and 2026-11-03 at $5.20, which is
  the 1-for-5 reverse split of 13 February 2026 carried back through the history. The adjustment is
  stated in `market[fgc].source`. The 2026-10-23 close of $5.77 that the first build ended on is
  unchanged by the refresh, which is what shows the two pulls are one continuous series.
- FGNX now returns no closes — a dead symbol. FGC carries the continuous series.
- **Benchmark: IWM.** No sector ETF fits: the company has had four businesses across this price
  history. IWM is the template's neutral small-cap fallback, and `config.market.benchmark.name`
  explains the choice.
- **Reference line: $5.50**, the price the company itself paid for FG Communities stock in September
  2026. Not an offering price and not the exchange minimum — FGC at $5.20 is far above the $1 Nasdaq
  floor, so `floor` is not set and the minimum-bid clock does not render.
- **Short interest**: `https://api.nasdaq.com/api/quote/FGC/short-interest?assetClass=stocks`,
  retrieved 25 October 2026. 24 bi-monthly settlements. Latest: 289,039 shares at the 30 September
  2026 settlement. **Nasdaq's own days-to-cover (2.21) is not carried**, because the page computes
  days to cover from its own 20-session volume window and would otherwise show two different answers
  to one question; the scorecard source line says so.
- **Daily short volume**: FINRA Reg SHO, `https://cdn.finra.org/equity/regsho/daily/CNMSshvol<date>.txt`,
  20 sessions from 28 September to 23 October 2026. Short-sale volume was 36.2% of reported volume
  over that window. This is short-sale volume, not short interest, and `shortVolumeSrc` says so.
- **Peer market caps** are share count × the 3 November 2026 close, with both inputs dated:
  ELS 194,064,619 (2026-07-22) and SUI 121,800,957 (2026-07-21) from the XBRL frames API
  (`dei/EntityCommonStockSharesOutstanding/shares/CY2026Q2I`); UMH 85,385,600 (2026-07-31),
  LEGH 23,781,601 (2026-08-05) and CVCO 7,689,402 (2026-07-23) from `companyconcept`.
- **FGC's own market cap** is 4,707,615 shares (14 September 2026) × $5.20 (3 November 2026). The two
  dates differ and `peers[fgc].src` and `intel.notes` both say so. The share counts are unchanged by
  the 4 November refresh: only the closes they are multiplied by moved.

---

## 3. Websites, read directly on 25 October 2026

### fg.group

- HTTP 200, WordPress behind Cloudflare. Title: **"Homepage | FG Group Holdings"**.
- Meta description: "FG Group Holdings Inc 'FGH', formerly Ballantyne Strong, owns subsidiaries and
  investments engaged in several diverse business activities".
- **Structured data: `dateModified` 2024-02-02T13:31:00+00:00, `datePublished` 2022-11-04T12:05:52+00:00.**
  The merger that ended FG Group Holdings closed 2024-02-29 — **27 days after** the site's last
  modification.
- Mentions: "FGH" 68 times; "FGNX" 0; "Nexus" 0; "Communities" 0; "NYSE" 1.
- Five holdings presented in the present tense: Strong Global Entertainment, Firefly, FG Financial
  Group, GreenFirst Forest Products, Digital Ignition.
- `https://fg.group/investor-relations` → 301. **`https://fg.group/investor-relations/financial-reports-sec-fillings` → 404** (confirmed by request; note the misspelled "fillings").

### Redirects

`https://fgnexus.com` → 301 → `https://fgnexus.io` → 301 → **`https://ir.fgcommunities.com`**. Every
other legacy domain was redirected to the live investor site; fg.group alone was not.

### ir.fgcommunities.com

Title "FG Communities - Home". Home-page banner: **"FGNX, FGNXP is now FGC, FGCPP on Nasdaq"**.
Navigation: Investor Relations Home, SEC & Corporate Governance, Press Releases, Contact & Alerts.
Footer links LinkedIn, X and Facebook. All three were opened on 4 November 2026; what came back is in
section 8. Only Facebook could be read, and only that row carries a follower figure.

### fgcommunities.com

Title "FG Communities by Fundamental Global". Description: "Powered by Fundamental Global, FG
Communities aims to preserve & improve affordable housing by building better manufactured housing
communities (mobile home parks)." Brand colours sampled: `#2970e1` (22 uses), `#4470ff`, `#547eff`,
navy `#1b2f5e`, `#172d68`, mint `#8de890`. **Not used:** the dashboard follows QUCY, which sets no
`accent` and no `chrome`, so it renders in the template's own palette.

---

## 4. The audit files Amjad supplied

Six attachments, **three distinct documents**. The JSON pair is byte-identical (sha256 `2681c7fc…`).
The two PDF pairs have **different** sha256 hashes despite identical byte sizes — PDF metadata and
document IDs differ — but their decompressed content streams are identical, so each pair is one
document. A hash check alone would have called them different files. One of each was copied to
`/Volumes/Amjad/Plato/Tanstack/fg-group-research/source/`. The `botric-geo-audit-openworld.dev.*` and
`geo-report-6ad1115….pdf` files in the same Downloads folder belong to a different company and were
not opened.

### `fg_group_2cdddaaf.json` — answer-engine audit, generated 2026-10-24 19:13 UTC

Fills `geo` and most of `actions`. GEO score **32/100, grade F**. 25 prompts × 5 engines = **125
answers**; **15 named the company** (12.0%); **45 of 854 citations** were of the target site. Per
engine, all five scored 25 with a 12% mention rate: Perplexity (247 citations, 18 ours), Gemini (286,
12), Google AI Overview (142, 6), Claude (100, 7), ChatGPT (79, 2). Sentiment 54, "neutral". 80
competitors found, 10 deep-analysed. 18 gap findings, 3 critical.

**The three prompts that named the company are all branded and all about cinema screens**: "what do
cinema operators say about FG Group Holdings screens", "FG Group Holdings cinema screens vs Harkness",
"FG Group Holdings best for multiplex installations". **Zero of the 22 unbranded prompts named it.**
The answers quote Kinepolis and MJR Digital Cinemas about Strong/MDI — a business that became a
subsidiary of Saltire Holdings on 25 September 2024.

### `fg_group_f2f72926.json` — crawl audit, generated 2026-10-24 19:11 UTC

Fills `seo`. 100 pages crawled of the 162 the sitemap declares. **Site health 89**, capped by "a
high-priority issue on 36 of 100 pages: Page has no meta description". 16 issues, **0 critical**, 2
high, 2 medium, 1 low, 11 advisory. All 100 crawled pages healthy, no errors, no redirects. **26 of 26
AI bots allowed** on all 162 pages. **No llms.txt** (404 at `/llms.txt` and `/.well-known/llms.txt`).
Sitemap found at `/sitemap.xml` but not declared in robots.txt. Security score 52, six headers missing.
**No cloaking**: 1,140 words to a browser and 1,140 to a bot. 15 pages share a title and the same 15
share an H1.

### `geo-report-6add02703797bb9003cb35e4.pdf` — 97 pages

A rendering of the first JSON plus the full prompt-by-prompt answer text with citation markers. Adds
the **grade F** label and the wording quoted above.

### `botric-geo-audit-fg.group.pdf` — 6 pages

Page-level citability: score **56**, band "foundation", raw **82/210**, citability 39. The most
valuable file per byte, because it measures the staleness independently: `content_freshness` detected
false, level **"stale"**, **33.2 months old**, `date_modified` 2024-02-02, `date_published`
2022-11-04; `temporal_coherence` **incoherent**, 455 days between its date fields; old copyright in
the footer; 52 images, 44 with alt text, 42 descriptive, 8 missing.

### Three defects in the audit files themselves

These are recorded in `content.visibility.corrections[]` and shown on the page:

1. Both audits profile the subject as "FG Group Holdings … a mainstream diversified holding company"
   with services in cinema products, out-of-home advertising and reinsurance. Correct audit of a stale
   page; out-of-date description of the company.
2. **Firefly is scored as competitor C1**, the highest of the 80, at a GEO score of 49. Firefly was one
   of FG Group Holdings' own portfolio holdings.
3. The summary block reports `avg_score: 99` and `grade: "B"` while `grade_distribution` records all
   100 pages as grade A. The dashboard cites `site_health: 89` and the cap reason the audit itself
   states, which are mutually consistent.

The 18 gap findings compare fg.group with cinema-screen and taxi-advertising competitors, so most ask
for content about businesses the company no longer owns. **They are not carried into the fix list**,
which addresses identity, the broken link and crawlability instead.

---

## 5. The analyst report Amjad supplied

`/Volumes/Amjad/Plato/Tanstack/fg-group-research/2026-10-25-analyst-report.md`, research date
24 October 2026. It rates the company **NOT RATED** and describes itself as **preliminary**.

Used for: the risk severities tagged `editorial`, the valuation framing in
`content.intel.strategy[]` (all four phases tagged `editorial`), and two `editorial` pillars. Its own
sentence — "These are analytical risk assessments, not findings of misconduct" — is carried into the
footer disclaimer.

**Where the report is out of date.** Its central thesis is that FG Nexus should be analysed as a
digital-asset treasury and merchant-banking platform. The company exited the digital-asset business in
June 2026 and the FGNX ticker was retired on 28 September 2026 — three months and one month,
respectively, before the report was written. The report's corporate chain stops at FG Nexus.

**One figure in the report is not used.** It gives ETH and wrapped staked ETH at **$64.6M on
2026-03-23**. The 10-Q filed 7 May 2026 reports crypto fair value of **$43.455M at 2026-03-31** —
eight days apart and $21.1M apart, which is more than ETH moved that week. The report's figure is not
in the filings as stated, so **it does not ship**. `intel.notes` and `content.intel.never` both record
the decision.

---

## 6. Figures deliberately not stated

- **Total institutional ownership** — not disclosed in the proxy. Only Vanguard Capital Management LLC
  appears as a 5% institutional holder at 7.5%. The scorecard states that rather than a number.
- **Float** — not sourced. `intel.float` is absent and the quote strip shows "—".
- **Follower counts** for LinkedIn and X — still not read, and now known not to be readable without
  signing in (LinkedIn) or at all (X). Both rows keep `verified: "verify"`. Facebook was read on
  4 November 2026 and carries 19 followers with `followersDate`. See section 8.
- **FG Communities' revenue, earnings or portfolio value** — ~~it is a private company and files
  nothing~~. **This was wrong, and is corrected in section 9.** FG Communities, Inc. is its own SEC
  filer, CIK 0001959407, and its Regulation Crowdfunding annual report discloses revenue, assets, debt
  and net loss. Nothing is stated on the page from it yet, but that is now a scope decision and no
  longer an absence of source. The community and home-site counts the subscription 8-K states are still
  attributed to FG Communities rather than to the issuer.
- **A single NAV-per-share figure** — nobody has published a bridge. The dashboard shows the inputs
  (equity, preferred claim, share count) each with its own date, and says the dates differ.
- **StockTwits** — no data collected for FGC, which has only carried the symbol since 28 September
  2026. `social` is empty and two empty states are listed in `dashboard.gaps.json`.
- **PR pickups and outlet placements** — the campaign has issued no release yet.

---

## 7. Defects found by reading the rendered page

The suite passed at 368 tests before any of these were found. Each was caught by looking at the page.

1. **Fully diluted share count was 7.13M instead of 5.61M.** `intel.supply[]` carried the warrants,
   the options and the preferred, all three of which were already counted elsewhere — the warrants and
   options by their own fields, and the preferred not at all, since it is not convertible into common.
   `supply` is now empty, with a comment saying why. This is exactly the "one number, one route" failure
   the data contract warns about, and no test in the suite can see it.
2. **"Since the Feb 2024 merger −99%" was computed from a 2021 starting bar.** The engine takes the
   since-return from the first bar in the series, not from `config.market.since.date`. All eight series
   are now trimmed to 2024-02-29 and the figure reads −97%, which is 5.20 ÷ 162.50 − 1 at the close of
   3 November 2026 (it read −96% off the 23 October close of $5.77). A real number under a false label.
3. **Days to cover was about to be asserted twice.** Nasdaq publishes 2.21 beside the 289,039 share
   count; the page computes 5.2 from its own 20-session window. The dashboard now states only the share
   count, and the source line explains the difference.

## The 12 month content program, loaded into the 12-week calendar (4 November 2026)

Source: RetailVolts' "12 Month Content Program (Google Doc version)", a confidential draft for the Company
and counsel: Nov 9, 2026 to Nov 8, 2027, 365 days, two posts a day (9:00 AM ET story, 5:00 PM ET Preferred
Stock 101), X and LinkedIn copy per post, and a card or a video poster frame.

**Loaded:** the 70 days inside this campaign's 12 weeks, Nov 9 to Jan 17: doc weeks 1-10 land on program weeks
3-12. 140 library drafts (`pg-YYYYMMDD-a|b`, status review), 280 planned posts, 20 weekly calendar bars
(`e-pg-*`), and each week's two series in `weeks[].tracks`. Copy is verbatim; " // " in the doc is a paragraph
break. **Not loaded:** the other 295 days. The existing reintroduction weeks, drafts and posts are unchanged,
so a day can carry an existing post on top of the doc's two.

**Flagged on the drafts:** 60 video slots have only a poster frame (the clips were not in the doc). Dated
figures to refresh before they run: 4,594,068 shares at Oct 1 (not in this register, whose last count is
4,707,615 at Sep 14: confirm its source), 619,357 preferred, about 4.0M common and 275,000 preferred
repurchased through Sep 14. Two X posts run over the doc's own 280 characters as written (Dec 9 slot B, 286;
Dec 26 slot A, 282).

**Left as found, for a decision:** this campaign's week 8 (Dec 14-20) is themed "The meeting" with the line
"30 November", but the meeting falls in week 6 (Nov 30-Dec 6), where the doc's governance week also lands.

---

## 8. Refresh of 4 November 2026

The second data pull. Market series extended, and the three other things the dashboard tracks checked
directly. Two of the four came back empty, which is itself the finding.

### Market data — extended

Yahoo Finance daily bars for all eight symbols, read 4 November 2026 through the browser. Seven new
sessions, **2026-10-26 to 2026-11-03**, taking every series from 666 to 673 bars. The overlapping
2026-10-23 bar came back identical to the one already stored ($5.77 close for FGC), which is the check
that the two pulls form one continuous series rather than two spliced ones.

**The session of 4 November is deliberately not in the data.** It was still open when the data was read
(13:10 ET), so its bar is partial, and FGCPP had not traded at all that day — Yahoo returned nulls for
it. `asof` is `2026-11-03` on all eight series and the last bar is a completed session everywhere.
`market[].quote` is left unset: a mid-session price frozen into a committed snapshot is wrong within
minutes and nothing here refreshes it.

FGC over the seven sessions: $5.84, $6.00, $5.70, $5.10, $4.90, $4.66, $5.20. It fell 19% from the
23 October close to a 2 November low of $4.646 and then recovered 11.6% on 3 November. The rendered
page was read figure by figure afterwards: last close $5.20, range 4.77–5.58, market cap $24.5M,
since-the-merger −97%, −5% against the $5.50 reference line. All five follow from the bars above.

### SEC filings — nothing new

`https://data.sec.gov/submissions/CIK0001591890.json`, read 4 November 2026. The newest filing is
still the **8-K of 15 October 2026** (`0001493152-26-047286`, items 7.01/8.01/9.01, event 8 October
2026) already in section 1. **No filing of any form between 15 October and 4 November 2026.**

The submissions record also re-confirms the identity the README turns on: `name` is "FG Communities
Holdings Inc.", `tickers` are `FGC` and `FGCPP`, `exchanges` both Nasdaq, and `formerNames` lists
FG Nexus Inc. (to 2026-09-25), Fundamental Global Inc. (to 2025-09-08), FG Financial Group, Inc. (to
2024-02-22) and 1347 Property Insurance Holdings, Inc. (to 2020-11-16).

**The Q3 2026 10-Q has not been filed.** The campaign is anchored on the Q3 results, and `weeks[]`
carries the anchor "Q3 2026 10-Q expected mid-November", which the filing record is consistent with: a
30 September quarter end gives a smaller reporting company 45 days, to about 14 November 2026.

### Press releases — nothing new

`https://ir.fgcommunities.com/press-releases/`, read 4 November 2026. The newest release is
**"FG Communities Holdings Inc. Completes Manufactured Housing Community Acquisition in Mars Hill, NC",
15 October 2026**. Nothing since, which agrees exactly with the filing record.

So the company has published nothing — no filing, no release — in the twenty days to 4 November 2026,
and the campaign that began on 26 October has run its **first two weeks against no company news flow
at all**. `posts[]` still carries `status: "planned"` on all 22 rows, including the four now dated in
the past (27 and 28 October, 3 and 4 November). Whether those went out is not observable from outside
and no status was changed on a guess: it has to come from whoever runs the accounts.

### The three social accounts in the IR footer

Opened directly on 4 November 2026. The footer links are
`linkedin.com/company/fgcommunities/`, `x.com/FGNexusio` and `facebook.com/fgcommunities`.

- **Facebook — read. 19 followers**, 0 following, read from the public profile header without an
  account. The page's own Intro reads "FG Communities (Nasdaq: FGC, FGCPP) is a merchant bank and real
  estate focused operating company", and naming both tickers is what ties the account to this issuer,
  so this row is the only one moved off `verified: "verify"` to `"official"`. Newest visible activity
  is a cover-photo change of **7 October 2026**. The figure sits on `channels[facebook].followers`
  with `followersDate`, not in `metrics[]` — see the note below.
- **LinkedIn — not readable.** The company page redirected an anonymous reader to a LinkedIn sign-in
  wall. No count is stated and the row keeps `verified: "verify"`. Nobody was signed in to read it.
- **X — the handle does not resolve.** `x.com/FGNexusio` returned **HTTP 404**, "We're unable to show
  this account", so it is private, deleted or app-only. It is also the **retired FG Nexus handle**: the
  IR footer of a company renamed on 25 September 2026 still points at the old name's account, and no
  FGC-era X account is linked anywhere on the IR site. `channels[x].account` was changed from
  "FG Communities" to the handle actually linked, `FGNexusio`, because labelling a dead handle with the
  current company name is the same class of error as section 7's. The row's `cadence` is the campaign's
  intended cadence, not an observed one, and the note now says so.

**Why the Facebook figure is on the channel row and not in `metrics[]`.** `Dashboard.tsx` gates the
whole Reporting view on `data.metrics.some(m => m.metric === "followers" && m.value != null)`. One
reading opens that view, which then renders two empty states of its own — "No campaign report yet" and
"One reading, no trend yet" — so recording the single reading as a metric trades one empty state for
two and makes the page worse. `channels[].followers` is the engine's own documented fallback for a
channel with no reading, and it shows the figure on the Campaign channel card with its date. Once there
is a **second** reading, and so a trend, the pair belongs in `metrics[]` and the Reporting view earns
its tab. `src/dashboard.gaps.json` is unchanged by this refresh, and that was verified by rendering all
views and diffing the empty states against it, not assumed.

### StockTwits: `$FGC` is not this company

`https://api.stocktwits.com/api/2/streams/symbol/FGC.json`, read 4 November 2026. **Not used, and
`social[]` stays empty.** The stream exists, but its symbol record reads
`"title": "FPL Group Inc. Capital Inc."`, `"exchange": "NYSE"`, `"symbol_mic": "FGC.XNYS"` — a
different security. Of its 11 messages, **ten are from 2016 to 2022**, before this filer carried the
ticker, and discuss an unrelated company; the single 2026 message (12 October, the Garner acquisition)
is from a headline bot, `Rayvio_News_Filter`. The `watchlist_count` of 35 accrued over a decade under
that other title.

Carrying 35 watchers or 11 messages as FGC retail chatter would be exactly the failure section 7 and
the Martı note describe: real, dated, plausible figures under the wrong label. The two Intelligence
gaps "i-social: No messages in this group." and "chatter: No daily message counts" therefore stand, and
now stand for a measured reason rather than for not having looked.

---

## 9. The two FG Communities, and a correction

Checked 4 November 2026, prompted by the question "the company is FG Communities Inc. — make sure you
have the correct data". **The dashboard's subject is unchanged and correct.** But a claim this research
made three times over is false, and it is the kind that stops a team using a real source.

### There are two companies, and two SEC filers

| | Dashboard subject | The operator |
|---|---|---|
| Name | **FG Communities Holdings Inc.** | **FG Communities, Inc.** |
| CIK | 0001591890 | **0001959407** |
| Listed | Nasdaq **FGC** / **FGCPP** | No ticker, no exchange |
| Files | 10-K, 10-Q, 8-K, DEF 14A | **Form C, C-AR, C-AR/A, Form D** |
| Incorporated | Nevada | Nevada, **8 July 2022** |
| Address | Charlotte, NC | 6408 Bannington Rd, Charlotte, NC 28226 (C-AR cover) |
| Site | **ir.fgcommunities.com** | **fgcommunities.com** |

The relationship: the listed company holds 1,818,182 shares of FG Communities, Inc., bought for
$10,000,001 at $5.50 a share, closing 21 September 2026. The operator owns and runs the communities;
the issuer holds a stake in it. D. Kyle Cerminara signs the operator's C-AR as **President** while
being the issuer's CEO and Chairman — the related-party overlap section 1 already covers. Michael Anise
signs as the operator's **CEO**.

**Why the names are so easy to confuse, and why the subject is still right.** The issuer's IR site is a
subdomain of the *operator's* domain, `ir.fgcommunities.com` under `fgcommunities.com`, and the
operator's public brand is plain "FG Communities". Two independent reads settle which is which:

1. EDGAR's registrant record for CIK 0001591890 gives `name` as "FG Communities Holdings Inc." with
   `tickers` `FGC` and `FGCPP`. That is the top-ranked source for a legal name.
2. **fgcommunities.com's own navigation carries a link labelled "FG Communities Holdings Inc" pointing
   at ir.fgcommunities.com.** The operator's site points at the issuer as a separate company. Its
   Investors page then says "FG Communities Inc. is a self-administered, self-managed real estate
   investment company headquartered in North Carolina" and "FG Communities Inc. **will** offer
   investment opportunities in the future" — a company with no public equity, describing itself.

Only a listed issuer has the price series, tickers, proxy, preferred dividend and 10-Q this dashboard is
built on, so the subject has to be the Holdings entity. `config.company.legal` is
"FG Communities Holdings Inc." and stays.

### The correction: the operator does file

`https://data.sec.gov/submissions/CIK0001959407.json`, read 4 November 2026. Fifteen filings: a Form C
of 14 April 2023, a C/A, **three C-ARs** (FY2023, FY2024, FY2025) with one C-AR/A, and Form D / D/A
private placements through 10 November 2025.

**C-AR for the year ended 31 December 2025**, filed 30 April 2026, accession `0001959407-26-000002`
(`primary_doc.xml`, with a 2.3 MB `FGCOmmunities.pdf` attached and not yet read):

| | FY2025 | FY2024 |
|---|---|---|
| Total assets | **$200,394,285** | $35,591,702 |
| Cash and equivalents | $26,965,847 | $2,127,497 |
| Accounts receivable | $39,814 | $25,669 |
| Short-term debt | $0 | $2,526,157 |
| Long-term debt | **$84,816,755** | $20,531,634 |
| Revenue | **$10,306,184** | $2,278,345 |
| Cost of goods sold | $0 | $0 |
| Net income | **−$3,535,447** | −$2,137,344 |

Employees: 22. These are the operator's own numbers on its own cover sheet, not estimates.

**Three cautions, if any of this is ever put on the page.**

1. **They are the operator's figures, not the issuer's.** The issuer holds a minority stake and does not
   consolidate it. Revenue of $10.3M belongs to FG Communities, Inc., and showing it under an FGC label
   would be the section 7 failure again, at a larger scale.
2. **They predate the stake by nine months.** The C-AR closes at 31 December 2025; the issuer's
   subscription closed 21 September 2026, and the "96 communities, over 4,000 home sites owned or
   pending acquisition" in the subscription agreement is a September 2026 description. The $200.4M of
   assets and the portfolio count are not as of the same date and must never be divided into each other.
3. **No ownership percentage is derivable.** 1,818,182 shares at $5.50 is the issuer's side; the
   operator's total shares outstanding are not in the C-AR cover data, so the stake cannot be expressed
   as a percentage from these documents. None is stated.

### What this changes in the repo

`dashboard.content.ts` carried the same false claim twice, as guidance an IR reader would act on: a
claims row saying "FG Communities is private and files nothing", and a `never` rule saying "Never state
a figure for FG Communities' revenue, earnings or portfolio value: it is private and files nothing".
Both are corrected. The NAV half of the claims row stands — no NAV bridge has been published — and the
`never` rule becomes the real caution, which is attribution and dating, not absence of a source.
