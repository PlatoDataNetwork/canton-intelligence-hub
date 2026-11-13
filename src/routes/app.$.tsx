import { createFileRoute, useLocation } from "@tanstack/react-router";
import { CantonFrame } from "@/components/CantonFrame";

export const Route = createFileRoute("/app/$")({
  head: ({ params }) => ({
    meta: [
      { title: params._splat === "index" ? "Canton Index Protocol — Daily Canton ecosystem basket" : "Canton Open Intelligence — Ecosystem dashboard" },
      { name: "description", content: params._splat === "index" ? "CIP methodology, public token prices, daily 25% Canton Coin weighting and modeled token NAV." : "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: params._splat === "index" ? "Canton Index Protocol" : "Canton Open Intelligence — Ecosystem dashboard" },
      { property: "og:description", content: params._splat === "index" ? "Daily Canton ecosystem basket: 25% Canton Coin and 75% eligible ecosystem tokens." : "Research and analytics across the Canton ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const location = useLocation();
  const path = location.pathname.replace(/^\/app/, "") + (location.searchStr || "");
  return <CantonFrame initialPath={path} base="/app" />;
}
