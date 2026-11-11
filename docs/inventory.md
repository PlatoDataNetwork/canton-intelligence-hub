# Inventory: four dashboards, one template

This file lists every section, chart, table, tile and interaction in the four source dashboards. For each
item it says whether COPR has it and what the template does with it.

- **COPR** is the base and the design authority: PlatoDataNetwork/copr at `ab5e9c7`, `src/copr/*`.
- **QUCY**: PlatoDataNetwork/qucy at `aae0240`. This is the imperative `dashboard.js` renderer with
  `qucy.css`.
- **Old SNES**: PlatoDataNetwork/snes-2b5826a2 at `2babe3a`, `src/components/snes/*`. HEAD `601cdb0` is
  SNES rebuilt on COPR, and is covered under [Lessons](#lessons-from-the-snes-rebuild-601cdb0).
- **Verofax**: PlatoDataNetwork/verofax-488a01f5 at `a4ec38e`. It is one long page with no view switch.

**Legend for the Template column**

- **COPR**: kept exactly as COPR has it.
- **Added**: rebuilt in COPR's visual language (panel, tablebox, tiles, kpi, seg, Bars, pchart, ckey, ev,
  tag, status).
- **Folded**: merged into an existing module.
- **Not merged**: left out, with the reason.

## Shell and interactions

| Item | COPR | QUCY | Old SNES | Verofax | Template |
|---|---|---|---|---|---|
| Sticky glass header, brand, ticker tag | ✓ | ✓ | ✓ (SVG logo) | ✓ ("+ VEROFANS") | COPR; name, ticker and exchange come from config |
| 3-letter mark tiles | ✓ Cu·Mo·Ag | 2 letters "QC" | none (Ev·ol·ve added at HEAD) | 2 letters "VF" | COPR; `config.mark` holds three labels |
| Campaign / Intelligence view switch, hash `#overview` / `#intelligence`, saved per viewer | ✓ | ✓ | ✓ (routes) | none (one page) | COPR |
| Section nav, one set per view | ✓ | ✓ | ✓ | ✓ | COPR, plus links to the new modules. Below 1320px the links get their own row (COPR wrapped the toggle at 1280px) |
| Dark / White toggle, pre-paint script, follows the system theme | ✓ | ✓ | ✓ | ✓ | COPR. The storage key comes from `config.key` |
| Campaign tabs (current first), saved per viewer | ✓ | ✓ | ✓ (lock dot while embargoed) | ✓ | COPR |
| Copy-to-clipboard toast with select fallback | ✓ | ✓ | ✓ | ✓ | COPR |
| Lovable Cloud loader, live reload, snapshot fallback | ✓ `dashboard_docs` | ✓ `qucy_documents` (REST) | ✓ | ✓ `program_docs` + editors | COPR (`dashboard_docs`, public read, no browser writes) |
| Editor sign-in and write-back (site-fix ticks) | — | — | per-browser run-sheet ticks | ✓ magic link | **Not merged, on purpose**: CLAUDE.md rule “Cloud model” forbids browser writes. Run-sheet ticks are data (`tasks[].done`) changed through Cloud SQL |
| Footer: tagline, disclaimers, last-updated | ✓ | ✓ | ✓ | ✓ | COPR; text comes from `config.footer` |

## Campaign view

| Module | COPR | QUCY | Old SNES | Verofax | Template |
|---|---|---|---|---|---|
| Hero: kicker, status pill (week n of N · live), headline + muted tail, lede, Dates / Wire / IR, CTA | ✓ | ✓ | ✓ (+ embargo label) | ✓ | COPR; fallback copy in `content.hero` |
| Hero art: three element tiles + four figures + caveat | ✓ hard-coded | ✓ hard-coded | product photo instead | ✓ hard-coded | COPR; values in `config.hero` |
| Product photo in the hero | — | — | ✓ `/evolve-bait-packs.webp` | — | **Folded** into Company → Products and assets (cards with an image) |
| KPI row: 6 tiles (week + progress, posts live, views, eng. rate, site visits, PR pickups) | ✓ | ✓ (GEO score replaces eng. rate) | ✓ | ✓ (site fixes, fan posts) | COPR. The GEO score lives in the AI-visibility KPI row |
| Embargo countdown + release desk (brief, facts, quotes, body, run sheet, review notes) | — | — | ✓ | — | **Added in 1.3.0** as the data-gated Release desk (`campaigns` release fields + `tasks`): brief, facts, quotes, full text, review notes, live embargo countdown, run sheet. Tasks are their own collection, not folded into `actions` |
| 12-week schedule: week buttons (state, theme, dot mix), week detail (goal, hero, investor action, dates, measure), channel-mix bars, drafted content | ✓ | ✓ | — | ✓ | COPR; the week count and date range are computed |
| Month calendar with event lanes (4 lanes, "+N more", tbc hatching), Today/prev/next, legend, mobile list | ✓ | ✓ | ✓ | ✓ | COPR. Kinds `media` (SNES) and `geo` (QUCY) added |
| Agenda: next two weeks, or the picked day | ✓ | ✓ | ✓ | ✓ | COPR |
| Content library: week filter, cards with platform chips, pillar, status, copy, flags, source, Copy post | ✓ | ✓ | ✓ | ✓ | COPR |
| Channel cards: platform, Official/Confirm, account, role, cadence, scheduler status, followers | ✓ | ✓ | (in playbook) | ✓ | COPR |
| Posts table: week + platform filters, views, eng., rate, status, paid tag | ✓ | ✓ | ✓ | ✓ | COPR |
| Views-by-account bars | ✓ | ✓ | ✓ | ✓ | COPR |
| Touchpoints table | ✓ | ✓ | — | — | COPR; rows in `content.touch` |
| Investor funnel, log scale with conversion % | ✓ | ✓ (7 steps) | ✓ | ✓ (brand + fan funnels) | COPR; the stages after link clicks come from `config.funnel` |
| UTM link builder | ✓ | ✓ | ✓ | ✓ | COPR; destinations, sources and mediums come from `config.links` |
| Investor FAQ | ✓ | ✓ | — | — | COPR; `content.faq` |
| Audience sparklines (followers, change since first reading) | ✓ | ✓ | ✓ | ✓ | COPR |
| **AI visibility (GEO)**: score + gauge, mention rate, unbranded hits, per-engine bars, prompt × engine matrix with filter, "AI names instead", competitors in AI answers | — | ✓ | — | — | **Added**: Visibility section (`geo` collection), with KPI row, prompt table, `mixbars` by engine and `Bars` of who the answers name |
| **Fix list**: GEO action plan / site-audit checklist, impact tags, week, owner, status, progress | — | ✓ actions | run sheet | ✓ site audit | **Added**: Fix list (`actions`), with filter, progress KPI, and bars by impact and by area. Read-only |
| PR pickups table + live-by-type bars | ✓ | ✓ | ✓ (+ DA column) | ✓ | COPR. **1.3.0:** a DA column appears when the data has `backlinks[].da` |
| **Outreach pipeline**: target outlets by ring/tier and status | — | — | — | ✓ outlets + rings | **Added**: Outreach pipeline (`outlets`), with tier filter, table, `mixbars` by stage and bars by tier |
| Syndication rings, atomisation, languages, weekly rhythm | — | — | — | ✓ static | **Folded**: the rings become `tier` on outlets. Atomisation, languages and rhythm are campaign prose; they go in `content.ts` copy if a company needs them, not a module (Verofax is out of scope for 1.3.0) |
| Viral-loop diagram and sponsor reach/ROI calculator | — | — | — | ✓ | **Not merged, on purpose**: a one-off for Verofax's fan product, with no data any other company has |
| Narrative: story + 4-phase path, pillars, approved facts, claim check, guardrails + 17(b) disclosure copy, verdict, measurement, roles | ✓ | ✓ | ✓ (playbook + diligence) | ✓ | COPR; all copy in `content.*` |
| Diligence figure tiles, promotion-chain diagram, audiences | — | — | ✓ | — | **Folded**: the figures go in Approved facts and Capital at a glance. **Not merged, on purpose:** the promotion-chain diagram is a one-off drawing of SNES's paid-promotion network, with no reusable data shape |
| Patents & IP: families Gantt with deadline line, filings table, claimed-vs-record | — | — | — | ✓ | **Folded** into the Milestones and assets timeline (`timeline`, with `company.deadline`). It works for patents, permits, studies and contracts |
| Intake CSV column templates | ✓ | ✓ | ✓ | ✓ | COPR |

## Intelligence view

| Module | COPR | QUCY | Old SNES | Verofax | Template |
|---|---|---|---|---|---|
| Header with as-of pill | ✓ snapshot | ✓ live / EOD / stale | ✓ | — | COPR; shows "Delayed live quote" when `market[].quote.mode = "intraday"` |
| **Live intraday quote**: last price, bid/ask, session | — | ✓ | — | — | **Added**: `market[].quote`. Fills the Last price KPI and the as-of line |
| Quote strip: last close, since listing vs benchmark and reference, market cap, 20-day volume, float turnover, short interest | ✓ | ✓ (spread, short volume, $1 watch) | ✓ (1y, liquidity, $1 clock, paid window) | — | COPR. The benchmark, reference and since label come from config |
| **Minimum-bid clock** ($1 Nasdaq / NYSE) | — | ✓ | ✓ | — | **Added**: FloorWatch warning when `config.market.reference.floor` is set and the price is near or under it |
| Price chart: close, area, benchmark rebased, volume, event markers, reference line, hover tooltip, range control | ✓ | ✓ (log scale, 6 ranges, no benchmark line) | ✓ (category chips, no benchmark line) | — | COPR. **1.3.0:** Linear/Log scale control added. Category chips are not merged: the event-type filter on the event table does the same job without a second chart |
| Event study table: day 0, vs benchmark, +1/+2/+5/+10, volume ×, type filter, click marker to highlight | ✓ | ✓ | ✓ (z-score) | — | COPR |
| PR effect: verdict, by-type diverging bars, largest moves, analyst notes | ✓ | ✓ | ✓ CatBars | — | COPR |
| **Peers**: relative returns over 1M/3M/all, liquidity table (close, $/day, est. spread), competitive set (what they do, how we differ, market cap) | — | ✓ drone peers | — | ✓ competitive set (text) | **Added**: Peers section (`peers` + `market` rows). Uses `bytype` diverging bars and COPR tables |
| Social: weekly attention vs trading chart, attention tiles, StockTwits stream with kind filter | ✓ | ✓ (correlation panels) | ✓ AttentionChart | — | COPR. **1.3.0:** the "Does chatter move the stock?" correlation tiles are added, gated on `social.daily[]`; daily counts also feed the weekly chart |
| Supply: warrants and options vs last close, capital-markets calendar | ✓ | ✓ | ✓ warrants table | — | COPR. Labels are now data (`[strike, shares, label]`) |
| **Capital stack**: stacked bar of basic, warrants, options, preferred / ATM / plan | — | ✓ | — | — | **Added**: SupplyBar (`intel.supply` for the extra layers) |
| **Capital at a glance** tiles (cash, burn, runway, holders) | — | ✓ stat tiles | ✓ 11-row table | ✓ "$5.7M raised" | **Added**: tiles from `intel.capital` |
| **Company**: profile, products with photos, customers/proof points | — | — | photo | ✓ profile, products, proof | **Added**: Company section (`company` doc) |
| **Milestones and assets timeline** | — | — | — | ✓ patents Gantt | **Added** (`timeline`) |
| **Risk register** | — | — | — | ✓ | **Added** (`risks`), with bars by level |
| **The site** (Website view) | — | — | — | — | **Added in 1.8.0** (`sites`): an owned site described rather than reproduced, with what it cannot do and why. Fourth top-level view, `#w-` prefix. Only where the collection has rows |
| **Samples** | — | — | — | — | **Added in 1.7.0** (`samples`): recorded uses of the catalogue by other artists, with a register total. Only where the collection has rows |
| **Partners** | — | — | — | — | **Added in 1.7.0** (`partners`): who holds what, of what type, since when. `cultural` rows are counted apart from commercial ones. Only where the collection has rows |
| **Catalogue** | — | — | — | — | **Added in 1.6.0** (`catalogue`): a body of work, ranked, with how concentrated it is and how far each title is split across releases. Rendered only where the collection has rows, so no dashboard carries an empty state for an asset it will never have |
| Strategy phases, liquidity scorecard, "lines not to cross" | ✓ | ✓ levers | ✓ levers + scorecard | — | COPR. Scorecard targets come from `content.intel.targets`; the spread is now computed (Corwin–Schultz) instead of "—" |
| Intelligence footer: sources, method caveats | ✓ | ✓ | ✓ | — | COPR |

## 1.3.0: one contract for COPR, SNES and QUCY

Contract 1.3.0 holds every field the three live dashboards store; nothing is thrown away.
`src/test/contract-loss.test.ts` checks their real snapshots, by key path and by value. Added or changed:

| Item | From | In 1.3.0 |
|---|---|---|
| Release desk: release text, facts, quotes, review, embargo countdown | SNES `campaigns` | Data-gated module `#release` in the Campaign view |
| Release-day run sheet | SNES `tasks` | `tasks` collection, shown in the release desk |
| Reporting tab (wire distribution, paid amplification, live links, publishers, downloads) | Lovable on SNES main | Data-gated Campaign report module `#report` (1.4.0): `reports` + `placements`; files in the dashboard's own `public/`; no tokenised links; bars, not donuts |
| Site audit: page scores, AI crawlers, llms.txt, fixes | SNES `seo` | Data-gated "Site readiness for AI" in the AI-visibility section |
| Cited domains, citation counts, reachable score, blocker, milestones | SNES / QUCY `geo` | Data-gated "Where the answers come from" block |
| Per-engine numbers, prompt intent and topic, competitor rates | SNES / QUCY `geo` | Engine rows and prompt fields |
| Action details, why, effort, timeline, when, run, gaps, "parked" | SNES / QUCY `actions` | Shown in the fix list |
| Columnar prices for peers and benchmark, two years | QUCY `prices` | Row series per symbol |
| Live status quote | QUCY `market` | `quote` with `lastTrade`, `sources` |
| Releases with era, category, day 0; capital events | QUCY `releases`, `capevents` | `intel_events`; era filter on the event table |
| Capital structure: ATM, preferred conversions, financials | QUCY `capstructure` | `intel.atm`, `supply[].holder`, `financials`; ATM segment in the capital stack, Capital at a glance from financials |
| FINRA daily short volume | QUCY `shortvol` | `intel.shortVolume`; scorecard row "Short share of volume (20d)" |
| Daily StockTwits counts, bull/bear | QUCY `social` | `social.daily`; correlation tiles |
| Reference label, tab date label, live label, follower date, message time and promo flag | SNES | Fields read by the hero, tabs, chart, channel cards and feed |
| Old public links `/intelligence`, `/pr/<campaign>` | SNES routes | Alias routes, on when `config.aliases` lists them |

Verofax is out of scope for 1.3.0: its already-merged modules stay, and its repo is not normalized.

## A module's name is not its location

A module has a **name** (`data-module="presence"`) and its section has a **location** (`id="r-presence"`,
reached as `#r-presence`). They are different things and must be written down separately.

1.5.0 moved two modules from Campaign into the new Reporting view. The location changed — Reporting owns
the `#r-` prefix the way Intelligence owns `#i-`, because the prefix is what routes a deep link to the
right view. The name did not change: it is the same module, showing the same thing. Anything keyed on the
name (the no-empty module list, `dashboard.gaps.json`, the parity checklist) should not have noticed the
move at all.

Where one is derived from the other, a move silently renames something downstream. `no-empty.test.tsx`
currently resolves a Reporting module by trying `#id`, `#r-id` and `[data-module="id"]` in turn — the
`#r-id` guess is the derivation, and it works only while the prefix is exactly one view deep. The honest
version is for the test to ask for the name (`[data-module]`) and never guess at a location. Left as it is
for now because changing the selector and adding a view in one branch hides one change behind the other;
noted here so the next person moving a section knows which of the two they are changing.

**The general form, which is not specific to anchors.** A check whose expectation is derived from the
thing it checks proves only that the thing agrees with itself. `dashboard.gaps.json` is the other
instance: `expect(empty).toEqual(gaps)` passes the moment the file is written from the test's own output,
and it did — the strings matched the render and still did not describe what a viewer saw, because nobody
had looked at the page. Martı's TikTok card is the same shape one level up
(see CLAUDE.md rule “Never invent numbers”): a real, dated number under the wrong label satisfies every
check that asks the data about the data. Each of these is cheap to get right once stated: write the expectation from the thing
itself — the rendered page, the viewer's words, the declared name — not from the output of the code under
test.

## Where the brief and the sources differ

The brief listed "competitors/peers table (11), live intraday quote, AI-visibility panel, product photo, short
interest and float" as old-SNES features. At `2babe3a`, old SNES has only the **product photo**.

- The 11-row table is **Capital at a glance**, which is now a template module.
- Short interest and float were already in COPR.
- The live quote, AI visibility and peers come from **QUCY**.
- The competitive set comes from **Verofax**.

## Example data per module

The example dataset (`examples/example`) fills every module. `src/test/no-empty.test.tsx` enforces that.

The COPR reference (`examples/copr`) still shows these empty states, which are listed in
`examples/copr/dashboard.gaps.json`:

| Module | Why it is empty | What fills it |
|---|---|---|
| Social → Views by account, Engagements by platform | No COPR post is live with reported numbers yet | First weekly post report |
| Investors → Link clicks by platform | Same: no live posts with clicks yet | First weekly post report |
| Investors → Audience | No follower readings yet (COPR `metrics` is empty) | Weekly `followers` metric per account |
| AI visibility | No answer-engine audit has been run for COPR | new-dashboard skill, step 1f |
| Fix list | No site/listing audit recorded | new-dashboard skill, step 1f |
| Outreach pipeline | No outlet target list | new-dashboard skill, step 1h |
| Peers | No peer set or peer price series | new-dashboard skill, step 1e |
| Release desk | No COPR campaign is built on a single release | Release fields on a release campaign, plus `tasks` |
| Where the answers come from | No AI-visibility run | new-dashboard skill, step 1f |
| Site readiness for AI | No site crawl | new-dashboard skill, step 1f |
| Does chatter move COPR? | No daily StockTwits counts | `social.daily[]` from the StockTwits stream |

COPR's Company, Timeline, Risks and Capital-at-a-glance data were filled from COPR's own sourced material:
releases of Jul 6, Sep 1, Sep 22 and Oct 14, 2026, the 10-Q for the quarter ended Jul 31, 2026, and the
Oct 14 deep dive. No new figures were added.

## 1.6.0: a second variant, for a subject that is not an issuer

The first five dashboards are all listed companies, and the Intelligence view was built on that: a ticker,
daily bars, peers, filings, a capital structure. A brand, band, estate or private company has none of
those. Before 1.6.0 such a dashboard rendered **nine empty states across fourteen Intelligence modules**,
every one of them permanent — "No price data yet" for a subject that will never have a price.

That is a different thing from a gap. Every line in COPR's `dashboard.gaps.json` has a "what fills it"
column. These have none, and a gap list of nineteen apologies is not a description of the page.

| Item | In 1.6.0 |
|---|---|
| `config.company.issuer: false` | The Intelligence view leaves out the quote strip and the nine security-only modules, and the section nav drops their links |
| `catalogue` collection + Catalogue module | The asset a non-issuer actually has. Data-gated both ways: present only where there are rows |
| `basis` on `content.pillars[]` and `content.intel.strategy[]` | The risk register's `editorial` tag, extended to the two other places a dashboard publishes a proposal beside a measurement |
| `examples/brand/` | A fictional non-issuer fixture (Wax & Wire), so the variant is tested on something that is not a real company. It inherits the Example Lithium campaign data and overrides only what the variant changes |

**Why the gate is config and not a count of `market` rows.** The engine serves the snapshot quietly when
Cloud is missing (CLAUDE.md rule "Cloud model"), so a data-derived gate would make a failed read look like
a design decision: half the Intelligence view would vanish and the page would still look correct. What the
subject *is* does not change between page loads, so it is declared once in config.

**What the test asserts, in both directions.** `no-empty.test.tsx` checks that a non-issuer is missing
exactly the nine declared modules (`ISSUER_ONLY`) and that none of them is quietly rendered empty instead.
The list is written in the test, not derived from the config or the render — see "A module's name is not
its location" above for why that matters.

**What no test covers.** Whether an `editorial` tag is actually on the rows that deserve it. A proposal
published as a finding is real, dated, plausible text in exactly the right shape; it passes no-brown,
datasets, contract-loss and no-empty alike. The parity checklist asks a person to read the pillars and the
strategy phases against the research, and that is the only check there is.

## 1.7.0: prose is a route to a number

The duplication rule the contract has always had is about collections: one number, one route. 1.7.0
adds the case it never named — **a sentence is a route too.**

Kool & The Gang's P3 pillar listed its proof in prose: four sampled records, named in a paragraph. The
`samples` collection then arrived holding five, and only three of them overlapped. The page would have
carried two different answers to "what sampled this catalogue", in two registers, both looking
authoritative.

**Why it is worse than two collections.** `contract-loss` compares documents, `datasets` validates
shapes, `no-empty` counts modules. **Nothing compares a paragraph with a table**, and nothing can
cheaply: the prose is the company's own words, and a test that diffed them against rows would fail on
every honest summary. So the drift is silent by construction, and the only fix is a rule people follow:
when a collection exists for something, the prose points at it and stops listing it.

This is the same family as the three checks that returned the right-looking answer for the wrong reason
on 2026-10-19 — a comparison keyed on a field name that did not exist, a 0-byte log from a killed run
read as a clean one, and a lint scope built from a remembered file list. Each passed. None had looked
at the thing it claimed to check.

## 1.8.0: a gate per view, not a special case

The Reporting view's clamp read `wantView === "report" && !hasReporting ? "campaign" : wantView`.
That is correct for one gated view, and it is the shape that silently breaks when a second arrives:
the next gated view inherits no clamp at all, so a viewer whose stored preference points at a tab that
is no longer there sits on a view with no tab and no way back except the hash.

It is now `available[wantView] ? wantView : "campaign"`, with `available` a record per view. Adding a
fifth view means adding one line to that record and the behaviour follows.

**The general form.** A condition naming one member of a set is a bug waiting for the second member.
It reads as correct for as long as the set has one element, and nothing fails when the second is added
— the new member simply does not get the behaviour. Same family as the module list that had to learn
about a third view in 1.5.0 and a fourth here.

## 1.8.0: a decision has to reach every artefact

`sites[].blocked` exists because of something the Kool work turned up. Three decisions taken on that
dashboard — no concept prices, no bare-name lists, no form that cannot write — were all reversed by
the fan site built from the same research, simply because it was built from the same research and
nobody had told it. A skin is not a separate question from the data; it is the same data with a
different surface.

**And a screenshot is an artefact too.** The first capture of that site carried the prices, so it was
recaptured with the store removed. An image is not scanned by any test here: `no-brown` reads source
files, `datasets` reads JSON. Whatever a picture carries onto the page, a person has to have looked at
it. The same capture is why the fan site's sunburst was measured at all — it renders
`color-mix(in srgb, --brass 16%, transparent)` over the dark ground as `rgb(54, 41, 37)`, a brown, in
the largest element on its page.

## Lessons from the SNES rebuild (601cdb0)

- SNES HEAD copied COPR and changed about 100 company words by hand across `Dashboard.tsx`, `Intel.tsx`
  and `Campaign.tsx`. The template moves all of them into `src/dashboard.config.ts` and
  `src/dashboard.content.ts`, so `src/dash/` never changes per company.
- Market ids, the benchmark label, the reference line (`refLabel` at SNES HEAD) and the "Since listing"
  label are now config.
- Scorecard targets are content, not code.
- The artifact → `Data` adapter pattern stays: `scripts/snes-artifact-to-dash.mjs` is a good model when
  a company's data arrives as an export. Keep company values (end dates, warrants, findings prose) in the
  data, not in the script.
