import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/SipEquityResearch";
import { SipFrame } from "@/sip/SipFrame";

const title = "CIPX Stack — Equity research";
const description = "Equity research briefs, filings and analytics for CIPX stack companies.";
export const Route = createFileRoute("/_dashboard/cip-stack")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
