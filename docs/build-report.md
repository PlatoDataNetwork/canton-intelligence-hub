# Build report — FG Communities Holdings (Nasdaq: FGC)

Built 25 October 2026 from **PlatoDataNetwork/dashboard-template v1.11.1 (`ee52305`)**.

- **GitHub:** https://github.com/PlatoDataNetwork/fgc-infiniti
- **Lovable:** project "FGC Infiniti", `c02a5017-6094-4dde-ad31-a1504d0b8e6a`
- **Live:** not deployed yet — no Vercel project exists for this repo
- **Lovable Cloud:** enabled, table created, **159 documents seeded and verified**

---

## 1. The finding that changed the subject

The dashboard was commissioned from fg.group as an "FG Group" dashboard. It is not about FG Group
Holdings, and it is not about FG Nexus either.

**SEC filer CIK 0001591890** has carried five names: 1347 Property Insurance Holdings → FG Financial
Group → Fundamental Global → FG Nexus → **FG Communities Holdings** (since 2026-09-25). Its tickers
became **FGC** and **FGCPP** at market open on 2026-09-28 (8-K filed 2026-09-25). The company's own IR
home page carries the banner "FGNX, FGNXP is now FGC, FGCPP on Nasdaq".

**FG Group Holdings** (CIK 0000946454) is a *different* filer. It merged into a subsidiary of FG
Financial Group on 2024-02-29 and filed **Form 15-12G on 2024-03-14**. EDGAR shows no ticker and no
exchange for it today.

**The Ethereum treasury the analyst report treats as the thesis is gone.** The 10-Q filed 2026-08-12
states the board authorised exiting the digital-asset business in June 2026 and that the company
"completed the sale of all of its previously held digital assets" before 2026-06-30. It is discontinued
operations.

Amjad confirmed the subject on 25 October 2026: build it about FG Communities Holdings (FGC).

---

## 2. Parity checklist

| Item | Status |
|---|---|
| `npx tsc --noEmit` clean | ✅ |
| `npm test` | ✅ **384 passed, 4 skipped** |
| `bun run build` | ✅ |
| `git diff ee52305 -- src/dash` empty (engine untouched) | ✅ |
| no-brown | ✅ (no `accent`, no `chrome`; template palette only) |
| datasets (zod contract) | ✅ |
| contract-loss | ✅ |
| no-empty vs `dashboard.gaps.json` | ✅ 13 empty states, listed exactly |
| seed matches the snapshot byte for byte | ✅ `seed-sql.test.ts` |
| Cloud table created, policies and grants correct | ✅ one SELECT policy; SELECT the only grant for `anon`/`authenticated` |
| `node scripts/cloud-diff.mjs` exits 0 | ✅ **159 identical, 0 different, 0 missing, 0 extra** |
| No horizontal scroll at 1280 and 375 | ✅ |
| No console errors | ✅ |
| Dark and White captured, Campaign and Intelligence | ✅ `docs/screenshots/` |
| Layout baseline recorded | ✅ `docs/layout-baseline.json` (see §6) |
| Repo identity `Amjad <amjad1503d@aptechgdn.net>` | ✅ |
| No Claude co-author line | ✅ |
| No `.env` tracked | ✅ untracked in `babc1bb`; file kept on disk |
| Lovable's `AGENTS.md` block, `src/start.ts`, `drizzle/`, `src/integrations/supabase/` kept | ✅ |

---

## 3. Sources

`docs/research.md` is the full list with retrieval dates. In summary:

- **SEC EDGAR, CIK 0001591890** — 10-K for 2025, 10-Q for Q1 and Q2 2026, 8-Ks of 16, 23 and 25
  September and 15 October 2026, DEF 14A of 9 October 2026, and XBRL `companyfacts` (so every financial
  figure arrives with the form that reported it).
- **SEC EDGAR, CIK 0000946454** — submissions data for the deregistered predecessor.
- **Yahoo Finance** daily bars for FGC, FGCPP, IWM, ELS, SUI, UMH, LEGH, CVCO.
- **Nasdaq** short interest (24 bi-monthly settlements) and **FINRA Reg SHO** daily short volume
  (20 sessions).
- **SEC XBRL frames and companyconcept** for peer share counts, so each peer market cap has two dated
  inputs rather than a scraped number.
- **Botric GEO Agent and site audits of 2026-10-24** (the files Amjad supplied).
- **fg.group, fgcommunities.com and ir.fgcommunities.com**, read directly on 2026-10-25.
- **The institutional equity research report of 2026-10-24** Amjad supplied — used only for rows tagged
  `editorial`.

### The source files, deduplicated

Six attachments, **three distinct documents**. The JSON pair is byte-identical (sha256 `2681c7fc…`).
**The two PDF pairs have different sha256 hashes despite identical byte sizes** — PDF metadata and
document IDs differ — but their decompressed content streams are identical. A hash check alone would
have called them different documents; they were compared by content. The `botric-geo-audit-openworld.dev.*`
and `geo-report-6ad1115….pdf` files in the same folder belong to another company and were not opened.

---

## 4. Empty states — every line of `dashboard.gaps.json`, with why

Thirteen, and they match the rendered page in render order.

| Line | Why it is empty | What fills it |
|---|---|---|
| `release: No release in this campaign` | This is a 12-week programme, not a single-release campaign | Release fields on a campaign plus `tasks`, if a release campaign is ever built |
| `social: No numbers yet` ×2 | No post is live, so there are no reported views or engagements | The first weekly post report |
| `investors: No numbers yet` | Same — no link clicks yet | The first weekly post report |
| `investors: No follower readings yet` | Follower counts for the three accounts were not read, so none is stated | A `followers` metric per account |
| `geo-sources: No milestones in this run.` | The audit tool reported no milestone plan in this run | A later GEO run that includes one |
| `backlinks: No pickups tracked yet` | The campaign has issued no release | The first release and its pickups |
| `backlinks: No numbers yet` | Same | Same |
| `site: This site is not served here` ×3 | The three sites are described, not reproduced. None is served from this dashboard's `public/`, and two belong to other parties | Nothing should. The `sites` collection exists precisely so a dashboard describes an owned property instead of becoming a second copy of it |
| `i-social: No messages in this group.` | No StockTwits data collected; FGC has carried this symbol only since 2026-09-28 and the stream may still be indexed under FGNX | A StockTwits collection once the symbol settles |
| `chatter: No daily message counts` | Same | `social.daily[]` |

**A sourced nil is not a gap.** Zero digital assets held at 2026-06-30 is *data*: it ships as a figure
with the 10-Q behind it, not as an empty state.

---

## 5. Figures deliberately not stated

Each of these would have been easy to fill with something plausible. None is stated.

- **Total institutional ownership** — not disclosed in the proxy. Only Vanguard Capital Management LLC
  appears as a 5% institutional holder, at 7.5%. The scorecard row says exactly that instead of a number.
- **Float** — not sourced. The quote strip shows "—".
- **Follower counts** for LinkedIn and X — not readable. LinkedIn is behind a sign-in wall and the X
  handle in the IR footer (x.com/FGNexusio, the retired FG Nexus name) returns HTTP 404. Both rows keep
  `verified: "verify"`. Facebook was read on 2026-11-04: 19 followers. See research.md section 8.
- **FG Communities' revenue, earnings or portfolio value** — not stated here, but **not for want of a
  source**: this originally read "it is private and files nothing", which was wrong. FG Communities, Inc.
  is SEC filer CIK 0001959407 and files Regulation Crowdfunding annual reports; the FY2025 C-AR discloses
  revenue, assets, debt and net loss. Leaving them off the page is now a scope decision, and the reason
  is attribution and dating, not absence: they are the operator's figures, the issuer does not
  consolidate them, and the report closes nine months before the stake was bought. research.md section 9
  carries the figures and the cautions. Only the "96 communities with over 4,000 home sites" the
  subscription 8-K states is used on the page, attributed to FG Communities rather than to the issuer.
- **A single NAV-per-share figure** — nobody has published a bridge. The inputs are shown with their own
  dates and the date mismatch is stated.
- **The analyst report's "$64.6M on 2026-03-23" ETH figure** — the 10-Q filed 2026-05-07 reports
  **$43.455M** of crypto fair value at 2026-03-31. Eight days apart, $21.1M apart, which is more than
  ETH moved that week. No document supports the report's figure as stated, so it does not ship.
  `intel.notes` and `content.intel.never` both record the decision.
- **PR pickups and outlet placements** — the campaign has issued no release.

---

## 6. Open items, measured

### Blank space beside two-column blocks

`docs/layout-baseline.json` records this dashboard's first baseline at 1280px. Ten blocks exceed the
template's 140px allowance, the largest being `actions` 2229px, `capital` 1980px, `i-strategy` 1909px
and `visibility` 1854px.

**Measured cause:** in these blocks the blank is *under the rail*, not beside the table. The table is
taller than the fixed-height rail beside it, so **adding rows makes it worse, not better** — confirmed
by measurement: adding ten capital rows moved `capital` from 799px to 1980px, and adding seven fix-list
rows moved `actions` from 1403px to 2229px.

**Why it was left:** the engine is identical in every dashboard and must not be changed for one company.
The only lever available here is fewer rows, and Amjad's instruction was explicitly not to omit data.
The rows are all sourced figures. This is a template question — a rail that grows with its table — not a
company one, and it belongs in the update-dashboard skill.

### fg.group's audit gaps are not in the fix list

The GEO audit's 18 gap findings compare fg.group against cinema-screen and taxi-advertising
competitors, so most ask for content about businesses the company no longer owns. They are deliberately
not carried into `actions`, which addresses identity, the broken link and crawlability instead. The
reasoning is in `content.visibility.corrections[]`, on the page.

---

## 7. Defects found by reading the rendered page

The suite passed at 368 tests before any of these was found. **Each was caught by looking at the page,
and none of them is visible to any test in the suite.**

1. **Fully diluted share count read 7.13M instead of 5.61M.** `intel.supply[]` carried the warrants, the
   options and the preferred. The warrants and options were already counted by their own fields, and the
   preferred is not convertible into common at all. `supply` is now empty with a comment saying why.
   This is the "one number, one route" failure the data contract warns about.
2. **"Since the Feb 2024 merger −99%" was computed from a 2021 starting bar.** The engine takes the
   since-return from the first bar in the series, not from `config.market.since.date`. All eight series
   are now trimmed to 2024-02-29; the figure reads −96%, which is 5.77 ÷ 162.50 − 1. A true number under
   a false label.
3. **Days to cover was about to be asserted twice.** Nasdaq publishes 2.21 beside the 289,039 share
   count; the page computes 5.2 from its own 20-session window. The dashboard now states only the share
   count, and the source line explains the difference.

---

## 8. What Amjad needs to do

1. **Create the Vercel project** for this repo under the plato-ai team, and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` there (the values are in the untracked `.env` Lovable wrote). Then put
   the live URL in the first lines of the README and as the GitHub repo homepage.
2. **Decide on the accent.** It ships as QUCY does — no `accent`, no `chrome`. FG Communities' own site
   is blue (`#2970e1` / `#547eff`, hues 217° and 228°, far outside the warm band, so no brown risk) if
   he wants the brand colour instead.
3. **Nothing else.** The repo metadata, the Cloud table, the seed, the verification and the push are all
   done.

### Lovable notes

- Lovable's agent **cannot run the upsert seed form**: its connection refused `01-rows.sql` with
  "permission denied for table dashboard_docs", exactly as the skill documents. It ran the `insert/`
  form for the first load. The seven changed documents of the second pass were applied through the
  Lovable MCP's own SQL connection instead.
- Lovable committed a `.env` in `d3c2787` ("Enabled Lovable Cloud for FGC"). It was untracked in
  `babc1bb` and the file kept on disk, per the Git-hygiene rule. If its bot commits one again, that is
  for Amjad and Lovable to settle, not for a revert loop.
