# Open items

Things known to be wrong, left unfixed on purpose, with the evidence. An item here is not a backlog
wish: it is a defect someone has already measured and decided not to fix in the branch that found it.
Write the measurement down, not the impression — "the tabs look cramped on a phone" survives one reading,
"67px of overlap at 375" can be re-checked by the next person in a minute.

Delete an item when it is fixed, and say in the changelog which item it was.

## Deep link into a non-active view opens the view but does not scroll (1.5.0)

**What happens.** `#i-peers` loads the Intelligence view, correctly — the hash-prefix routing works. But
the page stays at the top; the Peers section is never scrolled to.

**Measured** (1.5.0, `contract-1.5.0`, COPR dataset, 1280px): target `#i-peers` sits **3,572px** down the
Intelligence view, and after load `scrollY` is **0**.

**Why.** The shell's mount-time effect resolves the hash to an element with `getElementById`, in the same
pass that switches the view. The section is not in the DOM yet, so the lookup returns `null` and nothing
scrolls. Reloading on the same hash once the view is already active does scroll, which is why this is easy
to miss: the second attempt works.

**Why it was not fixed here.** The fix belongs in the shell's routing effect and changes deep-link
behaviour for all three views, including the two that shipped before this one. 1.5.0's subject is adding a
view, and a routing change bundled into it would be reviewed as a side effect of something else. It wants
its own change, with the one-view and three-view cases both tested.

**Scope.** Pre-dates 1.5.0 for `#i-` links; 1.5.0 adds the same behaviour for `#r-`.

## The header-clears-the-scroll-target rule has no automated check (1.5.1)

**What is missing.** 1.5.1 made every scroll target clear the sticky header by its measured height
(`--top-h`). Nothing checks it. `scripts/layout-probe.mjs` is the only check that measures real layout,
and it measures one rule — blank space beside a table in a two-column block — at 1280px, at rest.

**Why the probe did not simply gain a phone width.** It would not have caught this defect, before or
after. The overlap is **zero at rest** at every width: it appears only after an in-page jump to a view's
hash, which the probe never performs. And below 1020px every `.grid2` is a single column, so a 375px pass
would measure a different shape than the rule was written for and would need its own recorded baseline per
dashboard — more to maintain, still blind to this. A phone width is the wrong axis; the missing check is a
second rule (jump to a hash, then compare the header's bottom with the target's top), not a second width.

**How to re-measure it by hand** (the measurement 1.5.1 was verified with): build, serve, load at 375px,
click the view's tab, scroll down, then `location.hash = '#overview'`, and compare
`header.top`'s `getBoundingClientRect().bottom` with `.tabs`'s `top`. A tappability check is stronger than
the pixel: `document.elementFromPoint` at the first tab's centre must return the tab, not the header.
Before 1.5.1 it returned the header at every width measured (375, 759, 761, 1280).

**Scope.** Affects every dashboard. The rule holds today; a future header change could break it silently.

## The layout probe does not measure the Reporting view (1.5.0)

**What is missing.** `scripts/layout-probe.mjs` is the only check that measures real layout — jsdom has no
layout, so no vitest test can do it. It iterates `["campaign", "intelligence"]` (line 184) and clicks the
tab by name. The Reporting view is never visited, so the "no dark gap beside a table" rule is unenforced
there, and `docs/layout-baseline.json` holds no entry for any Reporting block.

**Why that matters more than it sounds.** Reporting is not an empty shell: on Martı the presence block is a
two-column grid with a rail, which is precisely the shape the rule exists for. The gap it would catch is
the one nobody sees in tests and everybody sees on the page.

**Why it was not fixed here.** The probe throws `No "<view>" tab: the page did not render` when a tab is
absent, and the Reporting tab is deliberately gated off wherever there is no reading or report — COPR and
QUCY today. So extending the loop is not a one-line change: the probe has to skip a gated view without
treating it as a failure, which is the same distinction the gate itself makes. It then needs a baseline
recorded per dashboard, and the checklist requires a human to look at the page before recording one. That
is its own change, not a line in a branch about adding a view.

**Scope.** Affects every dashboard whose Reporting tab is on. Martı today; COPR, QUCY, SNES and MVIS as
soon as a reading or a report lands.

## The no-empty test still asks the inputs which modules to expect (1.6.0)

**What is weak.** `renderSet` builds its expected Intelligence module list by filtering `MODULES.intel`
on `set.config.company.issuer` and `set.data.catalogue.length` — the same two inputs the engine gates on.
If the engine and the test ever read the gate differently, they would still agree with each other.

**Why it is not the bad case the inventory warns about.** The expectation is derived from the company's
own declared config, which a person writes, not from the render under test, and the nine module names are
written out in `ISSUER_ONLY` rather than discovered. The test also asserts the other direction
(`unexpected`): a security module that *is* on a non-issuer's page fails, so the gate cannot quietly
widen. What it cannot catch is the gate being wrong in both places at once.

**The honest version** is a fixture that declares its own expected module list, the way
`dashboard.gaps.json` declares expected empty states, so neither side reads the config. Left as it is
because `examples/brand/` was added in the same branch as the variant, and a fixture format change
bundled in would hide one change behind the other.

**Scope.** Affects the `brand` example and any non-issuer dashboard.
