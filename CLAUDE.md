# Dashboard template

This repo is the one template for every Plato campaign and market-intelligence dashboard. COPR (Idaho Copper,
github.com/PlatoDataNetwork/copr) is the base and the design authority. QUCY, the old SNES design and Verofax
added the modules COPR lacked (see `docs/inventory.md`), rebuilt in COPR's visual language.

**If you were asked to set up a dashboard for a website, follow `.claude/skills/new-dashboard/SKILL.md` from
step 0.** To change the template or roll a change out to dashboards built from it, follow
`.claude/skills/update-dashboard/SKILL.md`.

## Non-negotiable rules

1. **COPR look, one pattern.** Every dashboard looks like COPR and like every other dashboard: same sections,
   order, charts, classes, tokens and spacing.
   - Never add a second style system, an alternative layout, a per-company component or a theming engine.
   - The brand variables are **two**, both optional, both in `src/dashboard.config.ts`: `accent` (the
     first hero tile and the event-day volume bars) and `chrome` (the active chrome — selected tab, CTA,
     primary buttons, pressed segmented control, solid mark tile, today's calendar cell, current-week
     marker, KPI progress bar). Nothing else is per-company.
   - Amjad widened this from one variable to two on 2026-10-22, for SurgePays, whose own site paints the
     chrome in its brand blue rather than white. A dashboard that sets neither renders exactly as it did
     before `chrome` existed, and COPR and the example deliberately set no `chrome` so they stay the
     white-chrome reference.
   - Amjad: "I will never recommend that one dashboard looks different than others."
2. **Consistency through the engine.** `src/dash/` is identical in every dashboard. Company-specific
   things go only in:
   - `src/dashboard.config.ts`: brand, ticker, mark, the two brand variables (`accent`, `chrome`),
     hero figures, market ids, reference line, links, footer.
   - `src/dashboard.content.ts`: copy.
   - `src/dashboard.data.json`: the snapshot, also seeded into Lovable Cloud.
   - `src/dashboard.gaps.json`: empty states still showing.
   - `public/`: icons and product photos.

   If a company needs something the engine lacks, improve the template once (update-dashboard skill) and
   roll it out to every dashboard.
3. **No empty space.** Amjad loves charts, graphics and dense data.
   - Research and fill every module.
   - An empty state is a last resort: it keeps the layout, says why, is listed in
     `src/dashboard.gaps.json`, and goes in the build report.
   - `src/test/no-empty.test.tsx` enforces this.
4. **Never invent numbers.** Every figure has a named source (filing, release, site, market-data provider,
   platform analytics). Flag anything unverified in text (`tbc`, "to confirm", `verified: "verify"`) or
   leave it out and list the gap.
   - **The tests cannot catch a wrong attribution.** They prove nothing is empty, lost, the wrong colour or
     out of step with Cloud. A real, dated, plausible number shown under the wrong label passes all of
     them: Martı's TikTok card showed Instagram's 256K followers. Before calling a dashboard done, read
     the rendered page figure by figure and check each one is the thing its label says.
   - **A second source that agrees is not evidence that you are right.** In Martı's words: "The pull
     toward LinkedIn's 'NYSE: MRT' was not that it looked more authoritative — it was that it agreed with
     me, and agreement is comfortable. Corroboration from a weaker source adds nothing; it just feels like
     it does." Martı kept "NYSE American" from the 20-F. Rank sources first; agreement does not upgrade one.
5. **No brown, anywhere.** No brown, tan, maroon, sienna, chocolate, or any dark or muted orange / red.
   - Warm colours only as solid text, lines and borders.
   - Never as translucent fills (`rgba(...)`, `color-mix(..., transparent)`) on the dark canvas.
   - No Tailwind `stone-*`, no `amber` / `orange` / `yellow` at 700 or above, no `red-900`.
   - A warm hue is brown when it is **dark (lightness < 0.45) or muted (saturation < 0.65)**. Pale
     browns — tan, burlywood, camel — are the half the rule missed until 1.6.0.
   - `src/test/no-brown.test.ts` enforces this; never weaken it. If a dashboard goes red, the colour is
     the bug, not the threshold.
6. **Lovable git rules.** Dashboards are Lovable-connected.
   - Never force-push, rebase, amend or squash pushed commits.
   - Keep `main` working. Every push to `main` is both a Lovable sync and a **production deploy**:
     the dashboards are hosted on Vercel, with Lovable Cloud as the database only.
   - The environment variables that matter in production are Vercel's (`VITE_SUPABASE_URL`,
     `VITE_SUPABASE_PUBLISHABLE_KEY`), not a `.env` in git. A tracked `.env` gets untracked.
   - Keep the `<!-- LOVABLE:BEGIN/END -->` block in AGENTS.md intact, and Lovable's `src/start.ts`.
   - A dashboard's own notes go under `<!-- COMPANY -->` at the end of AGENTS.md; template-sync keeps them.
7. **Tests pass on every company, not just the example.** Each dashboard runs this suite against its own
   `src/dashboard.*`. A test reads the active config and data (or mocks the one field it needs). It never
   assumes the example's ids, aliases or counts: a test that only passes on the example fails every real
   company and teaches people to ignore red.
8. **Cloud model.** Data lives in Lovable Cloud `public.dashboard_docs (collection, id, data jsonb)`: public
   read, no browser writes, realtime on.
   - Do not add insert/update/delete policies for `anon` or `authenticated`.
   - The snapshot is only the fallback.
   - **Lovable manages the database through drizzle (`drizzle/migrations/`), not
     `supabase/migrations/`.** So pushing our migration applies nothing, its drizzle-kit tool rejects
     seed SQL, and there is no CLI route (Lovable Cloud gives no database password). The table is created
     by asking Lovable's agent to file our table SQL as its own migration (or by Amjad in the SQL
     editor); `drizzle/` is Lovable's, never deleted or edited. QUCY, Oct 2026: Cloud came up with `Tables: {}`
     although the migrations had been in the repo for days. The seed is a set of small files in
     `supabase/seed/` run in the SQL editor, or (first load only) by Lovable's agent: new-dashboard
     step 5. A commit saying they were applied is not evidence:
     verify by reading a row back with the publishable key, or by checking that Lovable's generated
     `types.ts` is not `Tables: {}`.
   - Re-check the policies **and the grants** after Lovable touches Cloud (applies a migration, edits
     RLS): its agent may change either. The invariant is "anon and authenticated can only SELECT", both as
     policy (what RLS enforces) and as grant (what survives if RLS is switched off). **Correction:** this
     line used to say to check policies and not `role_table_grants`. That was wrong: COPR, SNES and Martı
     had clean policies while the public key held INSERT, UPDATE, DELETE and TRUNCATE grants. The table SQL
     now revokes them; `99-verify.sql` checks both.
   - Not every dashboard has a database: MVIS has no Cloud environment and serves its snapshot. That is a
     legitimate state; never write a check that assumes a database exists.
   - **A data change and the engine change that renders it are one change, and the engine ships
     first.** Seeding rows a deployed bundle cannot render is not getting ahead: Cloud replaces the
     snapshot, so the live page immediately loses anything the old engine no longer finds, with no
     error anywhere — the engine renders what it understands and silently drops the rest. Kool &
     The Gang, 2026-10-19: moving four extensions from `company.products[]` into the new `partners`
     collection, seeded before the deploy, removed Le Kool Champagne, Accutron and the Kool Kids
     Foundation from the production page entirely. Deploy, then upsert.
   - Never make the engine depend on Cloud: "not connected" and "table missing" (PGRST205) serve the
     snapshot silently; only a real read error or an empty table shows a banner. That same grace makes the
     page useless as evidence: "the page looks right" means Cloud works **or** the fallback does. Verify
     Cloud with a 200 on `/rest/v1/dashboard_docs` and `node scripts/cloud-diff.mjs`, never by looking.
   - The snapshot ships in the public bundle: `npm run build` runs the embargo guard
     (`scripts/check-embargo.mjs`) first, and fails if an embargoed release's text is in it.
9. **Git hygiene.**
   - Repo-scoped identity `Amjad <amjad1503d@aptechgdn.net>`.
   - No `.env` or secrets in git.
   - No Claude co-author line in commits.
   - Keep `src/dash/dash.css` out of prettier (it lowercases hex).

## Where things live

| Path | What |
|---|---|
| `src/dash/` | The engine. `Dashboard.tsx` is the shell, header, view switch and Dark/White. `Campaign.tsx`, `Intel.tsx` and `Reporting.tsx` are the three views; `Presence.tsx` (channel presence) and `Report.tsx` (the campaign report) are Reporting's modules. `Modules.tsx` holds the merged modules. `ui.tsx` has Bars, Seg, Status, Empty and the toast; `lib.ts` the formatters and spread estimate; `kinds.ts` the event-kind colours. `schema.ts` is the zod data contract, `types.ts` the inferred types and `company.ts` the Config/Content types. `cloud.ts` is the Lovable Cloud loader; `Release.tsx` the release desk; `Audit.tsx` site readiness and AI-answer sources; `legacy.ts` the lossless mapping of older exports (COPR, SNES, QUCY) into the contract; `Translate.tsx` the hidden Google Translate picker; `boot.ts` the pre-paint script; `dash.css` holds all styles |
| `pages/`, `vite.pages.config.ts` | Static build of the same app for GitHub Pages |
| `src/dashboard.*` | The active company (the fictional example in this repo) |
| `src/routes/index.tsx`, `__root.tsx` | Wiring: `ssr: false`; fonts, pre-paint look + accent script, favicon, og tags from config |
| `examples/copr/` | COPR's config, copy, data, gaps and icons: the reference dataset |
| `examples/example/` | Fictional Example Lithium (EXLI), which fills every module. `generate.mjs` rebuilds its data |
| `scripts/` | `use-example.mjs`, `brand-icons.mjs`, `cloud-seed-sql.mjs`, `template-sync.mjs`, `layout-probe.mjs` (dark gaps, real browser), `cloud-diff.mjs` (Cloud against the snapshot) |
| `supabase/migrations/20261016000000_dashboard_docs.sql` | The table. Each dashboard's rows: `supabase/seed/` from `cloud-seed-sql.mjs` |
| `docs/` | `inventory.md`, `data-contract.md`, `parity-checklist.md`, `open-items.md` (measured defects left unfixed on purpose) |
| `template.json` | Template version, the commit a dashboard was built from, and the engine paths |
| `src/test/` | no-brown, datasets (zod), contract-loss (nothing dropped from COPR/SNES/QUCY), no-empty, cloud round-trip, routing, aliases, snapshot render |

## Commands

- `bun install`
- `npm run dev`
- `npx tsc --noEmit`
- `npm test`
- `bun run build`
- `node scripts/use-example.mjs copr|example`
- `node scripts/brand-icons.mjs`
- `node scripts/cloud-seed-sql.mjs` (writes the split seed to `supabase/seed/`)
- `node scripts/template-sync.mjs [--apply]`
- `npm run build:pages` / `npm run deploy:pages`: the static GitHub Pages preview
