# Parity checklist

A dashboard is finished only when every line below is true. Tick each one in the build report. The
automated checks are named in brackets; check the rest in the browser at 1280px and 375px, in Dark and in
White, next to COPR (https://github.com/PlatoDataNetwork/copr).

## Consistency (one pattern for every company)

- [ ] `src/dash/` is byte-identical to the template at the commit in `template.json`. Check with
      `git diff <template commit> -- src/dash`, which must print nothing.
- [ ] Company words live only in `src/dashboard.config.ts`, `src/dashboard.content.ts`,
      `src/dashboard.data.json` and `public/`.
- [ ] Same section order, headings, charts, colours and spacing as COPR. No extra CSS file and no inline
      colours outside the palette tokens.
- [ ] Brand accent, if set, passes no-brown and appears only where COPR uses `--accent` (first hero tile,
      event-day volume bars, own row in Peers). [no-brown test]
- [ ] Brand chrome, if set, passes no-brown on all four values, and the label on top of it is legible in
      both themes: check a selected tab, the CTA, a primary button and a pressed segmented control.
      Unset is the normal case and must look exactly like COPR. [no-brown test, brand-vars test]

## No empty space

- [ ] The no-empty test passes: every module renders, and `src/dashboard.gaps.json` lists exactly the
      empty states still showing. [no-empty test]
- [ ] Every line in `dashboard.gaps.json` is also in the build report, with why it is empty and what
      fills it.
- [ ] No chart shows a single bar or point where the source has more data. Load the full history.
- [ ] No dark gap beside a table at 1280px, measured in a real browser: `node scripts/layout-probe.mjs`.
      Two-column blocks use `grid2 fill` with a `rail` of panels; the rail sets the height and a longer
      table scrolls inside its box. The script builds the page, loads it in headless Chromium at 1280px and
      measures the blank under the shorter column of every block, on Campaign and Intelligence. It does
      NOT measure Reporting (1.5.0): the probe visits two views, and the third is unprobed — see
      docs/open-items.md. It compares with this
      dashboard's `docs/layout-baseline.json`: a block may not gain more than 24px, and a new block may not
      exceed 140px. Record a new baseline with `--update` only after looking at the page, and say so in the
      build report. (It used to say the console probe "must print `[]`"; COPR never has. A requirement no
      one can meet is one everyone learns to skip.) It cannot be a vitest test: jsdom has no layout, so
      every box measures 0 and the probe passes whatever the page does.

## Inspecting the fleet

Anyone reading "the dashboards" on disk (a sweep, a rollout, a status report) counts only checkouts whose
`origin` is a PlatoDataNetwork repo: `git -C <dir> remote get-url origin`. Folders named like a dashboard
include staging copies with no remote (`mvis-build`, `marti-mrt`) and folders that are not repositories at
all (`mvis-build-gen`). The live repos as of 1.4.0: `copr`, `snes-2b5826a2`, `qucy`, `mvis-infiniti`,
`marti-infiniti`.

## Checks that can lie

**Look at the thing itself, not a representation of it.** The checks that found real problems looked at
the thing: the rendered page, the live grant table, the seed file beside the dataset it came from. The ones
that found nothing looked at a representation of it, and the representation was clean while the thing
behind it was not (Martı's account of the fortnight). Before trusting a green result, ask what the check
actually looked at, and whether it could have failed. Each fix below moved one layer down:

| The check looked at… | …which represents | Look instead at |
|---|---|---|
| the last line of `eslint … \| tail -1` (blank over an error) | a lint run | the exit code |
| a test that "survived" a `sed` mutation that matched nothing | a mutated file | the file: confirm it changed (`cmp`) first |
| "256K within 400 characters after TikTok" (Instagram's card) | a card | the element (`.chan` for that channel) |
| a layout probe under jsdom (every box measures 0) | a layout | a real browser (`scripts/layout-probe.mjs`) |
| the policy list (clean on three databases the public key could empty) | safety | the grant table: policies say what is enforced, grants what survives if enforcement is removed |
| `seed-sql.test.ts` checking the seed against itself | the seed's correctness | a byte comparison with a fresh regeneration |
| a text diff of Cloud against the snapshot (`31.0` vs `31`) | the data | parsed values (`scripts/cloud-diff.mjs`) |
| the page looking right | Cloud working | a 200 on `/rest/v1/dashboard_docs` and `cloud-diff` exiting 0 |
| the seed in `supabase/seed/` (fresh) | every copy of the data in the repo | every place a copy can be: an old seed under `supabase/migrations/` was an upsert that would revert Cloud |
| a directory named like a dashboard (`mvis-build`, `marti-mrt`) | the dashboard | its `origin` remote: only a checkout whose origin is a PlatoDataNetwork repo is a dashboard. Leftover scaffolds with no remote caused two wrong fleet readings in one day |
| the page after a hot reload | the code you just changed | the page after a **hard reload**. Three times in one build HMR showed state that was true of the files and false of the page: a gate, a view switch and anything else read once at mount only re-runs on a fresh load |
| a suite run before committing a new file | the suite's view of the repo | the suite after `git add`. `engine-paths` reads `git ls-files docs`, so it sees tracked files only: `docs/open-items.md` was invisible while uncommitted, passed, and failed on the next person to run it |

**And make sure you have found all of the thing.** The freshness test looked at the seed we knew about;
the dangerous copy was filed under migrations, outside the place we had decided to look.

**A cache is a representation that used to be true**, which makes it the easiest kind to trust. The last
two rows are the same mistake at different speeds: HMR serves a page built from an earlier version of the
files, and the git index serves a file list from before your new file existed. Neither is broken and
neither warns you — both answer the question you asked about the state they hold, not the state you are
in. So a green run proves nothing about a change the cache has not taken up yet: hard-reload before
believing a layout or gating result, and `git add` before believing a suite that enumerates the repo.

The "page looking right" row is our own design's fault. A failed Cloud read falls back to the bundled snapshot without a
word, which is the right behaviour for visitors and makes the page useless as evidence: "the page looks
right" means Cloud works **or** the fallback does (Martı). Verify a seed, a revoke or any Cloud change in
the network panel or with `cloud-diff`, never by looking at the page.

## Shell

- [ ] Header: three mark tiles, name, `EXCHANGE: TICKER`, Campaign/Intelligence switch, section links,
      Dark/White toggle.
- [ ] Dark/White choice survives a reload with no flash, and the toggle shows the right state in both. The
      toggle is in the header at every width: the labelled pill above 760px, the sun/moon icon on phones.
      Switching ripples from the button.
- [ ] Phone (375px): the menu button opens the current view's section links, and closes on a link, on Escape
      or on a tap outside.
- [ ] Translate: the globe lists the languages. Picking one translates the page with no Google banner,
      gadget or tooltip, and the page still works (switch views and filters). The choice survives a reload,
      and English restores the original.
- [ ] Favicon (ICO 16/32/48, 32px PNG), 180px apple-touch icon, and a 512px og:image from the first mark tile.
      Title and description come from config.
- [ ] `#intelligence`, `#overview` and section hashes deep-link to the right view.

## Campaign view

- [ ] Campaign tabs; the current campaign is first and selected.
- [ ] Hero: kicker, live-week pill, headline + muted tail, summary, Dates/Wire/IR, CTA. Art panel: three tiles,
      four figures, caveat note.
- [ ] KPI row: program week with progress, posts live, views, engagement rate, site visits, PR pickups.
- [ ] Schedule: N week buttons with state and dot mix; week detail with channel-mix bars and drafted content.
- [ ] Calendar: month grid with event lanes, Today/prev/next, legend, mobile list; agenda for the next two weeks.
- [ ] Content library: week filter, cards with copy, flags, source, Copy post.
- [ ] Social: channel cards with follower counts; posts table with week and platform filters; views-by-account bars.
- [ ] Investors: touchpoints table, log funnel with conversions, link builder that copies a tagged URL, FAQ,
      audience sparklines.
- [ ] AI visibility: six KPIs, prompt table with type filter and engine dots, by-engine bars, who-the-answers-name
      bars, run switch when there are two or more runs.
- [ ] Fix list: status filter, impact tags, progress, bars by impact and by area.
- [ ] PR pickups: table and live-by-type bars. Outreach pipeline: tier filter, table, stage bars, tier bars.
- [ ] Release desk (data-gated): release text, facts, quotes, review notes, embargo countdown, run sheet;
      otherwise an empty state listed in the gaps.
- [ ] Campaign report (data-gated per campaign): placement totals, the publisher list, distribution by
      country, day, outlet industry and type, paid impressions by site with screenshots, finance portals,
      downloads; otherwise an empty state listed in the gaps. Every file is under the dashboard's own
      `public/`, no rendered link carries a token, and screenshots are sized for a phone.
- [ ] AI visibility extras (data-gated): where the answers come from (citations, domains, reachable score,
      blocker, milestones) and site readiness for AI (seo).
- [ ] Narrative: story with four phases, pillars, approved facts, claim check, guardrails with copyable
      disclosure, verdict, measurement, roles.
- [ ] Sending results: three CSV templates with Copy columns.
- [ ] Footer: tagline, mark, disclaimers, last-updated line.

## Intelligence view

**Two variants.** A listed issuer shows everything below. A dashboard with `config.company.issuer: false`
(a brand, band, estate or private company) has no security, so the quote strip and the nine security-only
modules — market, events, PR effect, by-period, peers, StockTwits, chatter, supply, capital at a glance —
are **absent, not empty**, and `dashboard.gaps.json` must not list them. Tick the lines below that apply to
the variant, and check the ones marked *(both)* either way.

- [ ] Non-issuer only: none of the nine security modules is on the page, and the section nav does not
      offer them. The no-empty test asserts both directions on the `brand` example.
- [ ] *(both)* Catalogue, where the subject has one: KPI tiles, ranked titles table with sources, bars of
      where the streams are, concentration table. Absent entirely where `catalogue` has no rows.
- [ ] *(both)* Samples, where the subject has a register: the logged total reads as the register's
      claim and not as ours, every pairing carries its source, and no bare list of names stands in for
      evidence.
- [ ] *(both)* Partners: every entity appears **once** on the page. Anything in `partners` is not also
      a `company.products[]` card — check the render, not the data, because a copy passes every test.
      `cultural` rows are not counted as deals.
- [ ] *(both)* No `content.*` prose lists the items a collection holds. When a collection exists for
      something, the copy points at it (docs/inventory.md, "prose is a route to a number").
- [ ] *(both)* Every pillar and strategy phase the dashboard team proposed carries the `editorial` tag, and
      its block carries the caveat. Read them against the research: **no test can catch an unmarked
      judgement.**
- [ ] Header with as-of pill: "Delayed live quote" when `quote.mode` is intraday, otherwise
      "Snapshot data · daily closes". Extras on the as-of line.
- [ ] Quote strip: six KPIs, all filled (shares, float and short interest loaded).
- [ ] Minimum-bid warning appears when the reference is a floor and the price is near or under it.
- [ ] Price chart: close, area, benchmark overlay toggle, volume with event-day accent bars, lettered event
      markers, reference line, hover tooltip, range control.
- [ ] Event study table with type filter; clicking a marker highlights its row.
- [ ] PR effect: verdict, by-type diverging bars, largest moves, analyst notes.
- [ ] Peers: return bars with 1M/3M/all, liquidity table, competitive set.
- [ ] Social: weekly attention chart, four attention tiles, StockTwits stream with kind filter, and the
      chatter correlations when `social.daily` is there.
- [ ] Price chart has Linear/Log; the event table has an era filter when events carry more than one era.
- [ ] Old public URLs keep working: list them in `config.aliases` (SNES: `["intelligence", "pr"]`).
      Check the real HTTP status: `curl -s -o /dev/null -w '%{http_code}' <site>/pr/<real-campaign>` gives
      307, a bogus campaign or a disabled alias gives 404 (never 200).
- [ ] Supply: warrants and options table, capital-markets calendar, capital stack bar, capital at a glance.
- [ ] Company: products with photos, profile, proof points, milestones timeline with today and deadline lines,
      risk register with bars.
- [ ] *(both)* Strategy: phases, scorecard with targets, lines not to cross. Footer with sources. On a
      non-issuer the heading reads "Plan and scorecard", every scorecard row is a stated `value` with its
      source (a computed liquidity measure would print "—" in every row), and the dollar-volume panel is
      absent.

## Website view (1.8.0)

Only where `sites` has rows; a dashboard without one has no fourth tab and gains no empty state.

- [ ] The tab appears only with rows, and a stored view pointing at a gated tab lands on Campaign.
- [ ] Every section **names** the collection that drives it and restates none of its figures.
- [ ] `blocked[]` carries every decision already taken about the data that the site would otherwise
      reverse. Check the site, not the file: a skin built from the same research reintroduces whatever
      nobody told it about.
- [ ] **Look at the screenshot.** No test reads an image. If the site shows anything the dashboard
      refused — prices, unsourced lists — recapture without it rather than cropping around it, and say
      on the module that it was excluded.
- [ ] Measure the site's own palette rather than judging it: a warm colour mixed toward transparent on
      a dark ground is brown however good it looks.

## Engineering

- [ ] `npx tsc --noEmit` is clean.
- [ ] `npm test` passes: no-brown, datasets (zod), contract-loss, no-empty, cloud round-trip, routing,
      aliases, snapshot render.
- [ ] `bun run build` succeeds.
- [ ] No horizontal scroll at 375px in either view.
- [ ] No console errors on load in either view.
- [ ] `drizzle/` (if present) left exactly as Lovable wrote it. It is Lovable's migration history and may
      hold the migration that created the live table. Never delete it as a stub.
- [ ] Lovable Cloud: `supabase/seed/` loaded (SQL editor, or Lovable's agent with `insert/` for a first
      load) and `99-verify.sql` all `ok`. Pushing, enabling Cloud and Lovable's migration tool do not load
      it, and a commit saying they did is not evidence.
      A row reads back with the publishable key, and the generated `types.ts` is not `Tables: {}`. The
      page shows Cloud data (edit one row and see it update live), and the snapshot still works without
      env vars.
- [ ] Policies and grants re-checked after Lovable last touched Cloud (`99-verify.sql`, run as the owner):
      one SELECT policy for anon and authenticated, and SELECT as their only grant. A pre-1.4.0 database
      has had the revoke applied (new-dashboard step 5).
- [ ] The revoke proved from outside, with the publishable key, the way COPR did: a `DELETE` and a
      `PATCH` filtered to match no row return 42501 permission denied, and a read returns every row.
      Never probe `INSERT`: a success would write a row. Prove the negative without risking the positive.
- [ ] `npm run build` passes the embargo guard: no embargoed release text in the snapshot.
- [ ] `template.json` records the template version and commit.
- [ ] Once deployed, the README's first lines give the live URL, the GitHub repo's `homepage` matches,
      **and both match the URL the project actually serves on** — check it by resolving it, not by
      reading the two files against each other. Those first two clauses are what the rule said until
      1.7.1, and Martı satisfied both while being wrong: its README and `homepage` agreed with each
      other on `marti-infiniti.vercel.app` while the site served on `mrt.w3ai.io`. A check whose two
      halves only compare with each other passes whenever they are wrong together. Get the serving URL
      from the host (`vercel project ls` prints each project's production URL), then `curl -o /dev/null
      -w '%{http_code}'` it.
      Where an older address still resolves, keep it named as the same deployment rather than deleting
      it, so a reader finding it in an old note can tell it is not a second site.
- [ ] No `.env` or secrets in git: a tracked `.env` is untracked (`git rm --cached .env`); if Lovable
      re-adds one, it is reported, not reverted in a loop.
- [ ] No Claude co-author lines in commits.
