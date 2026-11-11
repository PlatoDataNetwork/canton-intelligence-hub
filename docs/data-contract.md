# Data contract

A dashboard is three company files plus the engine:

| File | What it holds | Checked by |
|---|---|---|
| `src/dashboard.config.ts` | Brand and settings ([Config](#config)) | `tsc` (type `Config` in `src/dash/company.ts`) |
| `src/dashboard.content.ts` | Copy: intros, narrative, FAQ, guardrails, strategy ([Content](#content)) | `tsc` (type `Content`) |
| `src/dashboard.data.json` | The data snapshot, the same documents as Lovable Cloud ([Collections](#collections)) | zod (`src/dash/schema.ts`), `src/test/datasets.test.ts` |
| `src/dashboard.gaps.json` | Every empty state the page still shows, one line each (`"<module>: <title>"`) | `src/test/no-empty.test.tsx` |

**A tag cannot rescue a fact-shaped number.** `basis: "editorial"` works on a pillar or a strategy
phase because a reader already reads those as judgement; the tag only confirms it. It does **not** work
on a price, a count or a date. "$160" beside the word editorial still reads as $160 — nobody reads a
number as an opinion. So a figure that was invented does not ship with a label; it does not ship. (Kool
& The Gang, 2026-10-19: ten concept SKUs priced to sit inside the live store's observed range were left
out for this reason, not tagged.)

**Prose is a route too.** A sentence in `content.*` that lists the items a collection also holds is a
second home for the same facts, and it is the one kind of duplication nothing here can catch: no test
compares a paragraph with a table, so the two drift in silence and the page ends up asserting two
different sets. Kool & The Gang hit this exactly — the P3 pillar's proof named four sampled records in
prose while the `samples` collection held five, two of them different (1.7.0). When a collection exists
for something, the prose points at it and stops listing it.

**One number, one route.** A figure must be reachable one way only. The attribution bug 1.4.0 closed was
not caused by two collections — it was caused by one number reachable by two routes, and a second home for
an account's follower count is only the most obvious way to arrange that. Before adding a field or a
collection that could hold a figure another already holds, don't: anything findable two ways will drift,
and the drift shows up as a plausible number under the wrong label, which no test in this suite can see.

**Sourcing rule.** Every number comes from a named source: a filing, a release, the company site, a market-data
provider, or a platform's own analytics. Put that source in the field made for it (`source`, `src`, `note`,
the third column of `facts` / `capital`) or in `intel.sources`. Never invent a number. If a value is
unverified, leave it out and list the gap, or mark it in text ("to confirm", `tbc: true`,
`verified: "verify"`).

## Config

`src/dashboard.config.ts` holds these fields.

| Field | Meaning | Source |
|---|---|---|
| `key` | Short id, lowercase ticker (`copr`). Used for localStorage keys and UTM campaign ids | — |
| `company.name` / `legal` | Short name ("Idaho Copper") and legal name | 10-K cover, website |
| `company.ticker` / `exchange` | "COPR", "NYSE American". Leave `exchange` empty for a private company | Exchange listing page |
| `company.issuer` | `false` when the subject is not a listed issuer (a brand, band, estate, private company). The Intelligence view then leaves out the quote strip and the nine security-only modules. Default `true` | What the subject is |
| `company.site` | Main host, no scheme | Website |
| `company.tagline` | The company's own one-liner, word for word | Website header or meta description |
| `title` / `description` | Browser tab, og:title, meta description | — |
| `mark` | Three short labels for the header tiles, one to three characters each. The first is the favicon. Two letters keep the 22px tile; longer labels widen it with equal side room | Product, metal, ticker split, or initials |
| `accent` | Optional `{dark, light}` brand accent, painting the first hero tile and the event-day volume bars. It must pass no-brown: light and saturated on dark, clear on white | Brand colour, adjusted |
| `chrome` | Optional `{dark, light, onDark, onLight}`, the second brand variable (1.10.0): the colour of the **active chrome** — selected tab, CTA, primary buttons, pressed segmented control, solid mark tile, today's calendar cell, current-week marker, KPI progress bar. Absent, these stay white on dark and near-black on white, as COPR has them, and the page renders exactly as before. `onDark` / `onLight` are the label colour on top of the fill and are required, not derived: a wrong guess hides the label inside the button. All four are scanned by no-brown like any other hex, and `--solid` is a large fill on the dark canvas, so a warm colour that is dark or muted is refused | The brand's own site, where it paints chrome rather than decoration |
| `hero.eyebrow`, `hero.tiles[3]`, `hero.figures[4]`, `hero.note` | The hero art panel: three element tiles (`z`, `sym`, `name`, `q`, `u`), four headline figures, and the caveat line | Latest study, 10-K or investor deck |
| `market.main` | `market[]` id of the company's daily bars | — |
| `market.benchmark` | `{id, label, name}`: the sector ETF or index the event study adjusts for (COPX, IWM, XBI…) | Pick by sector; IWM if none fits |
| `market.extras` | Other quotes for the as-of line: warrants, preferred, the commodity | — |
| `market.since` | `{date, label}`: first trading day and the full-range label ("Since listing", "1Y") | Exchange or first bar |
| `market.reference` | `{value, label, floor?}`: the line on the chart. An offer price, or `floor: true` for a minimum-bid rule | Offering release; exchange rule |
| `funnel` | `[label, sub, metric]` stages after views / engagements / link clicks | IR platform |
| `links.destinations` / `sources` / `mediums` | Link-builder options | IR site pages |
| `footer.disclaimers` / `sources` | Footer text | Filings, study caveats |

## Content

`src/dashboard.content.ts` holds the words. All of it must be sourced or plainly editorial.

- `hero`: fallback kicker, headline and summary.
- `intros.*`: one paragraph under each section heading. `calendar` (the Calendar view's month grid,
  1.9.0) is optional and falls back to a neutral line. Keys: schedule, library, social, investors,
  visibility, backlinks, narrative, intel, peers, company, and (optional) presence, strategy, catalogue.
- `touch`: `[week, touchpoint, what it does, owner, status]`.
- `faq`: `[question, answer, source]`.
- `story`:
  - `paragraphs`
  - `quote`, the company's own words
  - `quoteBy` ("the CEO's")
  - `phases[4]` `{when, t, d}`
  - `sources`
- `pillars`: `{t, say, proof[], who, basis?}`. `basis` is `sourced` (the framing is the company's own)
  or `editorial` (proposed by the dashboard team from the cited material). An editorial pillar is tagged
  and the block gains a caveat, so a proposal never reads as a finding. See
  [Marking what is assessed](#marking-what-is-assessed).
- `facts`: `[figure, meaning, source]`, the figures posts may use.
- `claims`: `[claim, [grade, tone good|warn|bad], how posts may use it]`.
- `rules`: `{do[], dont[]}`.
- `guardrails`: `{note, paid, disclosure}`.
- `verdict`: `{eyebrow, q, note, plus[], minus[]}`.
- `kpidefs`: `[metric, how counted, source, starting target]`.
- `roles`: `[who, does, contact]`.
- `visibility.corrections[]`: what the AI-visibility audit report itself gets wrong (QUCY).
- `intel`:
  - `periods[]`: named date ranges for the "By period" table (QUCY eras): fixed `{label, from, to?,
    note?}`, or rolling `{label, days, note?}`, the last N calendar days counted back from the latest bar
    (never the viewer's clock)
  - `scorecard[]`: liquidity scorecard rows `{measure, compute? | value?, target?, source?}`. `compute` is
    one of adv20, dadv20, turnover, inst, short, watchers, alerts, shortVolShare, spread, medDv60,
    sessionsTo100k, refStreak, warrantsOut, optionsOut; `value` states a figure the data cannot compute,
    with its `source`. `participation` (sessionsTo100k only) is the share of each session's volume a
    buyer can take, e.g. 0.1; without it the measure assumes 100%, and the source line prints which.
    **A computed measure must not compute over partial data:** if the dataset itemises only part of a
    total (SNES: 411K of 2.89M warrants; an empty options array), state the figure from the filing as a
    `value` with its source instead of `compute`. Absent: the default set, computed measures only
  - `headline`: `[plain, muted]`
  - `social`: `{otherIssuer, otherIssuerNote, venueWarning}`
  - `targets`: liquidity scorecard target per measure
  - `targetBy`
  - `sources?`: optional source overrides per measure
  - `strategy[]`: `{t, w, why, items: [title, text, measure][], owner?, basis?}` (QUCY levers carry an
    owner). `basis` works as it does on `pillars`: an editorial phase is a plan the dashboard team
    proposes, not one the company has stated
  - `never[]`

## Collections

Each collection is a list of documents with an `id`. In Lovable Cloud each document is one row of
`public.dashboard_docs (collection, id, data jsonb)`, where `data` is the document without its `id`.

- **Campaign-scoped** collections accept `campaign: "<campaign id>"`. Rows without it show under every
  campaign.
- **Dates** are `YYYY-MM-DD`.
- **Links** must be `https://`; anything else is not rendered as a link.
- **Every document** may carry `updated` (ISO time it was last written) and `merged[]` (`{id, updated?,
  year?, source?}` for each legacy document folded into it by `fromLegacy`; see
  [Legacy data](#legacy-data-copr-snes-qucy)).
- **Contract 1.3.0** holds every field COPR, SNES and QUCY store. Fields added for one dashboard are
  optional and marked with their origin below. Their modules render only when the data is there; otherwise
  they keep their place, say why, and go in `dashboard.gaps.json`.

### campaigns: the program(s) on the tabs

| Field | Meaning |
|---|---|
| `id`, `name`, `short` | Tab label is `short` or `name` |
| `current` | `true` for the default tab |
| `date`, `end` | Program dates |
| `kicker`, `headline`, `headlineTail`, `summary` | Hero copy for this campaign |
| `status`, `statusLabel` | Shown when there are no weeks |
| `wire`, `partner`, `url`, `urlLabel` | Hero meta line and CTA |
| `dateLabel` | Tab label override, e.g. "Oct 15 · 8:00 AM ET" (SNES) |
| `type` | `"release"` for a campaign built on one press release (SNES) |
| `dateline`, `releaseHeadline`, `subhead`, `version`, `next` | Release desk: the release as filed, its draft status, what comes next (SNES) |
| `embargo` | ISO time the release may go public; the desk counts down to it (SNES) |
| `liveLabel` | Hero pill once the embargo has lifted (SNES) |
| `facts[]`, `quotes[]`, `body[]`, `review[]` | `{v, d}` figures; `{text, by}` quotes; release paragraphs; `{tag, text, tone}` pre-publication checks (SNES) |

**Source:** the campaign plan; for a release campaign, the release draft and its review.

### tasks: the release-day run sheet (SNES)

| Field | Meaning |
|---|---|
| `campaign` | The release campaign this step belongs to |
| `at` | ISO time the step is due |
| `order`, `title`, `detail` | |
| `done` | Ticked. Change it through Cloud SQL; browsers never write (CLAUDE.md rule “Cloud model”) |

Tasks have their own collection rather than living in `actions`: a run sheet is a short, timed list for one
release, while the fix list is an impact-ranked backlog. Rendered by the release desk.

### reports and placements: what a release reached (SNES, 1.4.0)

The Campaign report module (`#report`, data-gated per campaign). It is shaped by the reports a campaign
produces, not by the company: a wire service's placement report, and usually a paid-amplification report.

`reports[]`, one per campaign, every block optional:

| Field | Meaning |
|---|---|
| `campaign`, `title`, `window?`, `date?`, `source` | Which release, the period covered, and where the figures come from |
| `wire` | `{service?, source?, placements{full, headline, social}, views{total, unique, desktop, mobile, search}, reach{full, headline, visits}, clicks, ctr (0–1), byDay[[label, n] or [label, desktop, mobile]], countries[[country, readers]], industry[[label, %]], outletType[[label, %]], links[[label, clicks]], early{label, full, total, unique, clicks}}`: the wire service's own aggregates, stored with their `source` because only the provider can know them. `reach.visits` is the outlets' monthly site visits; `countries` is readers by country (not publishers, which are counted from `placements`); `early` is an earlier cut of the same report, shown beside the final |
| `paid` | `{service?, source?, total, channels[[name, impressions]], sites[{name, site, views, shot?}], shots[{label, shot}], keywords[], targeting?}`. `channels` carries the split of `total` (`[["Premium display", 402000], ["Facebook", 46000]]`); `shots` holds screenshots that belong to the campaign rather than one site |
| `live[]` | `{domain, url?, reach?}`: finance portals carrying the release. At report level, not inside `paid`: these are syndication pickups (Yahoo Finance's 226M reach is organic), so they never count toward paid impressions |
| `docs[]` | `{title, desc?, file, kind?, bytes?}`: downloadable reports |

`placements[]`, one row per publisher: `{campaign, name, site, type ("Full text" / "Headline"), reach?,
url?, country?, n?}`. Not `outlets` (the pitch list) and not `backlinks` (no reach or country). The module
counts publishers, placements by type and country, and combined outlet reach from these rows; it never
stores those counts.

Rules:

- **Files live in the dashboard's own `public/`**, e.g. `public/reports/<campaign>/`, and the contract carries
  the site path (`/reports/q3/release-report.pdf`). Never Lovable's `/__l5e/assets-v1/` store or its
  `*.asset.json` pointers: Vercel does not serve them, so those downloads 404 in production. The engine
  refuses to link them.
- **No link that needs a token**, in `live[]`, `docs[]`, `placements[].url` or anywhere else that renders.
  SNES's live page carried a wire-service report URL with `?token=`. The engine refuses to render one
  (`publicHref`), and a test fails if any dataset stores one.
- **Size the downloads deliberately.** Visitors fetch them, often on a phone: a 68-page PDF and nine
  screenshots are real weight. Give `bytes` so the size is shown before the tap; screenshots load lazily and
  never hold up the page. Compress screenshots (WebP or JPEG, about 1200px wide).
- `docs: []` is normal (COPR, QUCY, MVIS, Martı): the section renders fully without downloads.
- Amjad approved public downloads of SNES's report PDFs, placements spreadsheet and ad screenshots
  (2026-10-18).

**Source:** the wire service's release report (PDF and spreadsheet), the paid campaign's report.

From Lovable's Reporting tab (SNES, `src/dash/reporting/data.ts`), field by field: `WIRE.*` → `wire.*`
(`byDay` rows `{d, desktop, mobile}` → `[d, desktop, mobile]`; `early` gains a `label` for when it was
generated); `placements.json` `outlets` → `placements[]` unchanged and `countries` → `wire.countries`;
`PAID.premium` / `PAID.facebook` → `paid.channels`; `PAID.facebookShot` → `paid.shots`; `PAID.live` tuples
→ report-level `live[]`; `DOCS[].url` (a Lovable asset pointer) → `docs[].file` under `public/reports/`,
with `bytes` measured from the file. Checked on 2026-10-18: all 4,313 values in that data parse into this
contract with none lost, and the module renders all 588 publishers.

**`supabase/migrations/` holds schema only.** Rows live in `supabase/seed/` and nowhere else. A seed filed
as a migration is an upsert, so applying the repo's migrations would revert Cloud to whatever data the file
was made from. `seed-sql.test.ts` fails on any migration that inserts into `dashboard_docs`.

### weeks: the schedule

| Field | Meaning |
|---|---|
| `n`, `start`, `end` | Week number and dates (Monday to Sunday) |
| `theme`, `line` | Button label and detail headline |
| `goal`, `hero`, `investor`, `kpi` | Week detail list |
| `anchors[]` | Dated anchors ("Oct 14 · PEA release") |
| `mix` | `{platform: posts planned}`; drives the dots and the channel-mix bars |

### events: the calendar

| Field | Meaning |
|---|---|
| `date`, `end?` | Single day or a span |
| `kind` | One of release, post, video, investor, filing, milestone, media, geo, watch, quiet, report |
| `title`, `detail`, `url` | Shown in the agenda card |
| `tbc` | Not confirmed; drawn dashed |

**Source:** the company's IR events page, the filing calendar (10-Q/10-K deadlines), and the campaign plan.

### posts: every planned and live social post

| Field | Meaning |
|---|---|
| `week`, `date`, `platform`, `account` | Where and when |
| `item`, `library` | Post title and the library card id it uses |
| `paid` | Disclosed paid placement |
| `status` | planned, drafted, review, approved, live |
| `url`, `views`, `likes`, `reposts`, `replies`, `clicks`, `engagements` | Numbers from platform analytics, live posts only |
| `updated` | ISO timestamp of the last reading |

### backlinks: PR pickups

| Field | Meaning |
|---|---|
| `date`, `outlet`, `domain`, `url` | Where the news appeared |
| `type` | wire, syndication, finance-portal, news, trade, research, filing, owned, editorial, sponsored |
| `status` | live, pending |
| `sponsored`, `note`, `updated` | |
| `da` | Domain authority of the linking site, 0–100; shows as a column when any pickup has it (old SNES) |

**Source:** a search for the release headline after T+3, and the wire's own pickup report.

### library: drafted posts

| Field | Meaning |
|---|---|
| `week`, `when`, `order` | When it posts |
| `title`, `copy` | The post text |
| `platforms[]`, `pillar` | |
| `flags[]` | What to check before posting |
| `source` | The release or filing each figure comes from |
| `status` | planned, drafted, review, approved |

### metrics: dated numbers

| Field | Meaning |
|---|---|
| `date`, `metric`, `account?`, `value`, `source` | One reading |
| `platform?` | The platform of `account`. **Required whenever two channels share a handle**, which is ordinary (**a handle is not an identity**: Martı). `channel-metrics.test.tsx` fails on a follower reading without it on a shared handle, on every dashboard's own data. A reading without it is attributed only to a handle no other channel uses; with it, to the channel whose account and platform both match (1.4.0) |
| `basis?` | How the reading was obtained: `"public"` (anyone looking at the profile sees it) or `"restricted"` (it needed an account, so a reader cannot re-derive it). Channel presence marks a `restricted` figure beside the number, because a count nobody can check must say so where it is shown. It sits on the reading, not the channel: the same account can be read both ways on different dates (1.5.0) |

Metric names the engine reads:

- `followers`, per account and platform: Audience sparklines and channel cards.
- `site_sessions`, `alert_signups`, `link_clicks`.
- Anything named in `config.funnel` (the example's `webinar_regs` is read this way).
- Any other name is listed under "Other recorded metrics" (latest value per account), never dropped
  silently.

**Source:** platform analytics and IR site analytics.

### channels: official accounts

| Field | Meaning |
|---|---|
| `account`, `platform`, `url` | The account |
| `role`, `note`, `cadence`, `order` | |
| `followers` | Fallback when there is no `followers` metric |
| `scheduler` | connected, not-connected, n/a |
| `verified` | `"verify"` shows a Confirm tag |
| `followersDate` | Date of the `followers` reading (SNES) |
| `shot?` | A thumbnail for the channel presence grid: a path under `public/` or an https URL, gated by `publicHref` like `placements[].shot`. Only worth setting when the picture **is** the artefact — a post or an ad with a number under it. A screenshot of a profile page tells a reader nothing the platform mark and the count do not, so a channel without one renders a letter mark instead, and that is the normal case (1.5.0) |

**Source:** links in the company website footer, cross-checked on each platform.

**Channel presence (1.5.0)** reads `channels` and `metrics` together and stores nothing of its own: the
six KPIs, the audience ranking and the growth table are all computed. Growth needs two readings of the
same account on different dates; with one it says so and names the date, and with none it says that
instead. Never a flat line from a single point.

### market: daily bars, one document per symbol

| Field | Meaning |
|---|---|
| `id` | Referenced by `config.market.*` and `peers[].market` |
| `rows` | `[date, open, high, low, close, volume]`, oldest first, trading days only |
| `name`, `exchange`, `currency`, `last`, `asof` | |
| `symbol`, `source` | Ticker and data source (COPR, QUCY) |
| `role` | self, peer or benchmark (QUCY) |
| `quote?` | `{price, mode: "intraday"|"eod", time, change?, bid?, ask?, session?, lastTrade?, sources?}`: the latest delayed quote; `lastTrade` is the feed's own text (QUCY) |

**Source:** Yahoo Finance chart API (`query1.finance.yahoo.com/v8/finance/chart/<SYM>?range=1y&interval=1d`),
cross-checked against StockAnalysis or Nasdaq. You need the company, the benchmark, every extra and every
peer. Say which source in `intel.sources`.

### intel_events: capital-market events for the event study

| Field | Meaning |
|---|---|
| `date`, `title`, `url` | |
| `type` | pr, financing, filing, governance, investor, research, sponsored |
| `session` | pre (before the open, day 0 is the same day) or post (after the close, day 0 is the next session) |
| `ref` | Reference price for events before the series starts |
| `note` | |
| `day0` | First session the event can move, when known; overrides `session` (QUCY) |
| `era` | Issuer name at the time, for renamed companies ("Mainz Biomed" before "Quantum Cyber"); the event table gets an era filter (QUCY) |
| `cat` | Release category: product, orders, capital, legal, people, policy, events, corporate (QUCY) |
| `kind`, `source` | Capital-event kind (offering, shelf, insider, listing…) and its filing (QUCY) |

**Source:** every press release (wire archive), 8-K, 10-Q/10-K, S-1/S-3/424B, Form 4 and 13D/G on EDGAR.
Use the time stamp to set `session`.

### social: StockTwits, one document with id `stocktwits`

| Field | Meaning |
|---|---|
| `listedAs` | Venue StockTwits shows; a mismatch raises a warning |
| `messages[]` | `{date, user, followers, kind, likes, text, url, ts?, promo?}`. `kind`: retail, news, sponsored, other-issuer; `ts` time of day, `promo` promotional (SNES) |
| `watchers[]` | `{date, value, source?}` |
| `daily[]` | `{date, msgs, users?, bull?, bear?}` per day; feeds the weekly chart and the "Does chatter move the stock?" correlations (QUCY) |
| `source`, `symbol`, `title` | |

**Source:** `api.stocktwits.com/api/2/streams/symbol/<SYM>.json` and the symbol page. Classify by hand:
an account that posts for many issuers is news or sponsored.

### intel: market metadata, one document with id `meta`

| Field | Meaning | Source |
|---|---|---|
| `sharesBasic`, `sharesBasicSrc` | Basic shares outstanding | Latest 10-Q/10-K cover; for a foreign private issuer the 20-F cover or `dei:EntityCommonStockSharesOutstanding` (no 10-Q exists) |
| `float`, `floatAsOf`, `floatSrc` | Free float, its date, and where both come from (say so when a date is derived) | StockAnalysis / exchange |
| `instPct`, `insiderPct`, `ownSrc` | Ownership | 13F aggregates, StockAnalysis |
| `short[]` | `{date, shares, dtc?, src?}` | FINRA short interest (bi-monthly) |
| `offerPrice` | Last offering price | Offering release |
| `warrants[]`, `options[]` | `[strike, shares]` or `[strike, shares, label]`; `warrantSrc` | 10-Q equity footnote |
| `supply[]` | `{label, shares, note?}`: preferred conversions, ATM capacity at today's price, plan reserve | 10-Q, prospectus supplement |
| `capital[]` | `[label, value, source]` or `[label, value, source, asOf]`: cash, burn, runway, debt, largest holders. `asOf` dates a figure that is right but not current (MVIS's note balance "as of Jul 7, 2026", the last dated balance filed); it is shown as "As of …" ahead of the source, never folded into it | 10-Q, 13D/G |
| `calendar[]` | `{date, kind: supply|data|filing|index, title, tbc?, done?}` | Lockups, ROFR, filing deadlines, index rank day |
| `notes[]` | Analyst notes under PR effect | Written from the data on the page |
| `sources[]`, `asof` | Footer | |
| `refLabel` | Reference-line label from the data, e.g. "$1 Nasdaq minimum" (SNES) | Exchange rule |
| `supply[].holder` | Who holds a dilutive block, e.g. preferred held by the CEO (QUCY) | 10-Q, proxy |
| `atm` | `{agent, fee, capUsd, assumedPx, assumedShares}`; shares at today's price are computed (QUCY) | Prospectus supplement |
| `financials` | `{cash, cashAsOf, debt?, debtAsOf?, netLoss, revenue, period, accDeficit, ntbvPs, ntbvPsBasis, source, asOf}`, numbers in dollars; fills Capital at a glance when `capital[]` is empty (QUCY) | 10-Q / 10-K |
| `shortVolume[]`, `shortVolumeSrc` | `{date, short, total}` daily short-sale volume. Not short interest (QUCY) | FINRA Reg SHO |
| `exportedFrom`, `exportedAt` | Where and when a legacy export was taken (QUCY) | |

### geo: AI-visibility audit runs

| Field | Meaning |
|---|---|
| `date`, `label`, `source` | The run |
| `score` (0–100), `baseline` | Visibility score and first-run score |
| `mentions`, `answers` | Answers that name the company, out of all answers |
| `sentiment`, `sentimentScore` | The label ("neutral"), and the 0–100 score when the tool gives one (SNES, QUCY) |
| `tool`, `grade`, `campaign` | The audit tool, its grade, the campaign (SNES, QUCY) |
| `mention_rate`, `citations`, `target_citations` | % of answers naming the company; all citations; citations of the company's own site (SNES, QUCY) |
| `engines[]` | `{name, score, named, total, key?, rate?, mentioned?, cited?, citations?, target_citations?, note?}`. `note` says why an engine's numbers are partial or not comparable ("one engine reached; not comparable with a five-engine run", "rate-limited after 3 of 14") and is shown under the engine bars, not hidden in `visibility.corrections` |
| `prompts[]` | `{id?, prompt, type, branded?, topic?, hit[] (one per engine, same order: true names the company, false answers without it, **null gives no AI answer at all**, left out of every count), rivals[], sentiment[]?}`. `type` is the intent: general, comparison, commercial, branded (SNES and QUCY both use these); `branded` says whether the prompt names the company (missing means `type === "branded"`). The matrix filters on both |
| `competitors[]` | `{name, score, domain?, rate?, type?}` |
| `domains[]` | `[domain, citations]`, sites the engines cite (SNES) |
| `potential`, `blocker`, `milestones[]` | Reachable `{score, gain, timeframe}`, the main obstacle, `{phase, target, expected_outcome}` steps (SNES) |

**Source:** ask 10–25 prompts of each engine (ChatGPT, Perplexity, Gemini, Claude, Google AI Overview). About
half should be unbranded category questions an investor would ask, the rest branded. Record whether each answer
names the company and who it names instead.

**Score:** `round(100 × named answers ÷ all answers)`, or the provider's score if a GEO tool is used (say which
in `source`). If you cannot query an engine, leave it out of `engines`. Never guess a hit. If an engine
answers some prompts with no AI answer at all, record `null` for those; if it stopped partway (rate limit)
or you reached only one engine, say so in `engines[].note`. Perplexity now asks for an account before it
answers (Martı, Oct 2026); Google AI Overview needs none but shows no overview for some queries.

### actions: the fix list

| Field | Meaning |
|---|---|
| `rid` | Display number |
| `action`, `note` | The fix |
| `impact` | critical, high, medium, low |
| `area` | Website, Listings, Answer engines, Social… |
| `week`, `owner` | |
| `status` | open, in-progress, done, parked (set aside on purpose; QUCY) |
| `details`, `why` | Longer instructions; why it matters (SNES, QUCY) |
| `effort`, `timeline`, `when` | "Medium", "4-6 weeks", "quick-win" (SNES, QUCY) |
| `run`, `gaps[]` | The geo run it came from (SNES); gap ids from the audit report (QUCY) |

**Source:** the site audit (broken pages, placeholder text, missing IR pages), data-vendor listings (wrong
exchange or profile), and the GEO audit's gaps.

### outlets: outreach targets

| Field | Meaning |
|---|---|
| `name`, `url`, `type` | |
| `tier` | Owned, Partners, Trade, Finance, Regional, Mainstream… |
| `region`, `angle` | |
| `status` | target, pitched, placed, declined |
| `order` | |

**Source:** outlets that covered the company or its peers in the last year (news search), the trade press
for the sector, finance portals, and regional business press.

### peers: competitive set and peer returns

| Field | Meaning |
|---|---|
| `name`, `ticker` | |
| `self` | `true` on exactly one row: the company itself |
| `market` | `market[]` id with this peer's daily bars |
| `what`, `differ` | What they do; how the company differs |
| `cap`, `src`, `order` | Market cap and its source |
| `fundamentals[]` | `{key, label, value, unit, period?, asOf?, source}`: sourced figures (revenue, cash, debt, shares…), one column per `key` in a "Peer fundamentals" table, shown when any peer has them (SNES). `unit`: USD, shares, %, x, or a unit word |

**Source:** peers named in the company's 10-K competition section and investor deck, plus sector screens.
Five to ten listed peers. Bars come from the same provider as the company's.

`fundamentals[]` is the cleanest way to put sourced per-peer numbers on the page; reach for it before
prose. Each figure carries its own `period`, `asOf` and `source`. MVIS uses five keys per peer:

| `key` | `label` | `unit` | `period` / `asOf` | `source` |
|---|---|---|---|---|
| `shares` | Shares outstanding | shares | `asOf` from the filing cover | latest 10-Q/10-K or 20-F cover |
| `float` | Float | shares | `asOf` | market-data provider |
| `short` | Short interest | % | `asOf` (settlement date) | exchange short-interest file |
| `employees` | Employees | people | `period` FY | annual report |
| `revenue` | Revenue | USD | `period` TTM or FY | XBRL `companyfacts` |

### company: profile, one document with id `profile`

| Field | Meaning |
|---|---|
| `facts[]` | `[label, value]`. An `https://` value renders as a link |
| `products[]` | `{name, kicker?, text, url?, image?, alt?}`. `image` is a path under `public/` (download product photos from the company site into `public/products/`) or an https URL |
| `proof[]` | `{client, what, grade, tone}`: customers, partners, studies, with an evidence grade |
| `deadline?` | `{date, label}`: a dated line on the timeline |
| `sources[]` | |

**Source:** the website (About, Products, Projects), the 10-K business section, and customer press releases.

### timeline: milestones and assets (Gantt)

| Field | Meaning |
|---|---|
| `group` | Permit, Study, Patent, Contract, Listing, Financing… |
| `name`, `start`, `end?` | `end` empty means it runs to today |
| `status` | active, pending, done, lapsed, target |
| `note`, `url`, `order` | |

**Source:** filings and releases (permits, licences, patents on Google Patents, contracts, study dates).
Company targets use `status: "target"`.

### catalogue: a body of work (1.6.0)

For a subject whose principal asset is a catalogue rather than a security: songs, recordings, videos,
titles. Rendered as the Catalogue module in the Intelligence view, **only where the collection has rows** —
a mining company never carries an empty state for an asset it will never have.

| Field | Meaning |
|---|---|
| `title` | The work |
| `group` | What kind of work, for the breakdown: "Song", "Recording", "Video" |
| `streams` / `views` | Lifetime plays, or views where the work is a video. The module ranks and totals by whichever the rows carry, and never adds the two together. Where rows carry **both** — the same song streamed on one platform and watched on another — a "Video views" column appears beside the streams, the way `backlinks[].da` adds its column; views never enter the ranking or the totals |
| `daily` | Plays on the latest day the source reports |
| `versions` | How many separately released versions of the same work the source counted. A title spread over many releases is one work competing with itself, so it is a column, not a footnote |
| `year`, `peak`, `chart` | Release year; chart peak and which chart ("Hot 100"). `peak` and `chart` go together |
| `rest` | `true` on a row that stands for everything not itemised ("All other songs"). It counts toward the totals, so the concentration measure covers the whole catalogue, but it is never ranked as though it were one work |
| `note`, `order` | |
| `source` | Required. Where the figures come from, with the date the source itself gives |

**Totals and shares are computed, never stored.** The catalogue total, the daily total, the top-five share
and releases-per-title are all worked out from these rows. A share that is both written down and derivable
is one number with two routes, and the second route is where a wrong label hides ("One number, one route").

**Source:** the platform's own figures or a chart aggregator that names its update date, plus the chart
record for peaks.

### samples: recorded uses of the catalogue (1.7.0)

Who sampled or covered the work, in what, and when. For a catalogue brand this is an asset register,
not trivia: it is the evidence behind any claim about influence. Rendered as the Samples module in the
Intelligence view, **only where the collection has rows**.

| Field | Meaning |
|---|---|
| `work` | The work of this company's that was sampled |
| `track`, `artist`, `year` | What used it, by whom, when |
| `logged` | **Register document only** (`id: "register"`): the total a sample register reports, as **text**, because registers give ranges ("about 1,900–1,950"). Never a bare number — a count nobody can reproduce must read as the register's claim, not as this dashboard's measurement |
| `note`, `order` | |
| `source` | Required on every row, the register or report that records it |

**A famous name is not evidence.** A list of artists with no track, no year and no source reads as proof
while containing nothing; that is why every row carries a source and why bare name-lists do not belong
here (1.7.0).

**Source:** a sample register (WhoSampled and equivalents), plus press that cites a total.

### partners: who holds what (1.7.0)

Rights holders, licensees, venues, foundations. Added because the contract had no shape for a
relationship — `company.products[]` was the nearest home and it is the wrong one, since a partner is
not a product. Rendered as the Partners module, **only where the collection has rows**.

| Field | Meaning |
|---|---|
| `name`, `type` | "Primary Wave Music"; "Rights partner", "Spirits", "Residency", "Foundation" |
| `status` | `active` and `past` are commercial. `cultural` is an association the brand neither owns nor earns from — never counted as a deal, and the module says so. `proposed` is one the dashboard team suggests, tagged editorial |
| `since`, `scope`, `url`, `order` | When it began as the source states it; what it covers |
| `source` | Required |

**One entity, one place.** Anything listed here is **not** also a `company.products[]` card. The same
partner in two collections drifts the moment its status changes in one of them, and a move must be a
move, not a copy: check the rendered page for each entity appearing once.

**Source:** the partner's own release, the company's, and the research that corroborates both.

### sites: owned sites, described (1.8.0)

The Website view. A site or page the brand owns, **described rather than reproduced**.

| Field | Meaning |
|---|---|
| `name`, `url` | |
| `status` | `live` published · `built` exists but unpublished · `concept` a design · `retired` off |
| `shot`, `alt` | A screenshot under `public/`, gated by `publicHref`. Compress it: WebP, about 1200px |
| `summary` | What the site is |
| `sections[]` | `{name, what, source?}`. `source` **names** the collection that drives that part of the site and says nothing about what it holds |
| `works[]` | What actually works on it today |
| `blocked[]` | `{what, why}`: what it cannot do, and why |
| `next[]` | What publishing it would take |
| `source` | Required |

**This collection holds no figures, on purpose.** A site built from the same research carries the same
numbers, and rendering them here would put one figure on the page by two routes on a single
deployment. Naming the collection keeps the link without the duplication.

**`blocked[]` is the part that lives nowhere else.** A decision taken about the data has to travel to
every artefact built from it. Kool's fan site is the worked example: three of its four blocked entries
are decisions already taken on this dashboard — concept prices, a bare-name list, a form with nothing
to write to — which would otherwise have come back in through a skin, **and a screenshot is an
artefact too**. The fourth is a rule breach found by measuring the rendered page rather than reading
its source.

**Source:** the site itself, read and measured.

### risks: risk register

| Field | Meaning |
|---|---|
| `risk` | |
| `level` | high, medium, low |
| `found` | The finding, with its source |
| `response` | How the program handles it |
| `order` | |
| `basis` | `sourced` (a filing or report states it) or `editorial` (graded by the team). Editorial rows get a tag, and the register a caveat |
| `source` | Where the level comes from. For an editorial row, name the material it was graded from and say it is not a sourced figure |

**Source:** 10-K Item 1A risk factors, going-concern language, litigation, and the diligence. A level the
team graded itself is `basis: "editorial"`, never presented as sourced.

### seo: crawl-based site audit (SNES)

| Field | Meaning |
|---|---|
| `date`, `pages`, `score`, `grade`, `range` | Audit date, pages crawled, average page score and grade, `{min, max}` |
| `grades`, `fixes` | Pages per grade `{A: 12, …}`; fix counts per level `{critical, high, medium, low}` |
| `categories[]` | `{id, label, score, gain?, ok?, issues?}` per check (titles, meta descriptions, headings, `jsonld`…) |
| `robots`, `llms_txt`, `llms_full_txt` | `{score, sitemap}`; whether llms.txt and llms-full.txt are published |
| `ai_bots` | `{checked, allowed, partial, blocked, summary?, names[]?}` AI crawlers vs robots.txt |
| `security`, `health` | `{score, missing[]}` security headers; `{urls, errors, error_pages[]}` |
| `priorities[]` | `{level, category, issue, pages}`, the fix list the module shows |

**Source:** a site crawler that reports page scores and AI-crawler access (the tool SNES used, or any
equivalent). Rendered as "Site readiness for AI" in the AI-visibility section.

## Marking what is assessed

A dashboard carries two kinds of claim, and a reader cannot tell them apart by looking: a measured figure
and the dashboard team's judgement render in the same panel, the same type and the same weight. Three
fields mark the difference, and they are the only places the distinction is allowed to live:

| Where | Field | Values |
|---|---|---|
| `risks[]` | `basis` | `sourced` \| `editorial` |
| `content.pillars[]` | `basis` | `sourced` \| `editorial` |
| `content.intel.strategy[]` | `basis` | `sourced` \| `editorial` |
| `metrics[]` | `basis` | `public` \| `restricted` (how a reading was obtained, not whether it is a judgement) |

An `editorial` row gets the same tag wherever it appears, and its block gains a caveat line. `sourced` and
missing render nothing: the page marks what is assessed and lets what is measured stand on its source.

**Why a tag and not a sentence.** A caveat in prose is skimmed. The risk register has had this tag since
SNES; 1.6.0 extended it to pillars and strategy phases because those are the two other places a dashboard
routinely publishes a proposal beside a measurement. **No test can catch an unmarked judgement** — it is
real, dated, plausible text in the right shape. Only the person filling the data can mark it, and it is
the one thing on this page that is nobody else's job.

## Legacy data (COPR, SNES, QUCY)

`src/dash/legacy.ts` maps the pre-template exports into this contract: `fromLegacy(raw, { self: "TICKER" })`.
The engine runs the same mapping on every load, so Cloud rows written in an older shape still render.
`src/test/contract-loss.test.ts` proves it loses nothing, on the real snapshots:

1. **Keys:** after the mapping, zod strips no key from any document.
2. **Values:** per document, every raw scalar value, counted with repeats, is present in the document it
   was mapped into.

| Legacy | Contract |
|---|---|
| QUCY `prices` (columns d/o/h/l/c/v, one doc per symbol-year) | `market`, one doc per symbol, id = lowercase symbol, rows by date; source docs in `merged[]` |
| QUCY `market` "status" (live quote) | `market[<self>].quote` (`refreshed` → `time`, `last_trade` → `lastTrade`) |
| QUCY `releases` | `intel_events`, `type: "pr"`, keeping `era`, `cat`, `day0` |
| QUCY `capevents` | `intel_events`, `type` from `kind`, `session` (a date) → `day0`, `detail` → `note` |
| QUCY `capstructure` | `intel.meta`: `outstanding` → `sharesBasic`; `options`/`warrants` + strikes → `[[strike, n]]`; Series D/E conversions and plan reserve → `supply[]` with `holder`; `atm_*` → `atm`; `cash_jun30`, `net_loss_h1`, `revenue_h1`, `acc_deficit`, `ntbv_ps_proforma` → `financials` (`cashAsOf` and `period` from the field names and `asof`); `float_may21` → `float`, with `floatSrc` "As of May 21 (date from the source field name float_may21; filing not recorded)": the key name is the only evidence for the date |
| QUCY `shortvol` | `intel.meta.shortVolume[]` + `shortVolumeSrc` |
| QUCY `social` "stocktwits-daily" | `social.stocktwits.daily[]`; the watcher count → `watchers[]` |
| QUCY `exportedFrom`, `exportedAt` | `intel.meta` |
| SNES / QUCY `geo.engines` keys + `per_engine` | `engines[]` rows; `named` counted from `hit[]` |
| SNES / QUCY prompts | `type` kept as the intent; `branded` set from `type` when missing |
| SNES / QUCY numeric `sentiment` | `sentimentScore`; `sentiment_label` → `sentiment` |
| SNES / QUCY `actions.impact`, `status` | lowercase |

