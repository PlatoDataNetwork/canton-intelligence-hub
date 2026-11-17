import { createFileRoute } from "@tanstack/react-router";
import Page from "@/cip-protocol/CipIndexExperience";
import { SipFrame } from "@/sip/SipFrame";

const title = "Canton Index — Canton Coin & Canton token constituents";
const description = "Canton Index Protocol: a daily-rebalanced reference basket, 50% Canton Coin and 50% split equally across eligible ecosystem assets, with methodology, scenarios and constituents.";
export const Route = createFileRoute("/app/index")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
