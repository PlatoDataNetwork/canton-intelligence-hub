/* Copy for the FICTIONAL non-issuer example. It overrides only what the brand variant changes:
   the scorecard (stated values, since there is no security to compute liquidity from), the strategy
   phases and pillars (which carry a basis tag), and the catalogue intro. Everything else is the
   Example Lithium copy, so the campaign side stays in one place. */
import type { Content } from "@/dash/company";

import base from "../example/dashboard.content";

const content: Content = {
  ...base,
  hero: {
    kicker: "Brand consolidation programme",
    headline: "A catalogue, consolidated.",
    summary:
      "Rights, channels and story for Wax & Wire Recordings LLC. Every figure here is example data.",
  },
  intros: {
    ...base.intros,
    intel:
      "What the brand owns, what it is worth paying attention to, and what could go wrong. There is no security here, so there is no market section.",
    catalogue:
      "Every title with its figures and source, how much of the catalogue a few titles account for, and how far each title is split across releases.",
    strategy:
      "The plan, phase by phase, and the measures it is judged by. Phases tagged editorial are proposed, not a stated programme.",
  },
  // Two of the five pillars are the brand's own words; three are proposed by the dashboard team and
  // say so, so a proposal never reads as a finding.
  pillars: base.pillars.map((p, i) => ({ ...p, basis: i < 2 ? "sourced" : "editorial" })),
  intel: {
    ...base.intel,
    headline: ["What the brand owns,", "and what it is worth"],
    // No security, so every measure is a stated figure with its source. A computed liquidity measure
    // here would print "—" in every row and look like missing data rather than an absent subject.
    scorecard: [
      {
        measure: "Titles itemised",
        value: "48",
        source: "Catalogue export (example)",
        target: "Whole catalogue",
      },
      {
        measure: "Titles with a cleared rights register",
        value: "11",
        source: "Rights register (example)",
        target: "All 48",
      },
      {
        measure: "Owned channels claimed and verified",
        value: "3 of 5",
        source: "Channel audit (example)",
        target: "5 of 5",
      },
      {
        measure: "Conflicting public claims open",
        value: "4",
        source: "Fact check (example)",
        target: "0",
      },
      {
        measure: "Sync licences signed this year",
        value: "2",
        source: "Licensing log (example)",
        target: "6",
      },
    ],
    targetBy: "Jun 30, 2027",
    strategy: base.intel.strategy.map((p, i) => ({
      ...p,
      basis: i === 0 ? ("sourced" as const) : ("editorial" as const),
    })),
  },
};

export default content;
