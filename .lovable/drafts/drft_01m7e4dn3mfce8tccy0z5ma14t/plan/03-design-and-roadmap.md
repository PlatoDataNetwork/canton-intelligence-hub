## Recommended design system

Proposed review palette: near-black canvas **#080A0C**, surface **#101419**, raised surface **#181E25**, border **#28313B**, primary text **#F3F6FA**, secondary **#A9B5C3**, blue **#2585F5**, cyan **#28C9E8**, positive **#35D09B**, negative **#FF707C**, warning **#F1BE58**. Preserve the existing lime Infiniti Signals logo; blue/cyan applies to interaction and analytics. Maintain a fully supported light companion theme.

- **Type:** IBM Plex Sans UI; IBM Plex Mono for figures/code. Fixed role sizes: 12/13px labels, 14/16px body, 18/20/24/28px headings, 24/32px key numbers. Tabular numerals; zero tracking.
- **Geometry:** 4px spacing base; 4/8/12/16/24/32/48px scale; 16px phone and 24px desktop gutters; 6px controls and 8px cards; 1px borders. No nested decorative cards or continuous glows.
- **Controls:** existing design-system buttons, labelled selectors, icon tools with tooltips, segmented timeframe/view controls and accessible filter sheets.
- **Charts/tables:** theme-derived grid/axes/tooltips, stable series colors, units/timestamps, linked row identities, sort state, numeric alignment and contained table scrolling. Existing data and coverage remain authoritative.
- **States:** stable skeletons, filtered-empty versus unavailable, stale/partial disclosure and safe retries. Never substitute mock figures or zero for unavailable live data.
- **Responsive/accessibility:** 640/768/1024/1280/1536px roles; phone 1–2 metric tracks, tablet 3, desktop 4–5; 1/2/3–4 catalog columns. Keyboard tabs/dialogs, visible focus, preferred 44px touch targets, AA contrast, and reduced-motion support.

## Page coverage

- **Website:** Home, Mission, Ecosystem, Community, CIP introduction, Disclaimer and API: preserve imagery/content/links; unify headings, spacing, document and code layouts.
- **Catalogs:** both Research pages, Spotlight, Registry, Search and Whitepapers: shared cards/list/filter patterns, newest-first research, two-line titles/three-line summaries and accessible flip/download states.
- **Analytics:** Overview, GitHub, Explorer, Index, company/repository: prioritize existing metrics, chart/legend/table consistency, sticky tabs and provenance.
- **Workflows:** Feed/stories, Calendar, Agent/Analyst: consistent controls, focus, streaming and honest source/loading states; preserve all behavior.
- **Specialized:** Galaxy, Graph, Adoption, Divergence, Community analytics, Sources, Methodology, readers/decks: readable data/evidence, existing modes and accessible navigation/zoom.
- Preserve old compatibility URLs. The full audit contains each page's findings and proposed treatment.

## Reusable components

Extend existing Radix/shadcn controls with shared navigation, metric/status cards, search/filter/view controls, chart legends/tooltips, data tables, entity/catalog/flip cards, article/source layouts, event details, deck zoom and loading/empty/error states. They consume existing values and callbacks, not new services or financial calculations.

## Phases and approval gates

| Phase | Deliverable | Gate |
|---|---|---|
| 2 — System and shell | Central tokens, typography, shared controls, navigation, responsive shell, legacy token bridge | Your explicit approval; review dark/light shell at desktop/tablet/phone |
| 3 — Dashboard | Overview cards/charts, Explorer and CIP presentation | Approved system; unchanged metrics/math and coverage baselines |
| 4 — Internal pages | Directory, company/repository, content, calendar, analysis, Galaxy, readers and website alignment | Page-specific behavior parity; structural conversions approved separately |
| 5 — Interaction polish | Existing filters/views, focus/keyboard, reduced motion, responsive and state polish | No business/server changes; accessibility checks |
| 6 — Draft QA | Visual, functional, responsive regressions and your walkthrough | Isolated connected tests only; report blockers; no publish |

## Technical dependencies and protected boundaries

React/TanStack, Tailwind 4 and Vite 8 coexist with SVG/Canvas and installed Recharts. Use centralized OKLCH tokens and legacy/site aliases. Retain engines unless conversion proves parity; full visual-builder support requires approved incremental React conversion.

Preserve all current URLs/aliases, navigation destinations, attribution/content, API contracts, integrations/auth, schedules and calendar reconciliation. CIP baseline remains **50% Canton Coin**, daily rebalance, **100,000,000 modeled float**, unverified backing/issuance and independently normalized constituent comparisons. No new sentiment, votes, probability models, trading controls or manufactured history.

**Validation:** guarded desktop/tablet/phone inspections plus 20 settled checks at 1510×841 in both themes; no page exceptions/document overflow. Connected flows and full accessibility remain unverified. Blocked Calendar/Index states do not diagnose production. Existing hydration warnings are recorded, not fixed.

**Approval requested: Phase 2 only.** Approval does not authorize publishing, accepting the draft, changing live data or automatically executing later phases.
