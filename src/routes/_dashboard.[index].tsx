import { createFileRoute } from "@tanstack/react-router";
import Page from "@/cip-protocol/CipIndexExperience";
import { SipFrame } from "@/sip/SipFrame";

const title = "Canton Index — Canton Coin & Canton token constituents";
const description = "Canton Index Protocol: a daily-rebalanced reference basket, 50% Canton Coin, 40% criteria-met Registry and partner tokens and 10% other publicly traded Canton registered tokens, with methodology, scenarios and constituents.";
export const Route = createFileRoute("/_dashboard/index")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
