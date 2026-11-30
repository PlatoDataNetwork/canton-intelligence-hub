import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/CantonSipIndex";
import { SipFrame } from "@/sip/SipFrame";

const title = "CIPX Index — Canton Coin & Canton token constituents";
const description = "Live Canton Index Protocol level anchored 50% in Canton Coin, with every screened Canton token constituent, weights and sentiment.";
export const Route = createFileRoute("/_dashboard/cipx-index")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
