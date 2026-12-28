- Social Pulse (`/social`, `src/social/`) is the X operating model for the ecosystem: **identify** every
  account a source directory publishes, **track** the few we read from the X API, **publish** and
  account for what went out. Lanes are addressable (`?tab=identify&posture=…`), so a filtered view is
  shareable.
- IDENTIFY is free and must stay free: accounts come from links already in `public/canton/data/registry.json`.
  Never guess a handle from a company name, and never add an X API read to build the directory —
  441 accounts × a timeline read would cost more than the page is worth.
- TRACK is metered. Only @CantonSignals (the X Data record, see `src/xdata/AGENTS.md`; `OWNED_HANDLES`)
  carries likes, reposts, impressions or followers. @infinitimarkets and @infinitisignals are not tracked
  and are never read: `SWEEP_SKIP_HANDLES` keeps the paid directory sweep off them too. The pages read the
  record through `getXSocial` (`x-social.ts`), its public part: the full record, link clicks and profile clicks are administrators' only. Every other card states presence and directory evidence.
  Never show a hand-entered audience figure, and never fill a gap with an estimate — leave it blank
  and say why.
- Pulse is a percentile against the other accounts on the page (channel breadth, indexed news,
  relationships), not a verdict and not an audience measure. Say so wherever it appears.
- The account card reuses the Registry card's own classes (`rwc-*`, `.reg-rwc`) so both directories
  read as one system. `src/registry-card/RegistryCard.tsx` is a SHARED file — never edit it for this
  page; build alongside it.
- The per-company tab is a React portal into the one empty slot the legacy company page leaves in its
  Social tab (`data-company-social` in `public/canton/company.js`). React owns the slot only; the
  channel links, evidence and forum stats in that tab stay legacy.

## The Publishing lane reuses the X Data page's filters — do not fork them

`SocialPulsePage` imports `filterPosts` and `summarize` from `src/xdata/`. Both
pages therefore rank and total a post identically. If you need a new sort or a
new metric here, add it in `src/xdata/x-filters.ts` so `/admin/x-data` gets it too;
a second copy of that logic will drift and the two pages will disagree about
what a post scored.

## No decorative chart where a figure will do

The first build opened on a dot field — one dot per account, placed by pulse
percentile. It looked like a galaxy and answered no question: you could not read
a name, a rank or a number off it. It was replaced (2026-12-27) with channel
coverage, sector presence and a pulse ranking, all of which are readable and all
of which filter the directory on click. Prefer the same trade here: a figure
someone can act on over a shape.

## The directory sweep is metered — the cap is the budget

`src/social/sweep-plan.ts` holds `DAILY_CAP` (25 accounts/day) and
`POSTS_PER_ACCOUNT` (10). Together they fix the spend at roughly **$45/month**
at X's pay-per-use rates (~$0.005/post returned, ~$0.010/account looked up).
The user approved that figure on 2026-12-27.

**Do not raise either constant to make the stream fill faster.** That is
spending someone's money, and the page fills on its own: 452 handles at 25/day
is full coverage in about 19 days. If it genuinely needs to go faster, say so
and let the user decide, exactly as with the session-sync size guards.

The sweep runs on its own hourly schedule against
`POST /api/public/social-sweep` (cron-authenticated, like every other sync).

It deliberately does **not** ride `/api/public/feed-sync`: that run has a
20-second total budget (`RUN_BUDGET_MS`) and a single X read can hang for its
whole 15-second timeout, which would starve the feed's own website and GitHub
phases. One tick reads at most one account, and the cap and gap in
`sweep-plan.ts` decide whether it reads at all, so a scheduler firing more
often than hourly still cannot overspend.

## A swept row has no impressions, and must not show a zero

X returns `non_public_metrics` only for accounts we own. For the other 449 the
stream has likes, reposts, replies, quotes and saves and nothing else. Those
rows render an em dash, never `0` — a zero reads as "nobody saw this". The
engagement-rate KPI is computed over owned rows alone; mixing them would divide
the whole stream's engagements by only part of its impressions.
