import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/SipIndex";
import { SipFrame } from "@/sip/SipFrame";

const title = "SIP Index — Constituents, performance & analytics";
const description = "Live SIP Index levels, constituent weights, contribution charts and sensitivity analysis.";
export const Route = createFileRoute("/app/sip-index")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
