# Validator / Super Validator and revenue review

## Changes

- Expanded Section 12 into a detailed role, processing, governance, reward, traffic-budget and operating-cost comparison.
- Added four branded inline SVG figures: roles, economics, processing/statistics, and dated application revenue. Seven figures now appear in the report.
- Updated actual displayed Slide 5 to 30-day and 24-hour application revenue, exact UTC periods, source and capture timestamp. Expanded the deck to 28 slides with three validator slides.
- Saved the compact public observation in `public/canton/data/canton-economics-review-2026-12-02.json`; no runtime providers or financial calculations changed.

## Verified evidence

- Official architecture, traffic, tokenomics, FAQ, SV rewards and validator-liveness pages read on December 2, 2026. CIP-0096 also checked.
- Validator liveness cap: $0 effective April 30, 2026. Eligible activity rewards are distinct; no passive-yield promise.
- SV rewards: governed minting rights represented by SvRewardCoupon, not identical payouts per node.
- Traffic allowance: per participant; quota exemption for SV participants/mediators is not infinite processing capacity.
- Foundation homepage: 65 Super Validator nodes and 756 total validators, attributed to The Tie. No inferred subtraction, independent-operator count or underlying census timestamp.
- FAQ worked example: 6,093 + 651 = 6,744 message-traffic bytes from July 10, 2025 logs; not current pricing or a network average.
- No audited current per-node TPS or latency established. This limit is explicit in paper and infographic.

## Revenue reconciliation

DefiLlama API and website both checked. The current figures describe tracked **applications**, not all Global Synchronizer burns or validator income. The earlier $2.13M historical comparison is not repurposed as current revenue.

- 30-day application revenue: $193,515.61; November 2, 2026 00:00 UTC through December 2, 2026 00:00 UTC, endpoint excluded.
- 24-hour application revenue: $5,978.09; December 1, 2026 00:00 UTC through December 2, 2026 00:00 UTC, endpoint excluded.
- Same-window app fees: $219,996 and $6,439, separately labeled fees.
- Archived 30 completed daily buckets sum exactly to the reported revenue; current December 2 bucket ($6,446.09) is excluded.
- Saved capture timestamp: 2026-12-02T09:08:00Z; totals reconfirmed at 09:08:29 UTC.
- Individual app rows/current-day entries can be fresher than completed-day aggregates; these were not mixed into the totals.
- No separate current whole-Global-Synchronizer revenue was verified; the limitation is stated explicitly.

## Verification

- 32 focused tests passed, including concrete revenue/date reconciliation tests.
- Desktop 1110 × 818 and mobile 390 × 844: all seven images decode; all 28 slides fit; Slide 5 footnotes readable; paper overlay includes the detailed section; no page exceptions or horizontal overflow.
- Twelve validator/source URLs returned HTTP 200.
- Actual downloads: 24-page light paper and 33-page dark deck including complete disclosure appendix; every page visually inspected. Existing raster PDF export has no clickable link annotations; online citations remain clickable.
- Preview build OK. Live canton.w3ai.io requires Vercel redeployment.