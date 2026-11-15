import { createFileRoute } from "@tanstack/react-router";
import { CipIndexPage } from "@/components/redesign/CipIndex";

const T = "Canton Index Protocol — Canton Open Intelligence", D = "A daily-rebalanced reference basket: 50% Canton Coin and 50% eligible Canton ecosystem tokens, with a modeled NAV per 100,000,000 tokens.";
export const Route = createFileRoute("/app/index")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: CipIndexPage,
});
