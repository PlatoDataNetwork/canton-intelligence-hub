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
      { title: "Canton Open Intelligence — Ecosystem dashboard" },
      { name: "description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: "Canton Open Intelligence — Ecosystem dashboard" },
      { property: "og:description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    };
  },
  // Rendered by the /app layout's legacy view until this page is ported.
  component: () => null,
});

