/* Colours and labels for calendar kinds, platforms and capital-market event types. Generic; the same in
   every dashboard. Colours are palette tokens from dash.css. */

export const KINDS: Record<string, { label: string; c: string }> = {
  release: { label: "Release", c: "var(--k-release)" },
  post: { label: "Social post", c: "var(--k-post)" },
  video: { label: "Video", c: "var(--k-video)" },
  investor: { label: "Investor event", c: "var(--k-investor)" },
  filing: { label: "Filing", c: "var(--k-filing)" },
  milestone: { label: "Milestone", c: "var(--k-milestone)" },
  media: { label: "Media", c: "var(--k-media)" },
  geo: { label: "AI visibility", c: "var(--k-geo)" },
  watch: { label: "Watch", c: "var(--k-watch)" },
  quiet: { label: "Holiday / quiet", c: "var(--k-quiet)" },
  report: { label: "Report", c: "var(--k-report)" },
};
export const PLAT_ORDER = ["LinkedIn", "X", "YouTube", "Facebook", "StockTwits", "Email", "Web"];

export const ITYPES: Record<string, { label: string; c: string; s: string }> = {
  pr: { label: "Company news", c: "var(--k-release)", s: "N" },
  financing: { label: "Financing", c: "var(--k-filing)", s: "F" },
  filing: { label: "Filing", c: "var(--k-investor)", s: "Q" },
  governance: { label: "Governance", c: "var(--k-milestone)", s: "G" },
  investor: { label: "Investor access", c: "var(--k-post)", s: "I" },
  research: { label: "Paid research", c: "var(--k-video)", s: "R" },
  sponsored: { label: "Sponsored media", c: "var(--k-watch)", s: "S" },
};
