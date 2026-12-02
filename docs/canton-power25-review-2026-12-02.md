# Canton Power 25 review — December 2, 2026

## Editorial scope
25 ecosystem players, not a quantitative ranking or endorsement. Canton Network and Canton Foundation occupy the first two positions as requested. The remaining order organizes the research narrative across sectors. Network and Foundation are not companies. “Intellieu” is interpreted as IntellectEU, represented by the existing CatalyX by IntellectEU Registry entry. Hypernative is included.

## Evidence
- Current official ecosystem directory: https://www.canton.network/ecosystem, retrieved December 2, 2026. The page returns 200 partner entries; it is not the same population as the community Registry.
- Existing official-directory observations in registry.json preserve November 10, 2026 evidence when a company is outside the current directory response; those entries remain explicitly dated rather than relabeled current.
- Protocol: https://docs.canton.network/overview/learn/global-synchronizer-architecture.
- Foundation: https://canton.foundation/about-the-foundation/.
- DTCC: https://www.canton.network/dtcc-tokenization-service-on-canton.
- IntellectEU / CatalyX: https://www.catalyx.solutions/canton-network.
- Hypernative: https://www.hypernative.io/insights/blog/hypernative-joins-the-canton-network-as-super-validator, October 27, 2025. Distinguish confirmed SV role from then-planned additional monitoring features.
- Company homepages: 19 returned HTTP 200 to automated HEAD checks; Euroclear, Tradeweb, BNP Paribas, Fireblocks, Figment returned 403. Retain their verified official addresses; do not interpret automation denial as a missing website.

Each player has a sector, cautious factual summary, website, dated relationship evidence and a Registry destination. Canton Network has no standalone Registry entry; its link explicitly reads “Creator: Digital Asset.” No Registry records are added or changed. Map spokes indicate inclusion, not pairwise commercial relationships.

## Navigation cause and correction
The page itself uses `.ci-page` scrolling while document.body is locked; the old footer button called window.scrollTo, so it could not return the reader to the cover. The contents column also exceeded the available height. Contents now have a bounded independent scroller, a permanently available desktop cover action and boundary scroll propagation. The cover action resets the actual reader and the contents position. Mobile contents continue to collapse after a selection.

## Verification
- 24 focused tests pass, including six concrete Power 25 roster/link rules.
- Desktop 1110×818 and phone 390×844: section navigation, contents bottom, cover return (scrollTop 0), Hypernative selection, IntellectEU search, Security filter, reset, list/galaxy switching and isolated white paper overlay all passed.
- No browser page errors or document-width overflow; map has intentional internal horizontal scrolling on phones.
- Existing dark deck and six document/video controls are unchanged. Full sourced roster is retained in Markdown for light-paper export; interactive controls are removed from PDF inputs.
- Actual Download WP produced a 28-page light PDF; rendered-page OCR confirmed the Power 25 heading, Canton Foundation, IntellectEU, Hypernative and Figment, and the roster page was visually inspected for readable text and disclosure footer.
- Live canton.w3ai.io requires deployment through its existing Vercel workflow.