import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/Analyst";
import { SipFrame } from "@/sip/SipFrame";

const title = "SIP Sentiment — Analyst research & market mood";
const description = "Track sentiment and AI analyst research for every SIP constituent.";
export const Route = createFileRoute("/app/sip-sentiment")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
