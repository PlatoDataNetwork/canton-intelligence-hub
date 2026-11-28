import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/Oracle";
import { SipFrame } from "@/sip/SipFrame";

const title = "CIPX Oracle — Index protocol calculator";
const description = "CIPX Oracle pricing, sentiment gauge and index protocol calculator.";
export const Route = createFileRoute("/_dashboard/cip-oracle")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
