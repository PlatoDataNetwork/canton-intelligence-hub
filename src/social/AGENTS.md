- Social Pulse (`/social`, `src/social/`) is the X operating model for the ecosystem: **identify** every
  account a source directory publishes, **track** the few we read from the X API, **publish** and
  account for what went out. Lanes are addressable (`?tab=identify&posture=…`), so a filtered view is
  shareable.
- IDENTIFY is free and must stay free: accounts come from links already in `public/canton/data/registry.json`.
  Never guess a handle from a company name, and never add an X API read to build the directory —
  441 accounts × a timeline read would cost more than the page is worth.
- TRACK is metered. Only accounts in the `x_data_snapshot` bundle (see `src/xdata/AGENTS.md`) carry
  likes, reposts, impressions or followers. Every other card states presence and directory evidence.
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
new metric here, add it in `src/xdata/x-filters.ts` so `/x-data` gets it too;
a second copy of that logic will drift and the two pages will disagree about
what a post scored.

## No decorative chart where a figure will do

The first build opened on a dot field — one dot per account, placed by pulse
percentile. It looked like a galaxy and answered no question: you could not read
a name, a rank or a number off it. It was replaced (2026-12-27) with channel
coverage, sector presence and a pulse ranking, all of which are readable and all
of which filter the directory on click. Prefer the same trade here: a figure
someone can act on over a shape.
