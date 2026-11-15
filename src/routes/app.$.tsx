import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/app/$")({
  head: ({ params }) => {
    const isPaper = params._splat === "whitepapers/canton-index-protocol";
    if (isPaper) return {
      meta: [
        { title: "CIP Whitepaper — Basket mathematics, CIPX and short-position economics" },
        { name: "description", content: "Canton Index Protocol methodology, self-financing basket mathematics, hypothetical CIPX assumptions and whole-basket short-account economics and risks." },
        { property: "og:title", content: "CIP Whitepaper — Mathematics and short-position economics" },
        { property: "og:description", content: "Read the 50% Canton Coin basket methodology and hypothetical short-position accounting, costs, collateral and limitations." },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
    return {
    meta: [
      { title: params._splat === "index" ? "Canton Index Protocol — Daily Canton ecosystem basket" : params._splat === "explorer" ? "Canton Explorer — Network and ledger analytics" : "Canton Open Intelligence — Ecosystem dashboard" },
      { name: "description", content: params._splat === "index" ? "CIP methodology, public token prices, daily 50% Canton Coin weighting and modeled token NAV." : params._splat === "explorer" ? "Canton network metrics, daily transaction observations and searchable transfers and ledger updates." : "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: params._splat === "index" ? "Canton Index Protocol" : params._splat === "explorer" ? "Canton Explorer — Network and ledger analytics" : "Canton Open Intelligence — Ecosystem dashboard" },
      { property: "og:description", content: params._splat === "index" ? "Daily Canton ecosystem basket: 50% Canton Coin and 50% eligible ecosystem tokens." : params._splat === "explorer" ? "Public Canton network observations, entity records and ledger activity." : "Research and analytics across the Canton ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    };
  },
  // Rendered by the /app layout's legacy view until this page is ported.
  component: () => null,
});

