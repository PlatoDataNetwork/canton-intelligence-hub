# FG Communities Holdings (Nasdaq: FGC) — campaign and market-intelligence dashboard

- **Live:** not deployed yet (Vercel project to be created)
- **GitHub:** https://github.com/PlatoDataNetwork/fgc-infiniti
- **Lovable:** project "FGC", connected to this repo
- **Company:** FG Communities Holdings Inc., Nasdaq **FGC** (common) and **FGCPP** (8.00% Series A
  preferred). SEC filer **CIK 0001591890**, commission file 001-36366, Nevada, Charlotte NC.

Built from **PlatoDataNetwork/dashboard-template v1.11.1 (`ee52305`)**.

---

## Read this first: which company this is

This dashboard is **not** about FG Group Holdings, and **not** about FG Nexus. Both names are retired.

One SEC filer, CIK 0001591890, has carried five names: 1347 Property Insurance Holdings → FG Financial
Group → Fundamental Global → FG Nexus → **FG Communities Holdings** (since 2026-09-25). Tickers became
**FGC** and **FGCPP** at market open on 2026-09-28.

**FG Group Holdings** (CIK 0000946454, formerly Ballantyne Strong, NYSE American: FGH) is a *different*
filer. It merged into a subsidiary of FG Financial Group on 2024-02-29 and filed **Form 15-12G on
2024-03-14**. It has no ticker and no exchange on EDGAR today. Its website, fg.group, is still live and
still describes it in the present tense — its own structured data says it was last modified
**2024-02-02**, 27 days before the merger that ended it. That gap is one of the things this dashboard
measures.

**The five holdings fg.group lists are not assets of current common shareholders.** In August 2025 a
significant portion of legacy assets was transferred to a **CVR Trust** for stockholders of record as
of 2025-08-08, as a pro rata right to net proceeds on future disposition, *if any*.

**The Ethereum treasury is gone.** The board authorised exiting the digital-asset business in June 2026
and the company sold all of it before 2026-06-30. It is reported as discontinued operations.

---

## What is in it

Four views, all data-gated:

- **Campaign** — a 12-week investor-communications programme from 2026-10-26, anchored on the Q3
  results, the annual meeting of 2026-11-30 and the preferred dividend of 2026-12-15.
- **Calendar** — filings, the meeting, the dividend and campaign items.
- **Intelligence** — FGC daily bars with FGCPP alongside, event study across four corporate eras,
  capital structure, peers (ELS, SUI, UMH, LEGH, CVCO), risk register, corporate timeline.
- **Website** — fg.group, fgcommunities.com and ir.fgcommunities.com, described rather than reproduced.

The Reporting view is gated off: there is no reading or report yet.

## Sourcing

Every figure carries the filing, release, feed or audit it came from. **`docs/research.md` lists every
source with its retrieval date**, including the figures deliberately *not* stated (total institutional
ownership, float, follower counts, FG Communities' financials, any single NAV-per-share number) and
why.

Judgement is tagged, not blended: risk rows, pillars and strategy phases carry `basis: "sourced"` or
`basis: "editorial"`. Everything from the analyst report of 2026-10-24 — which rates the company
**NOT RATED** and calls itself preliminary — is `editorial`.

## Development

```bash
bun install
npm run dev
npx tsc --noEmit
npm test
bun run build
```

Update from the template with `node scripts/template-sync.mjs`.

## Data and Lovable Cloud

The page renders from the bundled snapshot in `src/dashboard.data.json`, then Lovable Cloud replaces it
once a fetch returns, so the two must agree. The seed is in `supabase/seed/` (regenerate with
`node scripts/cloud-seed-sql.mjs` whenever the snapshot changes — `seed-sql.test.ts` fails if the
committed seed differs by a byte).

## Screenshots

`docs/screenshots/` — campaign-dark, campaign-white, intelligence-dark, intelligence-phone.
