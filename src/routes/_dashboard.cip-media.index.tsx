import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/Media";
import { SipFrame } from "@/sip/SipFrame";

const title = "CIPX Media — Video and channel coverage";
const description = "Latest CIP-related videos and channel coverage in one place.";
export const Route = createFileRoute("/_dashboard/cip-media/")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
